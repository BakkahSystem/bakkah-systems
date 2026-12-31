import math
import re
from datetime import date, datetime, time
from decimal import Decimal, InvalidOperation
from typing import Any

from openpyxl.utils.datetime import from_excel

from app.agent.mapping_agent import ColumnMapping, SheetMapping
from app.schemas.contracts import (
    ExtractedTask,
    ExtractionWarning,
    ProjectConfig,
    SourceReference,
    TaskLevel,
    WarningSeverity,
)

MIN_COLUMN_CONFIDENCE = 0.5
MIN_HEADER_MATCH = 0.6

# Only these formats are accepted when the AI reports a text date format.
# Anything else stays a warning: ambiguous dates are never guessed.
DATE_FORMATS = {
    "YYYY-MM-DD": "%Y-%m-%d",
    "YYYY/MM/DD": "%Y/%m/%d",
    "DD/MM/YYYY": "%d/%m/%Y",
    "MM/DD/YYYY": "%m/%d/%Y",
    "DD-MM-YYYY": "%d-%m-%Y",
    "MM-DD-YYYY": "%m-%d-%Y",
    "DD.MM.YYYY": "%d.%m.%Y",
}

# Arabic-Indic and Persian digits -> ASCII digits.
_DIGITS = str.maketrans(
    "٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹",
    "01234567890123456789",
)

_TRUE_VALUES = {"yes", "true", "1", "y", "نعم", "ايوه", "أيوه", "✓", "✔", "x"}
_FALSE_VALUES = {"no", "false", "0", "n", "لا"}

# Fallback aliases for common hierarchy levels missed by row sampling.
# AI-provided level_mappings always take precedence over these defaults.
_DEFAULT_LEVEL_ALIASES: dict[str, str] = {
    "main stage": "main_stage",
    "stage": "main_stage",
    "المرحلة الرئيسية": "main_stage",
    "phase": "phase",
    "sub-stage": "phase",
    "phase / sub-stage": "phase",
    "مرحلة": "phase",
    "task": "task",
    "activity": "task",
    "مهمة": "task",
    "sub-task": "sub_task",
    "subtask": "sub_task",
    "sub task": "sub_task",
    "مهمة فرعية": "sub_task",
}

_MILESTONE_LEVEL_ALIASES: set[str] = {
    "milestone",
    "key milestone",
    "معلم",
    "نقطة تحول",
}

_TITLE_MILESTONE_MARKER = re.compile(
    r"(?:^\s*(?:\[milestone\]|\(milestone\)|milestone\s*[:\-–—]|معلم\s*[:\-–—])"
    r"|\[\s*milestone\s*\]\s*$|\(\s*milestone\s*\)\s*$)",
    re.IGNORECASE,
)

_SUMMARY_START = re.compile(
    r"^(grand\s+total|sub\s*total|overall\s+total|total|summary)\b"
    r"|^(الإجمالي|إجمالي|الاجمالي|اجمالي|المجموع|ملخص)",
    re.IGNORECASE,
)


class MappingApplierError(Exception):
    """Raised when a spreadsheet mapping cannot be applied."""


# --------------------------------------------------------------------------
# Column mapping helpers
# --------------------------------------------------------------------------

def build_column_lookup(sheet_mapping: SheetMapping) -> dict[str, int]:
    """Build a lookup between canonical fields and original column indexes."""

    if not sheet_mapping.columns:
        raise MappingApplierError(
            f"No column mappings found for sheet: {sheet_mapping.sheet_name}"
        )

    column_lookup = {}
    used_indexes = set()

    for column in sheet_mapping.columns:
        canonical_field = column.canonical_field
        column_index = column.column_index

        if canonical_field in column_lookup:
            raise MappingApplierError(
                f"Duplicate canonical field '{canonical_field}' "
                f"in sheet '{sheet_mapping.sheet_name}'."
            )

        if column_index in used_indexes:
            raise MappingApplierError(
                f"Column index {column_index} is mapped more than once "
                f"in sheet '{sheet_mapping.sheet_name}'."
            )

        column_lookup[canonical_field] = column_index
        used_indexes.add(column_index)

    return column_lookup


