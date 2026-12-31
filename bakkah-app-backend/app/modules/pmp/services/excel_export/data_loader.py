"""
Authoritative Supabase data loader for project Excel export.
Enforces workspace membership for projects belonging to a workspace
and restricts financial queries strictly to owner/admin roles.
"""

from __future__ import annotations

import datetime
from typing import Any, Callable, Dict, List, Tuple

from app.modules.pmp.services.excel_export import ExportScope

PRIVILEGED_ROLES = {"owner", "admin"}


def _is_privileged_role(role: str) -> bool:
    return (role or "").strip().lower() in PRIVILEGED_ROLES


def resolve_export_project_role(project_id: str, user_id: str) -> Tuple[Dict[str, Any], str]:
    """
    Standalone project access resolver (avoids importing AI/openai modules).
      - 404 if project does not exist
      - 'owner' for workspace owners or the owner of a standalone project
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

    space_id = project.get("space_id")
    # Workspace membership governs access even if the user created the project.
    if not space_id and project.get("owner_id") and str(project["owner_id"]).strip() == uid:
        return project, "owner"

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


def _fetch_all(make_query: Callable[[], Any]) -> List[Dict[str, Any]]:
    """Continue past the server row cap, including when it is below our page size."""
    rows = []
    while True:
        page = make_query().range(len(rows), len(rows) + 999).execute().data
        if page is None:
            raise RuntimeError("Missing export page data")
        if not page:
            return rows
        rows.extend(page)


def load_project_export_data(
    project_id: str, user_id: str, scope: ExportScope = ExportScope.ALL
) -> Dict[str, Any]:
    """
    Fetch complete, authorized project data for the selected worksheets.
    Raises HTTPException 404/403 on missing/unauthorized project access.
    Raises RuntimeError / HTTPException on partial retrieval failure so an
    incomplete workbook is never silently returned.
    """
    from fastapi import HTTPException, status
    from app.core.database import supabase

    project, role = resolve_export_project_role(project_id, user_id)
    can_view_cost = _is_privileged_role(role)
    if scope == ExportScope.COST and not can_view_cost:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You cannot export project costs.")
    space_id = project.get("space_id")

    # Cost only uses task titles to identify linked expenses.
    task_fields = "id, title" if scope == ExportScope.COST else "*"
    tasks = _fetch_all(
        lambda: supabase.table("tasks")
        .select(task_fields)
        .eq("project_id", project_id)
        .order("id")
    )

    # 2. Resolve workspace teams & authorized member/owner display names
    teams_map: Dict[str, str] = {}
    users_map: Dict[str, str] = {}
    if space_id and scope in (ExportScope.ALL, ExportScope.TASKS, ExportScope.GANTT):
        teams = _fetch_all(
            lambda: supabase.table("teams")
            .select("id, name")
            .eq("space_id", space_id)
            .order("id")
        )
        for tm in teams:
            tid = str(tm.get("id") or "").strip()
            if tid:
                teams_map[tid] = str(tm.get("name") or "").strip()

        # Match the workspace-users endpoint. A stale task assignment alone
        # must never grant access to a profile from a different workspace.
        assigned = {str(task["assignee_id"]) for task in tasks if task.get("assignee_id")}
        if assigned:
            space = supabase.table("spaces").select("owner_id").eq("id", space_id).execute()
            owner = str(space.data[0].get("owner_id") or "") if space.data else ""
            if owner in assigned:
                users_map[owner] = "Workspace Owner"

        # Keep each PostgREST IN filter small enough for the request URL.
        ids = sorted(assigned)
        for start in range(0, len(ids), 100):
            batch = ids[start:start + 100]
            members = _fetch_all(
                lambda: supabase.table("space_members")
                .select("user_id")
                .eq("space_id", space_id)
                .in_("user_id", batch)
                .order("user_id")
            )
            for member in members:
                uid = str(member["user_id"])
                if uid in batch:
                    users_map.setdefault(uid, f"Team Member {uid[:4]}")

            authorized = [uid for uid in batch if uid in users_map]
            if not authorized:
                continue
            profiles = _fetch_all(
                lambda: supabase.table("profiles")
                .select("id, username, email")
                .in_("id", authorized)
                .order("id")
            )
            for profile in profiles:
                uid = str(profile["id"])
                display = (profile.get("username") or "").strip() or (profile.get("email") or "").strip()
                if uid in authorized and display:
                    users_map[uid] = display

    # 3. Fetch expenses ONLY if user is authorized (owner or admin)
    expenses: List[Dict[str, Any]] = []
    if can_view_cost and scope.includes(ExportScope.COST):
        expenses = _fetch_all(
            lambda: supabase.table("project_expenses")
            .select("*")
            .eq("project_id", project_id)
            .order("expense_date", desc=True)
            .order("id")
        )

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
