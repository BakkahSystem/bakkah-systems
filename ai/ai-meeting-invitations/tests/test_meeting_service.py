from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import pytest

from app.meetings.config import MeetingSettings
from app.meetings.schemas import (
    DraftStatus,
    Language,
    MeetingDraft,
    MeetingDraftRequest,
    MeetingSendRequest,
    MeetingTarget,
    Organizer,
    Recipient,
)
from app.meetings.service import (
    check_meeting_link,
    check_send_request,
    clean_description,
    clean_title,
    dedupe_recipients,
    detect_language,
    merge_drafts,
    prepare_draft,
    validate_draft,
)

CAIRO = ZoneInfo("Africa/Cairo")
NOW = datetime(2026, 12, 14, 9, 30, tzinfo=CAIRO)  # Monday morning
LINK = "https://meet.google.com/abc-defg-hij"
TARGET = MeetingTarget(type="project", id="p-1")
SETTINGS = MeetingSettings()


def full_draft(**overrides):
    data = dict(
        title="Project Planning",
        start_at=datetime(2026, 12, 15, 18, 0, tzinfo=CAIRO),
        meeting_link=LINK,
        target=TARGET,
    )
    data.update(overrides)
    return MeetingDraft(**data)


def run(draft, **kwargs):
    kwargs.setdefault("now", NOW)
    kwargs.setdefault("settings", SETTINGS)
    return validate_draft(draft, **kwargs)


def codes(items):
    return [i.code for i in items]


def question(result, code):
    return next(q for q in result.questions if q.code == code)


# --- ready --------------------------------------------------------------

def test_complete_draft_is_ready_with_defaults():
    r = run(full_draft())
    assert r.status == DraftStatus.READY
    assert r.draft.timezone == "Africa/Cairo"
    assert r.draft.duration_minutes == 60
    assert r.draft.end_at == datetime(2026, 12, 15, 19, 0, tzinfo=CAIRO)
    assert r.errors == [] and r.questions == []


def test_user_timezone_wins_and_start_is_converted():
    start = datetime(2026, 12, 15, 16, 0, tzinfo=timezone.utc)  # 18:00 Cairo
    r = run(full_draft(start_at=start), user_timezone="Asia/Riyadh")
    assert r.draft.timezone == "Asia/Riyadh"
    assert r.draft.start_at.hour == 19  # Riyadh = UTC+3
    assert r.draft.start_at == start    # same instant


def test_unknown_user_timezone_falls_back_with_warning():
    r = run(full_draft(), user_timezone="Mars/Olympus")
    assert r.status == DraftStatus.READY
    assert r.draft.timezone == "Africa/Cairo"
    assert "TIMEZONE_FALLBACK" in codes(r.warnings)


def test_custom_duration_and_end_time():
    r = run(full_draft(duration_minutes=90))
    assert r.draft.end_at == datetime(2026, 12, 15, 19, 30, tzinfo=CAIRO)

    end = datetime(2026, 12, 15, 20, 0, tzinfo=CAIRO)
    r = run(full_draft(end_at=end))
    assert r.draft.duration_minutes == 120


def test_end_time_wins_over_a_different_duration():
    end = datetime(2026, 12, 15, 19, 0, tzinfo=CAIRO)
    r = run(full_draft(duration_minutes=30, end_at=end))
    assert r.draft.duration_minutes == 60


def test_end_is_exact_across_daylight_saving_change():
    zone = ZoneInfo("Europe/London")
    start = datetime(2027, 3, 28, 0, 30, tzinfo=zone)  # clocks go 01:00 -> 02:00
    r = run(full_draft(start_at=start), user_timezone="Europe/London",
            now=datetime(2027, 3, 1, tzinfo=timezone.utc))
    utc = timezone.utc
    # real elapsed time is 60 minutes even though the wall clock shows 2 hours
    assert r.draft.end_at.astimezone(utc) - r.draft.start_at.astimezone(utc) == timedelta(minutes=60)
    assert (r.draft.end_at.hour, r.draft.end_at.minute) == (2, 30)