def resolve_column_mappings(
    sheet_mapping: SheetMapping,
) -> tuple[list[ColumnMapping], list[ExtractionWarning]]:
    """
    Clean an AI column mapping instead of failing the whole sheet:
    - drop low-confidence mappings,
    - keep the most confident column when a field/column is mapped twice.
    """

    warnings: list[ExtractionWarning] = []
    kept: list[ColumnMapping] = []

    for column in sheet_mapping.columns:
        if column.confidence < MIN_COLUMN_CONFIDENCE:
            warnings.append(
                ExtractionWarning(
                    code="LOW_CONFIDENCE_MAPPING_IGNORED",
                    message=(
                        f"Column '{column.original_header}' was not mapped to "
                        f"'{column.canonical_field}' (confidence "
                        f"{column.confidence})."
                    ),
                    field=column.canonical_field,
                )
            )
            continue
        kept.append(column)

    by_field: dict[str, ColumnMapping] = {}
    by_index: dict[int, ColumnMapping] = {}

    for column in sorted(kept, key=lambda c: -c.confidence):
        if column.canonical_field in by_field or column.column_index in by_index:
            warnings.append(
                ExtractionWarning(
                    code="DUPLICATE_COLUMN_MAPPING_IGNORED",
                    message=(
                        f"Column '{column.original_header}' -> "
                        f"'{column.canonical_field}' ignored because the field "
                        "or the column is already mapped."
                    ),
                    field=column.canonical_field,
                )
            )
            continue
        by_field[column.canonical_field] = column
        by_index[column.column_index] = column

    return sorted(by_field.values(), key=lambda c: c.column_index), warnings


def _norm_text(value: Any) -> str:
    if value is None:
        return ""
    return " ".join(str(value).casefold().split())


def _header_score(values: list[Any], columns: list[ColumnMapping]) -> float:
    if not columns:
        return 1.0

    hits = 0
    for column in columns:
        cell = values[column.column_index] if column.column_index < len(values) else None
        if _norm_text(cell) == _norm_text(column.original_header):
            hits += 1

    return hits / len(columns)


def resolve_header_row(
    claimed_row_number: int,
    rows: list[dict],
    columns: list[ColumnMapping],
    sheet_name: str,
) -> tuple[int | None, list[ExtractionWarning]]:
    """
    Verify the header row reported by the AI against the real cells.
    LLMs are often off by one on row numbers, so if the claimed row does not
    contain the mapped headers, look for the row that does.
    """

    by_number = {row["row_number"]: row for row in rows}
    claimed = by_number.get(claimed_row_number)

    if claimed is not None and _header_score(claimed["values"], columns) >= MIN_HEADER_MATCH:
        return claimed_row_number, []

    best_number, best_score = None, 0.0
    for row in rows:
        score = _header_score(row["values"], columns)
        if score > best_score:
            best_number, best_score = row["row_number"], score

    if best_number is not None and best_score >= MIN_HEADER_MATCH:
        return best_number, [
            ExtractionWarning(
                code="HEADER_ROW_CORRECTED",
                message=(
                    f"AI reported header row {claimed_row_number} in sheet "
                    f"'{sheet_name}', but the headers were found in row "
                    f"{best_number}."
                ),
                severity=WarningSeverity.INFO,
            )
        ]

    if claimed is None:
        return None, [
            ExtractionWarning(
                code="header_row_not_found",
                message=(
                    f"Header row {claimed_row_number} was not found "
                    f"in sheet '{sheet_name}'."
                ),
            )
        ]

    return None, [
        ExtractionWarning(
            code="header_row_mismatch",
            message=(
                f"Row {claimed_row_number} in sheet '{sheet_name}' does not "
                "contain the column headers returned by the AI mapping."
            ),
            severity=WarningSeverity.ERROR,
        )
    ]


def get_mapped_row(
    row_values: list[Any],
    column_lookup: dict[str, int],
) -> dict[str, Any]:
    """Map raw spreadsheet row values to canonical field names."""

    mapped_row = {}

    for canonical_field, column_index in column_lookup.items():
        if column_index >= len(row_values):
            mapped_row[canonical_field] = None
            continue

        value = row_values[column_index]

        if isinstance(value, str):
            value = value.strip()
            value = value if value else None

        mapped_row[canonical_field] = value

    return mapped_row


# --------------------------------------------------------------------------
# Value parsers (never guess)
# --------------------------------------------------------------------------

def normalize_digits(value: str) -> str:
    return value.translate(_DIGITS)


def normalize_source_id(value: Any) -> str | None:
    if value is None:
        return None
    if isinstance(value, bool):
        return None
    if isinstance(value, float) and value.is_integer():
        value = int(value)
    text = normalize_digits(str(value).strip())
    return text or None


