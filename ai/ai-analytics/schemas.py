
from typing import Literal
from pydantic import BaseModel, ConfigDict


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
