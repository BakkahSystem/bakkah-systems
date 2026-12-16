from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class ExcelImportWarningItem(BaseModel):
    code: str
    message: str
    severity: str = "warning"
    field: Optional[str] = None
    raw_value: Optional[str] = None
    sheet_name: Optional[str] = None
    row_number: Optional[int] = None
    source_id: Optional[str] = None


class ExcelImportResult(BaseModel):
    project_id: str
    file_name: str
    extraction_status: str
    extracted_project_name: Optional[str] = None
    extracted_project_description: Optional[str] = None
    total_extracted_tasks: int = 0
    created_tasks_count: int = 0
    linked_parents_count: int = 0
    linked_dependencies_count: int = 0
    created_task_ids: List[str] = Field(default_factory=list)
    warnings: List[ExcelImportWarningItem] = Field(default_factory=list)
    sheet_reports: List[Dict[str, Any]] = Field(default_factory=list)