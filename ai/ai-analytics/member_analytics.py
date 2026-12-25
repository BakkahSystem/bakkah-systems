
import json
import logging
from collections import Counter
from .llm import ask_llm, extract_json_text

logger = logging.getLogger(__name__)
from .prompts import MEMBER_ANALYSIS_PROMPT
from .schemas import MemberAnalysisResponse

from .validators import (
    is_valid_count,
    is_valid_percentage,
    validate_dashboard_analysis
)


# ==================================================
# BASE MEMBER DASHBOARD
# ==================================================

def generate_member_dashboard(
    project_data,
    team_id,
    member_id
):

    project = project_data.get("project") or {}
    quality = project_data.get("dataQuality") or {}
    teams = project_data.get("teams") or []
    tasks = project_data.get("tasks") or []

    result = {
        "response_type": "dashboard",
        "dashboard_type": "member",
        "status": "insufficient_data",
        "title": "Member Dashboard",
        "project_id": project.get("id"),
        "report_date": project_data.get("reportDate"),
        "team_id": team_id,
        "member_id": member_id,
        "team_name": None,
        "member_name": None,
        "kpis": [],
        "charts": [],
        "delayed_tasks": [],
        "warnings": []
    }

    # Check team availability

    if not teams:

        result["warnings"].append(
            "No team data is available."
        )

        return result

    # Select team

    team = next(
        (
            team for team in teams
            if team["id"] == team_id
        ),
        None
    )

    if team is None:
        raise ValueError("Team not found.")

    result["team_name"] = team.get("name")

    # Check member availability

    members = team.get("members") or []

    if not members:

        result["warnings"].append(
            "No member data is available."
        )

        return result

    # Select member

    member = next(
        (
            member for member in members
            if member["id"] == member_id
        ),
        None
    )

    if member is None:
        raise ValueError("Member not found.")

    result["member_name"] = (
        member.get("username")
        or member.get("name")
        or member_id
    )

    # Filter tasks by team AND member

    member_tasks = [
    task for task in tasks
    if (
        task.get("assignee_id") == member_id
        or member_id in (task.get("assignee_ids") or [])
    )
    and (task.get("team_id") in (None, team_id))
    ]   

    metrics = member.get("metrics") or {}

    if not member_tasks and not metrics:

        result["warnings"].append(
            "No assigned task records or member "
            "metrics are available."
        )

        return result

    # ==================================================
    # CHECK TASK RECORD COMPLETENESS
    # ==================================================

    project_total = (
        project_data.get("taskSummary") or {}
    ).get("total_tasks")

    records_complete = (
        quality.get("tasks_truncated") is False
        or (
            is_valid_count(project_total)
            and project_total == len(tasks)
        )
    )

    if quality.get("tasks_truncated") is True:

        records_complete = False

    member_total = metrics.get("total_tasks")

    if is_valid_count(member_total):

        records_complete = (
            member_total == len(member_tasks)
            and quality.get("tasks_truncated") is not True
        )

    # ==================================================
    # FALLBACK METRICS
    # ==================================================

    fallback = {}

    if records_complete:

        total = len(member_tasks)

        fallback["total_tasks"] = total

        if all(
            isinstance(
                task.get("is_completed"),
                bool
            )
            for task in member_tasks
        ):

            completed = sum(
                task["is_completed"] is True
                for task in member_tasks
            )

            fallback["completed_tasks"] = completed

            fallback["unfinished_tasks"] = (
                total - completed
            )

            fallback["completion_rate"] = (
                round(completed / total * 100, 2)
                if total else None
            )

        if all(
            isinstance(
                task.get("is_delayed"),
                bool
            )
            for task in member_tasks
        ):

            fallback["delayed_tasks_count"] = sum(
                task["is_delayed"] is True
                for task in member_tasks
            )

        if all(
            isinstance(task.get("status"), str)
            for task in member_tasks
        ):

            fallback["in_progress_tasks"] = sum(
                task["status"] == "In Progress"
                for task in member_tasks
            )

    else:

        result["warnings"].append(
            "Task record completeness is not confirmed. "
            "Missing metrics will not be estimated."
        )

    # Prefer backend metrics

    def get_metric(key):

        value = metrics.get(key)

        if value is not None:
            return value

        return fallback.get(key)

    total = get_metric("total_tasks")
    completed = get_metric("completed_tasks")
    unfinished = get_metric("unfinished_tasks")
    delayed = get_metric("delayed_tasks_count")
    in_progress = get_metric("in_progress_tasks")
    completion_rate = get_metric("completion_rate")

    # ==================================================
    # GENERATE KPIs
    # ==================================================

    def add_kpi(
        metric_id,
        label,
        value,
        unit=None
    ):

        if unit == "%":

            valid = is_valid_percentage(value)

        else:

            valid = is_valid_count(value)

        if not valid:
            return

        result["kpis"].append({
            "id": metric_id,
            "label": label,
            "value": value,
            "unit": unit
        })

    add_kpi(
        "total_tasks",
        "Assigned Tasks",
        total
    )

    add_kpi(
        "completed_tasks",
        "Completed Tasks",
        completed
    )

    add_kpi(
        "unfinished_tasks",
        "Unfinished Tasks",
        unfinished
    )

    add_kpi(
        "delayed_tasks",
        "Delayed Tasks",
        delayed
    )

    add_kpi(
        "in_progress_tasks",
        "In Progress Tasks",
        in_progress
    )

    add_kpi(
        "completion_rate",
        "Completion Rate",
        completion_rate,
        "%"
    )

    # ==================================================
    # GENERATE CHARTS
    # ==================================================

    def add_distribution(
        chart_id,
        chart_type,
        title,
        distribution
    ):

        data = [
            {
                "label": label,
                "value": count
            }
            for label, count in distribution.items()
            if is_valid_count(count)
        ]

        if not data:
            return

        if (
            chart_type in ("pie", "donut")
            and sum(
                item["value"] for item in data
            ) == 0
        ):
            return

        result["charts"].append({
            "id": chart_id,
            "type": chart_type,
            "title": title,
            "data": data
        })

    # Completion chart

    if (
        is_valid_count(completed)
        and is_valid_count(unfinished)
    ):

        if (
            total is None
            or completed + unfinished == total
        ):

            add_distribution(
                "member_completion",
                "donut",
                "Task Completion",
                {
                    "Completed": completed,
                    "Unfinished": unfinished
                }
            )

        else:

            result["warnings"].append(
                "Member completion metrics "
                "are inconsistent."
            )

    # Status distribution

    status_counts = metrics.get("by_status")

    if status_counts is None and records_complete:

        status_counts = Counter(
            task.get("status") or "Unknown"
            for task in member_tasks
        )

    add_distribution(
        "member_task_status",
        "pie",
        "Task Status Distribution",
        status_counts or {}
    )

    # Priority distribution

    priority_counts = metrics.get("by_priority")

    if priority_counts is None and records_complete:

        priority_counts = Counter(
            task.get("priority") or "Unknown"
            for task in member_tasks
        )

    add_distribution(
        "member_task_priority",
        "bar",
        "Task Priorities",
        priority_counts or {}
    )

    # ==================================================
    # CONFIRMED DELAYED TASKS
    # ==================================================

    result["delayed_tasks"] = [
        {
            "id": task.get("id"),
            "title": task.get("title"),
            "due_date": task.get("due_date"),
            "priority": task.get("priority"),
            "status": task.get("status")
        }
        for task in member_tasks
        if task.get("is_delayed") is True
    ]

    # Data quality warnings

    result["warnings"].append(
        "Task counts and completion rates alone "
        "do not measure employee productivity "
        "or work quality."
    )

    if records_complete and fallback:

        result["warnings"].append(
            "Missing backend metrics may be calculated "
            "from complete supplied task records."
        )

    if not records_complete:

        result["warnings"].append(
            "The delayed task list may be incomplete."
        )

    # Final availability status

    if (
        not result["kpis"]
        and not result["charts"]
        and not result["delayed_tasks"]
    ):

        result["warnings"].append(
            "Member analytics data is unavailable."
        )

        return result

    result["status"] = "available"

    return result


