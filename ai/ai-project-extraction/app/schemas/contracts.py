from datetime import date
from decimal import Decimal
from enum import Enum
from typing import Any, Optional

from pydantic import BaseModel, ConfigDict, Field

CONTRACT_VERSION = "1.1"


class TaskLevel(str, Enum):
    MAIN_STAGE = "main_stage"
    PHASE = "phase"
    TASK = "task"
    SUB_TASK = "sub_task"


class SourceType(str, Enum):
    EXCEL = "excel"
    CSV = "csv"
    TEXT = "text"


class ExtractionStatus(str, Enum):
    SUCCESS = "success"
    PARTIAL = "partial"
    FAILED = "failed"


class WarningSeverity(str, Enum):
    INFO = "info"        # informational, does not make the result "partial"
    WARNING = "warning"  # a value was dropped / needs review
    ERROR = "error"


class ProjectConfig(BaseModel):
    """
    Allowed values and timeline bounds of the project the data will be
    imported into. The Backend should send the project's real values; the
    defaults are only a fallback (statuses come from projects.statuses in DB).
    """

    model_config = ConfigDict(extra="forbid")

    statuses: list[str] = Field(
        default_factory=lambda: ["To Do", "In Progress", "Done"]
    )
    priorities: list[str] = Field(
        default_factory=lambda: ["Low", "Medium", "High"]
    )
    project_start_date: Optional[date] = None
    project_due_date: Optional[date] = None


class SourceReference(BaseModel):
    model_config = ConfigDict(extra="forbid")

    file_name: Optional[str] = None
    sheet_name: Optional[str] = None
    row_number: Optional[int] = None
    source_id: Optional[str] = None
    reason: Optional[str] = None  # used for excluded rows


class ExtractedTask(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # Temporary reference inside this response (NOT a database id).
    # Original ID column value when it exists, otherwise "row-<n>".
    source_id: Optional[str] = None
    title: str = Field(min_length=1)
    description: Optional[str] = None

    level: Optional[TaskLevel] = None
    parent_source_id: Optional[str] = None
    depends_on_source_id: Optional[str] = None
    depth: Optional[int] = None  # tree depth, 0 = top level

    # Validated against ProjectConfig. Unknown values become null + warning.
    status: Optional[str] = None
    priority: Optional[str] = None

    start_date: Optional[date] = None
    due_date: Optional[date] = None

    duration_days: Optional[float] = Field(default=None, ge=0)
    estimated_hours: Optional[float] = Field(default=None, ge=0)
    progress: Optional[float] = Field(default=None, ge=0, le=100)

    assignee_name: Optional[str] = None
    team_name: Optional[str] = None
    department_name: Optional[str] = None

    is_milestone: bool = False

    # Source columns that have no database field (kept for preview/review).
    extras: dict[str, Any] = Field(default_factory=dict)

    source: Optional[SourceReference] = None


class SourceSummary(BaseModel):
    model_config = ConfigDict(extra="allow")

    total_duration_days: Optional[Decimal] = None
    total_milestones: Optional[int] = None
    additional_data: dict = Field(default_factory=dict)


class ExtractionWarning(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: str
    message: str
    severity: WarningSeverity = WarningSeverity.WARNING
    field: Optional[str] = None
    raw_value: Optional[str] = None
    source: Optional[SourceReference] = None


class ColumnReport(BaseModel):
    model_config = ConfigDict(extra="forbid")

    column_index: int
    header: str
    mapped_to: str
    confidence: float


class SheetReport(BaseModel):
    model_config = ConfigDict(extra="forbid")

    sheet_name: str
    sheet_type: str
    used_for_tasks: bool
    header_row_number: Optional[int] = None
    tasks_extracted: int = 0
    columns: list[ColumnReport] = Field(default_factory=list)


class ExtractionResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    contract_version: str = CONTRACT_VERSION
    status: ExtractionStatus
    source_type: SourceType
    workspace_name: Optional[str] = None
    folder_name: Optional[str] = None
    project_name: Optional[str] = None
    project_description: Optional[str] = None
    # Guaranteed order: every parent appears before its children.
    tasks: list[ExtractedTask] = Field(default_factory=list)
    source_summary: Optional[SourceSummary] = None
    sheet_reports: list[SheetReport] = Field(default_factory=list)
    excluded_rows: list[SourceReference] = Field(default_factory=list)
    warnings: list[ExtractionWarning] = Field(default_factory=list)
    total_tasks: int = 0
    total_warnings: int = 0