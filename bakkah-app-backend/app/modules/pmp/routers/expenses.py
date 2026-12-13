from fastapi import APIRouter, Depends
from app.api.dependencies import get_current_user
from app.modules.pmp.schemas.expense import (
    ExpenseCreate,
    ExpenseUpdate,
    ExpenseResponse,
    ProjectCostOverview,
)
from app.modules.pmp.services.expense_service import ExpenseService

router = APIRouter(prefix="/projects/{project_id}/expenses", tags=["Project Expenses"])


@router.get("/", response_model=ProjectCostOverview)
async def get_project_expenses(project_id: str, current_user=Depends(get_current_user)):
    return ExpenseService.get_project_cost_overview(project_id, str(current_user.id))


@router.post("/", response_model=ExpenseResponse)
async def create_expense(
    project_id: str,
    payload: ExpenseCreate,
    current_user=Depends(get_current_user),
):
    return ExpenseService.create_expense(project_id, payload, str(current_user.id))


@router.put("/{expense_id}", response_model=ExpenseResponse)
async def update_expense(
    project_id: str,
    expense_id: str,
    payload: ExpenseUpdate,
    current_user=Depends(get_current_user),
):
    return ExpenseService.update_expense(project_id, expense_id, payload, str(current_user.id))


@router.delete("/{expense_id}")
async def delete_expense(
    project_id: str,
    expense_id: str,
    current_user=Depends(get_current_user),
):
    ExpenseService.delete_expense(project_id, expense_id, str(current_user.id))
    return {"message": "Expense deleted successfully"}