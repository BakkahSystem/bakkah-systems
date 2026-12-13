from typing import Literal, Optional

from fastapi import APIRouter, Depends, Query
from app.api.dependencies import get_current_user
from app.modules.pmp.schemas.ai_health import (
    AiChatRequest,
    AiChatResponse,
    AiHealthInputPayload,
)
from app.modules.pmp.services.ai_health_service import AiHealthService

router = APIRouter(prefix="/projects/{project_id}/ai-health", tags=["PMP AI Health"])


@router.get("/input", response_model=AiHealthInputPayload)
async def get_ai_health_input(
    project_id: str,
    activities_limit: int = Query(default=25, ge=1, le=100),
    comments_limit: int = Query(default=25, ge=1, le=100),
    current_user=Depends(get_current_user),
):
    return AiHealthService.build_project_ai_input(
        project_id=project_id,
        user_id=str(current_user.id),
        activities_limit=activities_limit,
        comments_limit=comments_limit,
    )


@router.get("/dashboard")
async def get_ai_health_dashboard(
    project_id: str,
    scope: Literal["project", "team", "member"] = Query(default="project"),
    team_id: Optional[str] = Query(default=None),
    member_id: Optional[str] = Query(default=None),
    force_refresh: bool = Query(default=False),
    current_user=Depends(get_current_user),
):
    return await AiHealthService.get_dashboard(
        project_id=project_id,
        user_id=str(current_user.id),
        scope=scope,
        team_id=team_id,
        member_id=member_id,
        force_refresh=force_refresh,
    )


@router.post("/chat", response_model=AiChatResponse)
async def chat_with_project_ai(
    project_id: str,
    payload: AiChatRequest,
    current_user=Depends(get_current_user),
):
    return await AiHealthService.chat_with_project(
        project_id=project_id,
        user_id=str(current_user.id),
        message=payload.message,
        model=payload.model,
        scope=payload.scope,
        target_id=payload.target_id,
        year=payload.year,
        excel_rows=payload.excel_rows,
    )