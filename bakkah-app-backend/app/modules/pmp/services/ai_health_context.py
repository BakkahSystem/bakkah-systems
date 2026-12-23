import datetime
import importlib.util
import json
import os
import sys
import types
from collections import Counter
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
import httpx
from fastapi import HTTPException, status

from app.core.config import settings
from app.core.database import supabase

_AI_PARENT_PKG_NAME = "_bakkah_ai_pkg"


def _ensure_ai_parent_package(pkg_dir: Path) -> None:
    if _AI_PARENT_PKG_NAME not in sys.modules:
        pkg_mod = types.ModuleType(_AI_PARENT_PKG_NAME)
        pkg_mod.__path__ = [str(pkg_dir)]
        pkg_mod.__package__ = _AI_PARENT_PKG_NAME
        sys.modules[_AI_PARENT_PKG_NAME] = pkg_mod


def _find_ai_pkg_dir() -> Optional[Path]:
    current = Path(__file__).resolve()
    for parent in current.parents:
        candidates = [
            parent / "ai" / "ai_analytics",
            parent / "ai" / "ai-analytics",
            parent / "bakkah-app-ai" / "ai_analytics",
            parent / "bakkah-app-ai" / "ai-analytics",
            parent / "ai_analytics",
            parent / "ai-analytics",
        ]
        for candidate in candidates:
            if candidate.exists() and candidate.is_dir():
                return candidate
    return None


def _load_module_from_path(module_alias: str, file_path: Path) -> Any:
    if module_alias in sys.modules:
        return sys.modules[module_alias]
    if not file_path.exists():
        return None
    full_name = f"{_AI_PARENT_PKG_NAME}.{module_alias}" if AI_PKG_DIR else module_alias
    if full_name in sys.modules:
        return sys.modules[full_name]
    spec = importlib.util.spec_from_file_location(full_name, str(file_path))
    if spec is None or spec.loader is None:
        return None
    mod = importlib.util.module_from_spec(spec)
    mod.__package__ = _AI_PARENT_PKG_NAME
    sys.modules[full_name] = mod
    sys.modules[module_alias] = mod
    spec.loader.exec_module(mod)
    return mod


AI_PKG_DIR = _find_ai_pkg_dir()
if AI_PKG_DIR:
    _ensure_ai_parent_package(AI_PKG_DIR)
    if str(AI_PKG_DIR.parent) not in sys.path:
        sys.path.insert(0, str(AI_PKG_DIR.parent))

_dashboard_mod = _load_module_from_path("dashboard", AI_PKG_DIR / "dashboard.py") if AI_PKG_DIR else None
_llm_mod = _load_module_from_path("llm", AI_PKG_DIR / "llm.py") if AI_PKG_DIR else None
_member_mod = (
    _load_module_from_path("member_analytics", AI_PKG_DIR / "member_analytics.py")
    if AI_PKG_DIR
    else None
)
_team_mod = (
    _load_module_from_path("team_analytics", AI_PKG_DIR / "team_analytics.py")
    if AI_PKG_DIR
    else None
)

generate_ai_dashboard = getattr(_dashboard_mod, "generate_ai_dashboard", None)
get_ai_llm_client = getattr(_llm_mod, "get_client", None)
generate_ai_member_dashboard = getattr(_member_mod, "generate_ai_member_dashboard", None)
generate_ai_team_dashboard = getattr(_team_mod, "generate_ai_team_dashboard", None)


_DASHBOARD_CACHE: Dict[Tuple[str, str, Optional[str], Optional[str]], Dict[str, Any]] = {}
_LAST_ENV_SIGNATURE: Optional[Tuple[Optional[str], ...]] = None

COMPLETED_STATUS = "done"
STANDARD_STATUS_BUCKETS = {"done", "in progress", "in_progress", "to do", "todo"}


def get_cached_dashboard(
    key: Tuple[str, str, Optional[str], Optional[str]],
) -> Optional[Dict[str, Any]]:
    return _DASHBOARD_CACHE.get(key)


def set_cached_dashboard(
    key: Tuple[str, str, Optional[str], Optional[str]],
    value: Dict[str, Any],
) -> None:
    _DASHBOARD_CACHE[key] = value