def parse_duration(value: Any) -> Decimal | None:
    """Parse duration values such as 5, '5', '5 days', '57d' or '٥ أيام'."""

    if value is None or isinstance(value, bool):
        return None

    if isinstance(value, str):
        value = normalize_digits(value.strip().lower())
        match = re.fullmatch(
            r"(\d+(?:\.\d+)?)\s*(?:d|day|days|يوم|ايام|أيام)?",
            value,
        )

        if not match:
            raise ValueError(f"Invalid duration value: {value}")

        value = match.group(1)

    try:
        duration = Decimal(str(value))
    except InvalidOperation as exc:
        raise ValueError(f"Invalid duration value: {value}") from exc

    if not duration.is_finite() or duration < 0:
        raise ValueError(f"Invalid duration value: {value}")

    return duration


def parse_estimated_hours(value: Any) -> float | None:
    """Parse estimated hours such as 8, '8h', '8.5 hours', or '٨ ساعات'."""

    if value is None:
        return None

    if isinstance(value, bool):
        raise ValueError(f"Invalid estimated hours value: {value}")

    if isinstance(value, str):
        text = normalize_digits(value.strip().lower())
        if not text:
            return None
        match = re.fullmatch(
            r"(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours|ساعة|ساعه|ساعات)?",
            text,
        )
        if not match:
            raise ValueError(f"Invalid estimated hours value: {value}")
        num = float(match.group(1))
    elif isinstance(value, (int, float)):
        num = float(value)
    else:
        raise ValueError(f"Invalid estimated hours value: {value}")

    if not math.isfinite(num) or num < 0:
        raise ValueError(f"Invalid estimated hours value: {value}")

    return num


def parse_progress(value: Any) -> float | None:
    """Parse completion percentage (e.g. 0.9, 1, 50, '75%', '٥٠%') to 0-100."""

    if value is None:
        return None

    if isinstance(value, bool):
        raise ValueError(f"Invalid progress value: {value}")

    if isinstance(value, str):
        text = normalize_digits(value.strip())
        if not text:
            return None
        is_pct = text.endswith("%")
        try:
            num = float(text.rstrip("%").strip())
        except ValueError as exc:
            raise ValueError(f"Invalid progress value: {value}") from exc
        if not is_pct and 0 < num <= 1:
            num *= 100.0
    elif isinstance(value, (int, float)):
        num = float(value)
        if 0 < num <= 1:
            num *= 100.0
    else:
        raise ValueError(f"Invalid progress value: {value}")

    if not math.isfinite(num) or not (0 <= num <= 100):
        raise ValueError(f"Progress out of range (0-100): {value}")

    return round(num, 2)


def parse_date_value(value: Any, date_format: str | None = None) -> date | None:
    """
    Parse date cells without guessing ambiguous text formats.

    - real Excel dates and Excel serial numbers are converted directly,
    - ISO text (YYYY-MM-DD) is accepted,
    - other text is accepted only when the mapping reports one of the
      whitelisted DATE_FORMATS.
    """

    if value is None:
        return None

    if isinstance(value, datetime):
        return value.date()

    if isinstance(value, date):
        return value

    if isinstance(value, bool):
        raise ValueError(f"Unsupported date value: {value}")

    if isinstance(value, (int, float)):
        # Plausible Excel serial range (about 1954-2118).
        if 20000 <= value <= 80000:
            return from_excel(value).date()
        raise ValueError(f"Unsupported date value: {value}")

    if isinstance(value, str):
        text = normalize_digits(value.strip())

        if not text:
            return None

        try:
            return date.fromisoformat(text)
        except ValueError:
            pass

        try:
            return datetime.fromisoformat(text.replace("Z", "+00:00")).date()
        except ValueError:
            pass

        if date_format in DATE_FORMATS:
            try:
                return datetime.strptime(text, DATE_FORMATS[date_format]).date()
            except ValueError:
                pass

        raise ValueError(f"Unsupported or ambiguous date value: {value}")

    raise ValueError(f"Unsupported date value: {value}")


def parse_milestone(value: Any) -> bool:
    """Convert common spreadsheet milestone values to boolean."""

    if isinstance(value, bool):
        return value

    if isinstance(value, (int, float)) and value in (0, 1):
        return bool(value)

    if isinstance(value, str):
        normalized = value.strip().lower()

        if normalized in _TRUE_VALUES:
            return True

        if normalized in _FALSE_VALUES:
            return False

    raise ValueError(f"Invalid milestone value: {value}")


