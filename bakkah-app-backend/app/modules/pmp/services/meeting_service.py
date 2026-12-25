from __future__ import annotations

import os
import re
from typing import Any, Dict, List, Optional, Set, Tuple

import httpx
from fastapi import HTTPException, status

from app.core.config import settings
from app.core.database import supabase
from app.modules.pmp.schemas.meetings import (
    MeetingDraftActionRequest,
    MeetingDraftActionResponse,
    MeetingRecipientDTO,
    MeetingRecipientsResultDTO,
    MeetingResolvedTargetDTO,
    MeetingSendActionRequest,
    MeetingSendActionResponse,
    MeetingTargetType,
)
from app.modules.pmp.services.ai_health_context import verify_project_access

_REQUEST_ID_RE = re.compile(r"^[A-Za-z0-9_-]{8,64}$")


def _meeting_service_base_url() -> str:
    url = (
        getattr(settings, "MEETING_SERVICE_URL", None)
        or os.getenv("MEETING_SERVICE_URL")
        or ""
    ).strip().rstrip("/")
    if not url:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Meeting AI service URL is not configured.",
        )
    return url


def _meeting_api_key() -> str:
    key = (
        getattr(settings, "MEETING_API_KEY", None)
        or os.getenv("MEETING_API_KEY")
        or ""
    ).strip()
    if not key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Meeting AI service API key is not configured.",
        )
    return key


def _meeting_timeout() -> float:
    raw = (
        getattr(settings, "MEETING_HTTP_TIMEOUT_SECONDS", None)
        or os.getenv("MEETING_HTTP_TIMEOUT_SECONDS")
        or 60.0
    )
    try:
        val = float(raw)
        return val if val >= 60.0 else 60.0
    except (TypeError, ValueError):
        return 60.0


def _max_recipients() -> int:
    raw = (
        getattr(settings, "MEETING_MAX_RECIPIENTS", None)
        or os.getenv("MEETING_MAX_RECIPIENTS")
        or 50
    )
    try:
        val = int(raw)
        return val if val >= 1 else 50
    except (TypeError, ValueError):
        return 50


def _normalize_email(email: Optional[str]) -> str:
    return (email or "").strip().lower()


def _get_user_accessible_projects(user_id: str) -> List[Dict[str, Any]]:
    projects_by_id: Dict[str, Dict[str, Any]] = {}

    owned = (
        supabase.table("projects")
        .select("id, name, space_id, owner_id")
        .eq("owner_id", user_id)
        .execute()
    )
    for p in owned.data or []:
        projects_by_id[str(p["id"])] = p

    memberships = (
        supabase.table("space_members")
        .select("space_id")
        .eq("user_id", user_id)
        .execute()
    )
    space_ids_set: Set[str] = {
        str(m["space_id"]) for m in (memberships.data or []) if m.get("space_id")
    }
    owned_spaces = (
        supabase.table("spaces")
        .select("id")
        .eq("owner_id", user_id)
        .execute()
    )
    for sp in owned_spaces.data or []:
        if sp.get("id"):
            space_ids_set.add(str(sp["id"]))
    space_ids = list(space_ids_set)
    if space_ids:
        space_projects = (
            supabase.table("projects")
            .select("id, name, space_id, owner_id")
            .in_("space_id", space_ids)
            .execute()
        )
        for p in space_projects.data or []:
            projects_by_id[str(p["id"])] = p

    return list(projects_by_id.values())


def _load_profiles_map(user_ids: Set[str] | List[str]) -> Dict[str, Dict[str, str]]:
    if not user_ids:
        return {}

    unique_ids = list(dict.fromkeys(str(u).strip() for u in user_ids if u))
    if not unique_ids:
        return {}

    profiles_map: Dict[str, Dict[str, str]] = {}

    res = (
        supabase.table("profiles")
        .select("id, email, username")
        .in_("id", unique_ids)
        .execute()
    )

    for row in (res.data or []):
        uid = str(row.get("id") or "").strip()
        if not uid:
            continue
        email = str(row.get("email") or "").strip()
        username = str(row.get("username") or "").strip()
        profiles_map[uid] = {
            "user_id": uid,
            "email": email,
            "name": username or email,
        }

    return profiles_map


