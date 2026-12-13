from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class ProjectContextPayload(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    status: Optional[str] = None
    statuses: List[str] = Field(default_factory=list)
    space_id: Optional[str] = None
    folder_id: Optional[str] = None
    start_date: Optional[str] = None
    due_date: Optional[str] = None
    budget: float = 0.0
    currency: str = "USD"


class TaskSummaryPayload(BaseModel):
    total_tasks: int = 0
    completed_tasks: int = 0
    in_progress_tasks: int = 0
    todo_tasks: int = 0
    other_status_tasks: int = 0
    completion_rate: float = 0.0
    delayed_tasks_count: int = 0
    by_status: Dict[str, int] = Field(default_factory=dict)
    by_priority: Dict[str, int] = Field(default_factory=dict)


class TaskItemPayload(BaseModel):
    id: str
    title: str
    status: str
    priority: str
    due_date: Optional[str] = None
    is_completed: bool = False
    is_delayed: bool = False
    assignee_id: Optional[str] = None
    team_id: Optional[str] = None
    parent_task_id: Optional[str] = None


class MilestoneSummaryPayload(BaseModel):
    total: int = 0
    completed: int = 0
    pending: int = 0
    items: List[Dict[str, Any]] = Field(default_factory=list)


class BudgetAnalysisPayload(BaseModel):
    budget: float = 0.0
    currency: str = "USD"
    paid_expenses: float = 0.0
    pending_expenses: float = 0.0
    total_logged_expenses: float = 0.0
    remaining_budget: float = 0.0
    paid_percentage: float = 0.0
    is_over_budget: bool = False
    by_category: Dict[str, float] = Field(default_factory=dict)


class ExpenseItemPayload(BaseModel):
    id: str
    title: str
    amount: float
    category: str
    status: str
    expense_date: Optional[str] = None
    task_id: Optional[str] = None


class GroupMetricsPayload(BaseModel):
    total_tasks: int = 0
    completed_tasks: int = 0
    unfinished_tasks: int = 0
    in_progress_tasks: int = 0
    delayed_tasks_count: int = 0
    completion_rate: float = 0.0
    member_count: Optional[int] = None
    by_status: Dict[str, int] = Field(default_factory=dict)
    by_priority: Dict[str, int] = Field(default_factory=dict)


class TeamMemberPayload(BaseModel):
    id: str
    user_id: str
    username: str
    display_name: str
    metrics: GroupMetricsPayload
    assigned_tasks_count: int = 0
    completed_tasks_count: int = 0


class TeamPayload(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    metrics: GroupMetricsPayload
    tasks_count: int = 0
    members: List[TeamMemberPayload] = Field(default_factory=list)


class ActivityItemPayload(BaseModel):
    id: str
    task_id: Optional[str] = None
    actor_name: str
    action: str
    created_at: Optional[str] = None


class CommentItemPayload(BaseModel):
    id: str
    task_id: Optional[str] = None
    author_name: str
    content: str
    created_at: Optional[str] = None


class DataQualityPayload(BaseModel):
    tasks_truncated: bool = False
    missing_due_date_tasks: int = 0
    unassigned_tasks: int = 0
    custom_status_tasks: int = 0
    expenses_missing_date: int = 0
    activities_truncated: bool = False
    comments_truncated: bool = False
    warnings: List[str] = Field(default_factory=list)


class AiHealthInputPayload(BaseModel):
    reportDate: str
    project: ProjectContextPayload
    taskSummary: TaskSummaryPayload
    tasks: List[TaskItemPayload] = Field(default_factory=list)
    milestones: MilestoneSummaryPayload
    budgetAnalysis: BudgetAnalysisPayload
    expenses: List[ExpenseItemPayload] = Field(default_factory=list)
    teams: List[TeamPayload] = Field(default_factory=list)
    recentActivities: List[ActivityItemPayload] = Field(default_factory=list)
    recentComments: List[CommentItemPayload] = Field(default_factory=list)
    dataQuality: DataQualityPayload


class AiChatRequest(BaseModel):
    message: str = Field(..., min_length=1)
    model: Optional[str] = None
    scope: Literal["project", "team", "member", "yearly"] = "project"
    target_id: Optional[str] = None
    year: Optional[int] = None
    excel_rows: Optional[List[Dict[str, Any]]] = None


class ProposedAction(BaseModel):
    tool_name: str
    arguments: Dict[str, Any]
    requires_confirmation: bool = True
    summary: str


class AiChatResponse(BaseModel):
    model_used: str
    reply: str
    dashboard: Optional[Dict[str, Any]] = None
    proposed_actions: List[ProposedAction] = Field(default_factory=list)
    applied_results: List[Dict[str, Any]] = Field(default_factory=list)