
import pytest
from pydantic import ValidationError

from app.agent.mapping_agent import (
    ColumnMapping,
    SheetMapping,
    WorkbookMapping,
)


def test_valid_column_mapping():
    column = ColumnMapping(
        column_index=1,
        original_header="WBS / Task Name",
        canonical_field="title",
        confidence=0.98,
    )

    assert column.canonical_field == "title"
    assert column.column_index == 1


def test_valid_sheet_mapping():
    sheet = SheetMapping(
        sheet_name="Master Schedule",
        sheet_type="detailed_schedule",
        include_for_task_extraction=True,
        header_row_number=4,
        columns=[
            ColumnMapping(
                column_index=1,
                original_header="WBS / Task Name",
                canonical_field="title",
                confidence=0.98,
            ),
            ColumnMapping(
                column_index=2,
                original_header="Level",
                canonical_field="level",
                confidence=0.95,
            ),
        ],
        level_mappings={
            "Main Stage": "main_stage",
            "Phase": "phase",
            "Task": "task",
            "Sub-Task": "sub_task",
        },
    )

    assert sheet.header_row_number == 4
    assert len(sheet.columns) == 2
    assert sheet.sheet_type == "detailed_schedule"
    assert sheet.include_for_task_extraction is True


def test_invalid_canonical_field():
    with pytest.raises(ValidationError):
        ColumnMapping(
            column_index=0,
            original_header="Task",
            canonical_field="unknown_field",
            confidence=0.9,
        )


def test_invalid_confidence():
    with pytest.raises(ValidationError):
        ColumnMapping(
            column_index=0,
            original_header="Task",
            canonical_field="title",
            confidence=1.5,
        )


def test_workbook_mapping():
    mapping = WorkbookMapping(
        sheets=[
            SheetMapping(
                sheet_name="Master Schedule",
                sheet_type="detailed_schedule",
                include_for_task_extraction=True,
                header_row_number=4,
            )
        ]
    )

    assert len(mapping.sheets) == 1
    assert mapping.sheets[0].sheet_name == "Master Schedule"


def test_summary_sheet_is_not_used_for_task_extraction():
    sheet = SheetMapping(
        sheet_name="Stage Summary",
        sheet_type="summary",
        include_for_task_extraction=False,
        header_row_number=3,
    )

    assert sheet.sheet_type == "summary"
    assert sheet.include_for_task_extraction is False
