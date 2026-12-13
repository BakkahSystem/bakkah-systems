from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.database import supabase
from app.modules.pmp.services.ai_health_context import verify_project_access
from app.modules.pmp.services.ai_health_service import AiHealthService

router = APIRouter(prefix="/projects/{project_id}/ai-health", tags=["AI Health"])
security = HTTPBearer(auto_error=False)


def _get_current_user_id(credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)) -> str:
    if not credentials or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing bearer token")
    res = supabase.auth.get_user(credentials.credentials)
    user = getattr(res, "user", None)
    if not user or not getattr(user, "id", None):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")
    return str(user.id)


@router.get("/dashboard")
async def get_ai_health_dashboard(
    project_id: str,
    scope: str = Query(default="project"),
    team_id: Optional[str] = Query(default=None),
    member_id: Optional[str] = Query(default=None),
    force_refresh: bool = Query(default=False),
    user_id: str = Depends(_get_current_user_id),
):
    verify_project_access(project_id=project_id, user_id=user_id)
    return await AiHealthService.get_dashboard(
        project_id=project_id,
        user_id=user_id,
        scope=scope,
        team_id=team_id,
        member_id=member_id,
        force_refresh=force_refresh,
    )