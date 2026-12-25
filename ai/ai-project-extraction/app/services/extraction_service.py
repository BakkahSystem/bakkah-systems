from pathlib import Path

from app.agent.mapping_agent import (
    MappingAgentError,
    analyze_spreadsheet,
)
from app.excel.diagram_reader import tasks_from_drawing_texts
from app.excel.parser import (
    ExcelParserError,
    parse_spreadsheet,
)
from app.excel.mapping_applier import (
    MappingApplierError,
    apply_sheet_mapping,
)
from app.schemas.contracts import (
    ColumnReport,
    ExtractionResponse,
    ExtractionStatus,
    ExtractionWarning,
    ProjectConfig,
    SheetReport,
    SourceType,
    WarningSeverity,
)
from app.services.hierarchy_builder import (
    compute_depths,
    infer_parent_source_ids,
    order_parents_first,
    sanitize_hierarchy,
)
from app.validation.validators import validate_tasks

# The LLM only needs to SEE the structure, not every row.
SAMPLE_HEAD_ROWS = 40
SAMPLE_TAIL_ROWS = 8
MAX_CELL_CHARS = 200


def _get_source_type(file_path: str | Path) -> SourceType:
    extension = Path(file_path).suffix.lower()
    return SourceType.CSV if extension == ".csv" else SourceType.EXCEL


def _truncate(value):
    if isinstance(value, str) and len(value) > MAX_CELL_CHARS:
        return value[:MAX_CELL_CHARS] + "..."
    return value


def build_sheet_samples(sheets: list[dict]) -> list[dict]:
    """
    Reduce each sheet to its first and last rows (headers at the top,
    totals at the bottom). Row numbers are kept, so the AI reports real
    row numbers. Keeps the prompt small for large files.
    """

    samples = []

    for sheet in sheets:
        rows = sheet["rows"]

        if len(rows) > SAMPLE_HEAD_ROWS + SAMPLE_TAIL_ROWS:
            selected = rows[:SAMPLE_HEAD_ROWS] + rows[-SAMPLE_TAIL_ROWS:]
            omitted = len(rows) - len(selected)
        else:
            selected, omitted = rows, 0

        samples.append({
            "sheet_name": sheet["sheet_name"],
            "total_non_empty_rows": len(rows),
            "rows_omitted_between_head_and_tail": omitted,
            "rows": [
                {
                    "row_number": row["row_number"],
                    "values": [_truncate(v) for v in row["values"]],
                }
                for row in selected
            ],
        })

    return samples


def _workbook_text(sheets: list[dict]) -> str:
    parts = []
    for sheet in sheets:
        for row in sheet["rows"]:
            parts.extend(str(v) for v in row["values"] if v is not None)
    return " ".join(" ".join(parts).casefold().split())


def _verify_in_workbook(value, workbook_text: str, label: str, warnings: list):
    """Never trust AI-written metadata that is not literally in the file."""

    if value is None:
        return None

    if " ".join(str(value).casefold().split()) in workbook_text:
        return value

    warnings.append(
        ExtractionWarning(
            code="AI_METADATA_NOT_IN_SOURCE",
            message=f"{label} returned by the AI was not found in the file and was dropped.",
            field=label,
            raw_value=str(value),
        )
    )
    return None


def _deduplicate_warnings(
    warnings: list[ExtractionWarning],
) -> list[ExtractionWarning]:
    unique_warnings = []
    seen = set()

    for warning in warnings:
        source = warning.source

        key = (
            warning.code,
            warning.message,
            source.file_name if source else None,
            source.sheet_name if source else None,
            source.row_number if source else None,
        )

        if key not in seen:
            seen.add(key)
            unique_warnings.append(warning)

    return unique_warnings


def _create_failed_response(
    source_type: SourceType,
    code: str,
    message: str,
) -> ExtractionResponse:
    return ExtractionResponse(
        status=ExtractionStatus.FAILED,
        source_type=source_type,
        warnings=[
            ExtractionWarning(
                code=code,
                message=message,
                severity=WarningSeverity.ERROR,
            )
        ],
        total_tasks=0,
        total_warnings=1,
    )


