"""
Meeting & Email Invitation contract (version 1.0).

The AI service only UNDERSTANDS the request and VALIDATES the draft.
The Backend authenticates the user, checks permissions and resolves the
recipients. Emails are sent only by POST /meetings/send after the user has
explicitly confirmed the preview.
"""
import re
from datetime import datetime
from enum import Enum
from typing import Literal, Optional
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

CONTRACT_VERSION = "1.0"

_EMAIL_RE = re.compile(r"^[^@\s<>\",;]+@[^@\s<>\",;]+\.[^@\s<>\",;]+$")
_REQUEST_ID_RE = re.compile(r"^[A-Za-z0-9_-]{8,64}$")
_ISO_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_TIME_24H_RE = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")


# --------------------------------------------------------------------------
# Enums
# --------------------------------------------------------------------------

class TargetType(str, Enum):
    TASK = "task"
    PROJECT = "project"


class Language(str, Enum):
    AR = "ar"
    EN = "en"


class DraftStatus(str, Enum):
    READY = "ready"                              # valid: can be previewed
    NEEDS_CLARIFICATION = "needs_clarification"  # ask the user (see questions)
    INVALID = "invalid"                          # reserved: not used for user mistakes


class RecipientSource(str, Enum):
    ASSIGNEE = "assignee"
    TEAM_MEMBER = "team_member"
    SPACE_MEMBER = "space_member"


class DeliveryStatus(str, Enum):
    SENT = "sent"
    FAILED = "failed"
    SKIPPED = "skipped"   # e.g. duplicate email


class SendStatus(str, Enum):
    SENT = "sent"          # every recipient succeeded
    PARTIAL = "partial"    # some failed
    FAILED = "failed"      # every attempt failed
    REJECTED = "rejected"  # request invalid: nothing was sent


# --------------------------------------------------------------------------
# Shared pieces
# --------------------------------------------------------------------------

class Issue(BaseModel):
    """A validation error or warning (stable code + readable message)."""

    model_config = ConfigDict(extra="forbid")

    code: str
    message: str
    field: Optional[str] = None


class ClarificationQuestion(BaseModel):
    """
    Something is missing or needs fixing: the assistant asks the user in a
    friendly sentence (user's language). Nothing is ever shown as an "error".
    """

    model_config = ConfigDict(extra="forbid")

    field: str  # date | meeting_link | target | duration | recipients
    question: str  # ready to show to the user
    code: Optional[str] = None  # stable code for logs/UI, e.g. DATE_IN_PAST


class MeetingTarget(BaseModel):
    """The Task or Project the invitation is about."""

    model_config = ConfigDict(extra="forbid")

    type: TargetType
    id: Optional[str] = None         # known id (e.g. from the open page)
    reference: Optional[str] = None  # name as the user wrote it ("task X")

    @model_validator(mode="after")
    def _needs_id_or_reference(self):
        if not (self.id or self.reference):
            raise ValueError("target needs an id or a reference")
        return self


class PendingDetails(BaseModel):
    """
    Partial details remembered across multi-turn clarifications until complete.
    Always None on a ready draft; Frontend/Backend just pass `draft` back as
    `previous_draft` verbatim.
    """

    model_config = ConfigDict(extra="forbid")

    date: Optional[str] = None       # YYYY-MM-DD (known date waiting for time)
    time: Optional[str] = None       # HH:MM 24h (known time waiting for date)
    time_hint: Optional[str] = Field(default=None, max_length=50)  # e.g. "6" (waiting for AM/PM)
    target_type: Optional[TargetType] = None                       # known type waiting for name
    target_references: list[str] = Field(default_factory=list)     # known name(s) waiting for type

    @field_validator("date")
    @classmethod
    def _valid_date(cls, value):
        if value is None:
            return None
        value = value.strip()
        if not value:
            return None
        if not _ISO_DATE_RE.match(value):
            raise ValueError(f"pending.date must be YYYY-MM-DD, got {value!r}")
        return value

    @field_validator("time")
    @classmethod
    def _valid_time(cls, value):
        if value is None:
            return None
        value = value.strip()
        if not value:
            return None
        if not _TIME_24H_RE.match(value):
            raise ValueError(f"pending.time must be HH:MM (24h), got {value!r}")
        return value

    @field_validator("time_hint")
    @classmethod
    def _strip_hint(cls, value):
        if value is None:
            return None
        value = value.strip()
        return value or None

    def is_empty(self) -> bool:
        return not any((
            self.date,
            self.time,
            self.time_hint,
            self.target_type,
            self.target_references,
        ))


