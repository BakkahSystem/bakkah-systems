"""FastAPI router for comprehensive project Excel export."""

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import Response

from app.api.dependencies import get_current_user
from app.modules.pmp.services.excel_export.export_service import ProjectExcelExportService
from app.modules.pmp.services.excel_export.styles import build_content_disposition

router = APIRouter(prefix="/projects/{project_id}/export", tags=["PMP Excel Export"])

XLSX_MEDIA_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


@router.get("/excel")
async def export_project_excel(
    project_id: str,
    current_user=Depends(get_current_user),
):
    """
    Generate and download a complete, authorized Excel report (.xlsx) containing
    Tasks, Gantt Timeline, Metrics, and Cost worksheets for the specified project.
    """
    try:
        xlsx_bytes, unicode_name, ascii_name, cost_included = (
            ProjectExcelExportService.export_project(
                project_id=project_id,
                user_id=str(current_user.id),
            )
        )
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to generate project Excel report. Please try again.",
        )

    headers = {
        "Content-Disposition": build_content_disposition(unicode_name, ascii_name),
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "X-Cost-Included": "true" if cost_included else "false",
        "Access-Control-Expose-Headers": "Content-Disposition, X-Cost-Included",
    }
    return Response(content=xlsx_bytes, media_type=XLSX_MEDIA_TYPE, headers=headers)
