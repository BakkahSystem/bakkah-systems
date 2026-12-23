from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field


class MeetingTargetType(str, Enum):
    TASK = "task"
    PROJECT = "project"


class MeetingTargetPayload(BaseModel):
    model_config = ConfigDict(extra="ignore")

    type: MeetingTargetType
    id: Optional[str] = None
    reference: Optional[str] = None


class MeetingContextPayload(BaseModel):
    model_config = ConfigDict(extra="ignore")

    type: MeetingTargetType
    id: Optional[str] = None
    reference: Optional[str] = None


class MeetingDraftActionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    message: str = Field(min_length=1, max_length=2000)
    timezone: Optional[str] = None
    context: Optional[MeetingContextPayload] = None
    previous_draft: Optional[Dict[str, Any]] = None


class MeetingRecipientDTO(BaseModel):
    user_id: Optional[str] = None
    name: Optional[str] = None
    email: str
    source: Optional[str] = None


class MeetingResolvedTargetDTO(BaseModel):
    type: MeetingTargetType
    id: str
    name: Optional[str] = None


class MeetingRecipientsResultDTO(BaseModel):
    target: MeetingResolvedTargetDTO
    recipients: List[MeetingRecipientDTO] = Field(default_factory=list)
    total: int = 0
    max_recipients: int = 50
    over_limit: bool = False


class MeetingDraftActionResponse(BaseModel):
    contract_version: str = "1.0"
    status: Literal["ready", "needs_clarification", "invalid"]
    draft: Dict[str, Any] = Field(default_factory=dict)
    questions: List[Dict[str, Any]] = Field(default_factory=list)
    errors: List[Dict[str, Any]] = Field(default_factory=list)
    warnings: List[Dict[str, Any]] = Field(default_factory=list)
    recipients_preview: List[MeetingRecipientsResultDTO] = Field(default_factory=list)
    recipients: List[MeetingRecipientDTO] = Field(default_factory=list)
    over_limit: bool = False
    max_recipients: int = 50


class MeetingSendActionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    request_id: str = Field(min_length=8, max_length=64, pattern=r"^[A-Za-z0-9_-]{8,64}$")
    draft: Dict[str, Any]
    recipients: List[MeetingRecipientDTO] = Field(min_length=1)
    confirmed: Literal[True]


class MeetingSendActionResponse(BaseModel):
    contract_version: str = "1.0"
    request_id: str
    status: str
    total_recipients: int = 0
    sent_count: int = 0
    failed_count: int = 0
    skipped_count: int = 0
    results: List[Dict[str, Any]] = Field(default_factory=list)
    questions: List[Dict[str, Any]] = Field(default_factory=list)
    errors: List[Dict[str, Any]] = Field(default_factory=list)