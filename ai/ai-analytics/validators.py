
from copy import deepcopy
from math import isfinite


# ==================================================
# ENTITY ID VALIDATION
# ==================================================

def collect_entity_ids(data):

    entity_ids = set()

    def collect(value):

        if isinstance(value, dict):

            if isinstance(value.get("id"), str):
                entity_ids.add(value["id"])

            for item in value.values():
                collect(item)

        elif isinstance(value, list):

            for item in value:
                collect(item)

    collect(data)

    return entity_ids


# ==================================================
# METRIC VALIDATION
# ==================================================

def is_valid_number(value):

    return (
        type(value) in (int, float)
        and isfinite(value)
    )


def is_valid_count(value):

    return (
        type(value) is int
        and value >= 0
    )


def is_valid_percentage(value):

    return (
        is_valid_number(value)
        and 0 <= value <= 100
    )


# ==================================================
# RECOMMENDATION VALIDATION
# ==================================================

def validate_recommendations(
    recommendations,
    valid_ids=None
):

    validated = []

    for recommendation in recommendations:

        # Reject recommendations without evidence

        evidence = recommendation.get("evidence") or []

        if not any(
            isinstance(item, str) and item.strip()
            for item in evidence
        ):
            continue

        # Reject empty titles or descriptions

        if not recommendation["title"].strip():
            continue

        if not recommendation["description"].strip():
            continue

        # Validate related entity IDs

        if valid_ids is not None:

            related_ids = recommendation.get(
                "relatedEntityIds", []
            )

            if any(
                entity_id not in valid_ids
                for entity_id in related_ids
            ):
                continue

            recommendation["relatedEntityIds"] = list(
                dict.fromkeys(related_ids)
            )

        validated.append(recommendation)

    return validated


# ==================================================
# ACTUAL DELAYED TASKS
# ==================================================

def get_actual_delayed_tasks(project_data):

    delayed_tasks = []

    for task in project_data.get("tasks") or []:

        if task.get("is_delayed") is True:

            delayed_tasks.append({
                "id": task["id"],
                "title": task["title"],
                "dueDate": task.get("due_date"),
                "priority": task["priority"],
                "status": task["status"],
                "parentTaskId": task.get(
                    "parent_task_id"
                )
            })

    return delayed_tasks


# ==================================================
# PROJECT ANALYSIS VALIDATION
# ==================================================

def validate_analysis(analysis, project_data):

    analysis = deepcopy(analysis)

    valid_ids = collect_entity_ids(project_data)

    # Validate recommendations

    analysis["recommendations"] = (
        validate_recommendations(
            analysis["recommendations"],
            valid_ids
        )
    )

    # Replace AI-generated delayed tasks
    # with actual backend task records

    analysis["taskAnalysis"]["delayedTasks"] = (
        get_actual_delayed_tasks(project_data)
    )

    # Validate team availability

    teams = project_data.get("teams") or []

    assigned_tasks = [
        task
        for task in project_data.get("tasks") or []
        if task.get("team_id") is not None
    ]

    if not teams or not assigned_tasks:

        analysis["teamAnalysis"] = {
            "status": "insufficient_data",
            "insights": [
                "Insufficient team assignment data "
                "for team analysis."
            ]
        }

    # Validate activity truncation

    quality = project_data.get("dataQuality") or {}

    activities_truncated = quality.get(
        "activities_truncated"
    )

    if isinstance(activities_truncated, bool):

        analysis["recentActivitiesSummary"][
            "dataIsTruncated"
        ] = activities_truncated

    else:

        analysis["dataLimitations"].append(
            "Activity truncation status is unavailable."
        )

    # Handle unavailable activity records

    if not project_data.get("recentActivities"):

        analysis["recentActivitiesSummary"][
            "highlights"
        ] = []

    # Include backend data quality warnings

    for warning in quality.get("warnings") or []:

        if isinstance(warning, str):

            if warning not in analysis["dataLimitations"]:

                analysis["dataLimitations"].append(
                    warning
                )

    return analysis


# ==================================================
# TEAM, MEMBER AND ANNUAL VALIDATION
# ==================================================

def validate_dashboard_analysis(analysis):

    analysis = deepcopy(analysis)

    analysis["recommendations"] = (
        validate_recommendations(
            analysis.get("recommendations") or []
        )
    )

    # Remove empty and duplicate text entries

    for field in [
        "insights",
        "risks",
        "dataLimitations"
    ]:

        values = analysis.get(field) or []

        analysis[field] = list(
            dict.fromkeys(
                item.strip()
                for item in values
                if isinstance(item, str)
                and item.strip()
            )
        )

    return analysis
