from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.dependencies import get_current_user
from app.modules.pmp.schemas.meetings import (
    MeetingDraftActionRequest,
    MeetingDraftActionResponse,
    MeetingSendActionRequest,
    MeetingSendActionResponse,
)
from app.modules.pmp.services.meeting_service import MeetingService

router = APIRouter(prefix="/pmp/meetings", tags=["PMP Meetings"])


def _extract_user_id(current_user: object) -> str:
    if isinstance(current_user, dict):
        return str(current_user.get("id") or current_user.get("user_id") or "")
    return str(getattr(current_user, "id", "") or getattr(current_user, "user_id", "") or "")


@router.post("/draft", response_model=MeetingDraftActionResponse)
async def create_meeting_draft(
    payload: MeetingDraftActionRequest,
    current_user=Depends(get_current_user),
) -> MeetingDraftActionResponse:
    user_id = _extract_user_id(current_user)
    return await MeetingService.create_draft_preview(payload, user_id=user_id)


@router.post("/send", response_model=MeetingSendActionResponse)
async def send_meeting_invitations(
    payload: MeetingSendActionRequest,
    current_user=Depends(get_current_user),
) -> MeetingSendActionResponse:
    user_id = _extract_user_id(current_user)
    return await MeetingService.send_confirmed_meeting(payload, user_id=user_id)