# --- problems become questions, never errors ---------------------------

def test_past_date_becomes_a_question():
    r = run(full_draft(start_at=datetime(2026, 12, 13, 18, 0, tzinfo=CAIRO)))
    assert r.status == DraftStatus.NEEDS_CLARIFICATION
    q = question(r, "DATE_IN_PAST")
    assert q.field == "date" and "date and time" in q.question
    assert r.draft.start_at is None and r.draft.end_at is None  # the answer replaces it
    assert r.errors == []


def test_exactly_now_is_in_the_past():
    r = run(full_draft(start_at=NOW))
    assert "DATE_IN_PAST" in codes(r.questions)


def test_duration_too_long_asks_for_a_duration():
    r = run(full_draft(duration_minutes=600))
    assert r.status == DraftStatus.NEEDS_CLARIFICATION
    q = question(r, "DURATION_TOO_LONG")
    assert q.field == "duration" and "480" in q.question
    assert r.draft.end_at is None and r.draft.duration_minutes is None


def test_end_time_not_whole_minutes_asks_for_a_duration():
    end = datetime(2026, 12, 15, 18, 30, 30, tzinfo=CAIRO)
    r = run(full_draft(end_at=end))
    assert question(r, "INVALID_DURATION").field == "duration"


def test_far_future_only_warns():
    r = run(full_draft(start_at=datetime(2027, 9, 1, 18, 0, tzinfo=CAIRO)))
    assert r.status == DraftStatus.READY
    assert "DATE_FAR_AHEAD" in codes(r.warnings)


# --- clarification ------------------------------------------------------

def test_nothing_is_invented_when_fields_are_missing():
    r = run(MeetingDraft())
    assert r.status == DraftStatus.NEEDS_CLARIFICATION
    assert {q.field for q in r.questions} == {"target", "date", "meeting_link"}
    assert r.draft.start_at is None and r.draft.meeting_link is None


def test_missing_link_asks_for_it():
    r = run(full_draft(meeting_link=None))
    assert r.status == DraftStatus.NEEDS_CLARIFICATION
    assert [q.field for q in r.questions] == ["meeting_link"]
    assert r.questions[0].code == "MISSING_LINK"


def test_questions_follow_the_request_language():
    r = run(MeetingDraft(language=Language.AR))
    assert any("رابط" in q.question for q in r.questions)


def test_missing_title_only_warns():
    r = run(full_draft(title=None))
    assert r.status == DraftStatus.READY
    assert "TITLE_MISSING" in codes(r.warnings)


def test_context_provides_the_target():
    r = run(full_draft(target=None), context=MeetingTarget(type="task", id="t-9"))
    assert r.status == DraftStatus.READY
    assert r.draft.target.id == "t-9"


def test_context_fills_the_id_of_a_named_target():
    named = MeetingTarget(type="task", reference="Site Survey")
    r = run(full_draft(target=named), context=MeetingTarget(type="task", id="t-9"))
    assert r.draft.target.id == "t-9" and r.draft.target.reference == "Site Survey"


def test_context_of_another_type_asks_the_user():
    r = run(full_draft(), context=MeetingTarget(type="task", id="t-9"))
    assert r.status == DraftStatus.NEEDS_CLARIFICATION
    assert r.questions[0].field == "target"
    assert r.questions[0].code == "TARGET_TYPE_MISMATCH"


# --- link ---------------------------------------------------------------

@pytest.mark.parametrize("url", [
    "https://meet.google.com/abc-defg-hij",
    "https://zoom.us/j/123456789?pwd=abc",
    "http://teams.microsoft.com/l/meetup-join/x",
    "https://meet.example.com:8443/room",
])
def test_valid_links(url):
    assert check_meeting_link(url) == (True, False)


