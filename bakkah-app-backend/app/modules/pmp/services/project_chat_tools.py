from __future__ import annotations

import datetime
import json
import time
from collections import Counter
from typing import Any, Dict, List, Optional, Tuple

from fastapi import HTTPException, status

from app.core.database import supabase
from app.modules.pmp.services.ai_health_context import (
    _extract_task_assignee_ids,
    is_completed_status,
    is_milestone_task,
    parse_due_date,
)

PRIVILEGED_ROLES = {"owner", "admin"}
_CACHE_TTL_SECONDS = 60.0
_TOOL_CACHE: Dict[Tuple[str, str, str], Tuple[float, Dict[str, Any]]] = {}


def is_privileged_role(role: str) -> bool:
    return (role or "").strip().lower() in PRIVILEGED_ROLES


def _cache_get(key: Tuple[str, str, str]) -> Optional[Dict[str, Any]]:
    entry = _TOOL_CACHE.get(key)
    if not entry:
        return None
    expires_at, payload = entry
    if time.monotonic() > expires_at:
        _TOOL_CACHE.pop(key, None)
        return None
    return payload


def _cache_set(key: Tuple[str, str, str], payload: Dict[str, Any]) -> None:
    _TOOL_CACHE[key] = (time.monotonic() + _CACHE_TTL_SECONDS, payload)


def clear_project_tool_cache(project_id: Optional[str] = None) -> None:
    if project_id is None:
        _TOOL_CACHE.clear()
        return
    pid = str(project_id).strip()
    for k in [k for k in _TOOL_CACHE if k[0] == pid]:
        _TOOL_CACHE.pop(k, None)


def resolve_project_role(project_id: str, user_id: str) -> Tuple[Dict[str, Any], str]:
    """
    Verify that user_id has access to project_id and return (project_row, role).
    role is one of: 'owner', 'admin', 'member'.
    Raises 404 if project does not exist, 403 if user has no access.
    """
    proj_res = supabase.table("projects").select("*").eq("id", project_id).execute()
    if not proj_res.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found.",
        )

    project = proj_res.data[0]
    uid = str(user_id).strip()

    # Project owner check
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

    # Fallback when project has no space_id and user is not owner_id
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="You do not have access to this project.",
    )


def _fetch_project_tasks(project_id: str) -> List[Dict[str, Any]]:
    res = supabase.table("tasks").select("*").eq("project_id", project_id).execute()
    return res.data or []


def _enrich_task(t: Dict[str, Any], today: datetime.date) -> Dict[str, Any]:
    raw_status = (t.get("status") or "To Do").strip()
    completed = is_completed_status(raw_status)
    due = parse_due_date(t.get("due_date"))
    delayed = bool(not completed and due is not None and due < today)
    return {
        "id": str(t.get("id") or ""),
        "title": t.get("title") or "Untitled Task",
        "status": raw_status,
        "priority": (t.get("priority") or "Normal").strip(),
        "due_date": due.isoformat() if due else None,
        "is_completed": completed,
        "is_delayed": delayed,
        "is_milestone": is_milestone_task(t),
        "assignee_ids": _extract_task_assignee_ids(t),
        "team_id": str(t["team_id"]).strip() if t.get("team_id") else None,
    }


