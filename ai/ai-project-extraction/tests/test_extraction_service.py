
from pathlib import Path

from app.agent.mapping_agent import (
    ColumnMapping,
    SheetMapping,
    WorkbookMapping,
)
from app.services import extraction_service


SAMPLE_FILE = (
    Path(__file__).resolve().parent.parent
    / "samples"
    / "Test_pmp_extraction_project_Schedule.xlsx"
)


def create_test_mapping():
    """Create a known mapping for the sample workbook."""

    return WorkbookMapping(
    project_name="Test pmp extraction project - Master Schedule",
    project_description=(
        "Extracted & Structured Project Timeline | "
        "All Durations in Working/Calendar Days as Scheduled"
    ),
        sheets=[
            SheetMapping(
                sheet_name="Project Schedule",
                sheet_type="detailed_schedule",
                include_for_task_extraction=True,
                header_row_number=4,
                columns=[
                    ColumnMapping(
                        column_index=0,
                        original_header="ID",
                        canonical_field="source_id",
                        confidence=1.0,
                    ),
                    ColumnMapping(
                        column_index=1,
                        original_header="WBS / Task Name",
                        canonical_field="title",
                        confidence=1.0,
                    ),
                    ColumnMapping(
                        column_index=2,
                        original_header="Level",
                        canonical_field="level",
                        confidence=1.0,
                    ),
                    ColumnMapping(
                        column_index=3,
                        original_header="Duration (Days)",
                        canonical_field="duration_days",
                        confidence=1.0,
                    ),
                    ColumnMapping(
                        column_index=4,
                        original_header="Stage / Department",
                        canonical_field="stage_department",
                        confidence=1.0,
                    ),
                    ColumnMapping(
                        column_index=5,
                        original_header="Due Date",
                        canonical_field="due_date",
                        confidence=1.0,
                    ),
                    ColumnMapping(
                        column_index=6,
                        original_header="Milestone",
                        canonical_field="is_milestone",
                        confidence=1.0,
                    ),
                ],
                level_mappings={
                    "Main Stage": "main_stage",
                    "Phase / Sub-Stage": "phase",
                    "Task": "task",
                    "Sub-Task": "sub_task",
                },
            ),
            SheetMapping(
                sheet_name="Stage Summary",
                sheet_type="summary",
                include_for_task_extraction=False,
                header_row_number=3,
            ),
        ]
    )


def test_extract_from_real_excel_with_mocked_ai(monkeypatch):
    """Test the complete extraction pipeline without calling NVIDIA."""

    expected_mapping = create_test_mapping()

    def fake_analyze_spreadsheet(file_name, sheets_data):
        assert file_name == SAMPLE_FILE.name
        assert len(sheets_data) == 2
        return expected_mapping

    monkeypatch.setattr(
        extraction_service,
        "analyze_spreadsheet",
        fake_analyze_spreadsheet,
    )

    response = extraction_service.extract_from_spreadsheet(
        SAMPLE_FILE
    )

    print("\n========== EXTRACTION SERVICE RESULT ==========")
    print("Status:", response.status)
    print("Source type:", response.source_type)
    print("Project Name:", response.project_name)
    print("Project Description:", response.project_description)
    print("Extracted tasks:", response.total_tasks)
    print("Excluded rows:", len(response.excluded_rows))
    print("Warnings:", response.total_warnings)

    print("\nFirst 10 extracted tasks:")

    for task in response.tasks[:10]:
        print(
            f"ID={task.source_id} | "
            f"Level={task.level} | "
            f"Parent={task.parent_source_id} | "
            f"Title={task.title}"
        )

    assert response.status.value == "success"
    assert response.source_type.value == "excel"
    assert response.project_name == (
    "Test pmp extraction project - Master Schedule"
)
    assert response.project_description == (
    "Extracted & Structured Project Timeline | "
    "All Durations in Working/Calendar Days as Scheduled"
)
    assert response.total_tasks == 60
    assert len(response.excluded_rows) == 1
    assert response.total_warnings == 0

    task_by_id = {
        task.source_id: task
        for task in response.tasks
    }

    assert task_by_id["1"].parent_source_id is None
    assert task_by_id["2"].parent_source_id == "1"
    assert task_by_id["3"].parent_source_id == "2"
    assert task_by_id["13"].parent_source_id == "12"

    print("\nExtraction service test completed successfully.")


if __name__ == "__main__":
    test_extract_from_real_excel_with_mocked_ai(lambda *args: None)