def _namespace_ids(tasks, sheet_name: str):
    """Several task sheets can reuse the same ids; make refs unique."""

    def ns(value):
        return None if value is None else f"{sheet_name}!{value}"

    return [
        t.model_copy(update={
            "source_id": ns(t.source_id),
            "parent_source_id": ns(t.parent_source_id),
            "depends_on_source_id": ns(t.depends_on_source_id),
        })
        for t in tasks
    ]


def extract_from_spreadsheet(
    file_path: str | Path,
    config: ProjectConfig | None = None,
) -> ExtractionResponse:
    """
    Complete spreadsheet extraction pipeline:

    1. Parse the spreadsheet.
    2. AI analyses the structure (sampled rows) -> mapping only.
    3. Python applies the mapping to ALL rows.
    4. Hierarchy: infer -> sanitize -> parents-first order -> depth.
    5. Validate and return a standardized response.

    This service never touches the database.
    """

    config = config or ProjectConfig()
    source_type = _get_source_type(file_path)

    try:
        workbook = parse_spreadsheet(file_path)
    except ExcelParserError as exc:
        return _create_failed_response(source_type, "SPREADSHEET_PARSE_FAILED", str(exc))

    sheets_data = [s for s in workbook["sheets"] if s["rows"]]
    file_name = workbook["file_name"]

    if not sheets_data and not any(s.get("drawing_texts") for s in workbook["sheets"]):
        return _create_failed_response(
            source_type, "EMPTY_WORKBOOK", "The spreadsheet contains no non-empty sheets."
        )

    try:
        workbook_mapping = analyze_spreadsheet(
            file_name=file_name,
            sheets_data=build_sheet_samples(workbook["sheets"]),
        )
    except MappingAgentError as exc:
        return _create_failed_response(source_type, "AI_MAPPING_FAILED", str(exc))

    warnings: list[ExtractionWarning] = []
    excluded_rows = []
    all_tasks = []
    sheet_reports: list[SheetReport] = []

    sheet_data_by_name = {s["sheet_name"]: s for s in workbook["sheets"]}
    mapped_sheet_names = set()

    task_sheet_count = sum(
        1
        for m in workbook_mapping.sheets
        if m.sheet_type == "detailed_schedule" and m.include_for_task_extraction
    )

    for sheet_mapping in workbook_mapping.sheets:
        sheet_name = sheet_mapping.sheet_name
        sheet_data = sheet_data_by_name.get(sheet_name)

        if sheet_data is None:
            warnings.append(
                ExtractionWarning(
                    code="MAPPED_SHEET_NOT_FOUND",
                    message=f"AI returned a mapping for unknown sheet '{sheet_name}'.",
                )
            )
            continue

        mapped_sheet_names.add(sheet_name)

        used = (
            sheet_mapping.sheet_type == "detailed_schedule"
            and sheet_mapping.include_for_task_extraction
        )

        report = SheetReport(
            sheet_name=sheet_name,
            sheet_type=sheet_mapping.sheet_type,
            used_for_tasks=used,
            header_row_number=sheet_mapping.header_row_number,
            columns=[
                ColumnReport(
                    column_index=c.column_index,
                    header=c.original_header,
                    mapped_to=c.canonical_field,
                    confidence=c.confidence,
                )
                for c in sheet_mapping.columns
            ]
            if used
            else [],  # columns of ignored sheets (e.g. summary) are not reported
        )
        sheet_reports.append(report)

        if not used:
            continue

        try:
            tasks, excluded, sheet_warnings = apply_sheet_mapping(
                sheet_data=sheet_data,
                sheet_mapping=sheet_mapping,
                file_name=file_name,
                config=config,
            )
        except MappingApplierError as exc:
            warnings.append(
                ExtractionWarning(
                    code="SHEET_MAPPING_FAILED",
                    message=f"Could not apply mapping to sheet '{sheet_name}': {exc}",
                    severity=WarningSeverity.ERROR,
                )
            )
            continue

        warnings.extend(sheet_warnings)
        excluded_rows.extend(excluded)

        inferred_tasks, inference_warnings = infer_parent_source_ids(tasks)
        warnings.extend(inference_warnings)

        if task_sheet_count > 1:
            inferred_tasks = _namespace_ids(inferred_tasks, sheet_name)

        report.tasks_extracted = len(inferred_tasks)
        all_tasks.extend(inferred_tasks)

    # WBS drawn as shapes (diagram templates): only when no table produced tasks.
    if not all_tasks:
        diagram_batches: list[tuple[str, list]] = []

        for sheet in workbook["sheets"]:
            diagram_tasks, diagram_warnings = tasks_from_drawing_texts(
                sheet.get("drawing_texts", []), file_name, sheet["sheet_name"]
            )
            if diagram_tasks:
                diagram_tasks, hier_warnings = infer_parent_source_ids(diagram_tasks)
                warnings.extend(diagram_warnings + hier_warnings)
                diagram_batches.append((sheet["sheet_name"], diagram_tasks))

        for sheet_name, diagram_tasks in diagram_batches:
            if len(diagram_batches) > 1:
                diagram_tasks = _namespace_ids(diagram_tasks, sheet_name)

            all_tasks.extend(diagram_tasks)
            existing = next(
                (r for r in sheet_reports if r.sheet_name == sheet_name),
                None,
            )
            if existing is None:
                existing = SheetReport(
                    sheet_name=sheet_name,
                    sheet_type="detailed_schedule",
                    used_for_tasks=True,
                    header_row_number=None,
                    columns=[],
                )
                sheet_reports.append(existing)
            # the AI saw an empty-looking sheet and called it "other"
            existing.sheet_type = "detailed_schedule"
            existing.used_for_tasks = True
            existing.tasks_extracted = len(diagram_tasks)

    for sheet_name in sheet_data_by_name:
        if sheet_name not in mapped_sheet_names and sheet_data_by_name[sheet_name]["rows"]:
            warnings.append(
                ExtractionWarning(
                    code="SHEET_MAPPING_MISSING",
                    message=f"No AI mapping was returned for sheet '{sheet_name}'.",
                )
            )

    # Hierarchy must be valid BEFORE it is handed to the Backend.
    all_tasks, hierarchy_warnings = sanitize_hierarchy(all_tasks)
    warnings.extend(hierarchy_warnings)
    all_tasks = compute_depths(order_parents_first(all_tasks))

    warnings.extend(validate_tasks(all_tasks, config))

    # AI-written metadata must literally exist in the file.
    text = _workbook_text(workbook["sheets"])
    workspace_name = _verify_in_workbook(workbook_mapping.workspace_name, text, "workspace_name", warnings)
    folder_name = _verify_in_workbook(workbook_mapping.folder_name, text, "folder_name", warnings)
    project_name = _verify_in_workbook(workbook_mapping.project_name, text, "project_name", warnings)
    project_description = _verify_in_workbook(
        workbook_mapping.project_description, text, "project_description", warnings
    )

    warnings = _deduplicate_warnings(warnings)

    if not all_tasks:
        status = ExtractionStatus.FAILED
        if not warnings:
            warnings.append(
                ExtractionWarning(
                    code="NO_TASKS_EXTRACTED",
                    message="No tasks could be extracted from the spreadsheet.",
                    severity=WarningSeverity.ERROR,
                )
            )
    elif any(w.severity != WarningSeverity.INFO for w in warnings):
        status = ExtractionStatus.PARTIAL
    else:
        status = ExtractionStatus.SUCCESS

    return ExtractionResponse(
        status=status,
        source_type=source_type,
        workspace_name=workspace_name,
        folder_name=folder_name,
        project_name=project_name,
        project_description=project_description,
        tasks=all_tasks,
        sheet_reports=sheet_reports,
        excluded_rows=excluded_rows,
        warnings=warnings,
        total_tasks=len(all_tasks),
        total_warnings=len(warnings),
    )