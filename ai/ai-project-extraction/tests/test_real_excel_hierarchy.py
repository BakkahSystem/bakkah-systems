
from pathlib import Path

from app.excel.parser import parse_spreadsheet
from app.excel.mapping_applier import apply_sheet_mapping
from app.agent.mapping_agent import ColumnMapping, SheetMapping
from app.services.hierarchy_builder import (
    infer_parent_source_ids,
    build_hierarchy,
)


SAMPLE_FILE = (
    Path(__file__).resolve().parent.parent
    / "samples"
    / "Test_pmp_extraction_project_Schedule.xlsx"
)


def create_test_mapping():
    """Known mapping for the sample workbook only."""

    return SheetMapping(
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
    )


def test_real_excel_hierarchy():
    # Step 1: Parse the actual workbook.
    workbook = parse_spreadsheet(SAMPLE_FILE)

    sheet_data = next(
        sheet
        for sheet in workbook["sheets"]
        if sheet["sheet_name"] == "Project Schedule"
    )

    # Step 2: Apply the known test mapping.
    sheet_mapping = create_test_mapping()

    tasks, excluded_rows, extraction_warnings = apply_sheet_mapping(
        sheet_data=sheet_data,
        sheet_mapping=sheet_mapping,
        file_name=workbook["file_name"],
    )

    assert tasks, "No tasks were extracted."

    # Step 3: Infer parent relationships.
    inferred_tasks, inference_warnings = infer_parent_source_ids(
        tasks
    )

    task_by_id = {
        task.source_id: task
        for task in inferred_tasks
    }

    # Step 4: Verify known relationships in this sample.
    expected_parents = {
        "1": None,
        "2": "1",
        "3": "2",
        "4": "2",
        "7": "1",
        "8": "7",
        "11": "1",
        "12": "11",
        "13": "12",
        "22": "11",
        "23": None,
        "24": "23",
        "25": "24",
    }

    for source_id, expected_parent in expected_parents.items():
        assert source_id in task_by_id, (
            f"Expected task {source_id} was not extracted."
        )

        actual_parent = task_by_id[source_id].parent_source_id

        assert actual_parent == expected_parent, (
            f"Task {source_id}: expected parent "
            f"{expected_parent}, got {actual_parent}"
        )

    # Step 5: Build the hierarchy.
    roots, hierarchy_warnings = build_hierarchy(inferred_tasks)

    # Step 6: Print diagnostic information.
    print("\n========== REAL EXCEL HIERARCHY ==========")
    print("Extracted tasks:", len(inferred_tasks))
    print("Excluded rows:", len(excluded_rows))
    print("Extraction warnings:", len(extraction_warnings))
    print("Inference warnings:", len(inference_warnings))
    print("Hierarchy warnings:", len(hierarchy_warnings))
    print("Root tasks:", len(roots))

    print("\nFirst 20 task relationships:")

    for task in inferred_tasks[:20]:
        print(
            f"ID={task.source_id} | "
            f"Level={task.level} | "
            f"Parent={task.parent_source_id} | "
            f"Title={task.title}"
        )

    print("\nRoot tasks:")

    for node in roots:
        task = node["task"]
        print(f"{task.source_id}: {task.title}")

    assert not hierarchy_warnings
    assert len(roots) > 0

    print("\nReal Excel hierarchy test completed successfully.")


if __name__ == "__main__":
    test_real_excel_hierarchy()