def invalidate_project_dashboard_cache(project_id: str) -> None:
    pid = str(project_id).strip()
    keys_to_remove = [k for k in _DASHBOARD_CACHE if k[0] == pid]
    for k in keys_to_remove:
        _DASHBOARD_CACHE.pop(k, None)


def sync_ai_env_from_settings() -> None:
    global _LAST_ENV_SIGNATURE

    groq_key = getattr(settings, "GROQ_API_KEY", None) or os.getenv("GROQ_API_KEY")
    groq_url = getattr(settings, "GROQ_BASE_URL", None) or os.getenv("GROQ_BASE_URL")
    groq_model = (
        getattr(settings, "GROQ_MODEL", None)
        or getattr(settings, "GROQ_DEFAULT_MODEL", None)
        or os.getenv("GROQ_MODEL")
    )

    openrouter_key = getattr(settings, "OPENROUTER_API_KEY", None) or os.getenv("OPENROUTER_API_KEY")
    openrouter_url = getattr(settings, "OPENROUTER_BASE_URL", None) or os.getenv("OPENROUTER_BASE_URL")
    openrouter_model = (
        getattr(settings, "OPENROUTER_MODEL", None)
        or getattr(settings, "OPENROUTER_DEFAULT_MODEL", None)
        or os.getenv("OPENROUTER_MODEL")
    )

    api_key = groq_key or openrouter_key
    base_url = groq_url or openrouter_url or ("https://api.groq.com/openai/v1" if groq_key else None)
    model_val = groq_model or openrouter_model

    signature = (
        groq_key,
        groq_url,
        groq_model,
        openrouter_key,
        openrouter_url,
        openrouter_model,
        api_key,
        base_url,
        model_val,
    )
    if signature == _LAST_ENV_SIGNATURE:
        return

    if groq_key:
        os.environ["GROQ_API_KEY"] = groq_key
    if groq_url:
        os.environ["GROQ_BASE_URL"] = groq_url
    if groq_model:
        os.environ["GROQ_MODEL"] = groq_model

    if openrouter_key:
        os.environ["OPENROUTER_API_KEY"] = openrouter_key
    if openrouter_url:
        os.environ["OPENROUTER_BASE_URL"] = openrouter_url
    if openrouter_model:
        os.environ["OPENROUTER_MODEL"] = openrouter_model

    # Bridge generic/OpenAI-compatible vars for downstream agents
    if api_key:
        os.environ["OPENAI_API_KEY"] = api_key
    if base_url:
        os.environ["OPENAI_BASE_URL"] = base_url
    if model_val:
        os.environ["OPENAI_MODEL"] = model_val

    if callable(get_ai_llm_client):
        try:
            get_ai_llm_client.cache_clear()
        except AttributeError:
            pass

    _LAST_ENV_SIGNATURE = signature


sync_ai_env_from_settings()


def _extract_task_assignee_ids(task: Dict[str, Any]) -> List[str]:
    ids: List[str] = []
    for field in ("assignee_id", "assigned_to", "member_id", "user_id", "profile_id"):
        val = task.get(field)
        if val:
            s = str(val).strip()
            if s and s not in ids:
                ids.append(s)

    for list_field in ("assignees", "assignee_ids", "member_ids"):
        raw_list = task.get(list_field)
        if isinstance(raw_list, list):
            for item in raw_list:
                if isinstance(item, dict):
                    s = str(item.get("id") or item.get("user_id") or "").strip()
                else:
                    s = str(item or "").strip()
                if s and s not in ids:
                    ids.append(s)
    return ids


def verify_project_access(project_id: str, user_id: str) -> Dict[str, Any]:
    proj_res = (
        supabase.table("projects")
        .select("*")
        .eq("id", project_id)
        .execute()
    )
    if not proj_res.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found",
        )

    project = proj_res.data[0]
    space_id = project.get("space_id")

    if space_id:
        space_res = (
            supabase.table("spaces")
            .select("id, owner_id")
            .eq("id", space_id)
            .execute()
        )
        space = space_res.data[0] if space_res.data else None
        is_owner = bool(space and str(space.get("owner_id")) == str(user_id))

        member_res = (
            supabase.table("space_members")
            .select("role")
            .eq("space_id", space_id)
            .eq("user_id", user_id)
            .execute()
        )
        member_role = (
            str((member_res.data[0] if member_res.data else {}).get("role") or "")
            .strip()
            .lower()
        )
        is_allowed_role = is_owner or (member_role in {"owner", "admin"})

        if not is_allowed_role:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only workspace owners and admins can access the AI Health dashboard.",
            )

    return project


