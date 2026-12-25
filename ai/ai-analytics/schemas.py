
from typing import Any, Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator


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
    evidence: list[str] = Field(default_factory=list)


class Recommendation(TeamRecommendation):

    relatedEntityIds: list[str] = Field(default_factory=list)


# ==================================================
# PROJECT ANALYSIS
# ==================================================

class ExecutiveSummary(StrictModel):

    projectHealth: HealthStatus
    summary: str
    highlights: list[str] = Field(default_factory=list)


class DelayedTask(StrictModel):

    id: str
    title: str
    dueDate: str | None
    priority: str
    status: str
    parentTaskId: str | None


class TaskAnalysis(StrictModel):

    insights: list[str] = Field(default_factory=list)
    delayedTasks: list[DelayedTask] = Field(default_factory=list)


class MilestonesAnalysis(StrictModel):

    insights: list[str] = Field(default_factory=list)
    attentionRequired: list[str] = Field(default_factory=list)

    @field_validator("attentionRequired", mode="before")
    @classmethod
    def _normalize_attention_required(cls, value):
        if not isinstance(value, list):
            return value
        normalized = []
        for item in value:
            if isinstance(item, dict):
                title = str(item.get("title") or item.get("id") or "").strip()
                status = str(item.get("status") or "").strip()
                due = str(item.get("dueDate") or item.get("due_date") or "").strip()
                parts = [p for p in [title, status, f"due {due}" if due else ""] if p]
                normalized.append(" — ".join(parts) if parts else str(item))
            else:
                normalized.append(item)
        return normalized


class BudgetAnalysis(StrictModel):
    insights: list[str] = Field(default_factory=list)
    recommendations: list[str] = Field(default_factory=list)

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

    status: DataStatus = "insufficient_data"
    insights: list[str] = Field(default_factory=list)


class RecentActivitiesSummary(StrictModel):

    highlights: list[str] = Field(default_factory=list)
    dataIsTruncated: bool = False


class ProjectAnalysisResponse(StrictModel):

    executiveSummary: ExecutiveSummary
    taskAnalysis: TaskAnalysis = Field(default_factory=TaskAnalysis)
    milestonesAnalysis: MilestonesAnalysis = Field(default_factory=MilestonesAnalysis)
    budgetAnalysis: BudgetAnalysis = Field(default_factory=BudgetAnalysis)
    teamAnalysis: TeamAnalysis = Field(default_factory=TeamAnalysis)
    recentActivitiesSummary: RecentActivitiesSummary = Field(default_factory=RecentActivitiesSummary)
    recommendations: list[Recommendation]
    dataLimitations: list[str] = Field(default_factory=list)


# ==================================================
# COMMON DASHBOARD ANALYSIS
# ==================================================

class BaseDashboardAnalysis(StrictModel):

    summary: str
    insights: list[str] = Field(default_factory=list)
    risks: list[str] = Field(default_factory=list)
    recommendations: list[TeamRecommendation]
    dataLimitations: list[str] = Field(default_factory=list)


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
