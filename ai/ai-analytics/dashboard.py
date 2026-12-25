
import json
import logging
from math import isclose

from .analytics import load_project_data, analyze_project

logger = logging.getLogger(__name__)
from .llm import ask_llm
from .prompts import PROJECT_ANALYSIS_PROMPT
from .schemas import ProjectAnalysisResponse
from .validators import validate_analysis

from .validators import (
    is_valid_number,
    is_valid_count,
    get_actual_delayed_tasks
)


# ==================================================
# GENERATE PROJECT KPIs
# ==================================================

def generate_kpis(project_data):

    tasks = project_data.get("taskSummary") or {}
    budget = project_data.get("budgetAnalysis") or {}
    milestones = project_data.get("milestones") or {}
    quality = project_data.get("dataQuality") or {}

    currency = budget.get("currency")

    kpis = []

    def add_kpi(metric_id, label, value, unit=None):

        if not is_valid_number(value):
            return

        kpis.append({
            "id": metric_id,
            "label": label,
            "value": value,
            "unit": unit
        })

    # Task KPIs

    add_kpi(
        "total_tasks",
        "Total Tasks",
        tasks.get("total_tasks")
    )

    add_kpi(
        "completed_tasks",
        "Completed Tasks",
        tasks.get("completed_tasks")
    )

    add_kpi(
        "completion_rate",
        "Completion Rate",
        tasks.get("completion_rate"),
        "%"
    )

    add_kpi(
        "delayed_tasks",
        "Delayed Tasks",
        tasks.get("delayed_tasks_count")
    )

    add_kpi(
        "unassigned_tasks",
        "Unassigned Tasks",
        quality.get("unassigned_tasks")
    )

    # Financial KPIs

    if currency:

        add_kpi(
            "total_budget",
            "Total Budget",
            budget.get("budget"),
            currency
        )

        add_kpi(
            "paid_expenses",
            "Paid Expenses",
            budget.get("paid_expenses"),
            currency
        )

        add_kpi(
            "remaining_budget",
            "Remaining Budget",
            budget.get("remaining_budget"),
            currency
        )

        add_kpi(
            "budget_utilization",
            "Budget Utilization",
            budget.get("paid_percentage"),
            "%"
        )

    # Milestone KPIs

    add_kpi(
        "total_milestones",
        "Total Milestones",
        milestones.get("total")
    )

    add_kpi(
        "completed_milestones",
        "Completed Milestones",
        milestones.get("completed")
    )

    # Validate KPI values

    validated_kpis = []

    for kpi in kpis:

        value = kpi["value"]

        if kpi["unit"] is None:

            if not is_valid_count(value):
                continue

        if kpi["id"] == "completion_rate":

            if not 0 <= value <= 100:
                continue

        if kpi["id"] != "remaining_budget":

            if value < 0:
                continue

        validated_kpis.append(kpi)

    return validated_kpis


# ==================================================
# GENERATE PROJECT CHARTS
# ==================================================