def parse_due_date(raw_due_date: Any) -> Optional[datetime.date]:
    if not raw_due_date:
        return None
    if isinstance(raw_due_date, datetime.datetime):
        return raw_due_date.date()
    if isinstance(raw_due_date, datetime.date):
        return raw_due_date
    if isinstance(raw_due_date, str):
        date_part = raw_due_date.strip()[:10]
        try:
            return datetime.date.fromisoformat(date_part)
        except ValueError:
            return None
    return None


def is_completed_status(raw_status: Any) -> bool:
    return (raw_status or "").strip().lower() == COMPLETED_STATUS


def is_milestone_task(task: Dict[str, Any]) -> bool:
    if bool(task.get("is_milestone")):
        return True
    task_type = (task.get("type") or task.get("task_type") or "").strip().lower()
    return task_type == "milestone"


def compute_group_metrics(group_tasks: List[Dict[str, Any]]) -> Dict[str, Any]:
    total = len(group_tasks)
    completed = sum(1 for t in group_tasks if t["is_completed"] is True)
    delayed = sum(1 for t in group_tasks if t["is_delayed"] is True)
    in_progress = sum(
        1
        for t in group_tasks
        if (t.get("status") or "").strip().lower() in {"in progress", "in_progress"}
    )
    unfinished = max(total - completed, 0)
    completion_rate = round((completed / total) * 100, 2) if total > 0 else 0.0
    by_status = dict(Counter((t.get("status") or "To Do").strip() for t in group_tasks))
    by_priority = dict(Counter((t.get("priority") or "Normal").strip() for t in group_tasks))

    return {
        "total_tasks": total,
        "completed_tasks": completed,
        "unfinished_tasks": unfinished,
        "in_progress_tasks": in_progress,
        "delayed_tasks_count": delayed,
        "completion_rate": completion_rate,
        "by_status": by_status,
        "by_priority": by_priority,
    }


def _collect_all_members(project_data: Dict[str, Any]) -> List[Dict[str, Any]]:
    flat: List[Dict[str, Any]] = []
    seen = set()
    for tm in project_data.get("teams") or []:
        for mem in tm.get("members") or []:
            mid = str(mem.get("id") or mem.get("user_id") or "").strip()
            if mid and mid not in seen:
                seen.add(mid)
                flat.append(mem)
    return flat


def _strip_markdown_fences(text: str) -> str:
    cleaned = text.strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        cleaned = "\n".join(lines).strip()
    return cleaned


def generate_scoped_ai_summary(
    context_label: str,
    metrics: Dict[str, Any],
    fallback_summary: str,
) -> Tuple[str, str]:
    sync_ai_env_from_settings()

    api_key = (
        getattr(settings, "GROQ_API_KEY", None)
        or os.getenv("GROQ_API_KEY")
        or getattr(settings, "OPENROUTER_API_KEY", None)
    )
    if not api_key:
        return fallback_summary, "fallback"

    model_name = (
        getattr(settings, "GROQ_MODEL", None)
        or getattr(settings, "GROQ_DEFAULT_MODEL", None)
        or os.getenv("GROQ_MODEL")
        or getattr(settings, "OPENROUTER_MODEL", None)
        or "openai/gpt-oss-120b"
    )
    base_url = (
        getattr(settings, "GROQ_BASE_URL", None)
        or os.getenv("GROQ_BASE_URL")
        or "[https://api.groq.com/openai/v1](https://api.groq.com/openai/v1)"
    ).strip()

    endpoint = (
        base_url
        if base_url.endswith("/chat/completions")
        else f"{base_url.rstrip('/')}/chat/completions"
    )

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "User-Agent": "curl/8.0",
    }

    prompt_payload = {
        "scope": context_label,
        "metrics": metrics,
        "instruction": (
            "Write a concise 2-sentence executive status summary based strictly on the provided metrics. "
            "Do not invent numbers."
        ),
    }

    try:
        with httpx.Client(timeout=30.0) as client:
            resp = client.post(
                endpoint,
                headers=headers,
                json={
                    "model": model_name,
                    "messages": [
                        {
                            "role": "system",
                            "content": "You are a concise project health assistant. Rely only on given metrics.",
                        },
                        {"role": "user", "content": json.dumps(prompt_payload, ensure_ascii=False)},
                    ],
                    "temperature": 0.1,
                },
            )
            resp.raise_for_status()
            body = resp.json()
            content = _strip_markdown_fences(
                (((body.get("choices") or [{}])[0]).get("message") or {}).get("content") or ""
            )
            if content:
                return content, "available"
    except Exception as exc:
        print(f"[AI Health Summary Warning] LLM fallback triggered: {exc}")

    
    return fallback_summary, "fallback"


