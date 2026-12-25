from fastapi import APIRouter, Depends, File, UploadFile

from app.api.dependencies import get_current_user
from app.modules.pmp.schemas.excel_import import ExcelImportResult
from app.modules.pmp.services.excel_import_service import ExcelImportService

router = APIRouter(prefix="/projects/{project_id}/import", tags=["PMP Excel Import"])
auto_router = APIRouter(prefix="/import", tags=["PMP Excel Auto-Create"])


@router.post("/tasks", response_model=ExcelImportResult)
async def import_project_tasks_from_excel(
    project_id: str,
    file: UploadFile = File(...),
    current_user=Depends(get_current_user),
):
    return await ExcelImportService.import_tasks_to_project(
        project_id=project_id,
        file=file,
        user_id=str(current_user.id),
    )


@auto_router.post("/auto-create")
async def auto_create_workspace_and_project_from_excel(
    file: UploadFile = File(...),
    current_user=Depends(get_current_user),
):
    """
    Upload ANY Excel/CSV file (no fixed template required).
    Groq LLM detects columns, hierarchy (stages/phases/tasks/subtasks),
    workspace name, folder name, and project name — and creates everything automatically.
    """
    return await ExcelImportService.auto_create_from_excel(
        file=file,
        user_id=str(current_user.id),
    )