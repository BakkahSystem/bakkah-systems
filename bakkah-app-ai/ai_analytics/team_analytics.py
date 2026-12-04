
import json
from collections import Counter
from .analytics import load_project_data
from .llm import ask_llm
from .prompts import TEAM_ANALYSIS_PROMPT
from .schemas import TeamAnalysisResponse

from .validators import (
    is_valid_count,
    is_valid_percentage,
    validate_dashboard_analysis
)

from .analytics import load_project_data
from .llm import ask_llm
from .prompts import TEAM_ANALYSIS_PROMPT
from .schemas import TeamAnalysisResponse

from .validators import (
    is_valid_count,
    is_valid_percentage,
    validate_dashboard_analysis
)


# ==================================================
# BASE TEAM DASHBOARD
# ==================================================

def generate_team_dashboard(
    project_data,
    team_id=None
):

    teams = project_data.get("teams") or []
    tasks = project_data.get("tasks") or []
    project = project_data.get("project") or {}
    quality = project_data.get("dataQuality") or {}

    result = {
        "response_type": "dashboard",
        "dashboard_type": "team",
        "status": "insufficient_data",
        "title": "Team Dashboard",
        "project_id": project.get("id"),
        "report_date": project_data.get("reportDate"),
        "team_id": team_id,
        "team_name": None,
        "teams": [],
        "members": [],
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

    # Available teams

    result["teams"] = [
        {
            "id": team["id"],
            "name": team["name"]
        }
        for team in teams
    ]

    # Select team

    if team_id is None:

        team_id = teams[0]["id"]

    selected_team = next(
        (
            team for team in teams
            if team["id"] == team_id
        ),
        None
    )

    if selected_team is None:

        raise ValueError("Team not found.")

    result["team_id"] = team_id
    result["team_name"] = selected_team["name"]

    # Team members

    members = selected_team.get("members")

    if isinstance(members, list):

        result["members"] = [
            {
                "id": member["id"],
                "name": (
                    member.get("username")
                    or member.get("name")
                    or member["id"]
                )
            }
            for member in members
        ]

    # Selected team tasks

    team_tasks = [
        task for task in tasks
        if task.get("team_id") == team_id
    ]

    metrics = selected_team.get("metrics") or {}

    if not team_tasks and not metrics:

        result["warnings"].append(
            "No assigned task data or team metrics "
            "are available."
        )

        return result

    # Verify whether task records are complete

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

    team_total = metrics.get("total_tasks")

    if is_valid_count(team_total):

        records_complete = (
            team_total == len(team_tasks)
            and quality.get("tasks_truncated") is not True
        )

    # Calculate fallback metrics only when
    # the supplied task records are complete

    fallback = {}

    if records_complete:

        total = len(team_tasks)

        fallback["total_tasks"] = total

        if all(
            isinstance(
                task.get("is_completed"),
                bool
            )
            for task in team_tasks
        ):

            completed = sum(
                task["is_completed"] is True
                for task in team_tasks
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
            for task in team_tasks
        ):

            fallback["delayed_tasks_count"] = sum(
                task["is_delayed"] is True
                for task in team_tasks
            )

        if all(
            isinstance(task.get("status"), str)
            for task in team_tasks
        ):

            fallback["in_progress_tasks"] = sum(
                task["status"] == "In Progress"
                for task in team_tasks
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

    # KPI helper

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

    # Generate KPI cards

    add_kpi(
        "total_tasks",
        "Total Tasks",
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
        "in_progress_tasks",
        "In Progress Tasks",
        in_progress
    )

    add_kpi(
        "delayed_tasks",
        "Delayed Tasks",
        delayed
    )

    add_kpi(
        "completion_rate",
        "Completion Rate",
        completion_rate,
        "%"
    )

    member_count = metrics.get("member_count")

    if member_count is None:

        if isinstance(members, list) and members:

            member_count = len(members)

    add_kpi(
        "team_members",
        "Team Members",
        member_count
    )

    # ==================================================
    # CHART GENERATION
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

    # Task status distribution

    status_counts = metrics.get("by_status")

    if status_counts is None and records_complete:

        status_counts = Counter(
            task.get("status") or "Unknown"
            for task in team_tasks
        )

    add_distribution(
        "team_task_status",
        "pie",
        "Team Task Distribution",
        status_counts or {}
    )

    # Task completion chart

    if (
        is_valid_count(completed)
        and is_valid_count(unfinished)
    ):

        if (
            total is None
            or completed + unfinished == total
        ):

            add_distribution(
                "team_completion",
                "donut",
                "Team Completion Overview",
                {
                    "Completed": completed,
                    "Unfinished": unfinished
                }
            )

        else:

            result["warnings"].append(
                "Team completion metrics are inconsistent."
            )

    # Task priority distribution

    priority_counts = metrics.get("by_priority")

    if priority_counts is None and records_complete:

        priority_counts = Counter(
            task.get("priority") or "Unknown"
            for task in team_tasks
        )

    add_distribution(
        "team_task_priority",
        "bar",
        "Team Task Priorities",
        priority_counts or {}
    )

    # Member task allocation

    if isinstance(members, list) and members:

        if records_complete:

            allocation = []

            for member in members:

                member_id = member["id"]

                assigned_count = sum(
                    task.get("assignee_id") == member_id
                    for task in team_tasks
                )

                allocation.append({
                    "label": (
                        member.get("username")
                        or member.get("name")
                        or member_id
                    ),
                    "value": assigned_count
                })

            result["charts"].append({
                "id": "team_workload",
                "type": "bar",
                "title": "Member Task Allocation",
                "data": allocation
            })

    else:

        result["warnings"].append(
            "Team member information is unavailable."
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
        for task in team_tasks
        if task.get("is_delayed") is True
    ]

    if records_complete and fallback:

        result["warnings"].append(
            "Missing backend metrics may be calculated "
            "from complete supplied task records."
        )

    result["warnings"].append(
        "Task allocation counts do not measure "
        "workload, effort or employee productivity."
    )

    # Final availability status

    if (
        not result["kpis"]
        and not result["charts"]
        and not result["delayed_tasks"]
    ):

        result["warnings"].append(
            "Team analytics data is unavailable."
        )

        return result

    result["status"] = "available"

    return result


# ==================================================
# AI TEAM DASHBOARD
# ==================================================

def generate_ai_team_dashboard(
    project_data,
    team_id=None
):

    dashboard = generate_team_dashboard(
        project_data,
        team_id
    )

    # Default AI response

    dashboard.update({
        "ai_status": "insufficient_data",
        "team_health": "insufficient_data",
        "executive_summary": None,
        "ai_insights": [],
        "risks": [],
        "recommendations": [],
        "data_limitations": []
    })

    if dashboard["status"] != "available":

        return dashboard

    # Anonymize employee names

    safe_charts = []

    for chart in dashboard["charts"]:

        safe_chart = dict(chart)

        if chart["id"] == "team_workload":

            safe_chart["data"] = [
                {
                    "label": f"Member {index + 1}",
                    "value": item["value"]
                }
                for index, item in enumerate(
                    chart["data"]
                )
            ]

        safe_charts.append(safe_chart)

    # Prepare AI context

    team_context = {
        "reportDate": dashboard["report_date"],
        "kpis": dashboard["kpis"],
        "charts": safe_charts,

        "delayed_tasks": [
            {
                "priority": task.get("priority"),
                "status": task.get("status"),
                "due_date": task.get("due_date")
            }
            for task in dashboard["delayed_tasks"]
        ],

        "warnings": dashboard["warnings"]
    }

    try:

        response = ask_llm(
            system_prompt=TEAM_ANALYSIS_PROMPT,
            user_prompt=json.dumps(
                team_context,
                indent=2,
                ensure_ascii=False,
                allow_nan=False
            )
        )

        analysis = json.loads(response)

        # Schema validation

        validated = TeamAnalysisResponse.model_validate(
            analysis
        ).model_dump()

        # Additional validation

        validated = validate_dashboard_analysis(
            validated
        )

        # Combine dashboard and AI analysis

        dashboard.update({
            "ai_status": "available",
            "team_health": validated["teamHealth"],
            "executive_summary": validated["summary"],
            "ai_insights": validated["insights"],
            "risks": validated["risks"],
            "recommendations": validated["recommendations"],
            "data_limitations": validated["dataLimitations"]
        })

    except (RuntimeError, ValueError):

        dashboard["ai_status"] = "unavailable"

        dashboard["warnings"].append(
            "AI analysis is temporarily unavailable. "
            "Dashboard metrics remain available."
        )

    return dashboard


# ==================================================
# LOCAL TEST
# ==================================================

if __name__ == "__main__":

    print("Loading project data...")

    project_data = load_project_data()

    print("Generating team dashboard...")

    result = generate_team_dashboard(
        project_data
    )

    print(json.dumps(
        result,
        indent=4,
        ensure_ascii=False
    ))