def _build_scoped_charts_and_kpis(
    scoped_tasks: List[Dict[str, Any]],
    total_label: str = "Total Tasks",
    extra_kpis: Optional[List[Dict[str, Any]]] = None,
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]], List[Dict[str, Any]]]:
    metrics = compute_group_metrics(scoped_tasks)
    kpis: List[Dict[str, Any]] = [
        {"id": "total_tasks", "label": total_label, "value": metrics["total_tasks"]},
        {"id": "completed_tasks", "label": "Completed Tasks", "value": metrics["completed_tasks"]},
        {"id": "in_progress_tasks", "label": "In Progress Tasks", "value": metrics["in_progress_tasks"]},
        {"id": "unfinished_tasks", "label": "Unfinished Tasks", "value": metrics["unfinished_tasks"]},
        {"id": "delayed_tasks", "label": "Delayed Tasks", "value": metrics["delayed_tasks_count"]},
        {
            "id": "completion_rate",
            "label": "Completion Rate",
            "value": metrics["completion_rate"],
            "unit": "%",
        },
    ]
    if extra_kpis:
        kpis.extend(extra_kpis)

    status_items = [{"label": k, "value": v} for k, v in metrics["by_status"].items()]
    priority_items = [{"label": k, "value": v} for k, v in metrics["by_priority"].items()]

    charts: List[Dict[str, Any]] = [
        {
            "id": "tasks_by_status",
            "title": "Task Status Distribution",
            "type": "donut",
            "items": status_items,
        },
        {
            "id": "tasks_by_priority",
            "title": "Task Priority Distribution",
            "type": "bar",
            "items": priority_items,
        },
    ]

    delayed_tasks = [
        {
            "id": t.get("id"),
            "title": t.get("title") or "Untitled Task",
            "status": t.get("status") or "To Do",
            "priority": t.get("priority") or "Normal",
            "due_date": t.get("due_date"),
        }
        for t in scoped_tasks
        if t.get("is_delayed") is True
    ]

    return kpis, charts, delayed_tasks


def build_team_dashboard_fallback(
    project_data: Dict[str, Any],
    team_id: Optional[str],
) -> Dict[str, Any]:
    teams = project_data.get("teams") or []
    selected_team = next(
        (t for t in teams if str(t.get("id")).strip() == str(team_id or "").strip()),
        teams[0] if teams else None,
    )
    resolved_tid = str(selected_team.get("id")).strip() if selected_team else ""
    team_name = str(selected_team.get("name") or "Team") if selected_team else "Team"
    project_name = str((project_data.get("project") or {}).get("name") or "")

    team_member_ids = {
        str(m.get("id") or m.get("user_id") or "").strip()
        for m in ((selected_team or {}).get("members") or [])
        if str(m.get("id") or m.get("user_id") or "").strip()
    }

    all_tasks = project_data.get("tasks") or []
    scoped_tasks = [
        t
        for t in all_tasks
        if (resolved_tid and str(t.get("team_id") or "").strip() == resolved_tid)
        or (team_member_ids and any(aid in team_member_ids for aid in (t.get("assignee_ids") or [])))
    ]

    kpis, charts, delayed_tasks = _build_scoped_charts_and_kpis(
        scoped_tasks,
        total_label="Team Tasks",
        extra_kpis=[
            {
                "id": "team_members",
                "label": "Team Members",
                "value": len(team_member_ids),
            }
        ],
    )

    metrics = compute_group_metrics(scoped_tasks)
    fallback_summary = (
        f"Team '{team_name}' currently has {metrics['total_tasks']} task(s), "
        f"{metrics['completed_tasks']} completed ({metrics['completion_rate']}%), "
        f"and {metrics['delayed_tasks_count']} delayed task(s)."
    )
    summary_text, ai_status = generate_scoped_ai_summary(
        f"Team: {team_name} (Project: {project_name})",
        metrics,
        fallback_summary,
    )

    return {
        "title": "Team Health Dashboard",
        "project_name": project_name,
        "team_id": resolved_tid,
        "team_name": team_name,
        "kpis": kpis,
        "charts": charts,
        "delayed_tasks": delayed_tasks,
        "teams": teams,
        "members": _collect_all_members(project_data),
        "ai_status": ai_status,
        "executive_summary": {
            "projectHealth": "at_risk" if metrics["delayed_tasks_count"] > 0 else "on_track",
            "summary": summary_text,
            "highlights": [
                f"Total tasks in scope: {metrics['total_tasks']}",
                f"In progress: {metrics['in_progress_tasks']}",
                f"Delayed tasks: {metrics['delayed_tasks_count']}",
            ],
        },
        "recommendations": [],
        "warnings": [],
        "data_limitations": [],
    }


