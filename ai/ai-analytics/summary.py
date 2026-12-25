
import json
import logging

from .llm import ask_llm, extract_json_text

logger = logging.getLogger(__name__)
from .prompts import ANNUAL_SUMMARY_PROMPT
from .schemas import AnnualSummaryResponse


from .validators import (
    is_valid_number,
    is_valid_count,
    is_valid_percentage,
    validate_dashboard_analysis
)



# ==================================================
# BASE ANNUAL SUMMARY DASHBOARD
# ==================================================

def generate_summary_dashboard(annual_data):

    if not isinstance(annual_data, dict):

        raise ValueError(
            "Annual data must be a JSON object."
        )

    quality = annual_data.get("dataQuality") or {}

    result = {
        "response_type": "dashboard",
        "dashboard_type": "summary",
        "status": "insufficient_data",
        "title": "Annual Summary Dashboard",
        "year": annual_data.get("year"),
        "user_id": annual_data.get("user_id"),
        "report_date": annual_data.get("reportDate"),
        "kpis": [],
        "charts": [],
        "warnings": list(
            quality.get("warnings") or []
        )
    }

    # Validate reporting period

    if (
        type(result["year"]) is not int
        or not 1 <= result["year"] <= 9999
        or not result["report_date"]
    ):

        result["warnings"].append(
            "Annual reporting period is unavailable or invalid."
        )

        return result

    projects = annual_data.get("projects") or []

    project_summary = (
        annual_data.get("projectSummary") or {}
    )

    task_summary = (
        annual_data.get("taskSummary") or {}
    )

    monthly_summary = (
        annual_data.get("monthlySummary") or []
    )

    budget_summary = (
        annual_data.get("budgetSummary") or []
    )

    # ==================================================
    # KPI GENERATION
    # ==================================================

    def add_kpi(
        metric_id,
        label,
        value,
        unit=None
    ):

        if value is None:
            return

        if unit == "%":

            valid = is_valid_percentage(value)

        else:

            valid = is_valid_count(value)

        if not valid:

            result["warnings"].append(
                f"Invalid metric: {metric_id}."
            )

            return

        result["kpis"].append({
            "id": metric_id,
            "label": label,
            "value": value,
            "unit": unit
        })

    # Project metrics

    project_metrics = [
        ("total_projects", "Total Projects"),
        ("completed_projects", "Completed Projects"),
        ("unfinished_projects", "Unfinished Projects"),
        ("active_projects", "Active Projects"),
        ("delayed_projects", "Delayed Projects")
    ]

    for key, label in project_metrics:

        add_kpi(
            key,
            label,
            project_summary.get(key)
        )

    add_kpi(
        "project_completion_rate",
        "Project Completion Rate",
        project_summary.get("completion_rate"),
        "%"
    )

    # Task metrics

    task_metrics = [
        ("total_tasks", "Total Tasks"),
        ("completed_tasks", "Completed Tasks"),
        ("unfinished_tasks", "Unfinished Tasks"),
        ("in_progress_tasks", "In Progress Tasks"),
        ("delayed_tasks_count", "Delayed Tasks")
    ]

    for key, label in task_metrics:

        add_kpi(
            key,
            label,
            task_summary.get(key)
        )

    add_kpi(
        "task_completion_rate",
        "Task Completion Rate",
        task_summary.get("completion_rate"),
        "%"
    )

    # ==================================================
    # CHART GENERATION
    # ==================================================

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

        result["charts"].append(chart)

    # Completion chart helper

    def add_completion_chart(
        chart_id,
        title,
        completed,
        unfinished,
        total
    ):

        if not (
            is_valid_count(completed)
            and is_valid_count(unfinished)
        ):
            return

        if total is not None:

            if (
                not is_valid_count(total)
                or completed + unfinished != total
            ):

                result["warnings"].append(
                    f"Inconsistent metrics: {chart_id}."
                )

                return

        add_chart(
            chart_id,
            "donut",
            title,
            [
                {
                    "label": "Completed",
                    "value": completed
                },
                {
                    "label": "Unfinished",
                    "value": unfinished
                }
            ]
        )

    # Project completion

    add_completion_chart(
        "annual_project_completion",
        "Annual Project Completion",
        project_summary.get("completed_projects"),
        project_summary.get("unfinished_projects"),
        project_summary.get("total_projects")
    )

    # Task completion

    add_completion_chart(
        "annual_task_completion",
        "Annual Task Completion",
        task_summary.get("completed_tasks"),
        task_summary.get("unfinished_tasks"),
        task_summary.get("total_tasks")
    )

    # Project status distribution

    status_distribution = (
        project_summary.get("by_status") or {}
    )

    add_chart(
        "annual_project_status",
        "bar",
        "Project Status Distribution",
        [
            {
                "label": status,
                "value": count
            }
            for status, count in status_distribution.items()
            if is_valid_count(count)
        ]
    )

    # Project progress comparison

    project_progress = [
        {
            "id": project["id"],
            "label": project["name"],
            "value": project["completion_rate"]
        }
        for project in projects

        if project.get("id")
        and project.get("name")
        and is_valid_percentage(
            project.get("completion_rate")
        )
    ]

    add_chart(
        "project_progress_comparison",
        "bar",
        "Project Progress Comparison",
        project_progress,
        "%"
    )

    # ==================================================
    # MONTHLY TASK COMPLETION
    # ==================================================

    monthly_data = []

    valid_months = {}

    duplicate_months = set()

    for item in monthly_summary:

        month = item.get("month")

        completed = item.get("completed_tasks")

        if (
            type(month) is int
            and 1 <= month <= 12
            and is_valid_count(completed)
        ):

            if month in valid_months:

                duplicate_months.add(month)

            else:

                valid_months[month] = completed

    month_names = [
        "Jan", "Feb", "Mar", "Apr",
        "May", "Jun", "Jul", "Aug",
        "Sep", "Oct", "Nov", "Dec"
    ]

    for month in sorted(valid_months):

        if month in duplicate_months:
            continue

        monthly_data.append({
            "label": month_names[month - 1],
            "value": valid_months[month]
        })

    if duplicate_months:

        result["warnings"].append(
            "Duplicate monthly records were excluded."
        )

    if monthly_data:

        add_chart(
            "monthly_task_completion",
            "line",
            "Monthly Task Completion",
            monthly_data
        )

    else:

        result["warnings"].append(
            "Monthly completion data is unavailable."
        )

    # ==================================================
    # FINANCIAL ANALYSIS BY CURRENCY
    # ==================================================

    financial_chart_count = 0

    for index, budget in enumerate(budget_summary):

        currency = budget.get("currency")

        if (
            not isinstance(currency, str)
            or not currency.strip()
        ):
            continue

        financial_data = []

        for key, label in [
            ("total_budget", "Total Budget"),
            ("paid_expenses", "Paid Expenses"),
            ("remaining_budget", "Remaining Budget")
        ]:

            value = budget.get(key)

            if not is_valid_number(value):
                continue

            if key != "remaining_budget" and value < 0:
                continue

            financial_data.append({
                "label": label,
                "value": value
            })

        if financial_data:

            add_chart(
                f"annual_budget_{currency}_{index}",
                "bar",
                f"Annual Budget ({currency})",
                financial_data,
                currency
            )

            financial_chart_count += 1

    if financial_chart_count == 0:

        result["warnings"].append(
            "Annual financial data is unavailable."
        )

    # ==================================================
    # FINAL AVAILABILITY STATUS
    # ==================================================

    if not result["kpis"] and not result["charts"]:

        result["warnings"].append(
            "No annual summary metrics are available."
        )

        return result

    result["status"] = "available"

    return result