def generate_charts(project_data):

    tasks = project_data.get("taskSummary") or {}
    budget = project_data.get("budgetAnalysis") or {}
    milestones = project_data.get("milestones") or {}

    currency = budget.get("currency")

    charts = []

    def add_chart(
        chart_id,
        chart_type,
        title,
        data,
        unit=None
    ):

        if not data:
            return

        if chart_type in ("pie", "donut"):

            if any(
                item["value"] < 0
                for item in data
            ):
                return

            if sum(
                item["value"] for item in data
            ) == 0:
                return

        chart = {
            "id": chart_id,
            "type": chart_type,
            "title": title,
            "data": data
        }

        if unit is not None:
            chart["unit"] = unit

        charts.append(chart)

    # Task status distribution

    add_chart(
        "task_status",
        "pie",
        "Task Status Distribution",
        [
            {
                "label": status,
                "value": count
            }
            for status, count in
            (tasks.get("by_status") or {}).items()
            if is_valid_count(count)
        ]
    )

    # Task priority distribution

    add_chart(
        "task_priority",
        "bar",
        "Task Priority Distribution",
        [
            {
                "label": priority,
                "value": count
            }
            for priority, count in
            (tasks.get("by_priority") or {}).items()
            if is_valid_count(count)
        ]
    )

    # Budget distribution

    total_budget = budget.get("budget")
    paid = budget.get("paid_expenses")
    remaining = budget.get("remaining_budget")

    valid_budget = all(
        is_valid_number(value)
        for value in [
            total_budget,
            paid,
            remaining
        ]
    )

    if currency and valid_budget:

        if (
            total_budget > 0
            and paid >= 0
            and remaining >= 0
            and isclose(
                paid + remaining,
                total_budget,
                rel_tol=1e-9,
                abs_tol=0.01
            )
        ):

            add_chart(
                "budget_distribution",
                "donut",
                "Budget Distribution",
                [
                    {
                        "label": "Paid Expenses",
                        "value": paid
                    },
                    {
                        "label": "Remaining Budget",
                        "value": remaining
                    }
                ],
                currency
            )

        else:

            add_chart(
                "budget_comparison",
                "bar",
                "Budget Comparison",
                [
                    {
                        "label": "Total Budget",
                        "value": total_budget
                    },
                    {
                        "label": "Paid Expenses",
                        "value": paid
                    },
                    {
                        "label": "Remaining Budget",
                        "value": remaining
                    }
                ],
                currency
            )

    # Expense categories

    if currency:

        add_chart(
            "expense_categories",
            "bar",
            "Expenses by Category",
            [
                {
                    "label": category,
                    "value": amount
                }
                for category, amount in
                (budget.get("by_category") or {}).items()
                if is_valid_number(amount)
            ],
            currency
        )

    # Milestone progress

    completed = milestones.get("completed")
    pending = milestones.get("pending")

    if (
        is_valid_count(completed)
        and is_valid_count(pending)
    ):

        add_chart(
            "milestone_status",
            "pie",
            "Milestone Progress",
            [
                {
                    "label": "Completed",
                    "value": completed
                },
                {
                    "label": "Pending",
                    "value": pending
                }
            ]
        )

    return charts


# ==================================================
# BASE PROJECT DASHBOARD
# ==================================================

def generate_dashboard(project_data):

    if not isinstance(project_data, dict):

        raise ValueError(
            "Project data must be a JSON object."
        )

    project = project_data.get("project") or {}
    quality = project_data.get("dataQuality") or {}

    result = {
        "response_type": "dashboard",
        "dashboard_type": "project",
        "status": "insufficient_data",
        "title": "Project Health Dashboard",
        "project_id": project.get("id"),
        "project_name": project.get("name"),
        "report_date": project_data.get("reportDate"),
        "kpis": [],
        "charts": [],
        "delayed_tasks": [],
        "warnings": list(
            quality.get("warnings") or []
        )
    }

    if (
        not result["project_id"]
        or not result["report_date"]
    ):

        result["warnings"].append(
            "Project information or reporting date "
            "is unavailable."
        )

        return result

    result["kpis"] = generate_kpis(
        project_data
    )

    result["charts"] = generate_charts(
        project_data
    )

    result["delayed_tasks"] = get_actual_delayed_tasks(
        project_data
    )

    if (
        not result["kpis"]
        and not result["charts"]
        and not result["delayed_tasks"]
    ):

        result["warnings"].append(
            "Project analytics data is unavailable."
        )

        return result

    result["status"] = "available"

    return result


# ==================================================
# AI PROJECT DASHBOARD
# ==================================================

def generate_ai_dashboard(project_data):

    dashboard = generate_dashboard(project_data)

    # Default AI response

    dashboard.update({
        "ai_status": "insufficient_data",
        "project_health": "insufficient_data",
        "executive_summary": None,
        "ai_insights": {},
        "recommendations": [],
        "data_limitations": []
    })

    # Skip AI when project data is unavailable

    if dashboard["status"] != "available":

        return dashboard

    try:

        analysis = analyze_project(project_data)

        dashboard.update({
            "ai_status": "available",

            "project_health": (
                analysis["executiveSummary"][
                    "projectHealth"
                ]
            ),

            "executive_summary": (
                analysis["executiveSummary"]
            ),

            "ai_insights": {
                "tasks": analysis["taskAnalysis"],
                "milestones": analysis["milestonesAnalysis"],
                "budget": analysis["budgetAnalysis"],
                "teams": analysis["teamAnalysis"],
                "recent_activities": (
                    analysis["recentActivitiesSummary"]
                )
            },

            "recommendations": (
                analysis["recommendations"]
            ),

            "data_limitations": (
                analysis["dataLimitations"]
            )
        })

    except (RuntimeError, ValueError) as exc:

        logger.warning("AI project dashboard failed: %s", exc)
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

    print("Generating AI-powered dashboard...")

    result = generate_ai_dashboard(project_data)

    print(json.dumps(
        result,
        indent=4,
        ensure_ascii=False
    ))