# --------------------------------------------------------------------------
# POST /api/v1/meetings/draft
# --------------------------------------------------------------------------

class MeetingDraft(BaseModel):
    """Normalized meeting details (what the user sees in the preview)."""

    model_config = ConfigDict(extra="forbid")

    title: Optional[str] = Field(default=None, max_length=200)
    description: Optional[str] = Field(default=None, max_length=2000)
    start_at: Optional[datetime] = None  # timezone-aware, in `timezone`
    end_at: Optional[datetime] = None    # timezone-aware
    duration_minutes: Optional[int] = Field(default=None, ge=1, le=1440)
    timezone: Optional[str] = None       # IANA name, e.g. Africa/Cairo
    meeting_link: Optional[str] = Field(default=None, max_length=2000)
    target: Optional[MeetingTarget] = None
    targets: list[MeetingTarget] = Field(default_factory=list)
    pending: Optional[PendingDetails] = None
    language: Language = Language.EN     # language of the user's request

    @field_validator("title", "description", "meeting_link")
    @classmethod
    def _strip(cls, value):
        if value is None:
            return None
        value = value.strip()
        return value or None

    @field_validator("timezone")
    @classmethod
    def _valid_timezone(cls, value):
        if value is None:
            return None
        try:
            ZoneInfo(value)
        except (ZoneInfoNotFoundError, ValueError) as exc:
            raise ValueError(f"unknown IANA timezone: {value!r}") from exc
        return value

    @field_validator("start_at", "end_at")
    @classmethod
    def _aware(cls, value):
        if value is not None and value.tzinfo is None:
            raise ValueError("datetime must include a timezone offset")
        return value

    @model_validator(mode="after")
    def _end_after_start(self):
        if self.start_at and self.end_at and self.end_at <= self.start_at:
            raise ValueError("end_at must be after start_at")
        return self


class MeetingDraftRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    message: str = Field(min_length=1, max_length=2000)
    timezone: Optional[str] = None  # user's timezone; fallback = config default
    now: Optional[datetime] = None  # for tests; default = server clock
    context: Optional[MeetingTarget] = None  # task/project open in the UI
    previous_draft: Optional[MeetingDraft] = None  # when answering a question

    @field_validator("message")
    @classmethod
    def _not_blank(cls, value):
        if not value.strip():
            raise ValueError("message must not be blank")
        return value.strip()

    @field_validator("timezone")
    @classmethod
    def _valid_timezone(cls, value):
        return MeetingDraft._valid_timezone(value)

    @field_validator("now")
    @classmethod
    def _now_aware(cls, value):
        return MeetingDraft._aware(value)


class MeetingDraftResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    contract_version: str = CONTRACT_VERSION
    status: DraftStatus
    draft: MeetingDraft = Field(default_factory=MeetingDraft)
    questions: list[ClarificationQuestion] = Field(default_factory=list)
    errors: list[Issue] = Field(default_factory=list)
    warnings: list[Issue] = Field(default_factory=list)

    @model_validator(mode="after")
    def _status_matches_content(self):
        if self.status == DraftStatus.READY:
            if self.questions or self.errors:
                raise ValueError("a ready draft cannot have questions or errors")
            d = self.draft
            missing = [
                name
                for name, value in (
                    ("start_at", d.start_at),
                    ("end_at", d.end_at),
                    ("duration_minutes", d.duration_minutes),
                    ("timezone", d.timezone),
                    ("meeting_link", d.meeting_link),
                    ("target", d.target),
                )
                if value is None
            ]
            if missing:
                raise ValueError(f"a ready draft must include: {', '.join(missing)}")
        if self.status == DraftStatus.NEEDS_CLARIFICATION and not self.questions:
            raise ValueError("needs_clarification requires at least one question")
        if self.status == DraftStatus.INVALID and not self.errors:
            raise ValueError("invalid requires at least one error")
        return self