def _load_team_member_ids(team_ids: Set[str]) -> Set[str]:
    if not team_ids:
        return set()
    res = (
        supabase.table("team_members")
        .select("user_id")
        .in_("team_id", list(team_ids))
        .execute()
    )
    return {
        str(r["user_id"]).strip()
        for r in (res.data or [])
        if r.get("user_id")
    }


def _load_space_member_ids(space_id: Optional[str]) -> Set[str]:
    if not space_id:
        return set()
    res = (
        supabase.table("space_members")
        .select("user_id")
        .eq("space_id", space_id)
        .execute()
    )
    return {
        str(r["user_id"]).strip()
        for r in (res.data or [])
        if r.get("user_id")
    }


def _collect_task_tree_user_ids(root_task_ids: List[str], project_ids: Set[str]) -> Set[str]:
    if not root_task_ids or not project_ids:
        return set()

    tasks_res = (
        supabase.table("tasks")
        .select("id, parent_task_id, assignee_id, team_id, project_id")
        .in_("project_id", list(project_ids))
        .execute()
    )
    all_tasks = tasks_res.data or []
    children_map: Dict[str, List[str]] = {}
    task_map: Dict[str, Dict[str, Any]] = {}

    for t in all_tasks:
        tid = str(t["id"])
        task_map[tid] = t
        pid = t.get("parent_task_id")
        if pid:
            children_map.setdefault(str(pid), []).append(tid)

    visited: Set[str] = set()
    stack = [tid for tid in root_task_ids if tid in task_map]
    while stack:
        current = stack.pop()
        if current in visited:
            continue
        visited.add(current)
        for child_id in children_map.get(current, []):
            if child_id not in visited:
                stack.append(child_id)

    user_ids: Set[str] = set()
    team_ids: Set[str] = set()
    for tid in visited:
        t = task_map[tid]
        if t.get("assignee_id"):
            user_ids.add(str(t["assignee_id"]).strip())
        if t.get("team_id"):
            team_ids.add(str(t["team_id"]).strip())

    user_ids.update(_load_team_member_ids(team_ids))
    return user_ids


