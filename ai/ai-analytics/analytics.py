
import json
from pathlib import Path

from .llm import ask_llm
from .prompts import PROJECT_ANALYSIS_PROMPT
from .schemas import ProjectAnalysisResponse
from .validators import validate_analysis
from .llm import ask_llm
from .prompts import PROJECT_ANALYSIS_PROMPT
from .schemas import ProjectAnalysisResponse
from .validators import validate_analysis

# ==================================================
# LOCAL TEST DATA
# ==================================================

BASE_DIR = Path(__file__).resolve().parent

DATA_PATH = BASE_DIR / "data" / "project_data.json"


def load_project_data():

    with open(DATA_PATH, "r", encoding="utf-8") as file:

        return json.load(file)


# ==================================================
# PREPARE PROJECT CONTEXT
# ==================================================

def prepare_project_context(project_data):

    project = project_data.get("project") or {}

    tasks = project_data.get("tasks") or []

    milestones = project_data.get("milestones") or {}

    quality = project_data.get("dataQuality") or {}

    context = {
        "reportDate": project_data.get("reportDate"),

        "project": {
            key: project.get(key)
            for key in [
                "id",
                "name",
                "status",
                "start_date",
                "due_date"
            ]
        },

        "taskSummary": (
            project_data.get("taskSummary") or {}
        ),

        "tasks": [
            {
                key: task.get(key)
                for key in [
                    "id",
                    "title",
                    "status",
                    "priority",
                    "due_date",
                    "is_completed",
                    "is_delayed",
                    "team_id",
                    "parent_task_id"
                ]
            }
            for task in tasks
        ],

        "milestones": {
            "total": milestones.get("total"),
            "completed": milestones.get("completed"),
            "pending": milestones.get("pending"),

            "items": [
                {
                    key: item.get(key)
                    for key in [
                        "id",
                        "title",
                        "status",
                        "due_date",
                        "is_completed"
                    ]
                }
                for item in milestones.get("items") or []
            ]
        },

        "budgetAnalysis": (
            project_data.get("budgetAnalysis") or {}
        ),

        "expenses": [
            {
                key: expense.get(key)
                for key in [
                    "id",
                    "amount",
                    "category",
                    "status",
                    "expense_date",
                    "task_id"
                ]
            }
            for expense in project_data.get("expenses") or []
        ],

        "teams": [
            {
                "id": team.get("id"),

                "metrics": team.get("metrics") or {},

                "member_count": (
                    len(team["members"])
                    if isinstance(team.get("members"), list)
                    else None
                )
            }
            for team in project_data.get("teams") or []
        ],

        "recentActivities": [
            {
                key: activity.get(key)
                for key in [
                    "action",
                    "task_id",
                    "created_at"
                ]
                if activity.get(key) is not None
            }
            for activity in
            project_data.get("recentActivities") or []
            if any(
                activity.get(key) is not None
                for key in [
                    "action",
                    "task_id",
                    "created_at"
                ]
            )
        ],

        "dataQuality": {
            key: quality.get(key)
            for key in [
                "missing_due_date_tasks",
                "unassigned_tasks",
                "custom_status_tasks",
                "expenses_missing_date",
                "activities_truncated",
                "comments_truncated"
            ]
        }
    }

    return context


# ==================================================
# AI PROJECT ANALYSIS
# ==================================================

def analyze_project(project_data):

    if not isinstance(project_data, dict):

        raise ValueError(
            "Project data must be a JSON object."
        )

    if not project_data.get("project"):

        raise ValueError(
            "Project information is unavailable."
        )

    if not project_data.get("reportDate"):

        raise ValueError(
            "Project report date is unavailable."
        )

    # Step 1: Prepare analysis context

    context = prepare_project_context(
        project_data
    )

    user_prompt = json.dumps(
        context,
        ensure_ascii=False,
        indent=2,
        allow_nan=False
    )

    # Step 2: Request AI analysis

    response = ask_llm(
        system_prompt=PROJECT_ANALYSIS_PROMPT,
        user_prompt=user_prompt
    )

    # Step 3: Parse JSON response

    try:

        analysis = json.loads(response)

    except json.JSONDecodeError as error:

        raise ValueError(
            "The AI returned invalid JSON."
        ) from error

    # Step 4: Schema validation

    validated = ProjectAnalysisResponse.model_validate(
        analysis
    ).model_dump()

    # Step 5: Evidence validation

    verified = validate_analysis(
        validated,
        project_data
    )

    # Step 6: Final validation

    return ProjectAnalysisResponse.model_validate(
        verified
    ).model_dump()


# ==================================================
# LOCAL TEST
# ==================================================

if __name__ == "__main__":

    try:

        print("Loading project data...")

        project_data = load_project_data()

        print("Generating AI project analysis...")

        result = analyze_project(project_data)

        print(
            json.dumps(
                result,
                indent=4,
                ensure_ascii=False
            )
        )

    except (RuntimeError, ValueError, OSError) as error:

        print("Analysis failed:", error)