# ==================================================
# AI ANNUAL SUMMARY
# ==================================================

def generate_ai_summary_dashboard(annual_data):

    dashboard = generate_summary_dashboard(
        annual_data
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

    # Skip AI when data is unavailable

    if dashboard["status"] != "available":

        return dashboard

    # ==================================================
    # PRIVACY-AWARE AI CONTEXT
    # ==================================================

    safe_charts = []

    for chart in dashboard["charts"]:

        safe_chart = dict(chart)

        # Do not send project names or IDs

        if chart["id"] == "project_progress_comparison":

            safe_chart["data"] = [
                {
                    "label": f"Project {index + 1}",
                    "value": item["value"]
                }
                for index, item in enumerate(
                    chart["data"]
                )
            ]

        safe_charts.append(safe_chart)

    context = {
        "year": dashboard["year"],
        "reportDate": dashboard["report_date"],
        "kpis": dashboard["kpis"],
        "charts": safe_charts
    }

    # ==================================================
    # GENERATE AI ANALYSIS
    # ==================================================

    try:

        response = ask_llm(
            system_prompt=ANNUAL_SUMMARY_PROMPT,
            user_prompt=json.dumps(
                context,
                separators=(",", ":"),
                ensure_ascii=False,
                allow_nan=False
            )
        )

        analysis = json.loads(extract_json_text(response))

        # Schema validation

        validated = AnnualSummaryResponse.model_validate(
            analysis
        ).model_dump()

        # Additional validation

        validated = validate_dashboard_analysis(
            validated
        )

        # Combine dashboard and AI analysis

        dashboard.update({
            "ai_status": "available",
            "executive_summary": validated["summary"],
            "ai_insights": validated["insights"],
            "risks": validated["risks"],
            "recommendations": validated["recommendations"],
            "data_limitations": validated["dataLimitations"]
        })

    except (RuntimeError, ValueError) as exc:

        logger.warning("AI annual summary dashboard failed: %s", exc)
        dashboard["ai_status"] = "unavailable"

        dashboard["warnings"].append(
            "AI analysis is temporarily unavailable. "
            "Dashboard metrics remain available."
        )

    return dashboard