def _resolve_targets_and_recipients(
    draft: Dict[str, Any],
    user_id: str,
    context: Optional[Dict[str, Any]],
) -> Tuple[Dict[str, Any], List[MeetingRecipientsResultDTO], List[MeetingRecipientDTO], List[Dict[str, Any]]]:
    accessible_projects = _get_user_accessible_projects(user_id)
    accessible_project_ids = {str(p["id"]) for p in accessible_projects}
    projects_by_id = {str(p["id"]): p for p in accessible_projects}

    preferred_project_id: Optional[str] = None
    if context:
        if context.get("type") == "project" and context.get("id"):
            preferred_project_id = str(context["id"])
        elif context.get("type") == "task" and context.get("id"):
            t_ctx = (
                supabase.table("tasks")
                .select("project_id")
                .eq("id", str(context["id"]))
                .maybe_single()
                .execute()
            )
            if t_ctx.data and t_ctx.data.get("project_id"):
                preferred_project_id = str(t_ctx.data["project_id"])

    raw_targets = list(draft.get("targets") or [])
    if not raw_targets and isinstance(draft.get("target"), dict):
        raw_targets = [draft["target"]]

    questions: List[Dict[str, Any]] = []
    resolved_targets: List[Dict[str, Any]] = []
    previews: List[MeetingRecipientsResultDTO] = []
    deduped_recipients: Dict[str, MeetingRecipientDTO] = {}
    max_rec = _max_recipients()

    for idx, tgt in enumerate(raw_targets):
        tgt_type = str(tgt.get("type") or "").strip().lower()
        tgt_id = str(tgt.get("id") or "").strip() or None
        tgt_ref = str(tgt.get("reference") or "").strip() or None

        if tgt_type == "project":
            matched_project: Optional[Dict[str, Any]] = None
            if tgt_id:
                verify_project_access(tgt_id, user_id)
                matched_project = projects_by_id.get(tgt_id)
                if not matched_project:
                    proj_row = (
                        supabase.table("projects")
                        .select("id, name, space_id, owner_id")
                        .eq("id", tgt_id)
                        .maybe_single()
                        .execute()
                    )
                    matched_project = proj_row.data
            elif tgt_ref:
                ref_l = tgt_ref.lower()
                exact = [p for p in accessible_projects if str(p.get("name") or "").strip().lower() == ref_l]
                candidates = exact or [p for p in accessible_projects if ref_l in str(p.get("name") or "").strip().lower()]
                if len(candidates) > 1:
                    questions.append({
                        "field": "target",
                        "code": "AMBIGUOUS_TARGET",
                        "question": f'Multiple projects match "{tgt_ref}". Which project do you mean?',
                    })
                    continue
                if len(candidates) == 1:
                    matched_project = candidates[0]

            if not matched_project:
                questions.append({
                    "field": "target",
                    "code": "TARGET_NOT_FOUND",
                    "question": f'I could not find an accessible project matching "{tgt_ref or tgt_id}".',
                })
                continue

            pid = str(matched_project["id"])
            pname = str(matched_project.get("name") or tgt_ref or pid)
            resolved_targets.append({"type": "project", "id": pid, "name": pname, "reference": pname})

            proj_tasks = (
                supabase.table("tasks")
                .select("assignee_id, team_id")
                .eq("project_id", pid)
                .execute()
            )
            user_ids: Set[str] = set()
            team_ids: Set[str] = set()
            for t in proj_tasks.data or []:
                if t.get("assignee_id"):
                    user_ids.add(str(t["assignee_id"]).strip())
                if t.get("team_id"):
                    team_ids.add(str(t["team_id"]).strip())
            user_ids.update(_load_team_member_ids(team_ids))
            user_ids.update(_load_space_member_ids(matched_project.get("space_id")))

            profiles_map = _load_profiles_map(user_ids)
            rec_list = [
                MeetingRecipientDTO(
                    user_id=p["user_id"],
                    name=p["name"],
                    email=p["email"],
                    source="space_member",
                )
                for p in sorted(profiles_map.values(), key=lambda x: x["email"])
                if p.get("email")
            ]
            for r in rec_list:
                key = _normalize_email(r.email)
                if key and key not in deduped_recipients:
                    deduped_recipients[key] = r

            previews.append(
                MeetingRecipientsResultDTO(
                    target=MeetingResolvedTargetDTO(type=MeetingTargetType.PROJECT, id=pid, name=pname),
                    recipients=rec_list,
                    total=len(rec_list),
                    max_recipients=max_rec,
                    over_limit=len(rec_list) > max_rec,
                )
            )

        elif tgt_type == "task":
            matched_task: Optional[Dict[str, Any]] = None
            if tgt_id:
                row = (
                    supabase.table("tasks")
                    .select("id, title, project_id")
                    .eq("id", tgt_id)
                    .maybe_single()
                    .execute()
                )
                if row.data and str(row.data.get("project_id")) in accessible_project_ids:
                    matched_task = row.data
            elif tgt_ref and accessible_project_ids:
                ref_l = tgt_ref.lower()
                rows = (
                    supabase.table("tasks")
                    .select("id, title, project_id")
                    .in_("project_id", list(accessible_project_ids))
                    .execute()
                )
                all_acc_tasks = rows.data or []
                exact = [t for t in all_acc_tasks if str(t.get("title") or "").strip().lower() == ref_l]
                if preferred_project_id:
                    pref = [t for t in exact if str(t.get("project_id")) == preferred_project_id]
                    if pref:
                        exact = pref
                candidates = exact or [t for t in all_acc_tasks if ref_l in str(t.get("title") or "").strip().lower()]
                if len(candidates) > 1:
                    questions.append({
                        "field": "target",
                        "code": "AMBIGUOUS_TARGET",
                        "question": f'Multiple tasks match "{tgt_ref}". Which task do you mean?',
                    })
                    continue
                if len(candidates) == 1:
                    matched_task = candidates[0]

            if not matched_task:
                questions.append({
                    "field": "target",
                    "code": "TARGET_NOT_FOUND",
                    "question": f'I could not find an accessible task matching "{tgt_ref or tgt_id}".',
                })
                continue

            tid = str(matched_task["id"])
            tname = str(matched_task.get("title") or tgt_ref or tid)
            tpid = str(matched_task["project_id"])
            resolved_targets.append({"type": "task", "id": tid, "name": tname, "reference": tname})

            user_ids = _collect_task_tree_user_ids([tid], {tpid})
            profiles_map = _load_profiles_map(user_ids)
            rec_list = [
                MeetingRecipientDTO(
                    user_id=p["user_id"],
                    name=p["name"],
                    email=p["email"],
                    source="assignee",
                )
                for p in sorted(profiles_map.values(), key=lambda x: x["email"])
                if p.get("email")
            ]
            for r in rec_list:
                key = _normalize_email(r.email)
                if key and key not in deduped_recipients:
                    deduped_recipients[key] = r

            previews.append(
                MeetingRecipientsResultDTO(
                    target=MeetingResolvedTargetDTO(type=MeetingTargetType.TASK, id=tid, name=tname),
                    recipients=rec_list,
                    total=len(rec_list),
                    max_recipients=max_rec,
                    over_limit=len(rec_list) > max_rec,
                )
            )

    updated_draft = dict(draft)
    if resolved_targets:
        clean_targets = [
            {"type": rt["type"], "id": rt["id"], "reference": rt["reference"]}
            for rt in resolved_targets
        ]
        updated_draft["targets"] = clean_targets
        updated_draft["target"] = clean_targets[0]

    all_recipients = list(deduped_recipients.values())
    return updated_draft, previews, all_recipients, questions


