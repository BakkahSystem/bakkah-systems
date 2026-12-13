
import pytest

from app.agent.mapping_agent import ColumnMapping, SheetMapping
from app.excel.mapping_applier import (
    MappingApplierError,
    build_column_lookup,
    get_mapped_row,
    convert_to_extracted_task,
    apply_sheet_mapping,
)

from datetime import date 
from decimal import Decimal

def create_sheet_mapping(columns):
    return SheetMapping(
        sheet_name="Any Sheet Name",
        sheet_type="detailed_schedule",
        include_for_task_extraction=True,
        header_row_number=1,
        columns=columns,
    )


def test_build_column_lookup():
    mapping = create_sheet_mapping([
        ColumnMapping(
            column_index=0,
            original_header="ID",
            canonical_field="source_id",
            confidence=0.99,
        ),
        ColumnMapping(
            column_index=1,
            original_header="Task Name",
            canonical_field="title",
            confidence=0.98,
        ),
        ColumnMapping(
            column_index=2,
            original_header="Level",
            canonical_field="level",
            confidence=0.95,
        ),
    ])

    result = build_column_lookup(mapping)

    assert result == {
        "source_id": 0,
        "title": 1,
        "level": 2,
    }


def test_empty_column_mapping():
    mapping = create_sheet_mapping([])

    with pytest.raises(MappingApplierError):
        build_column_lookup(mapping)


def test_duplicate_canonical_field():
    mapping = create_sheet_mapping([
        ColumnMapping(
            column_index=0,
            original_header="ID",
            canonical_field="source_id",
            confidence=0.99,
        ),
        ColumnMapping(
            column_index=1,
            original_header="Reference",
            canonical_field="source_id",
            confidence=0.95,
        ),
    ])

    with pytest.raises(MappingApplierError):
        build_column_lookup(mapping)


def test_duplicate_column_index():
    mapping = create_sheet_mapping([
        ColumnMapping(
            column_index=0,
            original_header="ID",
            canonical_field="source_id",
            confidence=0.99,
        ),
        ColumnMapping(
            column_index=0,
            original_header="Task Name",
            canonical_field="title",
            confidence=0.98,
        ),
    ])

    with pytest.raises(MappingApplierError):
        build_column_lookup(mapping)



def test_get_mapped_row():
    row = [
        "1.1",
        "Database Design",
        "Task",
        5,
        "2026-12-10",
    ]

    lookup = {
        "source_id": 0,
        "title": 1,
        "level": 2,
        "duration_days": 3,
        "due_date": 4,
    }

    result = get_mapped_row(row, lookup)

    assert result == {
        "source_id": "1.1",
        "title": "Database Design",
        "level": "Task",
        "duration_days": 5,
        "due_date": "2026-12-10",
    }


def test_get_mapped_row_with_missing_columns():
    row = ["1.1", "Database Design"]

    lookup = {
        "source_id": 0,
        "title": 1,
        "duration_days": 3,
    }

    result = get_mapped_row(row, lookup)

    assert result["source_id"] == "1.1"
    assert result["title"] == "Database Design"
    assert result["duration_days"] is None


def test_get_mapped_row_strips_empty_values():
    row = ["1.1", "   ", "Task"]

    lookup = {
        "source_id": 0,
        "title": 1,
        "level": 2,
    }

    result = get_mapped_row(row, lookup)

    assert result["title"] is None
    assert result["level"] == "Task"


def create_conversion_mapping():
    return SheetMapping(
        sheet_name="Schedule Data",
        sheet_type="detailed_schedule",
        include_for_task_extraction=True,
        header_row_number=1,
        level_mappings={
            "Main Stage": "main_stage",
            "Task": "task",
        },
    )


def test_convert_valid_row_to_extracted_task():
    mapping = create_conversion_mapping()

    mapped_row = {
        "source_id": "1.1",
        "title": "Database Design",
        "level": "Task",
        "duration_days": "5 days",
        "due_date": "2026-12-10",
        "is_milestone": "No",
        "stage_department": "IT",
        "priority": "High",
    }

    task, warnings = convert_to_extracted_task(
        mapped_row,
        mapping,
        "project.xlsx",
        5,
    )

    assert task is not None
    assert task.title == "Database Design"
    assert task.source_id == "1.1"
    assert task.level.value == "task"
    assert task.duration_days == Decimal("5")
    assert task.due_date == date(2026, 12, 10)
    assert task.is_milestone is False
    assert task.department_name == "IT"
    assert task.priority == "High"
    assert task.source.row_number == 5
    assert warnings == []


def test_invalid_duration_generates_warning():
    mapping = create_conversion_mapping()

    task, warnings = convert_to_extracted_task(
        {
            "title": "Database Design",
            "duration_days": "unknown",
        },
        mapping,
        "project.xlsx",
        8,
    )

    assert task is not None
    assert task.duration_days is None
    assert any(w.code == "invalid_duration" for w in warnings)


