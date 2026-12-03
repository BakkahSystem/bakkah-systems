from pydantic import BaseModel, Field
from typing import Optional, Dict
from datetime import date, datetime

class ExpenseCreate(BaseModel):
    title: str
    amount: float = Field(..., ge=0)
    category: str = "general"          # e.g. labor, tools, materials, subcontract, general
    status: str = "paid"               # paid | pending
    expense_date: Optional[date] = None
    task_id: Optional[str] = None
    notes: Optional[str] = None

class ExpenseUpdate(BaseModel):
    title: Optional[str] = None
    amount: Optional[float] = Field(default=None, ge=0)
    category: Optional[str] = None
    status: Optional[str] = None
    expense_date: Optional[date] = None
    task_id: Optional[str] = None
    notes: Optional[str] = None

class ExpenseResponse(BaseModel):
    id: str
    project_id: str
    task_id: Optional[str] = None
    title: str
    amount: float
    category: str
    status: str
    expense_date: date
    notes: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

class CostSummary(BaseModel):
    project_id: str
    budget: float
    currency: str
    total_spent: float
    paid_amount: float
    pending_amount: float
    remaining_budget: float
    spent_percentage: float
    is_over_budget: bool
    by_category: Dict[str, float]

class ProjectCostOverview(BaseModel):
    summary: CostSummary
    expenses: list[ExpenseResponse]