def get_project_task_summary(project_id: str, user_id: str) -> Dict[str, Any]:
    project, _ = resolve_project_role(project_id, user_id)
    cache_key = (str(project_id), "get_project_task_summary", "{}")
    cached = _cache_get(cache_key)
    if cached is not None:
        return cached

    today = datetime.date.today()
    raw_tasks = _fetch_project_tasks(project_id)
    tasks = [_enrich_task(t, today) for t in raw_tasks]

    total = len(tasks)
    completed = sum(1 for t in tasks if t["is_completed"])
    delayed = sum(1 for t in tasks if t["is_delayed"])
    in_progress = sum(
        1 for t in tasks if t["status"].lower() in {"in progress", "in_progress"}
    )
    todo = sum(1 for t in tasks if t["status"].lower() in {"to do", "todo"})
    unfinished = max(total - completed, 0)
    completion_rate = round((completed / total) * 100, 2) if total > 0 else 0.0
    missing_due_date = sum(1 for t in tasks if t["due_date"] is None)
    unassigned = sum(1 for t in tasks if not t["assignee_ids"] and not t["team_id"])

    milestones = [t for t in tasks if t["is_milestone"]]
    ms_completed = sum(1 for m in milestones if m["is_completed"])
    ms_overdue = sum(1 for m in milestones if m["is_delayed"])

    # Recent activities (best effort)
    task_ids = [t["id"] for t in tasks if t["id"]]
    recent_activities: List[Dict[str, Any]] = []
    if task_ids:
        act_res = (
            supabase.table("task_activities")
            .select("id, task_id, action, created_at")
            .in_("task_id", task_ids)
            .order("created_at", desc=True)
            .limit(5)
            .execute()
        )
        recent_activities = [
            {
                "task_id": str(a.get("task_id") or ""),
                "action": a.get("action") or "",
                "created_at": str(a.get("created_at") or "")[:19],
            }
            for a in (act_res.data or [])
        ]

    result = {
        "project_id": str(project.get("id") or project_id),
        "project_name": project.get("name") or "",
        "project_status": project.get("status") or "",
        "start_date": str(project["start_date"])[:10] if project.get("start_date") else None,
        "due_date": str(project["due_date"])[:10] if project.get("due_date") else None,
        "report_date": today.isoformat(),
        "total_tasks": total,
        "completed_tasks": completed,
        "unfinished_tasks": unfinished,
        "in_progress_tasks": in_progress,
        "todo_tasks": todo,
        "delayed_tasks_count": delayed,
        "completion_rate_percent": completion_rate,
        "by_status": dict(Counter(t["status"] for t in tasks)),
        "by_priority": dict(Counter(t["priority"] for t in tasks)),
        "milestones": {
            "total": len(milestones),
            "completed": ms_completed,
            "pending": len(milestones) - ms_completed,
            "overdue": ms_overdue,
        },
        "data_limitations": {
            "tasks_missing_due_date": missing_due_date,
            "unassigned_tasks": unassigned,
        },
        "recent_activities": recent_activities,
    }
    _cache_set(cache_key, result)
    return result


def list_delayed_tasks(
    project_id: str,
    user_id: str,
    limit: int = 10,
) -> Dict[str, Any]:
    resolve_project_role(project_id, user_id)
    safe_limit = max(1, min(int(limit or 10), 25))
    cache_key = (str(project_id), "list_delayed_tasks", json.dumps({"limit": safe_limit}))
    cached = _cache_get(cache_key)
    if cached is not None:
        return cached

    today = datetime.date.today()
    tasks = [_enrich_task(t, today) for t in _fetch_project_tasks(project_id)]
    delayed_all = [t for t in tasks if t["is_delayed"]]
    delayed_all.sort(key=lambda t: t["due_date"] or "9999-12-31")

    result = {
        "report_date": today.isoformat(),
        "total_delayed": len(delayed_all),
        "returned": min(len(delayed_all), safe_limit),
        "truncated": len(delayed_all) > safe_limit,
        "tasks": [
            {
                "id": t["id"],
                "title": t["title"],
                "status": t["status"],
                "priority": t["priority"],
                "due_date": t["due_date"],
            }
            for t in delayed_all[:safe_limit]
        ],
    }
    _cache_set(cache_key, result)
    return result


