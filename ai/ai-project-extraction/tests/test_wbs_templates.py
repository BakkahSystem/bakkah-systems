"""
Standard WBS templates sent by the client.
The LLM is mocked with the mapping a correct model should return.
"""
import warnings
from pathlib import Path

import pytest

from app.agent.mapping_agent import ColumnMapping, SheetMapping, WorkbookMapping
from app.schemas.contracts import ExtractionStatus
from app.services import extraction_service

SAMPLES = Path(__file__).parent.parent / "samples"
GANTT = SAMPLES / "IC_WBS_Gantt_Template.xlsx"
SIMPLE = SAMPLES / "IC_Simple_WBS_Template.xlsx"

warnings.filterwarnings("ignore")


def col(i, h, f):
    return ColumnMapping(column_index=i, original_header=h, canonical_field=f, confidence=0.95)


def gantt_mapping():
    return WorkbookMapping(sheets=[
        SheetMapping(
            sheet_name="WBS with Gantt Chart EXAMPLE",
            sheet_type="detailed_schedule",
            include_for_task_extraction=True,
            header_row_number=8,
            columns=[
                col(1, "WBS Number", "source_id"),
                col(2, "Task Title", "title"),
                col(3, "Task Owner", "assignee_name"),
                col(4, "Start Date", "start_date"),
                col(5, "Due Date", "due_date"),
                col(6, "Duration", "duration_days"),
            ],
        ),
        SheetMapping(sheet_name="WBS with Gantt Chart BLANK", sheet_type="other",
                     include_for_task_extraction=False, header_row_number=None),
        SheetMapping(sheet_name="-Disclaimer-", sheet_type="other",
                     include_for_task_extraction=False, header_row_number=None),
    ])


def simple_mapping():
    return WorkbookMapping(sheets=[
        SheetMapping(sheet_name="Simple WBS Template", sheet_type="other",
                     include_for_task_extraction=False, header_row_number=None),
        SheetMapping(sheet_name="Simple WBS Template BLANK", sheet_type="other",
                     include_for_task_extraction=False, header_row_number=None),
        SheetMapping(sheet_name="- Disclaimer -", sheet_type="other",
                     include_for_task_extraction=False, header_row_number=None),
    ])


@pytest.fixture
def gantt(monkeypatch):
    monkeypatch.setattr(extraction_service, "analyze_spreadsheet", lambda **k: gantt_mapping())
    return extraction_service.extract_from_spreadsheet(GANTT)


@pytest.fixture
def simple(monkeypatch):
    monkeypatch.setattr(extraction_service, "analyze_spreadsheet", lambda **k: simple_mapping())
    return extraction_service.extract_from_spreadsheet(SIMPLE)


def by_id(result):
    return {t.source_id: t for t in result.tasks}


def test_gantt_task_count_and_ids_are_text(gantt):
    assert gantt.status in (ExtractionStatus.SUCCESS, ExtractionStatus.PARTIAL)
    ids = by_id(gantt)
    assert gantt.total_tasks == 25
    assert all(isinstance(i, str) for i in ids)
    assert {"1", "1.1", "1.1.1", "3.2.1", "4.4"} <= set(ids)


def test_gantt_wbs_hierarchy(gantt):
    t = by_id(gantt)
    assert t["1"].parent_source_id is None and t["1"].depth == 0
    assert t["1.1"].parent_source_id == "1"
    assert t["1.1.1"].parent_source_id == "1.1" and t["1.1.1"].depth == 2
    assert t["3.2.1"].parent_source_id == "3.2"
    assert t["4.4"].parent_source_id == "4"


def test_gantt_fields(gantt):
    t = by_id(gantt)
    assert t["1.1"].assignee_name == "Leon W"
    assert t["1.1"].start_date is not None and t["1.1"].due_date is not None
    assert t["1.1"].duration_days == 3
    assert t["1"].start_date is None and t["1"].assignee_name is None


def test_gantt_progress_not_invented_and_grid_ignored(gantt):
    for task in gantt.tasks:
        assert not any(k.lower().startswith("week") for k in task.extras)
    assert by_id(gantt)["1.1"].extras.get("% of Task Complete") == 1


def test_gantt_second_header_line_is_not_a_task(gantt):
    assert all(t.title for t in gantt.tasks)
    assert not any(t.title in ("M", "T", "W") for t in gantt.tasks)
    assert any(e.reason == "no_mapped_values" for e in gantt.excluded_rows)


def test_gantt_footer_link_not_a_task(gantt):
    assert not any("SMARTSHEET" in t.title.upper() for t in gantt.tasks)


def test_simple_diagram_tasks(simple):
    ids = by_id(simple)
    assert simple.total_tasks == 64
    assert ids["1"].title == "Activity Title"
    assert ids["1.1"].parent_source_id == "1"
    assert ids["1.1.1"].parent_source_id == "1.1" and ids["1.1.1"].depth == 2
    assert ids["4.3.3"].parent_source_id == "4.3"
    assert any(w.code == "DIAGRAM_SOURCE" for w in simple.warnings)
    assert simple.status == ExtractionStatus.SUCCESS


def test_simple_no_invented_values(simple):
    for t in simple.tasks:
        assert t.start_date is None and t.due_date is None
        assert t.assignee_name is None and t.duration_days is None


def test_gantt_clean_status(gantt):
    assert gantt.status == ExtractionStatus.SUCCESS
    assert {w.code for w in gantt.warnings} == {"NUMERIC_SOURCE_ID"}


def test_simple_sheet_report_not_duplicated(simple):
    reports = [r for r in simple.sheet_reports if r.sheet_name == "Simple WBS Template"]
    assert len(reports) == 1
    assert reports[0].used_for_tasks and reports[0].tasks_extracted == 64