# ==================================================
# AI MEMBER DASHBOARD
# ==================================================

def generate_ai_member_dashboard(
    project_data,
    team_id,
    member_id
):

    dashboard = generate_member_dashboard(
        project_data,
        team_id,
        member_id
    )

    # Default AI response

    dashboard.update({
        "ai_status": "insufficient_data",
        "executive_summary": None,
        "ai_insights": [],
        "risks": [],
        "recommendations": [],
        "data_limitations": []
    })

    # Skip AI if member data is unavailable

    if dashboard["status"] != "available":

        return dashboard

    # ==================================================
    # PRIVACY-AWARE AI CONTEXT
    # ==================================================

    member_context = {
        "reportDate": dashboard["report_date"],
        "kpis": dashboard["kpis"],
        "charts": dashboard["charts"],

        "delayed_tasks": [
            {
                "priority": task.get("priority"),
                "status": task.get("status"),
                "due_date": task.get("due_date")
            }
            for task in dashboard["delayed_tasks"][:20]
        ],

        "warnings": dashboard["warnings"]
    }

    # ==================================================
    # GENERATE AI ANALYSIS
    # ==================================================

    try:

        response = ask_llm(
            system_prompt=MEMBER_ANALYSIS_PROMPT,
            user_prompt=json.dumps(
                member_context,
                separators=(",", ":"),
                ensure_ascii=False,
                allow_nan=False
            )
        )

        analysis = json.loads(extract_json_text(response))

        # Schema validation

        validated = MemberAnalysisResponse.model_validate(
            analysis
        ).model_dump()

        # Additional validation

        validated = validate_dashboard_analysis(
            validated
        )

        # Combine dashboard with AI analysis

        dashboard.update({
            "ai_status": "available",
            "executive_summary": validated["summary"],
            "ai_insights": validated["insights"],
            "risks": validated["risks"],
            "recommendations": validated["recommendations"],
            "data_limitations": validated["dataLimitations"]
        })

    except (RuntimeError, ValueError) as exc:

        logger.warning("AI member dashboard failed: %s", exc)
        dashboard["ai_status"] = "unavailable"

        dashboard["warnings"].append(
            "AI analysis is temporarily unavailable. "
            "Dashboard metrics remain available."
        )

    return dashboard