@pytest.mark.parametrize("url", [
    "javascript:alert(1)",
    "data:text/html,<script>",
    "ftp://example.com/file",
    "meet.google.com/abc",
    "https://",
    "https://localhost/room",
    "https://intranet/room",
    "https://127.0.0.1/room",
    "https://192.168.1.5/room",
    "https://user:pass@example.com/room",
    "https://exa mple.com/room",
    "https://example.com:99999/room",
    "https://example.com/\nBcc: x@y.com",
])
def test_invalid_links(url):
    assert check_meeting_link(url)[0] is False


def test_public_ip_link_is_allowed_with_warning():
    r = run(full_draft(meeting_link="https://8.8.8.8/room"))
    assert r.status == DraftStatus.READY
    assert "LINK_IP_HOST" in codes(r.warnings)


def test_invalid_link_becomes_a_question_that_quotes_the_text():
    r = run(full_draft(meeting_link="meet.google.com/abc"))
    assert r.status == DraftStatus.NEEDS_CLARIFICATION
    q = question(r, "INVALID_LINK")
    assert q.field == "meeting_link"
    assert "meet.google.com/abc" in q.question and "https://" in q.question
    assert r.draft.meeting_link is None and r.errors == []


def test_invalid_link_question_is_one_clean_line_and_short():
    r = run(full_draft(meeting_link="javascript:alert(1)\nBcc: x@y.com" + "a" * 300))
    text = question(r, "INVALID_LINK").question
    assert "\n" not in text and len(text) < 300


def test_invalid_link_question_in_arabic():
    r = run(full_draft(meeting_link="not a link", language=Language.AR))
    assert "رابط" in question(r, "INVALID_LINK").question


# --- the user never sees an error ---------------------------------------

BAD_DRAFTS = [
    full_draft(start_at=datetime(2020, 1, 1, tzinfo=CAIRO)),
    full_draft(duration_minutes=1000),
    full_draft(meeting_link="javascript:alert(1)"),
    full_draft(meeting_link="https://localhost/x"),
    full_draft(end_at=datetime(2026, 12, 15, 18, 0, 30, tzinfo=CAIRO)),
    MeetingDraft(),
]


@pytest.mark.parametrize("draft", BAD_DRAFTS)
@pytest.mark.parametrize("lang", [Language.EN, Language.AR])
def test_bad_input_never_produces_an_error_message(draft, lang):
    r = run(draft.model_copy(update={"language": lang}))
    assert r.status == DraftStatus.NEEDS_CLARIFICATION
    assert r.errors == []
    assert r.questions and all(q.question.strip() and q.code for q in r.questions)


# --- text cleaning ------------------------------------------------------

def test_title_cannot_inject_email_headers():
    title = clean_title("Planning\r\nBcc: attacker@evil.com\x00")
    assert "\n" not in title and "\r" not in title and "\x00" not in title


def test_title_removes_bidi_overrides_and_extra_spaces():
    assert clean_title("  A ‮  B  ") == "A B"
    assert clean_title("   ") is None


def test_description_keeps_newlines_only():
    assert clean_description("Line1\r\nLine2\x07") == "Line1\nLine2"


# --- language -----------------------------------------------------------

def test_detect_language():
    assert detect_language("Send a meeting invitation tomorrow at 6 PM") == Language.EN
    assert detect_language("ابعت دعوة اجتماع بكرة الساعة 6") == Language.AR
    assert detect_language("ابعت دعوة https://zoom.us/j/123456789") == Language.AR
    assert detect_language("https://meet.google.com/abc") == Language.EN
    assert detect_language("") == Language.EN


# --- merge and prepare --------------------------------------------------

def test_merge_keeps_previous_values_and_adds_new_ones():
    previous = full_draft(meeting_link=None, language=Language.AR)
    merged = merge_drafts(previous, MeetingDraft(meeting_link=LINK))
    assert merged.meeting_link == LINK
    assert merged.title == "Project Planning"
    assert merged.language == Language.AR  # not reset by the new draft