def get_team_or_member_workload(
    project_id: str,
    user_id: str,
    team_id: Optional[str] = None,
    member_id: Optional[str] = None,
    name_query: Optional[str] = None,
) -> Dict[str, Any]:
    project, _ = resolve_project_role(project_id, user_id)
    args_sig = json.dumps(
        {
            "team_id": team_id or "",
            "member_id": member_id or "",
            "name_query": (name_query or "").strip().lower(),
        },
        sort_keys=True,
    )
    cache_key = (str(project_id), "get_team_or_member_workload", args_sig)
    cached = _cache_get(cache_key)
    if cached is not None:
        return cached

    today = datetime.date.today()
    tasks = [_enrich_task(t, today) for t in _fetch_project_tasks(project_id)]
    space_id = project.get("space_id")

    raw_teams: List[Dict[str, Any]] = []
    raw_team_members: List[Dict[str, Any]] = []
    if space_id:
        raw_teams = (
            supabase.table("teams").select("id, name").eq("space_id", space_id).execute().data
            or []
        )
        tids = [str(tm["id"]) for tm in raw_teams if tm.get("id")]
        if tids:
            raw_team_members = (
                supabase.table("team_members")
                .select("team_id, user_id")
                .in_("team_id", tids)
                .execute()
                .data
                or []
            )

    profile_ids = set()
    for t in tasks:
        profile_ids.update(t["assignee_ids"])
    for tm in raw_team_members:
        if tm.get("user_id"):
            profile_ids.add(str(tm["user_id"]).strip())

    profiles_map: Dict[str, str] = {}
    if profile_ids:
        prof_res = (
            supabase.table("profiles")
            .select("id, username, email")
            .in_("id", list(profile_ids))
            .execute()
        )
        for p in prof_res.data or []:
            pid = str(p.get("id") or "").strip()
            if pid:
                profiles_map[pid] = (p.get("username") or p.get("email") or f"Member-{pid[:6]}").strip()

    members_by_team: Dict[str, List[str]] = {}
    for tm in raw_team_members:
        tid = str(tm.get("team_id") or "").strip()
        uid = str(tm.get("user_id") or "").strip()
        if tid and uid and uid not in members_by_team.get(tid, []):
            members_by_team.setdefault(tid, []).append(uid)

    def _summarize(subset: List[Dict[str, Any]]) -> Dict[str, Any]:
        tot = len(subset)
        done = sum(1 for x in subset if x["is_completed"])
        delayed = sum(1 for x in subset if x["is_delayed"])
        in_prog = sum(1 for x in subset if x["status"].lower() in {"in progress", "in_progress"})
        return {
            "total_tasks": tot,
            "completed_tasks": done,
            "unfinished_tasks": max(tot - done, 0),
            "in_progress_tasks": in_prog,
            "delayed_tasks_count": delayed,
            "completion_rate_percent": round((done / tot) * 100, 2) if tot else 0.0,
        }

    # Optional name disambiguation
    q = (name_query or "").strip().lower()
    if q and not team_id and not member_id:
        matching_teams = [tm for tm in raw_teams if q in str(tm.get("name") or "").lower()]
        matching_members = [
            {"id": pid, "name": pname}
            for pid, pname in profiles_map.items()
            if q in pname.lower()
        ]
        if len(matching_teams) == 1 and not matching_members:
            team_id = str(matching_teams[0]["id"])
        elif len(matching_members) == 1 and not matching_teams:
            member_id = str(matching_members[0]["id"])
        elif len(matching_teams) + len(matching_members) > 1:
            return {
                "ambiguous": True,
                "message": "Multiple teams/members match that name. Please clarify.",
                "matching_teams": matching_teams,
                "matching_members": matching_members,
            }

    if member_id:
        mid = str(member_id).strip()
        scoped = [t for t in tasks if mid in t["assignee_ids"]]
        result = {
            "scope": "member",
            "member_id": mid,
            "member_name": profiles_map.get(mid, f"Member-{mid[:6]}"),
            "metrics": _summarize(scoped),
            "delayed_tasks": [
                {"title": t["title"], "due_date": t["due_date"], "priority": t["priority"]}
                for t in scoped
                if t["is_delayed"]
            ][:5],
        }
        _cache_set(cache_key, result)
        return result

    if team_id:
        tid = str(team_id).strip()
        tm_obj = next((x for x in raw_teams if str(x.get("id")) == tid), None)
        t_member_ids = set(members_by_team.get(tid, []))
        scoped = [
            t
            for t in tasks
            if t["team_id"] == tid or any(aid in t_member_ids for aid in t["assignee_ids"])
        ]
        result = {
            "scope": "team",
            "team_id": tid,
            "team_name": tm_obj.get("name") if tm_obj else tid,
            "member_count": len(t_member_ids),
            "metrics": _summarize(scoped),
        }
        _cache_set(cache_key, result)
        return result

    # Overview of all teams & members
    teams_out = []
    for tm in raw_teams:
        tid = str(tm.get("id") or "")
        t_mids = set(members_by_team.get(tid, []))
        scoped = [
            t for t in tasks if t["team_id"] == tid or any(aid in t_mids for aid in t["assignee_ids"])
        ]
        teams_out.append(
            {
                "team_id": tid,
                "team_name": tm.get("name") or "",
                "member_count": len(t_mids),
                "metrics": _summarize(scoped),
            }
        )

    members_out = []
    for pid, pname in sorted(profiles_map.items(), key=lambda x: x[1].lower()):
        scoped = [t for t in tasks if pid in t["assignee_ids"]]
        members_out.append(
            {
                "member_id": pid,
                "member_name": pname,
                "metrics": _summarize(scoped),
            }
        )

    result = {
        "scope": "overview",
        "teams": teams_out,
        "members": members_out,
        "note": "Task counts do not measure effort or employee productivity.",
    }
    _cache_set(cache_key, result)
    return result


