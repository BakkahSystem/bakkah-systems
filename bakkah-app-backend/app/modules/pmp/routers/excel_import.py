from fastapi import APIRouter, Depends, File, UploadFile

from app.api.dependencies import get_current_user
from app.modules.pmp.schemas.excel_import import ExcelImportResult
from app.modules.pmp.services.excel_import_service import ExcelImportService

router = APIRouter(prefix="/projects/{project_id}/import", tags=["PMP Excel Import"])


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