def match_allowed_value(value: Any, allowed: list[str]) -> str | None:
    """Return the project's canonical value (case-insensitive) or None."""

    wanted = _norm_text(value)
    for item in allowed:
        if _norm_text(item) == wanted:
            return item
    return None


def _jsonable(value: Any) -> Any:
    if isinstance(value, datetime):
        # Date cells come back as midnight datetimes: keep just the date.
        return (value.date() if value.time() == time(0, 0) else value).isoformat()
    if isinstance(value, date):
        return value.isoformat()
    if isinstance(value, Decimal):
        return float(value)
    return value


# --------------------------------------------------------------------------
# Row conversion
# --------------------------------------------------------------------------

def convert_to_extracted_task(
    mapped_row: dict[str, Any],
    sheet_mapping: SheetMapping,
    file_name: str,
    row_number: int,
    config: ProjectConfig | None = None,
    extras: dict[str, Any] | None = None,
) -> tuple[ExtractedTask | None, list[ExtractionWarning]]:
    """
    Convert one mapped spreadsheet row into an ExtractedTask.

    Invalid optional values generate warnings (and stay empty) instead of
    stopping extraction. Rows without a valid title are excluded.
    """

    config = config or ProjectConfig()
    warnings: list[ExtractionWarning] = []

    source_id = normalize_source_id(mapped_row.get("source_id"))

    source = SourceReference(
        file_name=file_name,
        sheet_name=sheet_mapping.sheet_name,
        row_number=row_number,
        source_id=source_id,
    )

    def warn(code: str, message: str, field: str | None = None, raw: Any = None):
        warnings.append(
            ExtractionWarning(
                code=code,
                message=message,
                field=field,
                raw_value=None if raw is None else str(raw),
                source=source,
            )
        )

    title = mapped_row.get("title")

    if title is None or not str(title).strip():
        others = {k: v for k, v in mapped_row.items() if k != "title" and v is not None}
        only_note = not others or (
            list(others) == ["source_id"]
            and re.search(r"[^\W\d_]", str(others["source_id"]))  # letters, not a WBS number
        )
        if not only_note:  # a footer/note line is skipped silently
            warn("missing_title", "Row skipped because it has no task title.")
        return None, warnings

    title = str(title).strip()

    # Level (AI mappings take precedence; defaults cover levels missed by sampling)
    level = None
    level_indicates_milestone = False
    raw_level = mapped_row.get("level")

    if raw_level is not None:
        norm_level = _norm_text(raw_level)
        level_lookup = {
            **_DEFAULT_LEVEL_ALIASES,
            **{_norm_text(k): v for k, v in sheet_mapping.level_mappings.items()},
        }
        normalized_level = level_lookup.get(norm_level)

        if norm_level in _MILESTONE_LEVEL_ALIASES or normalized_level == "milestone":
            level = TaskLevel.TASK
            level_indicates_milestone = True
        elif normalized_level:
            level = TaskLevel(normalized_level)
        else:
            warn(
                "unknown_task_level",
                f"Could not map task level: {raw_level}",
                "level",
                raw_level,
            )

    # Duration
    duration_days = None
    raw_duration = mapped_row.get("duration_days")

    if raw_duration is not None:
        try:
            duration_days = parse_duration(raw_duration)
        except ValueError as exc:
            warn("invalid_duration", str(exc), "duration_days", raw_duration)

    # Estimated hours
    estimated_hours = None
    raw_hours = mapped_row.get("estimated_hours")

    if raw_hours is not None:
        try:
            estimated_hours = parse_estimated_hours(raw_hours)
        except ValueError as exc:
            warn("invalid_estimated_hours", str(exc), "estimated_hours", raw_hours)

    # Progress (0-100)
    progress = None
    raw_progress = mapped_row.get("progress")

    if raw_progress is not None:
        try:
            progress = parse_progress(raw_progress)
        except ValueError as exc:
            warn("invalid_progress", str(exc), "progress", raw_progress)

    # Dates (a missing start date simply stays null)
    parsed_dates = {}

    for field in ("start_date", "due_date"):
        raw_value = mapped_row.get(field)

        try:
            parsed_dates[field] = parse_date_value(raw_value, sheet_mapping.date_format)
        except ValueError as exc:
            parsed_dates[field] = None
            warn(f"invalid_{field}", str(exc), field, raw_value)

    # Milestone: explicit column, milestone level/type, or explicit title marker.
    # Never infer from duration_days == 0 alone (e.g. blank template formulas).
    is_milestone = level_indicates_milestone or bool(
        _TITLE_MILESTONE_MARKER.search(title)
    )
    raw_milestone = mapped_row.get("is_milestone")

    if raw_milestone is not None:
        try:
            is_milestone = parse_milestone(raw_milestone) or is_milestone
        except ValueError as exc:
            warn("invalid_milestone", str(exc), "is_milestone", raw_milestone)

    # Status / priority must be values the project actually supports
    status = None
    raw_status = mapped_row.get("status")

    if raw_status is not None:
        status = match_allowed_value(raw_status, config.statuses)
        if status is None:
            warn(
                "invalid_status",
                f"Status '{raw_status}' is not one of {config.statuses}; left empty.",
                "status",
                raw_status,
            )

    priority = None
    raw_priority = mapped_row.get("priority")

    if raw_priority is not None:
        priority = match_allowed_value(raw_priority, config.priorities)
        if priority is None:
            warn(
                "invalid_priority",
                f"Priority '{raw_priority}' is not one of {config.priorities}; left empty.",
                "priority",
                raw_priority,
            )

    def text(field: str) -> str | None:
        value = mapped_row.get(field)
        return None if value is None else str(value).strip() or None

    task = ExtractedTask(
        source_id=source_id,
        title=title,
        description=text("description"),
        level=level,
        parent_source_id=normalize_source_id(mapped_row.get("parent_source_id")),
        depends_on_source_id=normalize_source_id(mapped_row.get("depends_on_source_id")),
        status=status,
        priority=priority,
        start_date=parsed_dates.get("start_date"),
        due_date=parsed_dates.get("due_date"),
        duration_days=duration_days,
        estimated_hours=estimated_hours,
        progress=progress,
        assignee_name=text("assignee_name"),
        team_name=text("team_name"),
        department_name=text("stage_department"),
        is_milestone=is_milestone,
        extras=extras or {},
        source=source,
    )

    return task, warnings