def get_budget_summary(project_id: str, user_id: str) -> Dict[str, Any]:
    """
    STRICT RBAC: Only 'owner' or 'admin' may call this tool.
    Raises HTTP 403 Forbidden for any other role.
    """
    project, role = resolve_project_role(project_id, user_id)
    if not is_privileged_role(role):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only workspace owners and admins can access project budget and expenses.",
        )

    cache_key = (str(project_id), "get_budget_summary", "{}")
    cached = _cache_get(cache_key)
    if cached is not None:
        return cached

    expenses = (
        supabase.table("project_expenses")
        .select("amount, category, status, expense_date")
        .eq("project_id", project_id)
        .execute()
        .data
        or []
    )
    budget = round(float(project.get("budget") or 0.0), 2)
    currency = project.get("currency") or "USD"
    paid = 0.0
    pending = 0.0
    by_category: Dict[str, float] = {}
    for e in expenses:
        amt = float(e.get("amount") or 0.0)
        st = str(e.get("status") or "paid").strip().lower()
        cat = str(e.get("category") or "general").strip()
        by_category[cat] = round(by_category.get(cat, 0.0) + amt, 2)
        if st == "pending":
            pending += amt
        else:
            paid += amt

    paid = round(paid, 2)
    pending = round(pending, 2)
    remaining = round(budget - paid, 2)
    utilization = round((paid / budget) * 100, 2) if budget > 0 else 0.0

    result = {
        "project_id": str(project.get("id") or project_id),
        "project_name": project.get("name") or "",
        "currency": currency,
        "total_budget": budget,
        "paid_expenses": paid,
        "pending_expenses": pending,
        "remaining_budget": remaining,
        "utilization_percent": utilization,
        "is_over_budget": budget > 0 and paid > budget,
        "expenses_count": len(expenses),
        "by_category": by_category,
    }
    _cache_set(cache_key, result)
    return result


def _load_workspace_directory(space_id: Optional[str]) -> Tuple[List[Dict[str, str]], List[Dict[str, str]]]:
    """Return (members, teams) inside the given space for fuzzy assignee/team resolution."""
    members: List[Dict[str, str]] = []
    teams: List[Dict[str, str]] = []
    if not space_id:
        return members, teams

    raw_teams = (
        supabase.table("teams").select("id, name").eq("space_id", space_id).execute().data or []
    )
    for tm in raw_teams:
        tid = str(tm.get("id") or "").strip()
        tname = str(tm.get("name") or "").strip()
        if tid and tname:
            teams.append({"id": tid, "name": tname})

    sm_rows = (
        supabase.table("space_members").select("user_id").eq("space_id", space_id).execute().data
        or []
    )
    user_ids = list({str(r["user_id"]).strip() for r in sm_rows if r.get("user_id")})
    if user_ids:
        prof_rows = (
            supabase.table("profiles")
            .select("id, username, email")
            .in_("id", user_ids)
            .execute()
            .data
            or []
        )
        for p in prof_rows:
            pid = str(p.get("id") or "").strip()
            if not pid:
                continue
            name = (p.get("username") or p.get("email") or f"Member-{pid[:6]}").strip()
            email = str(p.get("email") or "").strip()
            members.append({"id": pid, "name": name, "email": email})

    return members, teams


