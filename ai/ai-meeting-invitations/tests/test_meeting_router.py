from datetime import datetime
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.meetings.agent import LLMExtraction, MeetingAgentError, MeetingDraftAgent
from app.meetings.config import MeetingSettings
from app.meetings.email_provider import EmailMessage, EmailSendOutcome
from app.meetings.router import get_draft_agent, get_meeting_sender
from app.meetings.sender import MeetingSender

CAIRO = ZoneInfo("Africa/Cairo")
NOW = datetime(2026, 12, 14, 9, 30, tzinfo=CAIRO)
LINK = "https://meet.google.com/abc-defg-hij"
API_KEY = "test-bakkah-secret-key"
HEADERS = {"X-API-Key": API_KEY}
SETTINGS = MeetingSettings()


class FakeExtractor:
    def __init__(self, result: LLMExtraction | Exception):
        self.result = result

    def extract(self, *, system_prompt: str, user_prompt: str) -> LLMExtraction:
        if isinstance(self.result, Exception):
            raise self.result
        return self.result


class FakeEmailProvider:
    def __init__(self):
        self.sent: list[EmailMessage] = []

    def send(self, message: EmailMessage) -> EmailSendOutcome:
        self.sent.append(message)
        return EmailSendOutcome(provider_message_id=f"re_{len(self.sent)}")


@pytest.fixture
def api_client(monkeypatch):
    monkeypatch.setenv("MEETING_API_KEY", API_KEY)
    monkeypatch.delenv("AI_SERVICE_API_KEY", raising=False)

    fake_provider = FakeEmailProvider()
    sender = MeetingSender(fake_provider, settings=SETTINGS)
    default_agent = MeetingDraftAgent(
        FakeExtractor(
            LLMExtraction(
                title="Site Survey Sync",
                start_at="2026-12-15T18:00:00+02:00",
                meeting_link=LINK,
                target_type="task",
                target_reference="Site Survey",
            )
        ),
        settings=SETTINGS,
    )

    app.dependency_overrides[get_draft_agent] = lambda: default_agent
    app.dependency_overrides[get_meeting_sender] = lambda: sender

    try:
        yield TestClient(app), fake_provider
    finally:
        app.dependency_overrides.clear()


def _send_payload(**overrides):
    payload = {
        "request_id": "req-router-0001",
        "draft": {
            "title": "Project Planning",
            "description": "Review roadmap",
            "start_at": "2026-12-20T18:00:00+02:00",
            "end_at": "2026-12-20T19:00:00+02:00",
            "duration_minutes": 60,
            "timezone": "Africa/Cairo",
            "meeting_link": LINK,
            "target": {"type": "project", "id": "p-1"},
            "language": "en",
        },
        "organizer": {
            "user_id": "u-org",
            "name": "Ahmed Mohamed",
            "email": "ahmed@bakkah.com",
        },
        "recipients": [
            {"user_id": "u-1", "name": "Sara Ali", "email": "sara@example.com"},
            {"user_id": "u-2", "name": "Omar Hassan", "email": "omar@example.com"},
        ],
        "confirmed": True,
    }
    payload.update(overrides)
    return payload


# --- Health & Auth -------------------------------------------------------

def test_health_endpoint_is_public(api_client):
    client, _ = api_client
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_missing_or_wrong_api_key_returns_401(api_client):
    client, _ = api_client
    body = {"message": "Meeting tomorrow at 6 PM", "now": NOW.isoformat()}

    assert client.post("/api/v1/meetings/draft", json=body).status_code == 401
    assert (
        client.post(
            "/api/v1/meetings/draft",
            json=body,
            headers={"X-API-Key": "wrong-key"},
        ).status_code
        == 401
    )


def test_unconfigured_api_key_fails_closed(monkeypatch):
    monkeypatch.delenv("MEETING_API_KEY", raising=False)
    monkeypatch.delenv("AI_SERVICE_API_KEY", raising=False)
    client = TestClient(app)

    res = client.post(
        "/api/v1/meetings/draft",
        json={"message": "Meeting tomorrow"},
        headers=HEADERS,
    )
    assert res.status_code == 500


# --- POST /api/v1/meetings/draft ----------------------------------------

def test_draft_endpoint_returns_ready_response(api_client):
    client, _ = api_client
    res = client.post(
        "/api/v1/meetings/draft",
        headers=HEADERS,
        json={
            "message": f"Invite task Site Survey tomorrow at 6 PM {LINK}",
            "timezone": "Africa/Cairo",
            "now": NOW.isoformat(),
        },
    )

    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ready"
    assert data["draft"]["title"] == "Site Survey Sync"
    assert data["draft"]["target"]["reference"] == "Site Survey"


def test_draft_endpoint_maps_llm_failure_to_502(api_client):
    client, _ = api_client
    failing_agent = MeetingDraftAgent(
        FakeExtractor(MeetingAgentError("upstream timeout")),
        settings=SETTINGS,
    )
    app.dependency_overrides[get_draft_agent] = lambda: failing_agent

    res = client.post(
        "/api/v1/meetings/draft",
        headers=HEADERS,
        json={"message": "Meeting tomorrow at 6 PM", "now": NOW.isoformat()},
    )

    assert res.status_code == 502
    assert "upstream timeout" not in res.text  # never leak internal error details


# --- POST /api/v1/meetings/send -----------------------------------------

def test_send_endpoint_requires_explicit_confirmation(api_client):
    client, provider = api_client

    res_false = client.post(
        "/api/v1/meetings/send",
        headers=HEADERS,
        json=_send_payload(confirmed=False),
    )
    assert res_false.status_code == 422

    payload_no_confirm = _send_payload()
    payload_no_confirm.pop("confirmed")
    res_missing = client.post(
        "/api/v1/meetings/send",
        headers=HEADERS,
        json=payload_no_confirm,
    )
    assert res_missing.status_code == 422
    assert len(provider.sent) == 0


def test_send_endpoint_sends_and_enforces_idempotency(api_client):
    client, provider = api_client
    payload = _send_payload(request_id="req-idem-http-01")

    first = client.post("/api/v1/meetings/send", headers=HEADERS, json=payload)
    second = client.post("/api/v1/meetings/send", headers=HEADERS, json=payload)

    assert first.status_code == 200
    assert first.json()["status"] == "sent"
    assert first.json()["sent_count"] == 2
    assert second.status_code == 200
    assert second.json() == first.json()
    assert len(provider.sent) == 2  # only sent once for both recipients


def test_send_endpoint_rejects_past_meeting_cleanly(api_client):
    client, provider = api_client
    payload = _send_payload(request_id="req-past-http-01")
    payload["draft"]["start_at"] = "2020-01-01T18:00:00+02:00"
    payload["draft"]["end_at"] = "2020-01-01T19:00:00+02:00"

    res = client.post("/api/v1/meetings/send", headers=HEADERS, json=payload)

    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "rejected"
    assert data["questions"][0]["code"] == "DATE_IN_PAST"
    assert len(provider.sent) == 0