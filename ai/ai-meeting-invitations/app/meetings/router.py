"""
FastAPI router for the Meeting & Email Invitation service (Step 5).

Endpoints (all protected by X-API-Key):
  POST /api/v1/meetings/draft  -> understand + validate natural-language request
  POST /api/v1/meetings/send   -> send confirmed invitations via Resend

Designed to be mounted directly into Bakkah's Main AI Agent FastAPI app later.
"""
from __future__ import annotations

import hmac
import os
from functools import lru_cache

from fastapi import APIRouter, Depends, Header, HTTPException, status

from app.meetings.agent import MeetingAgentError, MeetingDraftAgent, OpenAIExtractor
from app.meetings.email_provider import ResendEmailProvider
from app.meetings.schemas import (
    MeetingDraftRequest,
    MeetingDraftResponse,
    MeetingSendRequest,
    MeetingSendResponse,
)
from app.meetings.sender import MeetingSender


def _configured_api_key() -> str:
    return (
        os.getenv("MEETING_API_KEY", "").strip()
        or os.getenv("AI_SERVICE_API_KEY", "").strip()
    )


def verify_api_key(
    x_api_key: str | None = Header(default=None, alias="X-API-Key"),
) -> None:
    """Only the Bakkah Backend may call these endpoints (fail closed if unset)."""
    expected = _configured_api_key()
    if not expected:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Service API key is not configured.",
        )
    if not x_api_key or not hmac.compare_digest(x_api_key, expected):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing API key.",
        )


@lru_cache(maxsize=1)
def get_draft_agent() -> MeetingDraftAgent:
    return MeetingDraftAgent(OpenAIExtractor())


@lru_cache(maxsize=1)
def get_meeting_sender() -> MeetingSender:
    """Cached singleton so the in-memory idempotency store persists across requests."""
    return MeetingSender(ResendEmailProvider())


router = APIRouter(
    prefix="/api/v1/meetings",
    tags=["meetings"],
    dependencies=[Depends(verify_api_key)],
)


@router.post("/draft", response_model=MeetingDraftResponse)
def create_meeting_draft(
    request: MeetingDraftRequest,
    agent: MeetingDraftAgent = Depends(get_draft_agent),
) -> MeetingDraftResponse:
    try:
        return agent.draft(request)
    except MeetingAgentError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AI provider could not extract meeting details. Please try again.",
        ) from exc


@router.post("/send", response_model=MeetingSendResponse)
def send_meeting_invitations(
    request: MeetingSendRequest,
    sender: MeetingSender = Depends(get_meeting_sender),
) -> MeetingSendResponse:
    return sender.send(request)