def _match_member_by_query(
    query: str,
    members: List[Dict[str, str]],
) -> Tuple[Optional[Dict[str, str]], Optional[Dict[str, Any]]]:
    q = (query or "").strip().lower()
    if not q:
        return None, None
    exact = [m for m in members if m["name"].lower() == q or m["email"].lower() == q]
    if len(exact) == 1:
        return exact[0], None
    partial = [m for m in members if q in m["name"].lower() or q in m["email"].lower()]
    if len(partial) == 1:
        return partial[0], None
    if len(partial) > 1:
        return None, {
            "needs_clarification": True,
            "message": f'Multiple workspace members match "{query}". Please specify which one.',
            "candidates": [{"id": m["id"], "name": m["name"], "email": m["email"]} for m in partial],
        }
    return None, {
        "needs_clarification": True,
        "message": f'No workspace member matched "{query}".',
        "available_members": [m["name"] for m in members[:15]],
    }


def _match_team_by_query(
    query: str,
    teams: List[Dict[str, str]],
) -> Tuple[Optional[Dict[str, str]], Optional[Dict[str, Any]]]:
    q = (query or "").strip().lower()
    if not q:
        return None, None
    exact = [t for t in teams if t["name"].lower() == q]
    if len(exact) == 1:
        return exact[0], None
    partial = [t for t in teams if q in t["name"].lower()]
    if len(partial) == 1:
        return partial[0], None
    if len(partial) > 1:
        return None, {
            "needs_clarification": True,
            "message": f'Multiple teams match "{query}". Please clarify.',
            "candidates": partial,
        }
    return None, {
        "needs_clarification": True,
        "message": f'No team matched "{query}".',
        "available_teams": [t["name"] for t in teams[:15]],
    }


def _match_task_by_ref(
    tasks: List[Dict[str, Any]],
    task_id: Optional[str] = None,
    task_title: Optional[str] = None,
) -> Tuple[Optional[Dict[str, Any]], Optional[Dict[str, Any]]]:
    if task_id:
        tid = str(task_id).strip()
        hit = next((t for t in tasks if str(t.get("id")) == tid), None)
        if hit:
            return hit, None
        return None, {"needs_clarification": True, "message": f'Task with id "{tid}" was not found.'}

    q = (task_title or "").strip().lower()
    if not q:
        return None, {
            "needs_clarification": True,
            "message": "Please specify which task title you mean.",
        }

    exact = [t for t in tasks if str(t.get("title") or "").strip().lower() == q]
    if len(exact) == 1:
        return exact[0], None

    partial = [t for t in tasks if q in str(t.get("title") or "").strip().lower()]
    if len(partial) == 1:
        return partial[0], None
    if len(partial) > 1:
        return None, {
            "needs_clarification": True,
            "message": f'Multiple tasks match "{task_title}". Please clarify which task you mean.',
            "candidates": [
                {"id": str(t["id"]), "title": t.get("title"), "status": t.get("status")}
                for t in partial[:10]
            ],
        }
    return None, {
        "needs_clarification": True,
        "message": f'No task matched "{task_title}". Please check the task name or clarify.',
    }


