import csv
import html
import re
import zipfile
from pathlib import Path
from typing import Any

from openpyxl import load_workbook


SUPPORTED_EXTENSIONS = {".xlsx", ".csv"}

# Arabic-locale Excel exports CSV with ";" and often cp1256 encoding.
CSV_ENCODINGS = ("utf-8-sig", "cp1256")
CSV_DELIMITERS = ",;\t|"


class ExcelParserError(Exception):
    """Raised when a spreadsheet cannot be parsed."""


def is_empty_row(row: tuple | list) -> bool:
    """Check whether a row contains any meaningful value."""
    return all(
        value is None or str(value).strip() == ""
        for value in row
    )


def normalize_cell_value(value: Any) -> Any:
    """Normalize cell values without losing their original meaning."""

    if value is None:
        return None

    if isinstance(value, str):
        value = value.strip()
        return value if value else None

    return value


def _read_csv_text(path: Path) -> str:
    last_error: Exception | None = None

    for encoding in CSV_ENCODINGS:
        try:
            return path.read_text(encoding=encoding)
        except UnicodeError as exc:
            last_error = exc

    raise ExcelParserError(
        f"Could not decode CSV file: {last_error}"
    )


_SHAPE_RE = re.compile(r"<xdr:sp\b.*?</xdr:sp>", re.S)
_PARA_RE = re.compile(r"<a:p>.*?</a:p>|<a:p\s[^>]*>.*?</a:p>", re.S)
_TEXT_RE = re.compile(r"<a:t>([^<]*)</a:t>")


def extract_drawing_texts(path: Path) -> dict[str, list[str]]:
    """
    Read the text of shapes/text boxes (diagrams) per sheet.

    Some WBS templates draw the tree with shapes instead of cells, so the
    cells are empty. XML is read with regular expressions only (no XML parser
    on untrusted content).
    """
    result: dict[str, list[str]] = {}
    try:
        with zipfile.ZipFile(path) as z:
            names = set(z.namelist())
            wb = z.read("xl/workbook.xml").decode("utf8", "ignore")
            rels = z.read("xl/_rels/workbook.xml.rels").decode("utf8", "ignore")
            rel_target = {
                m.group(1): m.group(2)
                for m in re.finditer(r'<Relationship\b[^>]*?Id="([^"]+)"[^>]*?Target="([^"]+)"', rels)
            }
            rel_target.update({
                m.group(2): m.group(1)
                for m in re.finditer(r'<Relationship\b[^>]*?Target="([^"]+)"[^>]*?Id="([^"]+)"', rels)
            })
            for m in re.finditer(r'<sheet\b[^>]*?name="([^"]+)"[^>]*?r:id="([^"]+)"', wb):
                sheet_name = html.unescape(m.group(1))
                target = rel_target.get(m.group(2))
                if not target:
                    continue
                sheet_part = "xl/" + target.lstrip("/").removeprefix("xl/")
                rels_part = sheet_part.replace("worksheets/", "worksheets/_rels/") + ".rels"
                if rels_part not in names:
                    continue
                srels = z.read(rels_part).decode("utf8", "ignore")
                texts: list[str] = []
                for d in re.finditer(r'Target="\.\./drawings/([^"]+)"', srels):
                    part = f"xl/drawings/{d.group(1)}"
                    if part not in names:
                        continue
                    xml = z.read(part).decode("utf8", "ignore")
                    for shape in _SHAPE_RE.findall(xml):
                        # one paragraph = one line of the diagram box
                        for para in _PARA_RE.findall(shape):
                            text = "".join(
                                html.unescape(t) for t in _TEXT_RE.findall(para)
                            ).strip()
                            if text:
                                texts.append(text)
                if texts:
                    result[sheet_name] = texts
    except (KeyError, OSError, zipfile.BadZipFile):
        return {}
    return result


def parse_csv(file_path: str | Path) -> dict:
    """Read a CSV file and preserve its original row numbers."""

    path = Path(file_path)

    try:
        text = _read_csv_text(path)

        try:
            dialect = csv.Sniffer().sniff(text[:4096], delimiters=CSV_DELIMITERS)
        except csv.Error:
            dialect = csv.excel

        reader = csv.reader(text.splitlines(), dialect)
        rows = []

        for row_number, row in enumerate(reader, start=1):
            normalized_row = [normalize_cell_value(value) for value in row]

            if is_empty_row(normalized_row):
                continue

            rows.append({
                "row_number": row_number,
                "values": normalized_row,
            })

        return {
            "file_name": path.name,
            "file_type": "csv",
            "sheets": [
                {
                    "sheet_name": path.stem,
                    "headers": None,
                    "rows": rows,
                }
            ],
        }

    except ExcelParserError:
        raise
    except (OSError, csv.Error) as exc:
        raise ExcelParserError(
            f"Could not read CSV file: {exc}"
        ) from exc


def parse_xlsx(file_path: str | Path) -> dict:
    """Read all worksheets from an Excel workbook."""

    path = Path(file_path)

    try:
        workbook = load_workbook(
            filename=path,
            read_only=True,
            data_only=True,
        )

        sheets = []

        for worksheet in workbook.worksheets:
            # Some generators write a wrong <dimension>; recompute it.
            if hasattr(worksheet, "reset_dimensions"):
                worksheet.reset_dimensions()

            rows = []

            for row_number, row in enumerate(
                worksheet.iter_rows(values_only=True),
                start=1,
            ):
                normalized_row = [
                    normalize_cell_value(value)
                    for value in row
                ]

                if is_empty_row(normalized_row):
                    continue

                rows.append({
                    "row_number": row_number,
                    "values": normalized_row,
                })

            sheets.append({
                "sheet_name": worksheet.title,
                "headers": None,
                "rows": rows,
            })

        workbook.close()

        drawings = extract_drawing_texts(path)
        for sheet in sheets:
            sheet["drawing_texts"] = drawings.get(sheet["sheet_name"], [])

        return {
            "file_name": path.name,
            "file_type": "xlsx",
            "sheets": sheets,
        }

    except Exception as exc:
        raise ExcelParserError(
            f"Could not read Excel file: {exc}"
        ) from exc


def parse_spreadsheet(file_path: str | Path) -> dict:
    """Parse a supported spreadsheet file."""

    path = Path(file_path)

    if not path.exists():
        raise ExcelParserError(f"File does not exist: {path}")

    if not path.is_file():
        raise ExcelParserError(f"Path is not a file: {path}")

    extension = path.suffix.lower()

    if extension not in SUPPORTED_EXTENSIONS:
        raise ExcelParserError(
            f"Unsupported file extension: {extension}. "
            "Supported formats are .xlsx and .csv"
        )

    if extension == ".csv":
        return parse_csv(path)

    return parse_xlsx(path)