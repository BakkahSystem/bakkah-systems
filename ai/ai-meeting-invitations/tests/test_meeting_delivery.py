import base64
from datetime import datetime
from zoneinfo import ZoneInfo

import pytest

from app.meetings.config import MeetingSettings
from app.meetings.email_provider import (
    EmailAttachment,
    EmailMessage,
    EmailProviderError,
    EmailSendOutcome,
    ResendEmailProvider,
)
from app.meetings.ics import build_meeting_ics
from app.meetings.recipients import (
    InMemoryRecipientResolver,
    PermissionDeniedError,
    ProjectRecord,
    TargetNotFoundError,
    TaskRecord,
    resolve_project_recipients,
    resolve_task_recipients,
)
from app.meetings.schemas import (
    DeliveryStatus,
    Language,
    MeetingDraft,
    MeetingSendRequest,
    MeetingTarget,
    Organizer,
    Recipient,
    RecipientSource,
    SendStatus,
    TargetType,
)
from app.meetings.sender import MeetingSender, render_invitation_bodies

CAIRO = ZoneInfo("Africa/Cairo")
NOW = datetime(2026, 12, 14, 9, 30, tzinfo=CAIRO)
LINK = "https://meet.google.com/abc-defg-hij"
SETTINGS = MeetingSettings()
ORGANIZER = Organizer(user_id="u-org", name="Ahmed Mohamed", email="ahmed@bakkah.com")


def ready_draft(**overrides) -> MeetingDraft:
    data = dict(
        title="Project Planning",
        description="Discuss Q1 milestones\nReview blockers",
        start_at=datetime(2026, 12, 15, 18, 0, tzinfo=CAIRO),
        end_at=datetime(2026, 12, 15, 19, 0, tzinfo=CAIRO),
        duration_minutes=60,
        timezone="Africa/Cairo",
        meeting_link=LINK,
        target=MeetingTarget(type=TargetType.PROJECT, id="p-1"),
        language=Language.EN,
    )
    data.update(overrides)
    return MeetingDraft(**data)


class FakeEmailProvider:
    def __init__(self, fail_emails: set[str] | None = None):
        self.fail_emails = {e.lower() for e in (fail_emails or set())}
        self.sent: list[EmailMessage] = []

    def send(self, message: EmailMessage) -> EmailSendOutcome:
        self.sent.append(message)
        if message.to_email.lower() in self.fail_emails:
            raise EmailProviderError(f"Rejected {message.to_email}")
        return EmailSendOutcome(provider_message_id=f"re_{len(self.sent)}")


# --- Recipients resolution -----------------------------------------------

def test_task_recipients_combine_assignee_and_team_and_dedupe():
    res = resolve_task_recipients(
        task_id="t-1",
        task_title="Site Survey",
        assignee=Recipient(user_id="u-1", name="Sara", email="sara@example.com"),
        team_members=[
            Recipient(user_id="u-1", name="Sara", email="SARA@example.com"),
            Recipient(user_id="u-2", name="Omar", email="omar@example.com"),
        ],
        settings=SETTINGS,
    )
    assert res.target.type == TargetType.TASK
    assert res.total == 2 and not res.over_limit
    assert [r.email for r in res.recipients] == ["sara@example.com", "omar@example.com"]
    assert res.recipients[0].source == RecipientSource.ASSIGNEE
    assert res.recipients[1].source == RecipientSource.TEAM_MEMBER


def test_project_recipients_flag_over_limit():
    members = [Recipient(email=f"u{i}@example.com") for i in range(4)]
    res = resolve_project_recipients(
        project_id="p-1",
        project_name="Bakkah Core",
        space_members=members,
        settings=MeetingSettings(max_recipients=3),
    )
    assert res.total == 4
    assert res.max_recipients == 3
    assert res.over_limit is True
    assert all(r.source == RecipientSource.SPACE_MEMBER for r in res.recipients)


def test_in_memory_resolver_checks_permissions_and_lookup():
    resolver = InMemoryRecipientResolver(
        tasks=[
            TaskRecord(
                id="t-1",
                title="Site Survey",
                assignee=Recipient(email="sara@example.com"),
                allowed_user_ids={"u-allowed"},
            )
        ],
        projects=[
            ProjectRecord(
                id="p-1",
                name="Bakkah Core",
                space_members=[Recipient(email="omar@example.com")],
            )
        ],
    )
    with pytest.raises(PermissionDeniedError):
        resolver.resolve(MeetingTarget(type=TargetType.TASK, id="t-1"), requester_id="u-other")

    with pytest.raises(TargetNotFoundError):
        resolver.resolve(MeetingTarget(type=TargetType.TASK, reference="Nope"), requester_id="u-allowed")

    ok = resolver.resolve(MeetingTarget(type=TargetType.TASK, reference="site survey"), requester_id="u-allowed")
    assert ok.total == 1 and ok.recipients[0].email == "sara@example.com"


