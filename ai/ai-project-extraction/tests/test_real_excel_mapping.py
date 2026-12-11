
from pathlib import Path

from app.excel.parser import parse_spreadsheet
from app.agent.mapping_agent import analyze_spreadsheet
from app.excel.mapping_applier import apply_sheet_mapping


SAMPLE_FILE = (
    Path(__file__).resolve().parent.parent
    / "samples"
    / "Test_pmp_extraction_project_Schedule.xlsx"
)


def test_real_excel_mapping():
    # Step 1: Parse the actual Excel workbook.
    parsed_workbook = parse_spreadsheet(SAMPLE_FILE)

    print("\nFile:", parsed_workbook["file_name"])
    print("Number of sheets:", len(parsed_workbook["sheets"]))

    # Step 2: Prepare representative samples for the AI.
    sheets_data = []

    for sheet in parsed_workbook["sheets"]:
        sheets_data.append({
            "sheet_name": sheet["sheet_name"],
            "headers": sheet["headers"],
            "rows": sheet["rows"][:30],
        })

        print(
            f"Sheet: {sheet['sheet_name']} "
            f"| Non-empty rows: {len(sheet['rows'])}"
        )

    # Step 3: Analyze workbook using AI.
    mapping = analyze_spreadsheet(
        file_name=parsed_workbook["file_name"],
        sheets_data=sheets_data,
    )
    print("\n========== WORKBOOK METADATA ==========")
    print("Project Name:", mapping.project_name)
    print("Project Description:", mapping.project_description)

    assert mapping.sheets, "AI returned no sheet mappings."

    parsed_sheets = {
        sheet["sheet_name"]: sheet
        for sheet in parsed_workbook["sheets"]
    }

    mapped_sheet_names = {
        sheet.sheet_name for sheet in mapping.sheets
    }

    assert mapped_sheet_names.issubset(parsed_sheets.keys())

    print("\nAI Sheet Classification:")

    print("\n========== AI WORKBOOK MAPPING ==========")

    for sheet_mapping in mapping.sheets:
        print(f"\nSheet: {sheet_mapping.sheet_name}")
        print(f"Sheet Type: {sheet_mapping.sheet_type}")
        print(f"Include for Extraction: {sheet_mapping.include_for_task_extraction}")
        print(f"Header Row Number: {sheet_mapping.header_row_number}")
        print(f"Date Format: {sheet_mapping.date_format}")

        print("\nColumn Mappings:")

        for column in sheet_mapping.columns:
            print(
                f"Index: {column.column_index}"
                f" | Original Header: {column.original_header}"
                f" | Canonical Field: {column.canonical_field}"
                f" | Confidence: {column.confidence}"
            )

        print("\nLevel Mappings:")
        for source_level, normalized_level in sheet_mapping.level_mappings.items():
            print(f"{source_level} -> {normalized_level}")

        print("\nSummary Row Indicators:")
        print(sheet_mapping.summary_row_indicators)

    # Step 4: Apply AI mapping to the actual spreadsheet rows.
    all_tasks = []
    all_excluded_rows = []
    all_warnings = []

    for sheet_mapping in mapping.sheets:
        sheet_data = parsed_sheets[sheet_mapping.sheet_name]

        tasks, excluded_rows, warnings = apply_sheet_mapping(
            sheet_data=sheet_data,
            sheet_mapping=sheet_mapping,
            file_name=parsed_workbook["file_name"],
        )

        all_tasks.extend(tasks)
        all_excluded_rows.extend(excluded_rows)
        all_warnings.extend(warnings)

        print(
            f"\nSheet: {sheet_mapping.sheet_name}"
            f"\nType: {sheet_mapping.sheet_type}"
            f"\nIncluded: {sheet_mapping.include_for_task_extraction}"
            f"\nHeader row: {sheet_mapping.header_row_number}"
            f"\nMapped columns: {len(sheet_mapping.columns)}"
            f"\nExtracted tasks: {len(tasks)}"
            f"\nExcluded rows: {len(excluded_rows)}"
            f"\nWarnings: {len(warnings)}"
        )

    # Step 5: Validate the integration result.
    detailed_sheets = [
        sheet for sheet in mapping.sheets
        if sheet.sheet_type == "detailed_schedule"
        and sheet.include_for_task_extraction
    ]

    assert detailed_sheets, "No detailed schedule sheet was identified."
    assert all_tasks, "No tasks were extracted from the workbook."

    # Step 6: Print final extraction summary.
    print("\n========== EXTRACTION SUMMARY ==========")
    print("Total extracted tasks:", len(all_tasks))
    print("Total excluded rows:", len(all_excluded_rows))
    print("Total warnings:", len(all_warnings))

    print("\nSample extracted tasks:")

    for task in all_tasks[:5]:
        print(task.model_dump(mode="json"))

    if all_warnings:
        print("\nWarnings:")

        for warning in all_warnings[:10]:
            print(warning.model_dump(mode="json"))

    print("\nReal Excel integration test completed successfully.")


if __name__ == "__main__":
    try:
        test_real_excel_mapping()
    except Exception as error:
        print("\nReal Excel mapping failed.")
        print(type(error).__name__, str(error))
        raise
