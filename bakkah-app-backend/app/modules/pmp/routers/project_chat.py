from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status

from app.api.dependencies import get_current_user
from app.modules.pmp.schemas.project_chat import (
    ProjectChatHistoryResponse,
    ProjectChatRequest,
    ProjectChatResponse,
)
from app.modules.pmp.services.attachment_service import AttachmentService
from app.modules.pmp.services.project_chat_service import ProjectChatService
from app.modules.pmp.services.project_chat_tools import (
    _fetch_project_tasks,
    _match_task_by_ref,
    clear_project_tool_cache,
    resolve_project_role,
)

router = APIRouter(prefix="/projects/{project_id}/chat", tags=["Project Copilot"])


def _extract_user_id(current_user: object) -> str:
    if isinstance(current_user, dict):
        return str(current_user.get("id") or current_user.get("user_id") or "")
    return str(getattr(current_user, "id", "") or getattr(current_user, "user_id", "") or "")


@router.post("", response_model=ProjectChatResponse)
async def send_project_chat_message(
    project_id: str,
    payload: ProjectChatRequest,
    current_user=Depends(get_current_user),
) -> ProjectChatResponse:
    user_id = _extract_user_id(current_user)
    return await ProjectChatService.chat(
        project_id=project_id,
        user_id=user_id,
        payload=payload,
    )


@router.post("/attachments")
async def upload_task_attachment_from_chat(
    project_id: str,
    file: UploadFile = File(...),
    task_id: Optional[str] = Form(default=None),
    task_title: Optional[str] = Form(default=None),
    current_user=Depends(get_current_user),
):
    """Upload a file attachment directly to a task or subtask from Project Copilot."""
    user_id = _extract_user_id(current_user)
    resolve_project_role(project_id, user_id)

    all_tasks = _fetch_project_tasks(project_id)
    target, err = _match_task_by_ref(all_tasks, task_id=task_id, task_title=task_title)
    if err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=err.get("message") or "Please specify which task or subtask to attach the file to.",
        )

    target_id = str(target["id"])  # type: ignore[index]
    target_title = str(target.get("title") or "")  # type: ignore[index]
    attachment = await AttachmentService.upload_attachment(target_id, user_id, file)
    clear_project_tool_cache(project_id)
    return {
        "uploaded": True,
        "task_id": target_id,
        "task_title": target_title,
        "attachment": attachment,
    }


@router.get("/{conversation_id}", response_model=ProjectChatHistoryResponse)
async def get_project_chat_history(
    project_id: str,
    conversation_id: str,
    current_user=Depends(get_current_user),
) -> ProjectChatHistoryResponse:
    user_id = _extract_user_id(current_user)
    return ProjectChatService.get_history(
        project_id=project_id,
        user_id=user_id,
        conversation_id=conversation_id,
    )
