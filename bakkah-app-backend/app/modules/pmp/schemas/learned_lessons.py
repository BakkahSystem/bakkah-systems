from __future__ import annotations

from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, Field

NoteColor = Literal["amber", "sky", "emerald", "rose", "violet"]


class LearnedLessonCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    content: str = Field(min_length=1, max_length=2000)
    color: NoteColor = "amber"


class LearnedLessonUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    content: Optional[str] = Field(default=None, min_length=1, max_length=2000)
    color: Optional[NoteColor] = None


class LearnedLessonResponse(BaseModel):
    id: str
    project_id: str
    user_id: str
    content: str
    color: str = "amber"
    created_at: str
    updated_at: str