def build_member_dashboard_fallback(
    project_data: Dict[str, Any],
    team_id: Optional[str],
    member_id: Optional[str],
) -> Dict[str, Any]:
    teams = project_data.get("teams") or []
    selected_team = next(
        (t for t in teams if str(t.get("id")).strip() == str(team_id or "").strip()),
        teams[0] if teams else None,
    )
    team_name = str(selected_team.get("name") or "Team") if selected_team else ""
    project_name = str((project_data.get("project") or {}).get("name") or "")

    all_members = _collect_all_members(project_data)
    target_mid = str(member_id or "").strip()
    selected_member = next(
        (
            m
            for m in all_members
            if str(m.get("id") or m.get("user_id") or "").strip() == target_mid
        ),
        None,
    )
    resolved_mid = str(
        (selected_member or {}).get("id")
        or (selected_member or {}).get("user_id")
        or target_mid
        or ""
    ).strip()
    member_name = str(
        (selected_member or {}).get("name")
        or (selected_member or {}).get("username")
        or (f"Member-{resolved_mid[:6]}" if resolved_mid else "Member")
    )

    all_tasks = project_data.get("tasks") or []
    scoped_tasks = [
        t
        for t in all_tasks
        if resolved_mid and resolved_mid in (t.get("assignee_ids") or [])
    ]

    kpis, charts, delayed_tasks = _build_scoped_charts_and_kpis(
        scoped_tasks,
        total_label="Assigned Tasks",
    )

    metrics = compute_group_metrics(scoped_tasks)
    fallback_summary = (
        f"{member_name} has {metrics['total_tasks']} assigned task(s), "
        f"{metrics['completed_tasks']} completed ({metrics['completion_rate']}%), "
        f"and {metrics['delayed_tasks_count']} delayed task(s)."
        if metrics["total_tasks"] > 0
        else f"The selected member ({member_name}) has zero assigned tasks across all status categories as of the report date."
    )
    summary_text, ai_status = generate_scoped_ai_summary(
        f"Member: {member_name} (Team: {team_name}, Project: {project_name})",
        metrics,
        fallback_summary,
    )

    return {
        "title": "Member Health Dashboard",
        "project_name": project_name,
        "team_id": str(selected_team.get("id")).strip() if selected_team else (team_id or ""),
        "team_name": team_name,
        "member_id": resolved_mid,
        "member_name": member_name,
        "kpis": kpis,
        "charts": charts,
        "delayed_tasks": delayed_tasks,
        "teams": teams,
        "members": all_members,
        "ai_status": ai_status,
        "executive_summary": {
            "projectHealth": "at_risk" if metrics["delayed_tasks_count"] > 0 else "on_track",
            "summary": summary_text,
            "highlights": [
                f"Assigned tasks: {metrics['total_tasks']}",
                f"Completed tasks: {metrics['completed_tasks']}",
                f"Delayed tasks: {metrics['delayed_tasks_count']}",
            ],
        },
        "recommendations": [],
        "warnings": [],
        "data_limitations": [],
    }


