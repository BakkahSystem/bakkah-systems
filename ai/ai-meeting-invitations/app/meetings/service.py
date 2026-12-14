"""
Meeting service: validation and normalization of a meeting draft.

Pure Python (no LLM, no DB, no network). It receives the draft extracted from
the user's message and returns a MeetingDraftResponse:

    ready                -> can be previewed
    needs_clarification  -> something is missing or must be fixed: a friendly
                            question in the user's language (never an "error")

It never invents a date, time, link or target: it asks for them. A past date,
a bad link or a duration that is too long are questions too ("That time has
already passed. What date and time...?"). The unusable value is removed from
the returned draft so the user's answer replaces it.
"""
import ipaddress
import re
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from app.meetings.config import MeetingSettings, get_meeting_settings
from app.meetings.schemas import (
    ClarificationQuestion,
    DraftStatus,
    Issue,
    Language,
    MeetingDraft,
    MeetingDraftRequest,
    MeetingDraftResponse,
    MeetingSendRequest,
    Recipient,
)

FAR_AHEAD_DAYS = 180

# --------------------------------------------------------------------------
# Messages (the user reads them: same language as the request)
# --------------------------------------------------------------------------

_MESSAGES = {
    # --- questions (something is missing or must be fixed) -------------
    "ask_date": {
        "en": "What date and time should the meeting be?",
        "ar": "ما هو تاريخ ووقت الاجتماع؟",
    },
    "ask_link": {
        "en": "What is the meeting link?",
        "ar": "ما هو رابط الاجتماع؟",
    },
    "ask_target": {
        "en": "Which task or project is this meeting for?",
        "ar": "لأي مهمة أو مشروع هذا الاجتماع؟",
    },
    "ask_target_type": {
        "en": "Is this meeting for a task or for a project?",
        "ar": "هل الاجتماع لمهمة أم لمشروع؟",
    },
    "DATE_IN_PAST": {
        "en": "That time has already passed. What date and time should the meeting be?",
        "ar": "هذا الوقت مضى بالفعل. ما هو التاريخ والوقت المناسب للاجتماع؟",
    },
    "DURATION_TOO_LONG": {
        "en": "A meeting can last up to {n} minutes. How long should this meeting be?",
        "ar": "أقصى مدة للاجتماع {n} دقيقة. كم يجب أن تكون مدة هذا الاجتماع؟",
    },
    "INVALID_DURATION": {
        "en": "I couldn't work out the meeting length from the end time. "
              "How many minutes should the meeting last?",
        "ar": "لم أتمكن من تحديد مدة الاجتماع من وقت النهاية. كم دقيقة يجب أن يستغرق الاجتماع؟",
    },
    "INVALID_LINK": {
        "en": "The link \"{link}\" doesn't look like a valid meeting link. "
              "Please send the full link starting with https://",
        "ar": "الرابط \"{link}\" لا يبدو رابط اجتماع صحيحًا. "
              "يرجى إرسال الرابط كاملًا ويبدأ بـ https://",
    },
    "NO_RECIPIENTS": {
        "en": "There is nobody to send this invitation to. Please check that the task "
              "or project has members, or choose another one.",
        "ar": "لا يوجد أحد لإرسال هذه الدعوة إليه. يرجى التأكد من أن المهمة أو المشروع "
              "لديه أعضاء، أو اختيار آخر.",
    },
    "TOO_MANY_RECIPIENTS": {
        "en": "This invitation has {n} recipients but the limit is {max}. "
              "Please remove {over} of them, or choose a smaller group.",
        "ar": "عدد المستلمين {n} والحد الأقصى {max}. "
              "يرجى إزالة {over} منهم أو اختيار مجموعة أصغر.",
    },
    # --- notes shown next to the preview (nothing blocks the user) -----
    "DATE_FAR_AHEAD": {
        "en": "The meeting is more than {n} days away. Please check the date.",
        "ar": "الاجتماع بعد أكثر من {n} يومًا، يرجى مراجعة التاريخ.",
    },
    "LINK_IP_HOST": {
        "en": "The meeting link points to an IP address, not a domain. Please check it.",
        "ar": "رابط الاجتماع يشير إلى عنوان IP وليس نطاقًا، يرجى التحقق منه.",
    },
    "TITLE_MISSING": {
        "en": "No title was given; the invitation will use a generic subject.",
        "ar": "لم يتم تحديد عنوان، ستُستخدم عبارة عامة في الدعوة.",
    },
    "TIMEZONE_FALLBACK": {
        "en": "Unknown timezone {tz!r}; {default} was used instead.",
        "ar": "المنطقة الزمنية {tz!r} غير معروفة، تم استخدام {default}.",
    },
}


