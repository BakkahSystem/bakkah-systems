"""
Modular recipient resolution interface (Step 4).

The AI service NEVER reads the database directly. This module defines:
  - The RecipientResolver protocol (implemented by the Backend or an adapter).
  - Pure business-rule helpers for Task and Project recipient lists so rules
    can be unit-tested independently and changed easily later.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Protocol

from app.meetings.config import MeetingSettings, get_meeting_settings
from app.meetings.schemas import (
    MeetingTarget,
    Recipient,
    RecipientSource,
    RecipientsResult,
    ResolvedTarget,
    TargetType,
)
from app.meetings.service import dedupe_recipients


class TargetNotFoundError(LookupError):
    """Raised when the requested task or project does not exist or is inaccessible."""


class PermissionDeniedError(PermissionError):
    """Raised when the requester has no access to the target task or project."""


class RecipientResolver(Protocol):
    """Interface for resolving recipients for a Task or Project."""

    def resolve(
        self,
        target: MeetingTarget,
        *,
        requester_id: str,
    ) -> RecipientsResult:
        ...


def build_recipients_result(
    target: ResolvedTarget,
    raw_recipients: list[Recipient],
    *,
    settings: MeetingSettings | None = None,
) -> RecipientsResult:
    """
    Deduplicate recipients (case-insensitive, keeping first occurrence)
    and attach limit metadata for the preview.
    """
    settings = settings or get_meeting_settings()
    kept, _ = dedupe_recipients(raw_recipients)
    total = len(kept)
    return RecipientsResult(
        target=target,
        recipients=kept,
        total=total,
        max_recipients=settings.max_recipients,
        over_limit=total > settings.max_recipients,
    )


def resolve_task_recipients(
    *,
    task_id: str,
    task_title: str | None,
    assignee: Recipient | None,
    team_members: list[Recipient],
    settings: MeetingSettings | None = None,
) -> RecipientsResult:
    """
    Phase 1 Task rule:
      tasks.assignee_id + members of tasks.team_id (team_members), deduplicated.
    """
    combined: list[Recipient] = []
    if assignee is not None:
        combined.append(assignee.model_copy(update={"source": RecipientSource.ASSIGNEE}))
    for member in team_members:
        combined.append(member.model_copy(update={"source": RecipientSource.TEAM_MEMBER}))

    return build_recipients_result(
        ResolvedTarget(type=TargetType.TASK, id=task_id, name=task_title),
        combined,
        settings=settings,
    )


def resolve_project_recipients(
    *,
    project_id: str,
    project_name: str | None,
    space_members: list[Recipient],
    settings: MeetingSettings | None = None,
) -> RecipientsResult:
    """
    Phase 1 Project rule:
      members of the project's space (projects.space_id -> space_members), deduplicated.
    """
    tagged = [
        member.model_copy(update={"source": RecipientSource.SPACE_MEMBER})
        for member in space_members
    ]
    return build_recipients_result(
        ResolvedTarget(type=TargetType.PROJECT, id=project_id, name=project_name),
        tagged,
        settings=settings,
    )


# --------------------------------------------------------------------------
# In-memory implementation (for unit tests and local development)
# --------------------------------------------------------------------------

@dataclass
class TaskRecord:
    id: str
    title: str
    assignee: Recipient | None = None
    team_members: list[Recipient] = field(default_factory=list)
    allowed_user_ids: set[str] | None = None  # None = allow all in tests


@dataclass
class ProjectRecord:
    id: str
    name: str
    space_members: list[Recipient] = field(default_factory=list)
    allowed_user_ids: set[str] | None = None


class InMemoryRecipientResolver:
    """Test/dev resolver implementing RecipientResolver with Phase 1 rules."""

    def __init__(
        self,
        *,
        tasks: list[TaskRecord] | None = None,
        projects: list[ProjectRecord] | None = None,
        settings: MeetingSettings | None = None,
    ) -> None:
        self._tasks = list(tasks or [])
        self._projects = list(projects or [])
        self._settings = settings

    def resolve(
        self,
        target: MeetingTarget,
        *,
        requester_id: str,
    ) -> RecipientsResult:
        if target.type == TargetType.TASK:
            record = self._find_task(target)
            if record is None:
                raise TargetNotFoundError("Task not found.")
            if (
                record.allowed_user_ids is not None
                and requester_id not in record.allowed_user_ids
            ):
                raise PermissionDeniedError("User cannot access this task.")
            return resolve_task_recipients(
                task_id=record.id,
                task_title=record.title,
                assignee=record.assignee,
                team_members=record.team_members,
                settings=self._settings,
            )

        record = self._find_project(target)
        if record is None:
            raise TargetNotFoundError("Project not found.")
        if (
            record.allowed_user_ids is not None
            and requester_id not in record.allowed_user_ids
        ):
            raise PermissionDeniedError("User cannot access this project.")
        return resolve_project_recipients(
            project_id=record.id,
            project_name=record.name,
            space_members=record.space_members,
            settings=self._settings,
        )

    def _find_task(self, target: MeetingTarget) -> TaskRecord | None:
        if target.id:
            return next((t for t in self._tasks if t.id == target.id), None)
        if target.reference:
            ref = target.reference.strip().lower()
            return next((t for t in self._tasks if t.title.strip().lower() == ref), None)
        return None

    def _find_project(self, target: MeetingTarget) -> ProjectRecord | None:
        if target.id:
            return next((p for p in self._projects if p.id == target.id), None)
        if target.reference:
            ref = target.reference.strip().lower()
            return next((p for p in self._projects if p.name.strip().lower() == ref), None)
        return None