def test_invalid_date_generates_warning():
    mapping = create_conversion_mapping()

    task, warnings = convert_to_extracted_task(
        {
            "title": "Database Design",
            "due_date": "15/12/2026",
        },
        mapping,
        "project.xlsx",
        9,
    )

    assert task is not None
    assert task.due_date is None
    assert any(w.code == "invalid_due_date" for w in warnings)


def test_missing_title_skips_row():
    mapping = create_conversion_mapping()

    task, warnings = convert_to_extracted_task(
        {
            "source_id": "1.2",
            "title": " ",
        },
        mapping,
        "project.xlsx",
        10,
    )

    assert task is None
    assert len(warnings) == 1
    assert warnings[0].code == "missing_title"


def test_level_mapping():
    mapping = create_conversion_mapping()

    task, warnings = convert_to_extracted_task(
        {
            "title": "Project",
            "level": "Main Stage",
        },
        mapping,
        "project.xlsx",
        11,
    )

    assert task.level.value == "main_stage"
    assert warnings == []


def create_full_mapping(
    sheet_type="detailed_schedule",
    include=True,
):
    return SheetMapping(
        sheet_name="Schedule Data",
        sheet_type=sheet_type,
        include_for_task_extraction=include,
        header_row_number=2,
        columns=[
            ColumnMapping(
                column_index=0,
                original_header="ID",
                canonical_field="source_id",
                confidence=0.99,
            ),
            ColumnMapping(
                column_index=1,
                original_header="Task Name",
                canonical_field="title",
                confidence=0.99,
            ),
            ColumnMapping(
                column_index=2,
                original_header="Level",
                canonical_field="level",
                confidence=0.99,
            ),
        ],
        level_mappings={
            "Task": "task",
        },
    )


def test_apply_sheet_mapping_processes_all_rows():
    mapping = create_full_mapping()

    sheet_data = {
        "sheet_name": "Schedule Data",
        "rows": [
            {"row_number": 1, "values": ["Project Title"]},
            {
                "row_number": 2,
                "values": ["ID", "Task Name", "Level"],
            },
            {
                "row_number": 3,
                "values": ["1.1", "Database Design", "Task"],
            },
            {
                "row_number": 4,
                "values": ["1.2", "Backend Development", "Task"],
            },
        ],
    }

    tasks, excluded, warnings = apply_sheet_mapping(
        sheet_data,
        mapping,
        "project.xlsx",
    )

    assert len(tasks) == 2
    assert tasks[0].title == "Database Design"
    assert tasks[1].title == "Backend Development"
    assert tasks[0].source.row_number == 3
    assert excluded == []
    assert warnings == []


def test_summary_sheet_is_not_processed():
    mapping = create_full_mapping(
        sheet_type="summary",
        include=False,
    )

    sheet_data = {
        "sheet_name": "Schedule Data",
        "rows": [
            {"row_number": 2, "values": ["ID", "Task Name", "Level"]},
            {"row_number": 3, "values": ["1", "Project", "Task"]},
        ],
    }

    tasks, excluded, warnings = apply_sheet_mapping(
        sheet_data,
        mapping,
        "project.xlsx",
    )

    assert tasks == []
    assert excluded == []
    assert warnings == []


def test_missing_header_row_generates_warning():
    mapping = create_full_mapping()

    sheet_data = {
        "sheet_name": "Schedule Data",
        "rows": [
            {"row_number": 1, "values": ["Project Title"]},
        ],
    }

    tasks, excluded, warnings = apply_sheet_mapping(
        sheet_data,
        mapping,
        "project.xlsx",
    )

    assert tasks == []
    assert excluded == []
    assert len(warnings) == 1
    assert warnings[0].code == "header_row_not_found"


def test_summary_rows_are_excluded():
    mapping = create_full_mapping()
    mapping.summary_row_indicators = ["Grand Total / Final Total"]

    sheet_data = {
        "sheet_name": "Schedule Data",
        "rows": [
            {"row_number": 2, "values": ["ID", "Task Name", "Level"]},
            {"row_number": 3, "values": ["1", "Database Design", "Task"]},
            {"row_number": 4, "values": ["", "Grand Total", ""]},
        ],
    }

    tasks, excluded, warnings = apply_sheet_mapping(
        sheet_data,
        mapping,
        "project.xlsx",
    )

    assert len(tasks) == 1
    assert tasks[0].title == "Database Design"
    assert len(excluded) == 1
    assert excluded[0].row_number == 4
    assert warnings == []


def test_rows_without_title_are_excluded():
    mapping = create_full_mapping()

    sheet_data = {
        "sheet_name": "Schedule Data",
        "rows": [
            {"row_number": 2, "values": ["ID", "Task Name", "Level"]},
            {"row_number": 3, "values": ["1", "", "Task"]},
        ],
    }

    tasks, excluded, warnings = apply_sheet_mapping(
        sheet_data,
        mapping,
        "project.xlsx",
    )

    assert tasks == []
    assert len(excluded) == 1
    assert excluded[0].row_number == 3
    assert any(w.code == "missing_title" for w in warnings)
