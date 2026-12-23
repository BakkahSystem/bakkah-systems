
from typing import Any, Literal
from pydantic import BaseModel, ConfigDict, field_validator


# ==================================================
# COMMON TYPES
# ==================================================

HealthStatus = Literal[
    "on_track",
    "attention_required",
    "at_risk",
    "insufficient_data"
]

Priority = Literal[
    "high",
    "medium",
    "low"
]

DataStatus = Literal[
    "available",
    "insufficient_data"
]


class StrictModel(BaseModel):

    model_config = ConfigDict(
        extra="forbid",
        strict=True
    )


# ==================================================
# COMMON RECOMMENDATIONS
# ==================================================

class TeamRecommendation(StrictModel):

    title: str
    description: str
    priority: Priority
    evidence: list[str]


class Recommendation(TeamRecommendation):

    relatedEntityIds: list[str]


# ==================================================
# PROJECT ANALYSIS
# ==================================================

class ExecutiveSummary(StrictModel):

    projectHealth: HealthStatus
    summary: str
    highlights: list[str]


class DelayedTask(StrictModel):

    id: str
    title: str
    dueDate: str | None
    priority: str
    status: str
    parentTaskId: str | None


class TaskAnalysis(StrictModel):

    insights: list[str]
    delayedTasks: list[DelayedTask]


class MilestonesAnalysis(StrictModel):

    insights: list[str]
    attentionRequired: list[str]


class BudgetAnalysis(StrictModel):
    insights: list[str]
    recommendations: list[str]

    @field_validator("recommendations", mode="before")
    @classmethod
    def _normalize_budget_recommendations(cls, value):
        if not isinstance(value, list):
            return value
        normalized = []
        for item in value:
            if isinstance(item, dict):
                title = str(item.get("title") or "").strip()
                desc = str(item.get("description") or "").strip()
                if title and desc:
                    normalized.append(f"{title}: {desc}")
                else:
                    normalized.append(title or desc or str(item))
            else:
                normalized.append(item)
        return normalized


class TeamAnalysis(StrictModel):

    status: DataStatus
    insights: list[str]


class RecentActivitiesSummary(StrictModel):

    highlights: list[str]
    dataIsTruncated: bool


class ProjectAnalysisResponse(StrictModel):

    executiveSummary: ExecutiveSummary
    taskAnalysis: TaskAnalysis
    milestonesAnalysis: MilestonesAnalysis
    budgetAnalysis: BudgetAnalysis
    teamAnalysis: TeamAnalysis
    recentActivitiesSummary: RecentActivitiesSummary
    recommendations: list[Recommendation]
    dataLimitations: list[str]


# ==================================================
# COMMON DASHBOARD ANALYSIS
# ==================================================

class BaseDashboardAnalysis(StrictModel):

    summary: str
    insights: list[str]
    risks: list[str]
    recommendations: list[TeamRecommendation]
    dataLimitations: list[str]


# ==================================================
# TEAM ANALYSIS
# ==================================================

class TeamAnalysisResponse(BaseDashboardAnalysis):

    teamHealth: HealthStatus


# ==================================================
# MEMBER ANALYSIS
# ==================================================

class MemberAnalysisResponse(BaseDashboardAnalysis):

    pass


# ==================================================
# ANNUAL SUMMARY ANALYSIS
# ==================================================

class AnnualSummaryResponse(BaseDashboardAnalysis):

    pass
