from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field


class ProjectChatRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    message: str = Field(min_length=1, max_length=2000)
    conversation_id: Optional[str] = Field(default=None, max_length=64)
    timezone: Optional[str] = Field(default="Africa/Cairo", max_length=64)
    previous_meeting_draft: Optional[Dict[str, Any]] = None


class ChatToolCitation(BaseModel):
    tool: str
    label: str
    summary: Optional[str] = None


class ChatUsageMetrics(BaseModel):
    input_tokens: int = 0
    output_tokens: int = 0
    total_tokens: int = 0


class ProjectChatMessageDTO(BaseModel):
    id: str
    role: Literal["user", "assistant"]
    content: str
    tools_used: List[ChatToolCitation] = Field(default_factory=list)
    created_at: str


class ProjectChatResponse(BaseModel):
    conversation_id: str
    project_id: str
    role: Literal["owner", "admin", "member"]
    can_view_budget: bool
    reply: str
    tools_used: List[ChatToolCitation] = Field(default_factory=list)
    usage: ChatUsageMetrics = Field(default_factory=ChatUsageMetrics)
    meeting_draft: Optional[Dict[str, Any]] = None
    tasks_mutated: bool = False
    storage: Literal["supabase", "memory"] = "memory"


class ProjectChatHistoryResponse(BaseModel):
    conversation_id: str
    project_id: str
    messages: List[ProjectChatMessageDTO] = Field(default_factory=list)
    storage: Literal["supabase", "memory"] = "memory"
