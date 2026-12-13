
import csv

from openpyxl import Workbook

from app.excel.parser import (
    ExcelParserError,
    parse_spreadsheet,
)


def test_parse_csv(tmp_path):
    file_path = tmp_path / "sample.csv"

    with file_path.open("w", encoding="utf-8-sig", newline="") as file:
        writer = csv.writer(file)
        writer.writerow(["ID", "Task Name", "Level"])
        writer.writerow([1, "Planning", "Main Stage"])
        writer.writerow([])
        writer.writerow([2, "Design", "Phase"])

    result = parse_spreadsheet(file_path)

    assert result["file_type"] == "csv"
    assert len(result["sheets"][0]["rows"]) == 3

    assert result["sheets"][0]["rows"][0]["values"] == [
    "ID", "Task Name", "Level"
]

    assert result["sheets"][0]["rows"][2]["row_number"] == 4


def test_parse_xlsx_all_sheets(tmp_path):
    file_path = tmp_path / "sample.xlsx"

    workbook = Workbook()
    sheet1 = workbook.active
    sheet1.title = "Master Schedule"
    sheet1.append(["ID", "Task Name"])
    sheet1.append([1, "Planning"])

    sheet2 = workbook.create_sheet("Milestones")
    sheet2.append(["Name"])
    sheet2.append(["Kick-off"])

    workbook.save(file_path)

    result = parse_spreadsheet(file_path)

    assert result["file_type"] == "xlsx"
    assert len(result["sheets"]) == 2
    assert result["sheets"][0]["sheet_name"] == "Master Schedule"
    assert result["sheets"][1]["sheet_name"] == "Milestones"


def test_file_not_found():
    try:
        parse_spreadsheet("missing.xlsx")
        assert False, "Expected ExcelParserError"
    except ExcelParserError:
        pass


def test_unsupported_extension(tmp_path):
    file_path = tmp_path / "sample.txt"
    file_path.write_text("test")

    try:
        parse_spreadsheet(file_path)
        assert False, "Expected ExcelParserError"
    except ExcelParserError:
        pass
