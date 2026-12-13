from typing import Any, Dict, List, Literal, Optional, Union
from pydantic import BaseModel, Field


AiHealthScope = Literal["project", "team", "member"]
AiStatus = Literal["available", "fallback", "unavailable", "insufficient_data", "timeout"]
ProjectHealthStatus = Literal["on_track", "at_risk", "off_track", "unknown"]


class AiKpiItem(BaseModel):
    id: str
    label: str
    value: Union[int, float, str]
    unit: Optional[str] = None


class AiChartDatum(BaseModel):
    label: str
    value: Union[int, float]
    id: Optional[str] = None


class AiChartItem(BaseModel):
    id: str
    title: str
    type: str
    items: List[AiChartDatum] = Field(default_factory=list)
    unit: Optional[str] = None


class AiDelayedTaskItem(BaseModel):
    id: Optional[str] = None
    title: str = "Untitled Task"
    status: str = "To Do"
    priority: str = "Normal"
    due_date: Optional[str] = None


class AiExecutiveSummary(BaseModel):
    projectHealth: Optional[str] = None
    summary: str = ""
    highlights: List[str] = Field(default_factory=list)


class AiMemberMetricSummary(BaseModel):
    total_tasks: int = 0
    completed_tasks: int = 0
    unfinished_tasks: int = 0
    in_progress_tasks: int = 0
    delayed_tasks_count: int = 0
    completion_rate: float = 0.0
    by_status: Dict[str, int] = Field(default_factory=dict)
    by_priority: Dict[str, int] = Field(default_factory=dict)


class AiDashboardMember(BaseModel):
    id: str
    user_id: Optional[str] = None
    username: Optional[str] = None
    display_name: Optional[str] = None
    name: Optional[str] = None
    role: Optional[str] = None
    metrics: Optional[AiMemberMetricSummary] = None
    assigned_tasks_count: Optional[int] = None
    completed_tasks_count: Optional[int] = None


class AiDashboardTeam(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    metrics: Optional[AiMemberMetricSummary] = None
    tasks_count: Optional[int] = None
    members: List[AiDashboardMember] = Field(default_factory=list)


class AiHealthDashboardResponse(BaseModel):
    title: str = "Project Health Dashboard"
    project_name: Optional[str] = None
    scope: Optional[AiHealthScope] = None
    team_id: Optional[str] = None
    team_name: Optional[str] = None
    member_id: Optional[str] = None
    member_name: Optional[str] = None
    kpis: List[AiKpiItem] = Field(default_factory=list)
    charts: List[AiChartItem] = Field(default_factory=list)
    delayed_tasks: List[AiDelayedTaskItem] = Field(default_factory=list)
    teams: List[AiDashboardTeam] = Field(default_factory=list)
    members: List[AiDashboardMember] = Field(default_factory=list)
    ai_status: str = "available"
    executive_summary: Optional[Union[AiExecutiveSummary, str]] = None
    ai_insights: List[str] = Field(default_factory=list)
    risks: List[str] = Field(default_factory=list)
    recommendations: List[Any] = Field(default_factory=list)
    warnings: List[str] = Field(default_factory=list)
    data_limitations: List[str] = Field(default_factory=list)