# --------------------------------------------------------------------------
# Recipients (produced by the Backend, never by the AI)
# --------------------------------------------------------------------------

def _check_email(value: str) -> str:
    value = value.strip().lower()
    if not _EMAIL_RE.match(value) or len(value) > 254:
        raise ValueError(f"invalid email address: {value!r}")
    return value


class Recipient(BaseModel):
    model_config = ConfigDict(extra="forbid")

    user_id: Optional[str] = None
    name: Optional[str] = Field(default=None, max_length=200)  # profiles.username
    email: str                                                 # profiles.email
    source: Optional[RecipientSource] = None

    @field_validator("email")
    @classmethod
    def _email(cls, value):
        return _check_email(value)


class Organizer(BaseModel):
    """The user who asked for the invitation ("Created by")."""

    model_config = ConfigDict(extra="forbid")

    user_id: Optional[str] = None
    name: str = Field(min_length=1, max_length=200)
    email: str

    @field_validator("email")
    @classmethod
    def _email(cls, value):
        return _check_email(value)


class ResolvedTarget(BaseModel):
    model_config = ConfigDict(extra="forbid")

    type: TargetType
    id: str
    name: Optional[str] = None


class RecipientsResult(BaseModel):
    """What the Backend returns for the preview (see docs)."""

    model_config = ConfigDict(extra="forbid")

    target: ResolvedTarget
    recipients: list[Recipient] = Field(default_factory=list)
    total: int = 0
    max_recipients: int = 50
    over_limit: bool = False


# --------------------------------------------------------------------------
# POST /api/v1/meetings/send  (only after the user confirmed the preview)
# --------------------------------------------------------------------------

class MeetingSendRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    request_id: str  # idempotency key: the same id never sends twice
    draft: MeetingDraft
    organizer: Organizer
    recipients: list[Recipient] = Field(min_length=1)
    confirmed: Literal[True]  # explicit user confirmation, never defaulted

    @field_validator("request_id")
    @classmethod
    def _request_id(cls, value):
        if not _REQUEST_ID_RE.match(value):
            raise ValueError("request_id must be 8-64 chars: letters, digits, _ or -")
        return value


class RecipientResult(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: str
    name: Optional[str] = None
    status: DeliveryStatus
    provider_message_id: Optional[str] = None
    error: Optional[str] = None


class MeetingSendResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    contract_version: str = CONTRACT_VERSION
    request_id: str
    status: SendStatus
    total_recipients: int = 0
    sent_count: int = 0
    failed_count: int = 0
    skipped_count: int = 0
    results: list[RecipientResult] = Field(default_factory=list)
    questions: list[ClarificationQuestion] = Field(default_factory=list)  # when rejected
    errors: list[Issue] = Field(default_factory=list)  # unexpected failures only


def build_send_response(
    request_id: str,
    results: list[RecipientResult],
    errors: list[Issue] | None = None,
    questions: list[ClarificationQuestion] | None = None,
) -> MeetingSendResponse:
    """Count the per-recipient results and derive the overall status."""

    errors = errors or []
    questions = questions or []
    sent = sum(r.status == DeliveryStatus.SENT for r in results)
    failed = sum(r.status == DeliveryStatus.FAILED for r in results)
    skipped = sum(r.status == DeliveryStatus.SKIPPED for r in results)

    if (errors or questions) and not results:
        status = SendStatus.REJECTED
    elif failed == 0:
        status = SendStatus.SENT
    elif sent == 0:
        status = SendStatus.FAILED
    else:
        status = SendStatus.PARTIAL

    return MeetingSendResponse(
        request_id=request_id,
        status=status,
        total_recipients=len(results),
        sent_count=sent,
        failed_count=failed,
        skipped_count=skipped,
        results=results,
        questions=questions,
        errors=errors,
    )