from typing import List

from fastapi import APIRouter, Depends

from app.api.dependencies import get_current_user
from app.modules.pmp.schemas.learned_lessons import (
    LearnedLessonCreate,
    LearnedLessonResponse,
    LearnedLessonUpdate,
)
from app.modules.pmp.services.learned_lessons_service import LearnedLessonsService

router = APIRouter(prefix="/projects/{project_id}/learned-lessons", tags=["Learned Lessons"])


@router.get("", response_model=List[LearnedLessonResponse])
async def get_learned_lessons(
    project_id: str,
    current_user=Depends(get_current_user),
):
    return LearnedLessonsService.list_lessons(project_id)


@router.post("", response_model=LearnedLessonResponse)
async def add_learned_lesson(
    project_id: str,
    payload: LearnedLessonCreate,
    current_user=Depends(get_current_user),
):
    return LearnedLessonsService.create_lesson(
        project_id=project_id,
        user_id=str(current_user.id),
        content=payload.content,
        color=payload.color,
    )


@router.patch("/{note_id}", response_model=LearnedLessonResponse)
async def update_learned_lesson(
    project_id: str,
    note_id: str,
    payload: LearnedLessonUpdate,
    current_user=Depends(get_current_user),
):
    return LearnedLessonsService.update_lesson(
        project_id=project_id,
        note_id=note_id,
        content=payload.content,
        color=payload.color,
    )


@router.delete("/{note_id}")
async def delete_learned_lesson(
    project_id: str,
    note_id: str,
    current_user=Depends(get_current_user),
):
    LearnedLessonsService.delete_lesson(project_id, note_id)
    return {"message": "Learned lesson deleted successfully"}