def create_project_task(
    project_id: str,
    user_id: str,
    title: str,
    description: Optional[str] = None,
    status_val: Optional[str] = None,
    priority: Optional[str] = None,
    start_date: Optional[str] = None,
    due_date: Optional[str] = None,
    is_milestone: Optional[bool] = None,
    estimated_hours: Optional[float] = None,
    assignee_name: Optional[str] = None,
    team_name: Optional[str] = None,
    parent_task_title: Optional[str] = None,
) -> Dict[str, Any]:
    project, _ = resolve_project_role(project_id, user_id)
    clean_title = (title or "").strip()
    if not clean_title:
        return {
            "needs_clarification": True,
            "message": "Please provide a title for the new task.",
        }

    space_id = str(project.get("space_id") or "").strip() or None
    members, teams = _load_workspace_directory(space_id)

    assignee_id: Optional[str] = None
    assignee_label: Optional[str] = None
    if assignee_name:
        matched_m, err = _match_member_by_query(assignee_name, members)
        if err:
            return err
        assignee_id = matched_m["id"]  # type: ignore[index]
        assignee_label = matched_m["name"]  # type: ignore[index]

    team_id: Optional[str] = None
    team_label: Optional[str] = None
    if team_name:
        matched_t, err = _match_team_by_query(team_name, teams)
        if err:
            return err
        team_id = matched_t["id"]  # type: ignore[index]
        team_label = matched_t["name"]  # type: ignore[index]

    parent_task_id: Optional[str] = None
    if parent_task_title:
        all_tasks = _fetch_project_tasks(project_id)
        matched_p, err = _match_task_by_ref(all_tasks, task_title=parent_task_title)
        if err:
            return err
        parent_task_id = str(matched_p["id"])  # type: ignore[index]

    statuses = project.get("statuses") if isinstance(project.get("statuses"), list) else []
    default_status = str(statuses[0]).strip() if statuses else "To Do"
    resolved_status = (status_val or "").strip() or default_status
    resolved_priority = (priority or "").strip() or "Medium"

    payload: Dict[str, Any] = {
        "title": clean_title,
        "project_id": str(project_id),
        "created_by": str(user_id),
        "status": resolved_status,
        "priority": resolved_priority,
        "is_milestone": bool(is_milestone) if is_milestone is not None else False,
        "progress": 0.0,
    }
    if description is not None:
        payload["description"] = description
    if start_date:
        parsed_s = parse_due_date(start_date)
        if parsed_s:
            payload["start_date"] = parsed_s.isoformat()
    if due_date:
        parsed_d = parse_due_date(due_date)
        if parsed_d:
            payload["due_date"] = parsed_d.isoformat()
    if estimated_hours is not None:
        payload["estimated_hours"] = max(0.0, float(estimated_hours))
    if assignee_id:
        payload["assignee_id"] = assignee_id
    if team_id:
        payload["team_id"] = team_id
    if parent_task_id:
        payload["parent_task_id"] = parent_task_id

    ins = supabase.table("tasks").insert(payload).execute()
    if not ins.data:
        return {"error": "Failed to create task in database."}

    clear_project_tool_cache(project_id)
    row = ins.data[0]
    return {
        "created": True,
        "task": {
            "id": str(row.get("id")),
            "title": row.get("title"),
            "status": row.get("status"),
            "priority": row.get("priority"),
            "start_date": row.get("start_date"),
            "due_date": row.get("due_date"),
            "is_milestone": row.get("is_milestone"),
            "assignee_name": assignee_label,
            "team_name": team_label,
            "parent_task_id": row.get("parent_task_id"),
        },
    }


def update_project_task(
    project_id: str,
    user_id: str,
    task_id: Optional[str] = None,
    task_title: Optional[str] = None,
    new_title: Optional[str] = None,
    description: Optional[str] = None,
    status_val: Optional[str] = None,
    priority: Optional[str] = None,
    start_date: Optional[str] = None,
    due_date: Optional[str] = None,
    progress: Optional[float] = None,
    estimated_hours: Optional[float] = None,
    is_milestone: Optional[bool] = None,
    assignee_name: Optional[str] = None,
    team_name: Optional[str] = None,
    parent_task_title: Optional[str] = None,
) -> Dict[str, Any]:
    project, _ = resolve_project_role(project_id, user_id)
    all_tasks = _fetch_project_tasks(project_id)
    target, err = _match_task_by_ref(all_tasks, task_id=task_id, task_title=task_title)
    if err:
        return err

    target_id = str(target["id"])  # type: ignore[index]
    space_id = str(project.get("space_id") or "").strip() or None
    members, teams = _load_workspace_directory(space_id)

    updates: Dict[str, Any] = {}
    if new_title is not None and new_title.strip():
        updates["title"] = new_title.strip()
    if description is not None:
        updates["description"] = description
    if status_val is not None and status_val.strip():
        updates["status"] = status_val.strip()
    if priority is not None and priority.strip():
        updates["priority"] = priority.strip()
    if start_date is not None:
        parsed_s = parse_due_date(start_date)
        if not parsed_s:
            return {"needs_clarification": True, "message": f'Invalid start_date "{start_date}". Use YYYY-MM-DD.'}
        updates["start_date"] = parsed_s.isoformat()
    if due_date is not None:
        parsed_d = parse_due_date(due_date)
        if not parsed_d:
            return {"needs_clarification": True, "message": f'Invalid due_date "{due_date}". Use YYYY-MM-DD.'}
        updates["due_date"] = parsed_d.isoformat()
    if progress is not None:
        updates["progress"] = max(0.0, min(100.0, float(progress)))
    if estimated_hours is not None:
        updates["estimated_hours"] = max(0.0, float(estimated_hours))
    if is_milestone is not None:
        updates["is_milestone"] = bool(is_milestone)

    assignee_label: Optional[str] = None
    if assignee_name is not None:
        matched_m, m_err = _match_member_by_query(assignee_name, members)
        if m_err:
            return m_err
        updates["assignee_id"] = matched_m["id"]  # type: ignore[index]
        assignee_label = matched_m["name"]  # type: ignore[index]

    team_label: Optional[str] = None
    if team_name is not None:
        matched_t, t_err = _match_team_by_query(team_name, teams)
        if t_err:
            return t_err
        updates["team_id"] = matched_t["id"]  # type: ignore[index]
        team_label = matched_t["name"]  # type: ignore[index]

    if parent_task_title is not None:
        matched_p, p_err = _match_task_by_ref(all_tasks, task_title=parent_task_title)
        if p_err:
            return p_err
        updates["parent_task_id"] = str(matched_p["id"])  # type: ignore[index]

    if not updates:
        return {
            "needs_clarification": True,
            "message": "Please tell me what you would like to update on this task (e.g., status, priority, due date, milestone, or assignee).",
        }

    upd_res = supabase.table("tasks").update(updates).eq("id", target_id).execute()
    if not upd_res.data:
        return {"error": "Failed to update task in database."}

    clear_project_tool_cache(project_id)
    row = upd_res.data[0]
    return {
        "updated": True,
        "changed_fields": list(updates.keys()),
        "task": {
            "id": str(row.get("id")),
            "title": row.get("title"),
            "status": row.get("status"),
            "priority": row.get("priority"),
            "start_date": row.get("start_date"),
            "due_date": row.get("due_date"),
            "progress": row.get("progress"),
            "is_milestone": row.get("is_milestone"),
            "assignee_name": assignee_label,
            "team_name": team_label,
        },
    }