def normalize_text(value: Any) -> str:
    """Normalize text for safe comparison."""
    return " ".join(str(value).strip().casefold().split())


def is_summary_row(
    mapped_row: dict[str, Any],
    summary_row_indicators: list[str],
) -> bool:
    """
    Identify summary rows using:
    1. Exact AI-provided summary indicators.
    2. A title that STARTS with Total/Summary/... AND has no identity values
       (source id / level / parent) in the columns that are mapped.
    """

    title = mapped_row.get("title")

    if title is None:
        return False

    normalized_title = normalize_text(title)

    for indicator in summary_row_indicators:
        for candidate in indicator.split("/"):
            candidate = normalize_text(candidate)

            if candidate and normalized_title == candidate:
                return True

    if not _SUMMARY_START.search(normalized_title):
        return False

    identity_fields = [
        f for f in ("source_id", "level", "parent_source_id") if f in mapped_row
    ]

    if not identity_fields:
        # Flat sheet: only the title keyword is available.
        return True

    return all(mapped_row.get(f) is None for f in identity_fields)


# --------------------------------------------------------------------------
# Sheet application
# --------------------------------------------------------------------------

_GANTT_HEADER_RE = re.compile(
    r"^(week|wk|w|month|day|q|الأسبوع|اسبوع)\s*[-#]?\s*\d+$",
    re.I,
)


def _is_gantt_header(value: Any) -> bool:
    """Timeline-grid headers (Week 1, dates, Phase One...) are not task data."""
    if isinstance(value, (datetime, date)):
        return True
    return bool(_GANTT_HEADER_RE.match(str(value).strip()))


