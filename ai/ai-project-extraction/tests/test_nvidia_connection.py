
from app.agent.mapping_agent import analyze_spreadsheet


def test_live_mapping():
    sample_sheets = [
        {
            "sheet_name": "Master Schedule",
            "headers": None,
            "rows": [
                {
                    "row_number": 1,
                    "values": ["Project Schedule"]
                },
                {
                    "row_number": 3,
                    "values": ["Project Name", "Sample Project"]
                },
                {
                    "row_number": 4,
                    "values": [
                        "ID",
                        "WBS / Task Name",
                        "Level",
                        "Duration (Days)",
                        "Stage / Department",
                        "Due Date",
                        "Milestone",
                    ]
                },
                {
                    "row_number": 5,
                    "values": [
                        "1",
                        "Consultant Allocation Stage",
                        "Main Stage",
                        "57d",
                        "Consultant Allocation",
                        None,
                        "No",
                    ]
                },
                {
                    "row_number": 6,
                    "values": [
                        "1.1",
                        "Kick-Off Meeting",
                        "Task",
                        "0d",
                        "Consultant Allocation",
                        "2026-12-10",
                        "Yes",
                    ]
                },
                {
                    "row_number": 7,
                    "values": [
                        "1.2",
                        "Consultant Selection",
                        "Phase",
                        "5d",
                        "Consultant Allocation",
                        "2026-12-15",
                        "No",
                    ]
                },
                {
                    "row_number": 8,
                    "values": [
                        None,
                        "Total",
                        None,
                        "62d",
                        None,
                        None,
                        "1",
                    ]
                },
            ],
        }
    ]

    result = analyze_spreadsheet(
        file_name="sample_project.xlsx",
        sheets_data=sample_sheets,
    )

    print("\nMapping Result:")
    print(result.model_dump_json(indent=2))


if __name__ == "__main__":
    try:
        test_live_mapping()
    except Exception as error:
        print("Mapping test failed.")
        print(type(error).__name__, str(error))