# --- ICS generation ------------------------------------------------------

def test_ics_contains_utc_times_and_single_attendee():
    raw = build_meeting_ics(
        request_id="req-12345678",
        draft=ready_draft(),
        organizer=ORGANIZER,
        recipient=Recipient(name="Sara Ali", email="sara@example.com"),
        sender_email="meetings@bakkah-system.com",
        now=NOW,
    ).decode("utf-8")
    unfolded = raw.replace("\r\n ", "")

    assert "BEGIN:VCALENDAR" in unfolded
    assert "METHOD:REQUEST" in unfolded
    assert "SEQUENCE:0" in unfolded
    assert "DTSTART:20261215T160000Z" in unfolded  # 18:00 Cairo (UTC+2) = 16:00 UTC
    assert "DTEND:20261215T170000Z" in unfolded
    assert 'ORGANIZER;CN="Ahmed Mohamed":mailto:meetings@bakkah-system.com' in unfolded
    assert 'PARTSTAT=NEEDS-ACTION;RSVP=TRUE;CN="Sara Ali":mailto:sara@example.com' in unfolded
    assert unfolded.count("ATTENDEE;") == 1
    assert raw.endswith("\r\n")


def test_ics_falls_back_to_publish_on_self_invite():
    raw = build_meeting_ics(
        request_id="req-self-0001",
        draft=ready_draft(),
        organizer=ORGANIZER,
        recipient=Recipient(name="Ahmed", email=ORGANIZER.email),
        now=NOW,
    ).decode("utf-8")

    assert "METHOD:PUBLISH" in raw
    assert "ATTENDEE;" not in raw


def test_ics_handles_long_arabic_lines_without_utf8_corruption():
    draft = ready_draft(
        title="اجتماع مراجعة خطة العمل التفصيلية للمرحلة الأولى والثانية من المشروع",
        language=Language.AR,
    )
    data = build_meeting_ics(
        request_id="req-arabic-01",
        draft=draft,
        organizer=ORGANIZER,
        recipient=Recipient(email="sara@example.com"),
        now=NOW,
    )
    text = data.decode("utf-8")  # raises UnicodeDecodeError if folding split a char
    for line in text.split("\r\n"):
        assert len(line.encode("utf-8")) <= 75


# --- Email rendering -----------------------------------------------------

def test_arabic_template_is_rtl_and_escapes_html():
    draft = ready_draft(
        title='<script>alert("x")</script> اجتماع',
        description="<b>مهم</b>\nسطر ثاني",
        language=Language.AR,
    )
    html_body, text_body = render_invitation_bodies(
        draft=draft,
        organizer=ORGANIZER,
        recipient=Recipient(email="sara@example.com"),
    )
    assert 'dir="rtl"' in html_body and 'lang="ar"' in html_body
    assert "<script>" not in html_body
    assert "&lt;script&gt;" in html_body
    assert "Bakkah" in html_body
    assert "sara@example.com" in html_body  # fallback when name is None
    assert "انضمام للاجتماع" in html_body
    assert "18:00 - 19:00" in text_body


def test_dynamic_target_names_appear_in_email_and_default_subject():
    draft = ready_draft(
        title=None,
        target=MeetingTarget(type=TargetType.TASK, id="t-1", reference="Subconsultant Listing"),
        targets=[
            MeetingTarget(type=TargetType.TASK, id="t-1", reference="Subconsultant Listing"),
            MeetingTarget(type=TargetType.TASK, id="t-2", reference="SOW per each Subconsultant"),
        ],
        language=Language.AR,
    )
    html_body, text_body = render_invitation_bodies(
        draft=draft,
        organizer=ORGANIZER,
        recipient=Recipient(name="Habiba", email="habiba@example.com"),
    )
    assert "المهام" in html_body
    assert "Subconsultant Listing, SOW per each Subconsultant" in html_body
    assert "اجتماع: Subconsultant Listing, SOW per each Subconsultant" in text_body


# --- Resend provider -----------------------------------------------------