def apply_sheet_mapping(
    sheet_data: dict,
    sheet_mapping: SheetMapping,
    file_name: str,
    config: ProjectConfig | None = None,
) -> tuple[
    list[ExtractedTask],
    list[SourceReference],
    list[ExtractionWarning],
]:
    """
    Apply an AI-generated mapping to all rows in one spreadsheet sheet.

    Returns:
        tasks: Successfully converted tasks.
        excluded_rows: References (with reason) to rows excluded from extraction.
        warnings: Extraction warnings.
    """

    tasks: list[ExtractedTask] = []
    excluded_rows: list[SourceReference] = []
    warnings: list[ExtractionWarning] = []

    if (
        sheet_mapping.sheet_type != "detailed_schedule"
        or not sheet_mapping.include_for_task_extraction
    ):
        return tasks, excluded_rows, warnings

    if sheet_mapping.header_row_number is None:
        warnings.append(
            ExtractionWarning(
                code="missing_header_row",
                message=(
                    f"No header row was identified in sheet "
                    f"'{sheet_mapping.sheet_name}'."
                ),
            )
        )
        return tasks, excluded_rows, warnings

    rows = sheet_data.get("rows", [])

    columns, column_warnings = resolve_column_mappings(sheet_mapping)
    warnings.extend(column_warnings)

    header_row_number, header_warnings = resolve_header_row(
        sheet_mapping.header_row_number,
        rows,
        columns,
        sheet_mapping.sheet_name,
    )
    warnings.extend(header_warnings)

    if header_row_number is None:
        return tasks, excluded_rows, warnings

    cleaned_mapping = sheet_mapping.model_copy(update={"columns": columns})
    column_lookup = build_column_lookup(cleaned_mapping)

    if "title" not in column_lookup:
        warnings.append(
            ExtractionWarning(
                code="MISSING_TITLE_COLUMN",
                message=(
                    f"Sheet '{sheet_mapping.sheet_name}' has no column mapped "
                    "to 'title'."
                ),
                severity=WarningSeverity.ERROR,
            )
        )
        return tasks, excluded_rows, warnings

    # Columns that exist in the sheet but have no database field.
    header_values = next(
        row["values"] for row in rows if row["row_number"] == header_row_number
    )
    mapped_indexes = set(column_lookup.values())
    unmapped_headers = {
        index: str(value).strip()
        for index, value in enumerate(header_values)
        if index not in mapped_indexes
        and value is not None
        and str(value).strip()
        and not _is_gantt_header(value)
    }

    generated_ids = False
    numeric_ids = False

    for row in rows:
        row_number = row["row_number"]

        if row_number <= header_row_number:
            continue

        mapped_row = get_mapped_row(row["values"], column_lookup)

        if all(v is None for v in mapped_row.values()):
            # e.g. the 2nd header line of a Gantt sheet (M T W R F) or a blank line
            excluded_rows.append(
                SourceReference(
                    file_name=file_name,
                    sheet_name=sheet_mapping.sheet_name,
                    row_number=row_number,
                    reason="no_mapped_values",
                )
            )
            continue

        if isinstance(mapped_row.get("source_id"), float) and not float(
            mapped_row["source_id"]
        ).is_integer():
            numeric_ids = True

        source = SourceReference(
            file_name=file_name,
            sheet_name=sheet_mapping.sheet_name,
            row_number=row_number,
            source_id=normalize_source_id(mapped_row.get("source_id")),
        )

        if is_summary_row(mapped_row, sheet_mapping.summary_row_indicators):
            excluded_rows.append(source.model_copy(update={"reason": "summary_row"}))
            continue

        extras = {}
        for index, header in unmapped_headers.items():
            if index < len(row["values"]) and row["values"][index] is not None:
                extras[header] = _jsonable(row["values"][index])

        task, row_warnings = convert_to_extracted_task(
            mapped_row=mapped_row,
            sheet_mapping=sheet_mapping,
            file_name=file_name,
            row_number=row_number,
            config=config,
            extras=extras,
        )

        warnings.extend(row_warnings)

        if task is None:
            excluded_rows.append(source.model_copy(update={"reason": "missing_title"}))
            continue

        if task.source_id is None:
            generated_ids = True
            task = task.model_copy(update={"source_id": f"row-{row_number}"})

        tasks.append(task)

    if numeric_ids:
        warnings.append(
            ExtractionWarning(
                code="NUMERIC_SOURCE_ID",
                message=(
                    f"Sheet '{sheet_mapping.sheet_name}' stores some WBS numbers as "
                    "numbers; a trailing zero (e.g. 1.10) cannot be recovered. "
                    "Format the WBS column as text."
                ),
                severity=WarningSeverity.INFO,
            )
        )

    if generated_ids:
        warnings.append(
            ExtractionWarning(
                code="SOURCE_ID_GENERATED",
                message=(
                    f"Sheet '{sheet_mapping.sheet_name}' has no usable ID column; "
                    "temporary references 'row-<n>' were generated."
                ),
                severity=WarningSeverity.INFO,
            )
        )

    return tasks, excluded_rows, warnings