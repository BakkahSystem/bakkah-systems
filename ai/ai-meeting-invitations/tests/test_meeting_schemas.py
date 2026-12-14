import json
from datetime import datetime, timezone
from pathlib import Path

import pytest
from pydantic import ValidationError

from app.meetings.config import get_meeting_settings
from app.meetings.schemas import (
    ClarificationQuestion,
    DeliveryStatus,
    DraftStatus,
    Issue,
    MeetingDraft,
    MeetingDraftRequest,
    MeetingDraftResponse,
    MeetingSendRequest,
    MeetingSendResponse,
    MeetingTarget,
    Organizer,
    Recipient,
    RecipientResult,
    RecipientsResult,
    SendStatus,
    build_send_response,
)

SAMPLES = json.loads(
    (Path(__file__).parent.parent / "samples" / "meetings" / "meeting_samples.json")
    .read_text(encoding="utf-8")
)

MODEL_BY_PREFIX = {
    "draft_request": MeetingDraftRequest,
    "draft_response": MeetingDraftResponse,
    "recipients_result": RecipientsResult,
    "send_request": MeetingSendRequest,
    "send_response": MeetingSendResponse,
}


@pytest.mark.parametrize("name", sorted(SAMPLES))
def test_every_sample_validates(name):
    model = next(m for p, m in MODEL_BY_PREFIX.items() if name.startswith(p))
    model.model_validate(SAMPLES[name])


def aware(hour=18):
    return datetime(2026, 12, 15, hour, 0, tzinfo=timezone.utc)


def test_naive_datetime_rejected():
    with pytest.raises(ValidationError):
        MeetingDraft(start_at=datetime(2026, 12, 15, 18, 0))


def test_end_must_be_after_start():
    with pytest.raises(ValidationError):
        MeetingDraft(start_at=aware(18), end_at=aware(17))


def test_unknown_timezone_rejected():
    with pytest.raises(ValidationError):
        MeetingDraft(timezone="Mars/Olympus")
    with pytest.raises(ValidationError):
        MeetingDraftRequest(message="hi", timezone="Mars/Olympus")


def test_target_needs_id_or_reference():
    with pytest.raises(ValidationError):
        MeetingTarget(type="task")
    assert MeetingTarget(type="task", reference="X").id is None


def test_request_message_not_blank():
    with pytest.raises(ValidationError):
        MeetingDraftRequest(message="   ")


def test_ready_requires_all_essentials():
    with pytest.raises(ValidationError):
        MeetingDraftResponse(status="ready", draft=MeetingDraft(start_at=aware()))


def test_needs_clarification_requires_question():
    with pytest.raises(ValidationError):
        MeetingDraftResponse(status="needs_clarification")
    ok = MeetingDraftResponse(
        status=DraftStatus.NEEDS_CLARIFICATION,
        questions=[ClarificationQuestion(field="time", question="AM or PM?")],
    )
    assert ok.questions[0].field == "time"


def test_invalid_requires_error():
    with pytest.raises(ValidationError):
        MeetingDraftResponse(status="invalid")
    MeetingDraftResponse(status="invalid", errors=[Issue(code="DATE_IN_PAST", message="x")])


def test_email_is_normalized_and_validated():
    assert Recipient(email="  Sara@Example.COM ").email == "sara@example.com"
    for bad in ("not-an-email", "a@b", "a b@c.com", "<x>@y.com"):
        with pytest.raises(ValidationError):
            Recipient(email=bad)


def test_send_requires_explicit_confirmation():
    base = dict(
        request_id="req-12345678",
        draft=MeetingDraft(),
        organizer=Organizer(name="Ahmed", email="a@b.com"),
        recipients=[Recipient(email="x@y.com")],
    )
    with pytest.raises(ValidationError):
        MeetingSendRequest(**base)  # confirmed missing
    with pytest.raises(ValidationError):
        MeetingSendRequest(**base, confirmed=False)
    MeetingSendRequest(**base, confirmed=True)


def test_send_requires_recipients_and_valid_request_id():
    kwargs = dict(
        draft=MeetingDraft(),
        organizer=Organizer(name="Ahmed", email="a@b.com"),
        confirmed=True,
    )
    with pytest.raises(ValidationError):
        MeetingSendRequest(request_id="req-12345678", recipients=[], **kwargs)
    with pytest.raises(ValidationError):
        MeetingSendRequest(request_id="short", recipients=[Recipient(email="x@y.com")], **kwargs)


def test_send_response_status_rules():
    sent = RecipientResult(email="a@b.com", status=DeliveryStatus.SENT)
    failed = RecipientResult(email="c@d.com", status=DeliveryStatus.FAILED, error="x")
    skipped = RecipientResult(email="e@f.com", status=DeliveryStatus.SKIPPED)

    assert build_send_response("rid-12345678", [sent, skipped]).status == SendStatus.SENT
    partial = build_send_response("rid-12345678", [sent, failed])
    assert (partial.status, partial.sent_count, partial.failed_count) == (SendStatus.PARTIAL, 1, 1)
    assert build_send_response("rid-12345678", [failed]).status == SendStatus.FAILED
    rejected = build_send_response(
        "rid-12345678", [],
        questions=[ClarificationQuestion(field="recipients", question="Remove 10?", code="TOO_MANY_RECIPIENTS")])
    assert rejected.status == SendStatus.REJECTED
    assert rejected.questions[0].code == "TOO_MANY_RECIPIENTS"


def test_settings_defaults_and_env(monkeypatch):
    for k in ("MEETING_DEFAULT_TIMEZONE", "MEETING_DEFAULT_DURATION_MINUTES",
              "MEETING_MAX_DURATION_MINUTES", "MEETING_MAX_RECIPIENTS"):
        monkeypatch.delenv(k, raising=False)
    s = get_meeting_settings()
    assert (s.default_timezone, s.default_duration_minutes, s.max_recipients) == ("Africa/Cairo", 60, 50)

    monkeypatch.setenv("MEETING_MAX_RECIPIENTS", "20")
    assert get_meeting_settings().max_recipients == 20
    monkeypatch.setenv("MEETING_MAX_RECIPIENTS", "abc")
    with pytest.raises(ValueError):
        get_meeting_settings()
    monkeypatch.setenv("MEETING_MAX_RECIPIENTS", "50")
    monkeypatch.setenv("MEETING_DEFAULT_TIMEZONE", "Mars/Olympus")
    with pytest.raises(ValueError):
        get_meeting_settings()