def add_task_comment(
    project_id: str,
    user_id: str,
    content: str,
    task_id: Optional[str] = None,
    task_title: Optional[str] = None,
) -> Dict[str, Any]:
    """Add a comment to a task or subtask in the current project."""
    from app.modules.pmp.services.comment_service import CommentService

    resolve_project_role(project_id, user_id)
    clean_content = (content or "").strip()
    if not clean_content:
        return {
            "needs_clarification": True,
            "message": "Please provide the comment text you want to post.",
        }

    all_tasks = _fetch_project_tasks(project_id)
    target, err = _match_task_by_ref(all_tasks, task_id=task_id, task_title=task_title)
    if err:
        return err

    target_id = str(target["id"])  # type: ignore[index]
    target_title = str(target.get("title") or "")  # type: ignore[index]
    comment = CommentService.create_comment(target_id, user_id, clean_content)
    clear_project_tool_cache(project_id)
    return {
        "comment_added": True,
        "task_id": target_id,
        "task_title": target_title,
        "comment_id": str((comment or {}).get("id") or ""),
        "content": clean_content,
    }


def build_tool_schemas(role: str) -> List[Dict[str, Any]]:
    """
    Build OpenAI tool definitions filtered strictly by role.
    get_budget_summary is NEVER exposed to non-owner/admin roles.
    """
    tools: List[Dict[str, Any]] = [
        {
            "type": "function",
            "function": {
                "name": "get_project_task_summary",
                "description": (
                    "Get live task counts (total, completed, unfinished, in-progress, delayed), "
                    "completion rate, milestones summary, and recent activities for the current project."
                ),
                "parameters": {"type": "object", "properties": {}, "required": []},
            },
        },
        {
            "type": "function",
            "function": {
                "name": "list_delayed_tasks",
                "description": "List overdue/delayed tasks in the current project with title, status, priority, and due date.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "limit": {
                            "type": "integer",
                            "description": "Maximum number of delayed tasks to return (1-25).",
                            "default": 10,
                        }
                    },
                    "required": [],
                },
            },
        },
        {
            "type": "function",
            "function": {
                "name": "get_team_or_member_workload",
                "description": (
                    "Get task metrics for all teams/members in the project, or filter by team_id, "
                    "member_id, or name_query."
                ),
                "parameters": {
                    "type": "object",
                    "properties": {
                        "team_id": {"type": "string"},
                        "member_id": {"type": "string"},
                        "name_query": {"type": "string", "description": "Optional team or member name to search for."},
                    },
                    "required": [],
                },
            },
        },
        {
            "type": "function",
            "function": {
                "name": "create_task",
                "description": (
                    "Create a new task or subtask in the current project. Supports setting title, description, "
                    "status, priority, start_date (YYYY-MM-DD), due_date (YYYY-MM-DD), is_milestone, "
                    "assignee_name (workspace member), team_name, and parent_task_title."
                ),
                "parameters": {
                    "type": "object",
                    "properties": {
                        "title": {"type": "string", "description": "Task title."},
                        "description": {"type": "string"},
                        "status": {"type": "string"},
                        "priority": {"type": "string", "description": "Low, Medium, or High."},
                        "start_date": {"type": "string", "description": "YYYY-MM-DD"},
                        "due_date": {"type": "string", "description": "YYYY-MM-DD"},
                        "is_milestone": {"type": "boolean"},
                        "estimated_hours": {"type": "number"},
                        "assignee_name": {"type": "string", "description": "Workspace member name or email."},
                        "team_name": {"type": "string", "description": "Workspace team name."},
                        "parent_task_title": {"type": "string", "description": "Optional parent task title if creating a subtask."},
                    },
                    "required": ["title"],
                },
            },
        },
        {
            "type": "function",
            "function": {
                "name": "update_task",
                "description": (
                    "Update any field on an existing task in the current project (make it a milestone, change due/start date, "
                    "change priority or status, rename, update description/progress/hours, assign to a workspace member or team, "
                    "or move under a parent task)."
                ),
                "parameters": {
                    "type": "object",
                    "properties": {
                        "task_id": {"type": "string", "description": "Exact task ID if known."},
                        "task_title": {"type": "string", "description": "Current task title (supports partial match)."},
                        "new_title": {"type": "string"},
                        "description": {"type": "string"},
                        "status": {"type": "string"},
                        "priority": {"type": "string", "description": "Low, Medium, or High."},
                        "start_date": {"type": "string", "description": "YYYY-MM-DD"},
                        "due_date": {"type": "string", "description": "YYYY-MM-DD"},
                        "progress": {"type": "number", "description": "0 to 100"},
                        "estimated_hours": {"type": "number"},
                        "is_milestone": {"type": "boolean"},
                        "assignee_name": {"type": "string", "description": "Workspace member name or email to assign."},
                        "team_name": {"type": "string", "description": "Workspace team name to assign."},
                        "parent_task_title": {"type": "string"},
                    },
                    "required": [],
                },
            },
        },
        {
            "type": "function",
            "function": {
                "name": "add_task_comment",
                "description": (
                    "Post a comment on an existing task or subtask in the current project. "
                    "Use this when the user asks to write/add a comment on a task or subtask."
                ),
                "parameters": {
                    "type": "object",
                    "properties": {
                        "task_id": {"type": "string", "description": "Exact task or subtask ID if known."},
                        "task_title": {"type": "string", "description": "Task or subtask title (supports partial match)."},
                        "content": {"type": "string", "description": "The comment text to add."},
                    },
                    "required": ["content"],
                },
            },
        },
        {
            "type": "function",
            "function": {
                "name": "draft_meeting_invitation",
                "description": (
                    "Create or update a meeting invitation draft and resolve project recipients when the user asks "
                    "to schedule/invite/send a meeting (e.g. 'اعمل اجتماع بكرة الساعة 6' or 'schedule a sync tomorrow')."
                ),
                "parameters": {
                    "type": "object",
                    "properties": {
                        "instruction": {
                            "type": "string",
                            "description": "The user's meeting request text verbatim.",
                        }
                    },
                    "required": ["instruction"],
                },
            },
        },
    ]

    if is_privileged_role(role):
        tools.append(
            {
                "type": "function",
                "function": {
                    "name": "get_budget_summary",
                    "description": (
                        "Get project budget, paid expenses, pending expenses, remaining budget, "
                        "utilization percentage, and breakdown by category. Only available to Owner/Admin."
                    ),
                    "parameters": {"type": "object", "properties": {}, "required": []},
                },
            }
        )

    return tools
