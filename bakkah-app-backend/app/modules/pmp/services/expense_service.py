import datetime
from fastapi import HTTPException
from app.core.database import supabase
from app.modules.pmp.schemas.expense import ExpenseCreate, ExpenseUpdate

class ExpenseService:
    @staticmethod
    def get_project_cost_overview(project_id: str):
        try:
            proj_res = (
                supabase.table("projects")
                .select("id, budget, currency")
                .eq("id", project_id)
                .single()
                .execute()
            )
            if not proj_res.data:
                raise HTTPException(status_code=404, detail="Project not found")

            budget = float(proj_res.data.get("budget") or 0.0)
            currency = proj_res.data.get("currency") or "USD"

            exp_res = (
                supabase.table("project_expenses")
                .select("*")
                .eq("project_id", project_id)
                .order("expense_date", desc=True)
                .execute()
            )
            expenses = exp_res.data or []

            total_spent = 0.0
            paid_amount = 0.0
            pending_amount = 0.0
            by_category: dict[str, float] = {}

            for item in expenses:
                amt = float(item.get("amount") or 0.0)
                cat = item.get("category") or "general"
                status = (item.get("status") or "paid").lower()

                total_spent += amt
                if status == "pending":
                    pending_amount += amt
                else:
                    paid_amount += amt

                by_category[cat] = round(by_category.get(cat, 0.0) + amt, 2)

            remaining_budget = round(budget - total_spent, 2)
            spent_percentage = round((total_spent / budget) * 100, 2) if budget > 0 else 0.0
            is_over_budget = budget > 0 and total_spent > budget

            return {
                "summary": {
                    "project_id": project_id,
                    "budget": round(budget, 2),
                    "currency": currency,
                    "total_spent": round(total_spent, 2),
                    "paid_amount": round(paid_amount, 2),
                    "pending_amount": round(pending_amount, 2),
                    "remaining_budget": remaining_budget,
                    "spent_percentage": spent_percentage,
                    "is_over_budget": is_over_budget,
                    "by_category": by_category,
                },
                "expenses": expenses,
            }
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))

    @staticmethod
    def create_expense(project_id: str, payload: ExpenseCreate, user_id: str):
        try:
            data = payload.model_dump(mode="json")
            data["project_id"] = project_id
            data["created_by"] = user_id
            if not data.get("expense_date"):
                data["expense_date"] = datetime.date.today().isoformat()
            if data.get("task_id"):
                data["task_id"] = str(data["task_id"])

            res = supabase.table("project_expenses").insert(data).execute()
            if not res.data:
                raise HTTPException(status_code=400, detail="Failed to create expense")
            return res.data[0]
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))

    @staticmethod
    def update_expense(expense_id: str, payload: ExpenseUpdate):
        try:
            update_data = payload.model_dump(exclude_unset=True, mode="json")
            if not update_data:
                raise HTTPException(status_code=400, detail="No data to update")

            for k, v in update_data.items():
                if isinstance(v, (datetime.date, datetime.datetime)):
                    update_data[k] = v.isoformat()

            res = (
                supabase.table("project_expenses")
                .update(update_data)
                .eq("id", expense_id)
                .execute()
            )
            if not res.data:
                raise HTTPException(status_code=404, detail="Expense not found")
            return res.data[0]
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))

    @staticmethod
    def delete_expense(expense_id: str):
        try:
            res = (
                supabase.table("project_expenses")
                .delete()
                .eq("id", expense_id)
                .execute()
            )
            if not res.data:
                raise HTTPException(status_code=404, detail="Expense not found")
            return True
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))