def _ask(field: str, code: str, key: str, lang: Language, **kwargs) -> ClarificationQuestion:
    return ClarificationQuestion(
        field=field, code=code, question=_msg(key, lang, **kwargs))


def _show_link(link: str) -> str:
    """The user's own text, on one line and short (the UI must still escape it)."""
    text = clean_title(link) or ""
    return text if len(text) <= 100 else text[:100] + "…"


def _msg(key: str, lang: Language, **kwargs) -> str:
    return _MESSAGES[key][lang.value].format(**kwargs)


# --------------------------------------------------------------------------
# Text helpers
# --------------------------------------------------------------------------

_BIDI_OVERRIDES = re.compile("[‪-‮⁦-⁩]")
_CONTROL_ALL = re.compile(r"[\x00-\x1f\x7f]")
_CONTROL_KEEP_NEWLINE = re.compile(r"[\x00-\x09\x0b-\x1f\x7f]")
_URL = re.compile(r"https?://\S+", re.I)


def clean_title(value: str | None) -> str | None:
    """One line, no control characters (the title becomes the email subject)."""
    if value is None:
        return None
    value = _BIDI_OVERRIDES.sub("", value)
    value = " ".join(value.split())
    value = _CONTROL_ALL.sub("", value).strip()
    return value or None


def clean_description(value: str | None) -> str | None:
    if value is None:
        return None
    value = value.replace("\r\n", "\n").replace("\r", "\n")
    value = _BIDI_OVERRIDES.sub("", value)
    value = _CONTROL_KEEP_NEWLINE.sub("", value).strip()
    return value or None


def detect_language(text: str) -> Language:
    """Arabic when Arabic letters are at least 30% of the letters (URLs ignored)."""
    letters = [c for c in _URL.sub(" ", text) if c.isalpha()]
    if not letters:
        return Language.EN
    arabic = sum("؀" <= c <= "ۿ" or "ݐ" <= c <= "ݿ" for c in letters)
    return Language.AR if arabic / len(letters) >= 0.3 else Language.EN


# --------------------------------------------------------------------------
# Meeting link
# --------------------------------------------------------------------------

def check_meeting_link(url: str) -> tuple[bool, bool]:
    """
    Returns (is_valid, host_is_public_ip).

    Valid = http(s), a real host, no spaces/control characters, no embedded
    credentials, a valid port, and not a loopback/private/local address.
    """
    if not url or len(url) > 2000 or re.search(r"[\s\x00-\x1f\x7f]", url):
        return False, False

    try:
        parts = urlsplit(url)
        host = parts.hostname
        parts.port  # raises ValueError for an invalid port
    except ValueError:
        return False, False

    if parts.scheme.lower() not in ("http", "https") or not host:
        return False, False
    if parts.username is not None or parts.password is not None:
        return False, False

    try:
        ip = ipaddress.ip_address(host)
    except ValueError:
        # a domain name: it needs a dot (rejects "localhost", "intranet")
        return ("." in host and not host.endswith(".")), False

    if not ip.is_global:
        return False, False
    return True, True


# --------------------------------------------------------------------------
# Draft validation
# --------------------------------------------------------------------------

