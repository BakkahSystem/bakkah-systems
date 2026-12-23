"""
Meeting service: validation and normalization of a meeting draft.

Pure Python (no LLM, no DB, no network). It receives the draft extracted from
the user's message and returns a MeetingDraftResponse:

    ready                -> can be previewed
    needs_clarification  -> something is missing or must be fixed: a friendly
                            question in the user's language (never an "error")

It never invents a date, time, link or target: it asks for them. Partial values
(e.g. a date without time, a time without date, or a target name without type)
are remembered in `draft.pending` and automatically combined once the user
answers the follow-up question.
"""
import ipaddress
import re
from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta, timezone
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
    MeetingTarget,
    PendingDetails,
    Recipient,
    TargetType,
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
    "ask_time_for_date": {
        "en": "What time should the meeting be on {date}?",
        "ar": "في أي ساعة يجب عقد الاجتماع يوم {date}؟",
    },
    "ask_am_pm_for_date": {
        "en": "Should the meeting on {date} be at {hint} AM or {hint} PM?",
        "ar": "هل الاجتماع يوم {date} الساعة {hint} صباحًا أم مساءً؟",
    },
    "ask_date_for_time": {
        "en": "Which date should the meeting be at {time}?",
        "ar": "في أي يوم يجب عقد الاجتماع الساعة {time}؟",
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
    "ask_target_type_for_ref": {
        "en": 'Is "{refs}" a task or a project?',
        "ar": 'هل "{refs}" مهمة أم مشروع؟',
    },
    "ask_task_name": {
        "en": "Which task is this meeting for?",
        "ar": "لأي مهمة هذا الاجتماع؟",
    },
    "ask_project_name": {
        "en": "Which project is this meeting for?",
        "ar": "لأي مشروع هذا الاجتماع؟",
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

_BIDI_OVERRIDES = re.compile(r"[\u202a-\u202e\u2066-\u2069]")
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
    arabic = sum("\u0600" <= c <= "\u06ff" or "\u0750" <= c <= "\u077f" for c in letters)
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
# Pending partial-value helpers
# --------------------------------------------------------------------------

def _combine_date_and_time(date_str: str, time_str: str, tz: ZoneInfo) -> datetime | None:
    try:
        d = date.fromisoformat(date_str)
        hh, mm = map(int, time_str.split(":"))
        return datetime.combine(d, time(hh, mm), tzinfo=tz)
    except (ValueError, TypeError):
        return None


def _merge_pending(
    prev: PendingDetails | None,
    new: PendingDetails | None,
) -> PendingDetails | None:
    if prev is None and new is None:
        return None
    merged = prev.model_dump() if prev else {}
    if new is not None:
        new_data = new.model_dump(exclude_none=True, exclude_unset=True)
        if not new_data.get("target_references"):
            new_data.pop("target_references", None)
        merged.update(new_data)
        if new.time is not None:
            merged["time_hint"] = None
    result = PendingDetails.model_validate(merged)
    return None if result.is_empty() else result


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
    pending = draft.pending.model_copy(deep=True) if draft.pending else PendingDetails()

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

    # --- target(s) ------------------------------------------------------
    raw_targets: list[MeetingTarget] = []
    for item in ([draft.target] if draft.target else []) + list(draft.targets):
        if item not in raw_targets:
            raw_targets.append(item)

    # Combine partial pending target (e.g. name in turn 1 + type in turn 2)
    if not raw_targets and pending.target_type and pending.target_references:
        raw_targets = [
            MeetingTarget(type=pending.target_type, reference=ref)
            for ref in pending.target_references
        ]
        pending.target_type = None
        pending.target_references = []

    if context is not None:
        if not raw_targets:
            if pending.target_references:
                # User named something explicitly without type: ask instead of guessing context
                pass
            elif pending.target_type is not None and pending.target_type != context.type:
                questions.append(_ask("target", "TARGET_TYPE_MISMATCH", "ask_target_type", lang))
                pending.target_type = None
            else:
                raw_targets = [context]
                pending.target_type = None
        elif len(raw_targets) == 1:
            t0 = raw_targets[0]
            if t0.type != context.type:
                questions.append(_ask("target", "TARGET_TYPE_MISMATCH", "ask_target_type", lang))
            elif not t0.id and context.id:
                raw_targets[0] = t0.model_copy(update={"id": context.id})

    target = raw_targets[0] if raw_targets else None
    if target is not None:
        pending.target_type = None
        pending.target_references = []
    elif not any(q.field == "target" for q in questions):
        if pending.target_references:
            refs_display = ", ".join(pending.target_references)
            questions.append(_ask(
                "target", "MISSING_TARGET", "ask_target_type_for_ref", lang, refs=refs_display
            ))
        elif pending.target_type == TargetType.TASK:
            questions.append(_ask("target", "MISSING_TARGET", "ask_task_name", lang))
        elif pending.target_type == TargetType.PROJECT:
            questions.append(_ask("target", "MISSING_TARGET", "ask_project_name", lang))
        else:
            questions.append(_ask("target", "MISSING_TARGET", "ask_target", lang))

    # --- start ----------------------------------------------------------
    start = draft.start_at
    if start is None and pending.date and pending.time:
        start = _combine_date_and_time(pending.date, pending.time, tz)

    if start is None:
        if pending.date and pending.time_hint:
            questions.append(_ask(
                "date", "MISSING_DATE", "ask_am_pm_for_date", lang,
                date=pending.date, hint=pending.time_hint,
            ))
        elif pending.date:
            questions.append(_ask(
                "date", "MISSING_DATE", "ask_time_for_date", lang, date=pending.date
            ))
        elif pending.time:
            questions.append(_ask(
                "date", "MISSING_DATE", "ask_date_for_time", lang, time=pending.time
            ))
        else:
            questions.append(_ask("date", "MISSING_DATE", "ask_date", lang))
    else:
        start = start.astimezone(tz)
        # Date/time is complete (either valid or rejected as past); clear pending date/time
        pending.date = None
        pending.time = None
        pending.time_hint = None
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
    normalized_pending = None if pending.is_empty() else pending
    normalized = MeetingDraft(
        title=title,
        description=description,
        start_at=start,
        end_at=end,
        duration_minutes=duration,
        timezone=tz_name,
        meeting_link=link,
        target=target,
        targets=raw_targets,
        pending=normalized_pending,
        language=lang,
    )

    status = DraftStatus.NEEDS_CLARIFICATION if questions else DraftStatus.READY

    return MeetingDraftResponse(
        status=status, draft=normalized, questions=questions, warnings=warnings)


# --------------------------------------------------------------------------
# From the user's message to a validated draft
# --------------------------------------------------------------------------

def merge_drafts(previous: MeetingDraft | None, new: MeetingDraft) -> MeetingDraft:
    """
    Merge a new partial draft onto the previous draft without losing fields
    or partial pending values across turns.
    """
    data = previous.model_dump() if previous else {}
    updates = new.model_dump(exclude_none=True, exclude_unset=True)
    updates.pop("pending", None)

    if "target" in updates and "targets" not in updates:
        data.pop("targets", None)
    if "targets" in updates and "target" not in updates:
        data["target"] = updates["targets"][0] if updates["targets"] else None

    merged_pending = _merge_pending(
        previous.pending if previous else None,
        new.pending,
    )

    # If editing an existing start_at with only a new date or only a new time
    if (
        previous is not None
        and previous.start_at is not None
        and "start_at" not in updates
        and new.pending is not None
        and (new.pending.date or new.pending.time)
    ):
        prev_start = previous.start_at
        new_d = date.fromisoformat(new.pending.date) if new.pending.date else prev_start.date()
        if new.pending.time:
            hh, mm = map(int, new.pending.time.split(":"))
            new_t = time(hh, mm)
        else:
            new_t = prev_start.timetz().replace(tzinfo=None)
        updates["start_at"] = datetime.combine(new_d, new_t, tzinfo=prev_start.tzinfo)
        if merged_pending is not None:
            merged_pending.date = None
            merged_pending.time = None
            merged_pending.time_hint = None

    # Clear resolved pending parts when full values arrive
    if merged_pending is not None:
        if "start_at" in updates:
            merged_pending.date = None
            merged_pending.time = None
            merged_pending.time_hint = None
        if "target" in updates or "targets" in updates:
            merged_pending.target_type = None
            merged_pending.target_references = []
        if merged_pending.is_empty():
            merged_pending = None

    # Avoid stale end_at conflicts when start_at or duration_minutes changes
    if ("start_at" in updates or "duration_minutes" in updates) and "end_at" not in updates:
        data["end_at"] = None

    data.update(updates)
    data["pending"] = merged_pending.model_dump() if merged_pending else None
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