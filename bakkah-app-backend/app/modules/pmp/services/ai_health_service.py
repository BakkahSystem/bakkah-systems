import asyncio
from typing import Any, Dict, List, Optional
from fastapi import HTTPException, status

from app.modules.pmp.services.ai_health_context import (
    build_member_dashboard_fallback,
    build_project_ai_input as _build_project_ai_input,
    build_team_dashboard_fallback,
    generate_ai_dashboard,
    generate_ai_member_dashboard,
    generate_ai_team_dashboard,
    generate_scoped_ai_summary,
    get_cached_dashboard,
    set_cached_dashboard,
    sync_ai_env_from_settings,
)


def _extract_summary_text(raw_summary: Any) -> str:
    if isinstance(raw_summary, str):
        return raw_summary.strip()
    if isinstance(raw_summary, dict):
        return str(raw_summary.get("summary") or raw_summary.get("text") or "").strip()
    return ""


def _enrich_dashboard_result(
    result: Dict[str, Any],
    project_data: Dict[str, Any],
    scope: str,
) -> Dict[str, Any]:
    if not isinstance(result, dict):
        return result

    if not result.get("teams"):
        result["teams"] = project_data.get("teams") or []

    if not result.get("members"):
        flat_members: List[Dict[str, Any]] = []
        seen_ids = set()
        for tm in project_data.get("teams") or []:
            for mem in tm.get("members") or []:
                mid = str(mem.get("id") or mem.get("user_id") or "").strip()
                if mid and mid not in seen_ids:
                    seen_ids.add(mid)
                    flat_members.append(mem)
        result["members"] = flat_members

    current_status = str(result.get("ai_status") or "").strip().lower()
    existing_summary = _extract_summary_text(result.get("executive_summary"))

    if current_status != "available" or not existing_summary:
        task_summary = project_data.get("taskSummary") or {}
        budget = project_data.get("budgetAnalysis") or {}
        proj_name = str((project_data.get("project") or {}).get("name") or "Project")

        metrics_for_prompt = {
            "scope": scope,
            "project_name": proj_name,
            "total_tasks": task_summary.get("total_tasks", 0),
            "completed_tasks": task_summary.get("completed_tasks", 0),
            "in_progress_tasks": task_summary.get("in_progress_tasks", 0),
            "delayed_tasks_count": task_summary.get("delayed_tasks_count", 0),
            "completion_rate": task_summary.get("completion_rate", 0),
            "budget": budget.get("budget", 0),
            "paid_expenses": budget.get("paid_expenses", 0),
            "remaining_budget": budget.get("remaining_budget", 0),
        }

        fallback_text = (
            f"{proj_name} has {metrics_for_prompt['total_tasks']} total task(s), "
            f"{metrics_for_prompt['completed_tasks']} completed ({metrics_for_prompt['completion_rate']}%), "
            f"and {metrics_for_prompt['delayed_tasks_count']} delayed task(s)."
        )

        generated_text, resolved_status = generate_scoped_ai_summary(
            context_label=f"Scope: {scope} — {proj_name}",
            metrics=metrics_for_prompt,
            fallback_summary=fallback_text,
        )

        if isinstance(result.get("executive_summary"), dict):
            result["executive_summary"] = {
                **result["executive_summary"],
                "summary": generated_text,
            }
        else:
            result["executive_summary"] = {
                "projectHealth": (
                    "at_risk"
                    if int(metrics_for_prompt["delayed_tasks_count"] or 0) > 0
                    else "on_track"
                ),
                "summary": generated_text,
                "highlights": [
                    f"Completion rate: {metrics_for_prompt['completion_rate']}%",
                    f"Delayed tasks: {metrics_for_prompt['delayed_tasks_count']}",
                    f"Remaining budget: {metrics_for_prompt['remaining_budget']} {budget.get('currency') or ''}".strip(),
                ],
            }
        result["ai_status"] = resolved_status

    if isinstance(result.get("warnings"), list):
        result["warnings"] = [
            w
            for w in result["warnings"]
            if "ai analysis is temporarily unavailable" not in str(w).lower()
        ]

    return result


class AiHealthService:
    @staticmethod
    def build_project_ai_input(
        project_id: str,
        user_id: str,
        activities_limit: int = 25,
        comments_limit: int = 25,
    ) -> Dict[str, Any]:
        return _build_project_ai_input(
            project_id=project_id,
            user_id=user_id,
            activities_limit=activities_limit,
            comments_limit=comments_limit,
        )

    @staticmethod
    async def get_dashboard(
        project_id: str,
        user_id: str,
        scope: str = "project",
        team_id: Optional[str] = None,
        member_id: Optional[str] = None,
        force_refresh: bool = False,
    ) -> Dict[str, Any]:
        sync_ai_env_from_settings()

        norm_project_id = str(project_id).strip()
        norm_scope = (scope or "project").strip().lower()
        norm_team_id = str(team_id).strip() if team_id else None
        norm_member_id = str(member_id).strip() if member_id else None

        cache_key = (norm_project_id, norm_scope, norm_team_id, norm_member_id)
        if not force_refresh:
            cached = get_cached_dashboard(cache_key)
            if cached is not None:
                return cached

        project_data = await asyncio.to_thread(
            AiHealthService.build_project_ai_input,
            norm_project_id,
            user_id,
        )
        try:
            if norm_scope == "team":
                if callable(generate_ai_team_dashboard):
                    try:
                        result = await asyncio.to_thread(
                            generate_ai_team_dashboard,
                            project_data,
                            norm_team_id,
                        )
                    except Exception:
                        result = build_team_dashboard_fallback(project_data, norm_team_id)
                    if not isinstance(result, dict):
                        result = build_team_dashboard_fallback(project_data, norm_team_id)
                else:
                    result = build_team_dashboard_fallback(project_data, norm_team_id)

            elif norm_scope == "member":
                if not norm_team_id or not norm_member_id:
                    raise HTTPException(
                        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                        detail="team_id and member_id are required when scope is member",
                    )
                if callable(generate_ai_member_dashboard):
                    try:
                        result = await asyncio.to_thread(
                            generate_ai_member_dashboard,
                            project_data,
                            norm_team_id,
                            norm_member_id,
                        )
                    except Exception:
                        result = build_member_dashboard_fallback(
                            project_data,
                            norm_team_id,
                            norm_member_id,
                        )
                    if not isinstance(result, dict):
                        result = build_member_dashboard_fallback(
                            project_data,
                            norm_team_id,
                            norm_member_id,
                        )
                else:
                    result = build_member_dashboard_fallback(
                        project_data,
                        norm_team_id,
                        norm_member_id,
                    )

            else:
                result = await asyncio.to_thread(generate_ai_dashboard, project_data)

            result = await asyncio.to_thread(
                _enrich_dashboard_result,
                result,
                project_data,
                norm_scope,
            )

            set_cached_dashboard(cache_key, result)
            return result
        except HTTPException:
            raise
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(exc),
            )