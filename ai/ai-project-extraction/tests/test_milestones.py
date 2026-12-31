import pytest

from app.agent.mapping_agent import ColumnMapping, SheetMapping
from app.excel.mapping_applier import convert_to_extracted_task
from app.schemas.contracts import TaskLevel
from app.services.hierarchy_builder import compute_depths, infer_parent_source_ids


def _sheet_mapping(level_mappings=None):
    return SheetMapping(
        sheet_name="Schedule",
        sheet_type="detailed_schedule",
        include_for_task_extraction=True,
        header_row_number=1,
        columns=[
            ColumnMapping(
                column_index=0,
                original_header="Title",
                canonical_field="title",
                confidence=0.95,
            )
        ],
        level_mappings=level_mappings or {},
    )


@pytest.mark.parametrize("raw_value", ["Yes", "نعم", "✓", "✔", "X", "1", True, 1])
def test_explicit_milestone_column_true(raw_value):
    task, warnings = convert_to_extracted_task(
        {"title": "Kickoff", "is_milestone": raw_value},
        _sheet_mapping(),
        "test.xlsx",
        2,
    )
    assert task is not None
    assert task.is_milestone is True
    assert not warnings


@pytest.mark.parametrize("raw_value", ["No", "لا", "0", False, 0])
def test_explicit_milestone_column_false(raw_value):
    task, warnings = convert_to_extracted_task(
        {"title": "Regular Task", "is_milestone": raw_value},
        _sheet_mapping(),
        "test.xlsx",
        2,
    )
    assert task is not None
    assert task.is_milestone is False
    assert not warnings


@pytest.mark.parametrize(
    "raw_level",
    ["Milestone", "Key Milestone", "معلم", "نقطة تحول"],
)
def test_level_column_milestone_sets_flag_without_warning(raw_level):
    task, warnings = convert_to_extracted_task(
        {"source_id": "1.1", "title": "Sign-off", "level": raw_level},
        _sheet_mapping(),
        "test.xlsx",
        3,
    )
    assert task is not None
    assert task.is_milestone is True
    assert task.level == TaskLevel.TASK
    assert not any(w.code == "unknown_task_level" for w in warnings)


def test_level_milestone_preserves_hierarchy():
    mapping = _sheet_mapping()
    stage, _ = convert_to_extracted_task(
        {"source_id": "1", "title": "Stage 1", "level": "Main Stage"},
        mapping,
        "test.xlsx",
        2,
    )
    milestone, _ = convert_to_extracted_task(
        {"source_id": "1.1", "title": "Stage 1 Sign-off", "level": "Milestone"},
        mapping,
        "test.xlsx",
        3,
    )
    tasks, warnings = infer_parent_source_ids([stage, milestone])
    tasks = compute_depths(tasks)

    assert not warnings
    assert tasks[1].is_milestone is True
    assert tasks[1].parent_source_id == "1"
    assert tasks[1].depth == 1


@pytest.mark.parametrize(
    "title",
    [
        "[Milestone] Phase 1 Complete",
        "(Milestone) Design Freeze",
        "Milestone: Go-Live",
        "Milestone - Contract Signed",
        "معلم: إطلاق النظام",
        "System Launch [Milestone]",
        "System Launch (Milestone)",
    ],
)
def test_title_milestone_marker(title):
    task, warnings = convert_to_extracted_task(
        {"title": title},
        _sheet_mapping(),
        "test.xlsx",
        2,
    )
    assert task is not None
    assert task.is_milestone is True
    assert task.title == title
    assert not warnings


def test_guardrail_zero_duration_with_blank_dates_is_not_milestone():
    task, warnings = convert_to_extracted_task(
        {
            "title": "Template Row",
            "duration_days": 0,
            "start_date": None,
            "due_date": None,
        },
        _sheet_mapping(),
        "IC_WBS_Gantt_Template.xlsx",
        10,
    )
    assert task is not None
    assert task.duration_days == 0.0
    assert task.is_milestone is False
    assert not warnings