def _resolve_timezone(
    user_timezone: str | None,
    draft_timezone: str | None,
    settings: MeetingSettings,
) -> tuple[str, ZoneInfo, str | None]:
    """
    The user's timezone wins, then the draft's, then the configured default.
    Returns (name, zone, first_rejected_name) so an unknown one can be reported.
    """
    rejected = None
    for name in (user_timezone, draft_timezone):
        if not name:
            continue
        try:
            return name, ZoneInfo(name), rejected
        except (ZoneInfoNotFoundError, ValueError):
            rejected = rejected or name
    default = settings.default_timezone
    return default, ZoneInfo(default), rejected


def validate_draft(
    draft: MeetingDraft,
    *,
    user_timezone: str | None = None,
    now: datetime | None = None,
    context=None,
    settings: MeetingSettings | None = None,
) -> MeetingDraftResponse:
    """Validate and normalize a draft. Never raises for bad user input."""

    settings = settings or get_meeting_settings()
    now = now or datetime.now(timezone.utc)
    if now.tzinfo is None:
        raise ValueError("now must be timezone-aware")

    lang = draft.language
    warnings: list[Issue] = []
    questions: list[ClarificationQuestion] = []

    # --- timezone -------------------------------------------------------
    tz_name, tz, bad_tz = _resolve_timezone(user_timezone, draft.timezone, settings)
    if bad_tz:
        warnings.append(Issue(
            code="TIMEZONE_FALLBACK", field="timezone",
            message=_msg("TIMEZONE_FALLBACK", lang, tz=bad_tz, default=tz_name),
        ))

    # --- text -----------------------------------------------------------
    title = clean_title(draft.title)
    description = clean_description(draft.description)
    if title is None:
        warnings.append(Issue(
            code="TITLE_MISSING", field="title", message=_msg("TITLE_MISSING", lang),
        ))

    # --- target ---------------------------------------------------------
    target = draft.target
    if context is not None:
        if target is None:
            target = context
        elif target.type != context.type:
            questions.append(_ask("target", "TARGET_TYPE_MISMATCH", "ask_target_type", lang))
        elif not target.id and context.id:
            target = target.model_copy(update={"id": context.id})
    if target is None:
        questions.append(_ask("target", "MISSING_TARGET", "ask_target", lang))

    # --- start ----------------------------------------------------------
    start = draft.start_at
    if start is None:
        questions.append(_ask("date", "MISSING_DATE", "ask_date", lang))
    else:
        start = start.astimezone(tz)
        if start <= now:
            questions.append(_ask("date", "DATE_IN_PAST", "DATE_IN_PAST", lang))
            start = None  # unusable: the user's answer replaces it
        elif start - now > timedelta(days=FAR_AHEAD_DAYS):
            warnings.append(Issue(
                code="DATE_FAR_AHEAD", field="start_at",
                message=_msg("DATE_FAR_AHEAD", lang, n=FAR_AHEAD_DAYS)))

    # --- duration / end -------------------------------------------------
    duration = draft.duration_minutes
    end = None
    if start is not None:
        duration_problem = None

        if draft.end_at is not None:
            seconds = (draft.end_at - start).total_seconds()
            if seconds <= 0 or seconds % 60:
                duration_problem = "INVALID_DURATION"
            else:
                duration = int(seconds // 60)

        if duration_problem is None:
            if duration is None:
                duration = settings.default_duration_minutes
            if duration > settings.max_duration_minutes:
                duration_problem = "DURATION_TOO_LONG"

        if duration_problem:
            questions.append(_ask(
                "duration", duration_problem, duration_problem, lang,
                n=settings.max_duration_minutes))
            duration = None
        else:
            # add in UTC: exact even when a daylight-saving change happens
            end = (start.astimezone(timezone.utc) + timedelta(minutes=duration)).astimezone(tz)

    # --- link -----------------------------------------------------------
    link = draft.meeting_link
    if link is None:
        questions.append(_ask("meeting_link", "MISSING_LINK", "ask_link", lang))
    else:
        valid, is_ip = check_meeting_link(link)
        if not valid:
            questions.append(_ask(
                "meeting_link", "INVALID_LINK", "INVALID_LINK", lang, link=_show_link(link)))
            link = None
        elif is_ip:
            warnings.append(Issue(
                code="LINK_IP_HOST", field="meeting_link", message=_msg("LINK_IP_HOST", lang)))

    # --- result ---------------------------------------------------------
    normalized = MeetingDraft(
        title=title,
        description=description,
        start_at=start,
        end_at=end,
        duration_minutes=duration,
        timezone=tz_name,
        meeting_link=link,
        target=target,
        language=lang,
    )

    status = DraftStatus.NEEDS_CLARIFICATION if questions else DraftStatus.READY

    return MeetingDraftResponse(
        status=status, draft=normalized, questions=questions, warnings=warnings)


# --------------------------------------------------------------------------
# From the user's message to a validated draft
# --------------------------------------------------------------------------

def merge_drafts(previous: MeetingDraft | None, new: MeetingDraft) -> MeetingDraft:
    """Fields the new draft really provides replace the previous ones."""
    data = previous.model_dump() if previous else {}
    data.update(new.model_dump(exclude_none=True, exclude_unset=True))
    return MeetingDraft.model_validate(data)


def prepare_draft(
    request: MeetingDraftRequest,
    extracted: MeetingDraft | None = None,
    *,
    now: datetime | None = None,
    settings: MeetingSettings | None = None,
) -> MeetingDraftResponse:
    """
    `extracted` is what the LLM understood from request.message (step 3).
    The language comes from the first message and is kept when the user only
    answers a question (e.g. by pasting a link).
    """
    base = merge_drafts(request.previous_draft, extracted or MeetingDraft())
    language = (
        request.previous_draft.language
        if request.previous_draft
        else detect_language(request.message)
    )
    base = base.model_copy(update={"language": language})

    return validate_draft(
        base,
        user_timezone=request.timezone,
        now=request.now or now,
        context=request.context,
        settings=settings,
    )


# --------------------------------------------------------------------------
# Before sending
# --------------------------------------------------------------------------

def dedupe_recipients(recipients: list[Recipient]) -> tuple[list[Recipient], list[Recipient]]:
    """Keep the first of each email (case-insensitive). Returns (kept, duplicates)."""
    seen: set[str] = set()
    kept: list[Recipient] = []
    duplicates: list[Recipient] = []
    for recipient in recipients:
        key = recipient.email.lower()
        if key in seen:
            duplicates.append(recipient)
        else:
            seen.add(key)
            kept.append(recipient)
    return kept, duplicates


@dataclass
class SendCheck:
    recipients: list[Recipient] = field(default_factory=list)
    duplicates: list[Recipient] = field(default_factory=list)
    questions: list[ClarificationQuestion] = field(default_factory=list)
    draft: MeetingDraft | None = None  # normalized draft to send

    @property
    def ok(self) -> bool:
        return not self.questions


def check_send_request(
    request: MeetingSendRequest,
    *,
    now: datetime | None = None,
    settings: MeetingSettings | None = None,
) -> SendCheck:
    """
    Re-validate everything right before sending: the preview may be minutes
    old (the time may now be in the past) and the Backend list is untrusted
    input until it is checked. Problems come back as questions for the user.
    """
    settings = settings or get_meeting_settings()
    lang = request.draft.language

    result = validate_draft(request.draft, now=now, settings=settings)
    questions: list[ClarificationQuestion] = list(result.questions)

    kept, duplicates = dedupe_recipients(request.recipients)

    if not kept:
        questions.append(_ask("target", "NO_RECIPIENTS", "NO_RECIPIENTS", lang))
    elif len(kept) > settings.max_recipients:
        questions.append(_ask(
            "recipients", "TOO_MANY_RECIPIENTS", "TOO_MANY_RECIPIENTS", lang,
            n=len(kept), max=settings.max_recipients,
            over=len(kept) - settings.max_recipients))

    return SendCheck(
        recipients=kept, duplicates=duplicates, questions=questions, draft=result.draft)