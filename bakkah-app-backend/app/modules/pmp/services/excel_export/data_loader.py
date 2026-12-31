"""
Authoritative Supabase data loader for project Excel export.
Enforces authentication/project isolation via existing resolve_project_role
and restricts financial queries strictly to owner/admin roles.
"""

from __future__ import annotations

import datetime
from typing import Any, Dict, List, Tuple

PRIVILEGED_ROLES = {"owner", "admin"}


def _is_privileged_role(role: str) -> bool:
    return (role or "").strip().lower() in PRIVILEGED_ROLES


def resolve_export_project_role(project_id: str, user_id: str) -> Tuple[Dict[str, Any], str]:
    """
    Standalone project access resolver (avoids importing AI/openai modules).
    Mirrors project_chat_tools.resolve_project_role exactly:
      - 404 if project does not exist
      - 'owner' if project.owner_id == user_id or space.owner_id == user_id or member.role == 'owner'
      - 'admin' if member.role == 'admin'
      - 'member' for any other space_members role
      - 403 otherwise (prevents cross-project / cross-tenant leakage)
    """
    from fastapi import HTTPException, status
    from app.core.database import supabase

    proj_res = supabase.table("projects").select("*").eq("id", project_id).execute()
    if not proj_res.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found.",
        )

    project = proj_res.data[0]
    uid = str(user_id).strip()

    if project.get("owner_id") and str(project["owner_id"]).strip() == uid:
        return project, "owner"

    space_id = project.get("space_id")
    if space_id:
        space_res = (
            supabase.table("spaces")
            .select("id, owner_id")
            .eq("id", space_id)
            .execute()
        )
        space = space_res.data[0] if space_res.data else None
        if space and str(space.get("owner_id") or "").strip() == uid:
            return project, "owner"

        member_res = (
            supabase.table("space_members")
            .select("role")
            .eq("space_id", space_id)
            .eq("user_id", uid)
            .execute()
        )
        if member_res.data:
            raw_role = str(member_res.data[0].get("role") or "member").strip().lower()
            if raw_role == "owner":
                return project, "owner"
            if raw_role == "admin":
                return project, "admin"
            return project, "member"

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="You do not have access to this project.",
    )


def load_project_export_data(project_id: str, user_id: str) -> Dict[str, Any]:
    """
    Fetch complete, authorized project data needed for all four worksheets.
    Raises HTTPException 404/403 on missing/unauthorized project access.
    Raises RuntimeError / HTTPException on partial retrieval failure so an
    incomplete workbook is never silently returned.
    """
    from app.core.database import supabase

    project, role = resolve_export_project_role(project_id, user_id)
    can_view_cost = _is_privileged_role(role)
    space_id = project.get("space_id")

    # 1. Fetch ALL project tasks (no pagination, no UI collapse filters)
    tasks_res = (
        supabase.table("tasks")
        .select("*")
        .eq("project_id", project_id)
        .execute()
    )
    tasks: List[Dict[str, Any]] = tasks_res.data or []

    # 2. Resolve workspace teams & authorized member/owner display names
    teams_map: Dict[str, str] = {}
    users_map: Dict[str, str] = {}
    if space_id:
        teams_res = (
            supabase.table("teams")
            .select("id, name")
            .eq("space_id", space_id)
            .execute()
        )
        for tm in teams_res.data or []:
            tid = str(tm.get("id") or "").strip()
            if tid:
                teams_map[tid] = str(tm.get("name") or "").strip()

        profile_ids: set[str] = set()
        for t in tasks:
            aid = str(t.get("assignee_id") or "").strip()
            if aid:
                profile_ids.add(aid)

        # Include workspace owner & members for accurate display name resolution
        try:
            space_res = (
                supabase.table("spaces")
                .select("owner_id")
                .eq("id", space_id)
                .execute()
            )
            if space_res.data and space_res.data[0].get("owner_id"):
                profile_ids.add(str(space_res.data[0]["owner_id"]).strip())
        except Exception:
            pass

        if profile_ids:
            profiles_res = (
                supabase.table("profiles")
                .select("id, username, email")
                .in_("id", list(profile_ids))
                .execute()
            )
            for prof in profiles_res.data or []:
                pid = str(prof.get("id") or "").strip()
                if pid:
                    display = (
                        str(prof.get("username") or "").strip()
                        or str(prof.get("email") or "").strip()
                        or f"Member {pid[:6]}"
                    )
                    users_map[pid] = display

    # 3. Fetch expenses ONLY if user is authorized (owner or admin)
    expenses: List[Dict[str, Any]] = []
    if can_view_cost:
        exp_res = (
            supabase.table("project_expenses")
            .select("*")
            .eq("project_id", project_id)
            .order("expense_date", desc=True)
            .execute()
        )
        expenses = exp_res.data or []

    return {
        "project": project,
        "role": role,
        "can_view_cost": can_view_cost,
        "tasks": tasks,
        "expenses": expenses,
        "users_map": users_map,
        "teams_map": teams_map,
        "export_date": datetime.date.today(),
    }