def _get_organizer_from_db(user_id: str) -> Dict[str, str]:
    res = (
        supabase.table("profiles")
        .select("id, username, email")
        .eq("id", user_id)
        .maybe_single()
        .execute()
    )
    row = res.data or {}
    email = _normalize_email(row.get("email"))
    if not email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Authenticated user profile does not have a valid email address.",
        )
    name = (row.get("username") or email).strip()
    return {"user_id": str(user_id), "name": name, "email": email}


class MeetingService:
    @staticmethod
    async def create_draft_preview(
        payload: MeetingDraftActionRequest,
        user_id: str,
    ) -> MeetingDraftActionResponse:
        base_url = _meeting_service_base_url()
        api_key = _meeting_api_key()
        timeout = _meeting_timeout()

        ai_payload: Dict[str, Any] = {
            "message": payload.message,
            "timezone": payload.timezone or _get_default_tz(),
            "context": payload.context.model_dump(mode="json") if payload.context else None,
            "previous_draft": payload.previous_draft,
        }

        try:
            async with httpx.AsyncClient(timeout=timeout) as client:
                resp = await client.post(
                    f"{base_url}/api/v1/meetings/draft",
                    headers={"X-API-Key": api_key},
                    json=ai_payload,
                )
        except httpx.TimeoutException as exc:
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail="Meeting AI service timed out. Please try again.",
            ) from exc
        except httpx.ConnectError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=f"Meeting AI service is not reachable at {base_url}. Make sure it is running.",
            ) from exc

        if resp.status_code == 401:
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="Meeting AI auth failed.")
        if resp.status_code >= 500:
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="Meeting AI service unavailable.")
        if resp.status_code >= 400:
            raise HTTPException(status_code=resp.status_code, detail=resp.text)

        ai_data = resp.json()
        ai_status = str(ai_data.get("status") or "needs_clarification")
        draft_obj = ai_data.get("draft") or {}
        questions = list(ai_data.get("questions") or [])
        warnings = list(ai_data.get("warnings") or [])
        errors = list(ai_data.get("errors") or [])

        previews: List[MeetingRecipientsResultDTO] = []
        recipients: List[MeetingRecipientDTO] = []
        over_limit = False
        max_rec = _max_recipients()

        if ai_status == "ready":
            ctx_dict = payload.context.model_dump(mode="json") if payload.context else None
            draft_obj, previews, recipients, target_questions = _resolve_targets_and_recipients(
                draft=draft_obj,
                user_id=user_id,
                context=ctx_dict,
            )
            if target_questions:
                questions.extend(target_questions)
                ai_status = "needs_clarification"
            elif not recipients:
                questions.append({
                    "field": "target",
                    "code": "NO_RECIPIENTS",
                    "question": "No recipients were found for the selected task or project.",
                })
                ai_status = "needs_clarification"
            else:
                over_limit = any(p.over_limit for p in previews) or len(recipients) > max_rec

        return MeetingDraftActionResponse(
            contract_version=str(ai_data.get("contract_version") or "1.0"),
            status=ai_status,  # type: ignore[arg-type]
            draft=draft_obj,
            questions=questions,
            errors=errors,
            warnings=warnings,
            recipients_preview=previews,
            recipients=recipients,
            over_limit=over_limit,
            max_recipients=max_rec,
        )

    @staticmethod
    async def send_confirmed_meeting(
        payload: MeetingSendActionRequest,
        user_id: str,
    ) -> MeetingSendActionResponse:
        if not _REQUEST_ID_RE.match(payload.request_id):
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Invalid request_id.")

        organizer = _get_organizer_from_db(user_id)

        # Deduplicate recipients case-insensitively before sending
        seen: Set[str] = set()
        clean_recipients: List[Dict[str, Any]] = []
        for r in payload.recipients:
            em = _normalize_email(r.email)
            if em and em not in seen:
                seen.add(em)
                clean_recipients.append({
                    "user_id": r.user_id,
                    "name": r.name or em,
                    "email": em,
                    "source": r.source,
                })

        if not clean_recipients:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Recipients list is empty.")

        base_url = _meeting_service_base_url()
        api_key = _meeting_api_key()
        timeout = _meeting_timeout()

        send_payload = {
            "request_id": payload.request_id,
            "draft": payload.draft,
            "organizer": organizer,
            "recipients": clean_recipients,
            "confirmed": True,
        }

        last_exc: Optional[Exception] = None
        resp: Optional[httpx.Response] = None

        async with httpx.AsyncClient(timeout=timeout) as client:
            for _ in range(2):  # Retry once with same request_id on timeout/network drop
                try:
                    resp = await client.post(
                        f"{base_url}/api/v1/meetings/send",
                        headers={"X-API-Key": api_key},
                        json=send_payload,
                    )
                    last_exc = None
                    break
                except (httpx.TimeoutException, httpx.ConnectError) as exc:
                    last_exc = exc

        if resp is None:
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail=f"Meeting send timed out: {last_exc}",
            )

        if resp.status_code == 401:
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="Meeting AI auth failed.")
        if resp.status_code >= 500:
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="Meeting AI service unavailable.")
        if resp.status_code >= 400:
            raise HTTPException(status_code=resp.status_code, detail=resp.text)

        data = resp.json()
        return MeetingSendActionResponse(**data)


def _get_default_tz() -> str:
    return (
        getattr(settings, "MEETING_DEFAULT_TIMEZONE", None)
        or os.getenv("MEETING_DEFAULT_TIMEZONE")
        or "Africa/Cairo"
    )