def test_answering_a_question_completes_the_draft_and_keeps_the_language():
    previous = full_draft(meeting_link=None, language=Language.AR)
    request = MeetingDraftRequest(message=LINK, now=NOW, previous_draft=previous)
    r = prepare_draft(request, MeetingDraft(meeting_link=LINK), settings=SETTINGS)
    assert r.status == DraftStatus.READY
    assert r.draft.language == Language.AR


def test_prepare_uses_request_timezone_context_and_detected_language():
    request = MeetingDraftRequest(
        message="Invite everyone tomorrow at 6 PM", timezone="Asia/Riyadh", now=NOW,
        context=MeetingTarget(type="project", id="p-1"))
    extracted = MeetingDraft(
        start_at=datetime(2026, 12, 15, 18, 0, tzinfo=ZoneInfo("Asia/Riyadh")),
        meeting_link=LINK)
    r = prepare_draft(request, extracted, settings=SETTINGS)
    assert r.status == DraftStatus.READY
    assert r.draft.timezone == "Asia/Riyadh" and r.draft.language == Language.EN
    assert r.draft.target.id == "p-1"


# --- before sending -----------------------------------------------------

def send_request(recipients, draft=None):
    ready = run(draft or full_draft()).draft
    return MeetingSendRequest(
        request_id="req-12345678", draft=ready,
        organizer=Organizer(name="Ahmed", email="ahmed@example.com"),
        recipients=recipients, confirmed=True)


def test_dedupe_is_case_insensitive_and_keeps_the_first():
    kept, dups = dedupe_recipients([
        Recipient(email="sara@example.com", name="Sara"),
        Recipient(email="Sara@Example.com", name="Sara 2"),
        Recipient(email="omar@example.com"),
    ])
    assert [r.name for r in kept] == ["Sara", None]
    assert len(dups) == 1


def test_valid_send_request_passes():
    check = check_send_request(
        send_request([Recipient(email="a@x.com"), Recipient(email="b@x.com")]),
        now=NOW, settings=SETTINGS)
    assert check.ok and len(check.recipients) == 2


def test_duplicates_are_removed_before_counting():
    check = check_send_request(
        send_request([Recipient(email="a@x.com"), Recipient(email="A@x.com")]),
        now=NOW, settings=SETTINGS)
    assert check.ok and len(check.recipients) == 1 and len(check.duplicates) == 1


def test_too_many_recipients_asks_to_reduce_the_list():
    many = [Recipient(email=f"user{i}@x.com") for i in range(60)]
    check = check_send_request(send_request(many), now=NOW, settings=SETTINGS)
    assert not check.ok
    q = question(check, "TOO_MANY_RECIPIENTS")
    assert q.field == "recipients"
    assert "60" in q.question and "50" in q.question and "10" in q.question


def test_limit_is_configurable_and_exactly_the_limit_is_allowed():
    small = MeetingSettings(max_recipients=2)
    two = [Recipient(email=f"user{i}@x.com") for i in range(2)]
    assert check_send_request(send_request(two), now=NOW, settings=small).ok
    three = [Recipient(email=f"user{i}@x.com") for i in range(3)]
    assert not check_send_request(send_request(three), now=NOW, settings=small).ok


def test_meeting_time_passed_between_preview_and_confirm():
    request = send_request([Recipient(email="a@x.com")])
    later = datetime(2026, 12, 15, 18, 30, tzinfo=CAIRO)
    check = check_send_request(request, now=later, settings=SETTINGS)
    assert not check.ok
    assert "DATE_IN_PAST" in codes(check.questions)


def test_incomplete_draft_asks_what_is_missing_at_send():
    request = send_request([Recipient(email="a@x.com")])
    request = request.model_copy(update={"draft": MeetingDraft(timezone="Africa/Cairo")})
    check = check_send_request(request, now=NOW, settings=SETTINGS)
    assert not check.ok
    assert {"MISSING_DATE", "MISSING_LINK", "MISSING_TARGET"} <= set(codes(check.questions))