def build_project_ai_input(
    project_id: str,
    user_id: str,
    activities_limit: int = 25,
    comments_limit: int = 25,
) -> Dict[str, Any]:
    try:
        project = verify_project_access(project_id, user_id)
        today_date = datetime.date.today()
        report_date = datetime.datetime.now(datetime.timezone.utc).isoformat()

        tasks_res = (
            supabase.table("tasks")
            .select("*")
            .eq("project_id", project_id)
            .execute()
        )
        raw_tasks: List[Dict[str, Any]] = tasks_res.data or []
        task_ids = [str(t["id"]) for t in raw_tasks if t.get("id") is not None]

        expenses_res = (
            supabase.table("project_expenses")
            .select("*")
            .eq("project_id", project_id)
            .order("expense_date", desc=True)
            .execute()
        )
        raw_expenses: List[Dict[str, Any]] = expenses_res.data or []

        space_id = project.get("space_id")
        raw_teams: List[Dict[str, Any]] = []
        raw_team_members: List[Dict[str, Any]] = []
        if space_id:
            teams_res = (
                supabase.table("teams")
                .select("*")
                .eq("space_id", space_id)
                .execute()
            )
            raw_teams = teams_res.data or []
            team_ids = [str(tm["id"]) for tm in raw_teams if tm.get("id") is not None]
            if team_ids:
                members_res = (
                    supabase.table("team_members")
                    .select("*")
                    .in_("team_id", team_ids)
                    .execute()
                )
                raw_team_members = members_res.data or []

        raw_activities: List[Dict[str, Any]] = []
        raw_comments: List[Dict[str, Any]] = []
        if task_ids:
            act_res = (
                supabase.table("task_activities")
                .select("*")
                .in_("task_id", task_ids)
                .order("created_at", desc=True)
                .limit(activities_limit + 1)
                .execute()
            )
            raw_activities = act_res.data or []

            com_res = (
                supabase.table("task_comments")
                .select("*")
                .in_("task_id", task_ids)
                .order("created_at", desc=True)
                .limit(comments_limit + 1)
                .execute()
            )
            raw_comments = com_res.data or []

        profile_ids = set()
        for t in raw_tasks:
            for aid in _extract_task_assignee_ids(t):
                profile_ids.add(aid)
        for m in raw_team_members:
            if m.get("user_id"):
                profile_ids.add(str(m["user_id"]).strip())
        for a in raw_activities[:activities_limit]:
            if a.get("user_id"):
                profile_ids.add(str(a["user_id"]).strip())
        for c in raw_comments[:comments_limit]:
            if c.get("user_id"):
                profile_ids.add(str(c["user_id"]).strip())

        profiles_map: Dict[str, str] = {}
        if profile_ids:
            prof_res = (
                supabase.table("profiles")
                .select("id, username")
                .in_("id", list(profile_ids))
                .execute()
            )
            for p in prof_res.data or []:
                pid = str(p.get("id") or "").strip()
                if pid:
                    profiles_map[pid] = p.get("username") or f"Member-{pid[:6]}"

        total_tasks = len(raw_tasks)
        completed_tasks = 0
        in_progress_tasks = 0
        todo_tasks = 0
        other_status_tasks = 0
        delayed_tasks_count = 0

        by_status: Dict[str, int] = {}
        by_priority: Dict[str, int] = {}
        tasks_payload: List[Dict[str, Any]] = []

        missing_due_date_tasks = 0
        unassigned_tasks = 0
        custom_status_tasks = 0

        milestone_items: List[Dict[str, Any]] = []
        completed_milestones = 0

        for t in raw_tasks:
            raw_status_val = (t.get("status") or "To Do").strip()
            status_key = raw_status_val.lower()
            priority_val = (t.get("priority") or "Normal").strip()

            by_status[raw_status_val] = by_status.get(raw_status_val, 0) + 1
            by_priority[priority_val] = by_priority.get(priority_val, 0) + 1

            is_completed = is_completed_status(raw_status_val)
            parsed_due = parse_due_date(t.get("due_date"))
            is_delayed = bool(
                not is_completed and parsed_due is not None and parsed_due < today_date
            )

            if is_completed:
                completed_tasks += 1
            elif status_key in {"in progress", "in_progress"}:
                in_progress_tasks += 1
            elif status_key in {"to do", "todo"}:
                todo_tasks += 1
            else:
                other_status_tasks += 1
                if status_key not in STANDARD_STATUS_BUCKETS:
                    custom_status_tasks += 1

            if is_delayed:
                delayed_tasks_count += 1

            if parsed_due is None:
                missing_due_date_tasks += 1

            assignee_ids = _extract_task_assignee_ids(t)
            assignee_id = assignee_ids[0] if assignee_ids else None
            team_id = str(t["team_id"]).strip() if t.get("team_id") else None

            if not assignee_ids and not team_id:
                unassigned_tasks += 1

            if is_milestone_task(t):
                if is_completed:
                    completed_milestones += 1
                milestone_items.append(
                    {
                        "id": str(t.get("id")),
                        "title": t.get("title") or "",
                        "status": raw_status_val,
                        "due_date": parsed_due.isoformat() if parsed_due else None,
                        "is_completed": is_completed,
                    }
                )

            tasks_payload.append(
                {
                    "id": str(t.get("id")),
                    "title": t.get("title") or "",
                    "status": raw_status_val,
                    "priority": priority_val,
                    "due_date": parsed_due.isoformat() if parsed_due else None,
                    "is_completed": is_completed,
                    "is_delayed": is_delayed,
                    "assignee_id": assignee_id,
                    "assignee_ids": assignee_ids,
                    "team_id": team_id,
                    "parent_task_id": str(t["parent_task_id"]) if t.get("parent_task_id") else None,
                }
            )

        completion_rate = (
            round((completed_tasks / total_tasks) * 100, 2) if total_tasks > 0 else 0.0
        )

        budget = round(float(project.get("budget") or 0.0), 2)
        currency = project.get("currency") or "USD"

        paid_expenses = 0.0
        pending_expenses = 0.0
        total_logged_expenses = 0.0
        by_category: Dict[str, float] = {}
        expenses_payload: List[Dict[str, Any]] = []
        expenses_missing_date = 0

        for exp in raw_expenses:
            amt = float(exp.get("amount") or 0.0)
            exp_status = (exp.get("status") or "paid").strip().lower()
            cat = (exp.get("category") or "general").strip()
            exp_date = exp.get("expense_date")

            total_logged_expenses += amt
            by_category[cat] = round(by_category.get(cat, 0.0) + amt, 2)

            if exp_status == "pending":
                pending_expenses += amt
            else:
                paid_expenses += amt

            if not exp_date:
                expenses_missing_date += 1

            expenses_payload.append(
                {
                    "id": str(exp.get("id")),
                    "title": exp.get("title") or "",
                    "amount": round(amt, 2),
                    "category": cat,
                    "status": exp_status,
                    "expense_date": str(exp_date)[:10] if exp_date else None,
                    "task_id": str(exp["task_id"]) if exp.get("task_id") else None,
                }
            )

        paid_expenses = round(paid_expenses, 2)
        pending_expenses = round(pending_expenses, 2)
        total_logged_expenses = round(total_logged_expenses, 2)
        remaining_budget = round(budget - paid_expenses, 2)
        paid_percentage = round((paid_expenses / budget) * 100, 2) if budget > 0 else 0.0
        is_over_budget = budget > 0 and paid_expenses > budget

        members_by_team: Dict[str, List[str]] = {}
        for m in raw_team_members:
            tid = str(m.get("team_id") or "").strip()
            uid = str(m.get("user_id") or "").strip()
            if tid and uid and uid not in members_by_team.get(tid, []):
                members_by_team.setdefault(tid, []).append(uid)

        teams_payload: List[Dict[str, Any]] = []
        for tm in raw_teams:
            tid = str(tm.get("id") or "").strip()
            team_tasks = [item for item in tasks_payload if item.get("team_id") == tid]
            team_metrics = compute_group_metrics(team_tasks)

            t_members: List[Dict[str, Any]] = []
            member_ids = members_by_team.get(tid, [])
            team_metrics["member_count"] = len(member_ids)

            for uid in member_ids:
                member_tasks = [
                    item
                    for item in tasks_payload
                    if uid in (item.get("assignee_ids") or [])
                ]
                member_metrics = compute_group_metrics(member_tasks)
                display_name = profiles_map.get(uid, f"Member-{uid[:6]}")
                t_members.append(
                    {
                        "id": uid,
                        "user_id": uid,
                        "username": display_name,
                        "display_name": display_name,
                        "metrics": member_metrics,
                        "assigned_tasks_count": member_metrics["total_tasks"],
                        "completed_tasks_count": member_metrics["completed_tasks"],
                    }
                )

            teams_payload.append(
                {
                    "id": tid,
                    "name": tm.get("name") or "",
                    "description": tm.get("description"),
                    "metrics": team_metrics,
                    "tasks_count": team_metrics["total_tasks"],
                    "members": t_members,
                }
            )

        activities_truncated = len(raw_activities) > activities_limit
        recent_activities: List[Dict[str, Any]] = []
        for a in raw_activities[:activities_limit]:
            uid = str(a["user_id"]).strip() if a.get("user_id") else None
            recent_activities.append(
                {
                    "id": str(a.get("id")),
                    "task_id": str(a["task_id"]) if a.get("task_id") else None,
                    "actor_name": profiles_map.get(uid, "Team Member") if uid else "System",
                    "action": a.get("action") or "",
                    "created_at": str(a["created_at"]) if a.get("created_at") else None,
                }
            )

        comments_truncated = len(raw_comments) > comments_limit
        recent_comments: List[Dict[str, Any]] = []
        for c in raw_comments[:comments_limit]:
            uid = str(c["user_id"]).strip() if c.get("user_id") else None
            recent_comments.append(
                {
                    "id": str(c.get("id")),
                    "task_id": str(c["task_id"]) if c.get("task_id") else None,
                    "author_name": profiles_map.get(uid, "Team Member") if uid else "User",
                    "content": c.get("content") or "",
                    "created_at": str(c["created_at"]) if c.get("created_at") else None,
                }
            )

        warnings: List[str] = []
        if missing_due_date_tasks > 0:
            warnings.append(f"{missing_due_date_tasks} task(s) have no due_date.")
        if unassigned_tasks > 0:
            warnings.append(f"{unassigned_tasks} task(s) are not assigned to a member or team.")
        if custom_status_tasks > 0:
            warnings.append(
                f"{custom_status_tasks} task(s) use custom status(es) not automatically counted as completed."
            )
        if expenses_missing_date > 0:
            warnings.append(f"{expenses_missing_date} expense(s) are missing expense_date.")

        statuses_raw = project.get("statuses")
        statuses_list = list(statuses_raw) if isinstance(statuses_raw, list) else []

        return {
            "reportDate": report_date,
            "project": {
                "id": str(project.get("id")),
                "name": project.get("name") or "",
                "description": project.get("description"),
                "status": project.get("status"),
                "statuses": statuses_list,
                "space_id": str(space_id) if space_id else None,
                "folder_id": str(project["folder_id"]) if project.get("folder_id") else None,
                "start_date": str(project["start_date"]) if project.get("start_date") else None,
                "due_date": str(project["due_date"]) if project.get("due_date") else None,
                "budget": budget,
                "currency": currency,
            },
            "taskSummary": {
                "total_tasks": total_tasks,
                "completed_tasks": completed_tasks,
                "in_progress_tasks": in_progress_tasks,
                "todo_tasks": todo_tasks,
                "other_status_tasks": other_status_tasks,
                "completion_rate": completion_rate,
                "delayed_tasks_count": delayed_tasks_count,
                "by_status": by_status,
                "by_priority": by_priority,
            },
            "tasks": tasks_payload,
            "milestones": {
                "total": len(milestone_items),
                "completed": completed_milestones,
                "pending": len(milestone_items) - completed_milestones,
                "items": milestone_items,
            },
            "budgetAnalysis": {
                "budget": budget,
                "currency": currency,
                "paid_expenses": paid_expenses,
                "pending_expenses": pending_expenses,
                "total_logged_expenses": total_logged_expenses,
                "remaining_budget": remaining_budget,
                "paid_percentage": paid_percentage,
                "is_over_budget": is_over_budget,
                "by_category": by_category,
            },
            "expenses": expenses_payload,
            "teams": teams_payload,
            "recentActivities": recent_activities,
            "recentComments": recent_comments,
            "dataQuality": {
                "tasks_truncated": False,
                "missing_due_date_tasks": missing_due_date_tasks,
                "unassigned_tasks": unassigned_tasks,
                "custom_status_tasks": custom_status_tasks,
                "expenses_missing_date": expenses_missing_date,
                "activities_truncated": activities_truncated,
                "comments_truncated": comments_truncated,
                "warnings": warnings,
            },
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to build AI health input: {str(e)}",
        )