def test_resend_provider_formats_payload_and_base64_attachment():
    captured = []

    def fake_send(payload):
        captured.append(payload)
        return {"id": "re_abc123"}

    provider = ResendEmailProvider(
        from_email="Bakkah <meetings@bakkah.com>",
        send_fn=fake_send,
    )
    outcome = provider.send(
        EmailMessage(
            to_email="sara@example.com",
            subject="Sync",
            html="<p>Hi</p>",
            text="Hi",
            reply_to="ahmed@bakkah.com",
            attachments=[EmailAttachment(filename="invite.ics", content=b"BEGIN:VCALENDAR")],
        )
    )
    assert outcome.provider_message_id == "re_abc123"
    assert len(captured) == 1
    assert captured[0]["from"] == "Bakkah <meetings@bakkah.com>"
    assert captured[0]["to"] == ["sara@example.com"]
    assert captured[0]["reply_to"] == "ahmed@bakkah.com"
    att = captured[0]["attachments"][0]
    assert att["filename"] == "invite.ics"
    assert base64.b64decode(att["content"]) == b"BEGIN:VCALENDAR"


def test_resend_provider_requires_env_vars(monkeypatch):
    monkeypatch.delenv("EMAIL_FROM", raising=False)
    monkeypatch.delenv("RESEND_API_KEY", raising=False)
    with pytest.raises(ValueError):
        ResendEmailProvider()


# --- MeetingSender orchestration -----------------------------------------

def test_sender_sends_individually_and_skips_duplicates():
    provider = FakeEmailProvider()
    sender = MeetingSender(provider, settings=SETTINGS)
    req = MeetingSendRequest(
        request_id="req-send-0001",
        draft=ready_draft(),
        organizer=ORGANIZER,
        recipients=[
            Recipient(name="Sara", email="sara@example.com"),
            Recipient(name="Sara Dup", email="SARA@example.com"),
            Recipient(name="Omar", email="omar@example.com"),
        ],
        confirmed=True,
    )

    res = sender.send(req, now=NOW)

    assert res.status == SendStatus.SENT
    assert (res.sent_count, res.failed_count, res.skipped_count) == (2, 0, 1)
    assert len(provider.sent) == 2
    assert [m.to_email for m in provider.sent] == ["sara@example.com", "omar@example.com"]
    assert all(m.reply_to is None for m in provider.sent)  # off by default
    assert all(m.attachments[0].filename == "invite.ics" for m in provider.sent)


def test_sender_isolates_failures_and_returns_partial():
    provider = FakeEmailProvider(fail_emails={"omar@example.com"})
    sender = MeetingSender(provider, settings=SETTINGS)
    req = MeetingSendRequest(
        request_id="req-send-0002",
        draft=ready_draft(),
        organizer=ORGANIZER,
        recipients=[
            Recipient(name="Sara", email="sara@example.com"),
            Recipient(name="Omar", email="omar@example.com"),
        ],
        confirmed=True,
    )

    res = sender.send(req, now=NOW)

    assert res.status == SendStatus.PARTIAL
    assert (res.sent_count, res.failed_count) == (1, 1)
    assert res.results[0].status == DeliveryStatus.SENT
    assert res.results[1].status == DeliveryStatus.FAILED
    assert "Rejected" in (res.results[1].error or "")


def test_sender_enforces_idempotency_per_request_id():
    provider = FakeEmailProvider()
    sender = MeetingSender(provider, settings=SETTINGS)
    req = MeetingSendRequest(
        request_id="req-idem-0001",
        draft=ready_draft(),
        organizer=ORGANIZER,
        recipients=[Recipient(email="sara@example.com")],
        confirmed=True,
    )

    first = sender.send(req, now=NOW)
    second = sender.send(req, now=NOW)

    assert first == second
    assert len(provider.sent) == 1  # sent only once!


def test_sender_rejects_expired_meeting_without_sending_anything():
    provider = FakeEmailProvider()
    sender = MeetingSender(provider, settings=SETTINGS)
    req = MeetingSendRequest(
        request_id="req-past-0001",
        draft=ready_draft(),
        organizer=ORGANIZER,
        recipients=[Recipient(email="sara@example.com")],
        confirmed=True,
    )

    later = datetime(2026, 12, 15, 18, 30, tzinfo=CAIRO)
    res = sender.send(req, now=later)

    assert res.status == SendStatus.REJECTED
    assert res.questions[0].code == "DATE_IN_PAST"
    assert len(provider.sent) == 0


def test_sender_sets_reply_to_when_enabled():
    provider = FakeEmailProvider()
    sender = MeetingSender(provider, settings=SETTINGS, reply_to_organizer=True)
    req = MeetingSendRequest(
        request_id="req-reply-001",
        draft=ready_draft(),
        organizer=ORGANIZER,
        recipients=[Recipient(email="sara@example.com")],
        confirmed=True,
    )

    sender.send(req, now=NOW)
    assert provider.sent[0].reply_to == "ahmed@bakkah.com"