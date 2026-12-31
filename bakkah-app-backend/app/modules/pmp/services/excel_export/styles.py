"""Shared Excel styling, safe cell writers, and filename helpers for xlsxwriter."""

from __future__ import annotations

import datetime
import re
from typing import Any, Dict, Optional
from urllib.parse import quote

# ---------------------------------------------------------------------------
# Color Palette (aligned with Bakkah Systems slate/cyan/emerald/amber/rose UI)
# ---------------------------------------------------------------------------
BRAND_NAVY = "#0F172A"
BRAND_SLATE = "#1E293B"
BRAND_BLUE = "#1E5A7A"
BRAND_SKY = "#38BDF8"
BRAND_SKY_LIGHT = "#E0F2FE"
BRAND_SKY_SOFT = "#F0F9FF"

HEADER_BG = "#1E293B"
HEADER_FG = "#FFFFFF"
SUBHEADER_BG = "#E2E8F0"
SUBHEADER_FG = "#0F172A"
GROUP_BG = "#DBEAFE"
GROUP_FG = "#1E3A5F"
ZEBRA_BG = "#F8FAFC"
PARENT_BG = "#EFF6FF"
BORDER_COLOR = "#CBD5E1"
BORDER_DARK = "#64748B"
TEXT_PRIMARY = "#0F172A"
TEXT_SECONDARY = "#475569"
TEXT_MUTED = "#94A3B8"
WHITE = "#FFFFFF"

# Status colors (matching TableView / GanttView / MetricsView)
DONE_BG = "#D1FAE5"
DONE_FG = "#065F46"
DONE_BAR = "#10B981"

IN_PROGRESS_BG = "#DBEAFE"
IN_PROGRESS_FG = "#1E40AF"
IN_PROGRESS_BAR = "#0284C7"

TODO_BG = "#F1F5F9"
TODO_FG = "#334155"
TODO_BAR = "#94A3B8"

CUSTOM_BG = "#EDE9FE"
CUSTOM_FG = "#5B21B6"
CUSTOM_BAR = "#8B5CF6"

# Priority colors
HIGH_BG = "#FFE4E6"
HIGH_FG = "#9F1239"
HIGH_BAR = "#E11D48"

MEDIUM_BG = "#FEF3C7"
MEDIUM_FG = "#92400E"
MEDIUM_BAR = "#F59E0B"

LOW_BG = "#F1F5F9"
LOW_FG = "#475569"
LOW_BAR = "#64748B"

# Milestones & Alerts
MILESTONE_BG = "#FFE4E6"
MILESTONE_FG = "#BE123C"
MILESTONE_BAR = "#F43F5E"

TODAY_BG = "#CFFAFE"
TODAY_FG = "#0E7490"

OVER_BUDGET_BG = "#FEE2E2"
OVER_BUDGET_FG = "#991B1B"

WARN_BG = "#FEF3C7"
WARN_FG = "#92400E"

GOOD_BG = "#DCFCE7"
GOOD_FG = "#166534"

# Cost category palette (matching CostCharts.tsx)
CATEGORY_HEX = {
    "general": "#38BDF8",
    "labor": "#34D399",
    "tools": "#A78BFA",
    "materials": "#FBBF24",
    "subcontract": "#FB7185",
}

FONT_FAMILY = "Calibri"

# Characters illegal in XML 1.0 (keeping \t=0x09, \n=0x0A, \r=0x0D)
_ILLEGAL_XML_CHARS_RE = re.compile(r"[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]")
_INVALID_FILENAME_CHARS_RE = re.compile(r'[\\/:*?"<>|\x00-\x1F]')
_CURRENCY_SAFE_RE = re.compile(r"[^A-Za-z0-9]")


def sanitize_text(value: Any) -> str:
    """Convert any value to a safe XML-compatible string."""
    if value is None:
        return ""
    text = str(value)
    return _ILLEGAL_XML_CHARS_RE.sub("", text)


def write_safe_str(
    worksheet: Any,
    row: int,
    col: int,
    value: Any,
    cell_format: Any = None,
) -> None:
    """
    Write user-controlled text strictly as an Excel string cell (t="s").
    Prevents spreadsheet formula injection even when text begins with =, +, -, @, \\t, or \\r.
    """
    text = sanitize_text(value)
    if cell_format is not None:
        worksheet.write_string(row, col, text, cell_format)
    else:
        worksheet.write_string(row, col, text)


def write_safe_date(
    worksheet: Any,
    row: int,
    col: int,
    value: Optional[datetime.date],
    cell_format: Any,
    empty_format: Any = None,
) -> None:
    """Write a real Excel date cell, or a blank formatted cell if missing."""
    if value is None:
        worksheet.write_blank(row, col, None, empty_format or cell_format)
        return
    if isinstance(value, datetime.datetime):
        value = value.date()
    worksheet.write_datetime(
        row,
        col,
        datetime.datetime(value.year, value.month, value.day),
        cell_format,
    )


def sanitize_currency_code(currency: Optional[str]) -> str:
    cleaned = _CURRENCY_SAFE_RE.sub("", (currency or "USD").upper())[:10]
    return cleaned or "USD"


def currency_num_format(currency: Optional[str]) -> str:
    code = sanitize_currency_code(currency)
    return f'#,##0.00 "{code}"'


def build_export_filename(
    project_name: Optional[str],
    export_date: Optional[datetime.date] = None,
    report_label: str = "Report",
) -> tuple[str, str]:
    """
    Return (unicode_filename, ascii_fallback_filename) for safe HTTP download.
    Example: ("Engineering_Consultancy_Report_2026-12-31.xlsx", ...)
    """
    date_str = (export_date or datetime.date.today()).isoformat()
    raw = sanitize_text(project_name or "").strip()
    cleaned = _INVALID_FILENAME_CHARS_RE.sub(" ", raw)
    cleaned = re.sub(r"[\s_]+", "_", cleaned).strip("._- ")
    if not cleaned:
        cleaned = "Project"
    if len(cleaned) > 80:
        cleaned = cleaned[:80].rstrip("._- ") or "Project"

    unicode_name = f"{cleaned}_{report_label}_{date_str}.xlsx"

    ascii_stem = cleaned.encode("ascii", "ignore").decode("ascii")
    ascii_stem = re.sub(r"[\s_]+", "_", ascii_stem).strip("._- ")
    if not ascii_stem:
        ascii_stem = "Project"
    ascii_name = f"{ascii_stem}_{report_label}_{date_str}.xlsx"
    return unicode_name, ascii_name


def build_content_disposition(unicode_name: str, ascii_name: str) -> str:
    encoded = quote(unicode_name, safe="")
    return f'attachment; filename="{ascii_name}"; filename*=UTF-8\'\'{encoded}'


def create_formats(workbook: Any, currency: str = "USD") -> Dict[str, Any]:
    """Create a centralized dictionary of reusable xlsxwriter formats."""
    curr_fmt = currency_num_format(currency)
    base = {"font_name": FONT_FAMILY, "font_size": 10, "valign": "vcenter"}
    thin_border = {"border": 1, "border_color": BORDER_COLOR}

    formats: Dict[str, Any] = {
        # Title banners
        "title": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 16, "bold": True,
            "font_color": WHITE, "bg_color": BRAND_NAVY,
            "valign": "vcenter", "align": "left", "indent": 1,
        }),
        "subtitle": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 9.5, "italic": True,
            "font_color": "#CBD5E1", "bg_color": BRAND_SLATE,
            "valign": "vcenter", "align": "left", "indent": 1,
        }),
        "section_header": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 11, "bold": True,
            "font_color": WHITE, "bg_color": BRAND_BLUE,
            "valign": "vcenter", "align": "left", "indent": 1,
            "bottom": 2, "bottom_color": BRAND_SKY,
        }),
        "table_header": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 9.5, "bold": True,
            "font_color": HEADER_FG, "bg_color": HEADER_BG,
            "valign": "vcenter", "align": "center", "text_wrap": True,
            "border": 1, "border_color": BORDER_DARK,
        }),
        "table_header_left": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 9.5, "bold": True,
            "font_color": HEADER_FG, "bg_color": HEADER_BG,
            "valign": "vcenter", "align": "left", "text_wrap": True,
            "border": 1, "border_color": BORDER_DARK,
        }),
        "table_header_right": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 9.5, "bold": True,
            "font_color": HEADER_FG, "bg_color": HEADER_BG,
            "valign": "vcenter", "align": "right", "text_wrap": True,
            "border": 1, "border_color": BORDER_DARK,
        }),
        "group_row": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 9.5, "bold": True,
            "font_color": GROUP_FG, "bg_color": GROUP_BG,
            "valign": "vcenter", "align": "left",
            "top": 1, "bottom": 1, "border_color": "#93C5FD",
        }),
        "empty_state": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 10.5, "italic": True,
            "font_color": TEXT_SECONDARY, "bg_color": ZEBRA_BG,
            "valign": "vcenter", "align": "center",
            **thin_border,
        }),
        "restricted_box": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 11, "bold": True,
            "font_color": WARN_FG, "bg_color": WARN_BG,
            "valign": "vcenter", "align": "center", "text_wrap": True,
            "border": 1, "border_color": "#F59E0B",
        }),
        "note": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 8.5, "italic": True,
            "font_color": TEXT_SECONDARY, "valign": "vcenter", "text_wrap": True,
        }),
        # KPI Cards
        "kpi_label": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 8.5, "bold": True,
            "font_color": TEXT_SECONDARY, "bg_color": ZEBRA_BG,
            "valign": "bottom", "align": "center", "text_wrap": True,
            "top": 2, "top_color": BRAND_BLUE, "left": 1, "right": 1,
            "left_color": BORDER_COLOR, "right_color": BORDER_COLOR,
        }),
        "kpi_label_green": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 8.5, "bold": True,
            "font_color": DONE_FG, "bg_color": "#ECFDF5",
            "valign": "bottom", "align": "center", "text_wrap": True,
            "top": 2, "top_color": DONE_BAR, "left": 1, "right": 1,
            "left_color": BORDER_COLOR, "right_color": BORDER_COLOR,
        }),
        "kpi_label_blue": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 8.5, "bold": True,
            "font_color": IN_PROGRESS_FG, "bg_color": BRAND_SKY_SOFT,
            "valign": "bottom", "align": "center", "text_wrap": True,
            "top": 2, "top_color": BRAND_SKY, "left": 1, "right": 1,
            "left_color": BORDER_COLOR, "right_color": BORDER_COLOR,
        }),
        "kpi_label_red": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 8.5, "bold": True,
            "font_color": HIGH_FG, "bg_color": "#FFF1F2",
            "valign": "bottom", "align": "center", "text_wrap": True,
            "top": 2, "top_color": HIGH_BAR, "left": 1, "right": 1,
            "left_color": BORDER_COLOR, "right_color": BORDER_COLOR,
        }),
        "kpi_label_amber": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 8.5, "bold": True,
            "font_color": MEDIUM_FG, "bg_color": "#FFFBEB",
            "valign": "bottom", "align": "center", "text_wrap": True,
            "top": 2, "top_color": MEDIUM_BAR, "left": 1, "right": 1,
            "left_color": BORDER_COLOR, "right_color": BORDER_COLOR,
        }),
        "kpi_value_int": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 20, "bold": True,
            "font_color": TEXT_PRIMARY, "bg_color": WHITE,
            "valign": "vcenter", "align": "center", "num_format": "#,##0",
            "bottom": 1, "left": 1, "right": 1, "border_color": BORDER_COLOR,
        }),
        "kpi_value_days": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 20, "bold": True,
            "font_color": BRAND_BLUE, "bg_color": BRAND_SKY_SOFT,
            "valign": "vcenter", "align": "center", "num_format": '#,##0"d"',
            "bottom": 1, "left": 1, "right": 1, "border_color": BORDER_COLOR,
        }),
        "kpi_value_days_dec": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 20, "bold": True,
            "font_color": BRAND_BLUE, "bg_color": BRAND_SKY_SOFT,
            "valign": "vcenter", "align": "center", "num_format": '#,##0.0"d"',
            "bottom": 1, "left": 1, "right": 1, "border_color": BORDER_COLOR,
        }),
        "kpi_value_pct": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 20, "bold": True,
            "font_color": WHITE, "bg_color": BRAND_BLUE,
            "valign": "vcenter", "align": "center", "num_format": "0%",
            "bottom": 1, "left": 1, "right": 1, "border_color": BRAND_BLUE,
        }),
        "kpi_value_pct_light": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 20, "bold": True,
            "font_color": BRAND_BLUE, "bg_color": BRAND_SKY_SOFT,
            "valign": "vcenter", "align": "center", "num_format": "0%",
            "bottom": 1, "left": 1, "right": 1, "border_color": BORDER_COLOR,
        }),
        "kpi_value_currency": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 16, "bold": True,
            "font_color": TEXT_PRIMARY, "bg_color": WHITE,
            "valign": "vcenter", "align": "center", "num_format": curr_fmt,
            "bottom": 1, "left": 1, "right": 1, "border_color": BORDER_COLOR,
        }),
        "kpi_value_currency_green": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 16, "bold": True,
            "font_color": DONE_FG, "bg_color": "#ECFDF5",
            "valign": "vcenter", "align": "center", "num_format": curr_fmt,
            "bottom": 1, "left": 1, "right": 1, "border_color": BORDER_COLOR,
        }),
        "kpi_value_currency_red": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 16, "bold": True,
            "font_color": OVER_BUDGET_FG, "bg_color": OVER_BUDGET_BG,
            "valign": "vcenter", "align": "center", "num_format": curr_fmt,
            "bottom": 1, "left": 1, "right": 1, "border_color": "#FCA5A5",
        }),
        "kpi_sub": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 8.5, "italic": True,
            "font_color": TEXT_SECONDARY, "bg_color": ZEBRA_BG,
            "valign": "vcenter", "align": "center",
            "bottom": 1, "left": 1, "right": 1, "border_color": BORDER_COLOR,
        }),
        # Total / Summary rows
        "total_label": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 10, "bold": True,
            "font_color": SUBHEADER_FG, "bg_color": SUBHEADER_BG,
            "valign": "vcenter", "align": "left",
            "top": 2, "bottom": 2, "left": 1, "right": 1,
            "top_color": BORDER_DARK, "bottom_color": BORDER_DARK,
            "left_color": BORDER_COLOR, "right_color": BORDER_COLOR,
        }),
        "total_int": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 10, "bold": True,
            "font_color": SUBHEADER_FG, "bg_color": SUBHEADER_BG,
            "valign": "vcenter", "align": "right", "num_format": "#,##0",
            "top": 2, "bottom": 2, "left": 1, "right": 1,
            "top_color": BORDER_DARK, "bottom_color": BORDER_DARK,
            "left_color": BORDER_COLOR, "right_color": BORDER_COLOR,
        }),
        "total_days": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 10, "bold": True,
            "font_color": SUBHEADER_FG, "bg_color": SUBHEADER_BG,
            "valign": "vcenter", "align": "center", "num_format": '#,##0"d"',
            "top": 2, "bottom": 2, "left": 1, "right": 1,
            "top_color": BORDER_DARK, "bottom_color": BORDER_DARK,
            "left_color": BORDER_COLOR, "right_color": BORDER_COLOR,
        }),
        "total_days_dec": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 10, "bold": True,
            "font_color": SUBHEADER_FG, "bg_color": SUBHEADER_BG,
            "valign": "vcenter", "align": "center", "num_format": '#,##0.0"d"',
            "top": 2, "bottom": 2, "left": 1, "right": 1,
            "top_color": BORDER_DARK, "bottom_color": BORDER_DARK,
            "left_color": BORDER_COLOR, "right_color": BORDER_COLOR,
        }),
        "total_pct": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 10, "bold": True,
            "font_color": SUBHEADER_FG, "bg_color": SUBHEADER_BG,
            "valign": "vcenter", "align": "right", "num_format": "0.0%",
            "top": 2, "bottom": 2, "left": 1, "right": 1,
            "top_color": BORDER_DARK, "bottom_color": BORDER_DARK,
            "left_color": BORDER_COLOR, "right_color": BORDER_COLOR,
        }),
        "total_currency": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 10, "bold": True,
            "font_color": SUBHEADER_FG, "bg_color": SUBHEADER_BG,
            "valign": "vcenter", "align": "right", "num_format": curr_fmt,
            "top": 2, "bottom": 2, "left": 1, "right": 1,
            "top_color": BORDER_DARK, "bottom_color": BORDER_DARK,
            "left_color": BORDER_COLOR, "right_color": BORDER_COLOR,
        }),
        # Data rows (parent, normal, zebra)
        "cell_text": workbook.add_format({**base, **thin_border, "font_color": TEXT_PRIMARY, "bg_color": WHITE}),
        "cell_text_alt": workbook.add_format({**base, **thin_border, "font_color": TEXT_PRIMARY, "bg_color": ZEBRA_BG}),
        "cell_text_bold": workbook.add_format({**base, **thin_border, "bold": True, "font_color": TEXT_PRIMARY, "bg_color": PARENT_BG}),
        "cell_center": workbook.add_format({**base, **thin_border, "align": "center", "font_color": TEXT_PRIMARY, "bg_color": WHITE}),
        "cell_center_alt": workbook.add_format({**base, **thin_border, "align": "center", "font_color": TEXT_PRIMARY, "bg_color": ZEBRA_BG}),
        "cell_center_bold": workbook.add_format({**base, **thin_border, "bold": True, "align": "center", "font_color": TEXT_PRIMARY, "bg_color": PARENT_BG}),
        "cell_wrap": workbook.add_format({**base, **thin_border, "text_wrap": True, "font_color": TEXT_PRIMARY, "bg_color": WHITE}),
        "cell_wrap_alt": workbook.add_format({**base, **thin_border, "text_wrap": True, "font_color": TEXT_PRIMARY, "bg_color": ZEBRA_BG}),
        "cell_wrap_bold": workbook.add_format({**base, **thin_border, "bold": True, "text_wrap": True, "font_color": TEXT_PRIMARY, "bg_color": PARENT_BG}),
        "cell_int": workbook.add_format({**base, **thin_border, "align": "right", "num_format": "#,##0", "font_color": TEXT_PRIMARY, "bg_color": WHITE}),
        "cell_int_alt": workbook.add_format({**base, **thin_border, "align": "right", "num_format": "#,##0", "font_color": TEXT_PRIMARY, "bg_color": ZEBRA_BG}),
        "cell_int_bold": workbook.add_format({**base, **thin_border, "bold": True, "align": "right", "num_format": "#,##0", "font_color": TEXT_PRIMARY, "bg_color": PARENT_BG}),
        "cell_days": workbook.add_format({**base, **thin_border, "align": "center", "num_format": '#,##0"d"', "font_color": TEXT_PRIMARY, "bg_color": WHITE}),
        "cell_days_alt": workbook.add_format({**base, **thin_border, "align": "center", "num_format": '#,##0"d"', "font_color": TEXT_PRIMARY, "bg_color": ZEBRA_BG}),
        "cell_days_bold": workbook.add_format({**base, **thin_border, "bold": True, "align": "center", "num_format": '#,##0"d"', "font_color": BRAND_BLUE, "bg_color": PARENT_BG}),
        "cell_days_dec": workbook.add_format({**base, **thin_border, "align": "center", "num_format": '#,##0.0"d"', "font_color": TEXT_PRIMARY, "bg_color": WHITE}),
        "cell_days_dec_alt": workbook.add_format({**base, **thin_border, "align": "center", "num_format": '#,##0.0"d"', "font_color": TEXT_PRIMARY, "bg_color": ZEBRA_BG}),
        "cell_days_dec_bold": workbook.add_format({**base, **thin_border, "bold": True, "align": "center", "num_format": '#,##0.0"d"', "font_color": BRAND_BLUE, "bg_color": PARENT_BG}),
        "cell_pct": workbook.add_format({**base, **thin_border, "align": "right", "num_format": "0.0%", "font_color": TEXT_PRIMARY, "bg_color": WHITE}),
        "cell_pct_alt": workbook.add_format({**base, **thin_border, "align": "right", "num_format": "0.0%", "font_color": TEXT_PRIMARY, "bg_color": ZEBRA_BG}),
        "cell_pct_bold": workbook.add_format({**base, **thin_border, "bold": True, "align": "right", "num_format": "0.0%", "font_color": TEXT_PRIMARY, "bg_color": PARENT_BG}),
        "cell_date": workbook.add_format({**base, **thin_border, "align": "center", "num_format": "yyyy-mm-dd", "font_color": TEXT_PRIMARY, "bg_color": WHITE}),
        "cell_date_alt": workbook.add_format({**base, **thin_border, "align": "center", "num_format": "yyyy-mm-dd", "font_color": TEXT_PRIMARY, "bg_color": ZEBRA_BG}),
        "cell_date_bold": workbook.add_format({**base, **thin_border, "bold": True, "align": "center", "num_format": "yyyy-mm-dd", "font_color": TEXT_PRIMARY, "bg_color": PARENT_BG}),
        "cell_currency": workbook.add_format({**base, **thin_border, "align": "right", "num_format": curr_fmt, "font_color": TEXT_PRIMARY, "bg_color": WHITE}),
        "cell_currency_alt": workbook.add_format({**base, **thin_border, "align": "right", "num_format": curr_fmt, "font_color": TEXT_PRIMARY, "bg_color": ZEBRA_BG}),
        "cell_currency_bold": workbook.add_format({**base, **thin_border, "bold": True, "align": "right", "num_format": curr_fmt, "font_color": TEXT_PRIMARY, "bg_color": PARENT_BG}),
        "cell_muted": workbook.add_format({**base, **thin_border, "align": "center", "font_color": TEXT_MUTED, "bg_color": WHITE}),
        "cell_muted_alt": workbook.add_format({**base, **thin_border, "align": "center", "font_color": TEXT_MUTED, "bg_color": ZEBRA_BG}),
        "cell_mono_sm": workbook.add_format({"font_name": "Consolas", "font_size": 8.5, "valign": "vcenter", "align": "center", **thin_border, "font_color": TEXT_SECONDARY, "bg_color": WHITE}),
        "cell_mono_sm_alt": workbook.add_format({"font_name": "Consolas", "font_size": 8.5, "valign": "vcenter", "align": "center", **thin_border, "font_color": TEXT_SECONDARY, "bg_color": ZEBRA_BG}),
        "cell_mono_sm_bold": workbook.add_format({"font_name": "Consolas", "font_size": 8.5, "bold": True, "valign": "vcenter", "align": "center", **thin_border, "font_color": TEXT_PRIMARY, "bg_color": PARENT_BG}),
        # Badge formats (Status)
        "status_done": workbook.add_format({**base, **thin_border, "bold": True, "align": "center", "bg_color": DONE_BG, "font_color": DONE_FG}),
        "status_in_progress": workbook.add_format({**base, **thin_border, "bold": True, "align": "center", "bg_color": IN_PROGRESS_BG, "font_color": IN_PROGRESS_FG}),
        "status_todo": workbook.add_format({**base, **thin_border, "bold": True, "align": "center", "bg_color": TODO_BG, "font_color": TODO_FG}),
        "status_custom": workbook.add_format({**base, **thin_border, "bold": True, "align": "center", "bg_color": CUSTOM_BG, "font_color": CUSTOM_FG}),
        # Badge formats (Priority)
        "priority_high": workbook.add_format({**base, **thin_border, "bold": True, "align": "center", "bg_color": HIGH_BG, "font_color": HIGH_FG}),
        "priority_medium": workbook.add_format({**base, **thin_border, "bold": True, "align": "center", "bg_color": MEDIUM_BG, "font_color": MEDIUM_FG}),
        "priority_low": workbook.add_format({**base, **thin_border, "bold": True, "align": "center", "bg_color": LOW_BG, "font_color": LOW_FG}),
        # Milestone badge
        "milestone_yes": workbook.add_format({**base, **thin_border, "bold": True, "align": "center", "bg_color": MILESTONE_BG, "font_color": MILESTONE_FG}),
        # Expense status badges
        "exp_paid": workbook.add_format({**base, **thin_border, "bold": True, "align": "center", "bg_color": DONE_BG, "font_color": DONE_FG}),
        "exp_pending": workbook.add_format({**base, **thin_border, "bold": True, "align": "center", "bg_color": MEDIUM_BG, "font_color": MEDIUM_FG}),
        # Conditional formatting helpers
        "cond_good": workbook.add_format({"bg_color": GOOD_BG, "font_color": GOOD_FG, "bold": True}),
        "cond_warn": workbook.add_format({"bg_color": WARN_BG, "font_color": WARN_FG, "bold": True}),
        "cond_bad": workbook.add_format({"bg_color": OVER_BUDGET_BG, "font_color": OVER_BUDGET_FG, "bold": True}),
        # Gantt timeline formats
        "gantt_month": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 8.5, "bold": True,
            "font_color": WHITE, "bg_color": BRAND_BLUE,
            "align": "center", "valign": "vcenter",
            "border": 1, "border_color": "#0F3D56",
        }),
        "gantt_col_hdr": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 7.5, "bold": True,
            "font_color": SUBHEADER_FG, "bg_color": SUBHEADER_BG,
            "align": "center", "valign": "vcenter", "text_wrap": True,
            "border": 1, "border_color": BORDER_COLOR,
        }),
        "gantt_col_hdr_today": workbook.add_format({
            "font_name": FONT_FAMILY, "font_size": 7.5, "bold": True,
            "font_color": TODAY_FG, "bg_color": TODAY_BG,
            "align": "center", "valign": "vcenter", "text_wrap": True,
            "border": 1, "border_color": "#06B6D4",
        }),
        "gantt_empty": workbook.add_format({
            "bg_color": WHITE, "border": 1, "border_color": "#E2E8F0",
        }),
        "gantt_empty_alt": workbook.add_format({
            "bg_color": "#F8FAFC", "border": 1, "border_color": "#E2E8F0",
        }),
        "gantt_empty_today": workbook.add_format({
            "bg_color": "#ECFEFF", "left": 2, "right": 2, "top": 1, "bottom": 1,
            "left_color": "#06B6D4", "right_color": "#06B6D4",
            "top_color": "#E2E8F0", "bottom_color": "#E2E8F0",
        }),
        "gantt_bar_done": workbook.add_format({
            "bg_color": DONE_BAR, "font_color": WHITE, "bold": True,
            "font_size": 7.5, "align": "center", "valign": "vcenter",
            "border": 1, "border_color": "#059669",
        }),
        "gantt_bar_in_progress": workbook.add_format({
            "bg_color": IN_PROGRESS_BAR, "font_color": WHITE, "bold": True,
            "font_size": 7.5, "align": "center", "valign": "vcenter",
            "border": 1, "border_color": "#0369A1",
        }),
        "gantt_bar_todo": workbook.add_format({
            "bg_color": TODO_BAR, "font_color": WHITE, "bold": True,
            "font_size": 7.5, "align": "center", "valign": "vcenter",
            "border": 1, "border_color": "#64748B",
        }),
        "gantt_bar_custom": workbook.add_format({
            "bg_color": CUSTOM_BAR, "font_color": WHITE, "bold": True,
            "font_size": 7.5, "align": "center", "valign": "vcenter",
            "border": 1, "border_color": "#6D28D9",
        }),
        "gantt_milestone": workbook.add_format({
            "bg_color": MILESTONE_BG, "font_color": MILESTONE_BAR, "bold": True,
            "font_size": 10, "align": "center", "valign": "vcenter",
            "border": 1, "border_color": MILESTONE_BAR,
        }),
    }

    # Indented task name formats per hierarchy level (0..5)
    for lvl in range(6):
        is_parent = lvl == 0
        formats[f"task_name_lvl_{lvl}"] = workbook.add_format({
            "font_name": FONT_FAMILY,
            "font_size": 10 if is_parent else 9.5,
            "bold": is_parent,
            "font_color": TEXT_PRIMARY if is_parent else "#334155",
            "bg_color": PARENT_BG if is_parent else WHITE,
            "valign": "vcenter",
            "align": "left",
            "indent": min(lvl, 5),
            **thin_border,
        })
        formats[f"task_name_lvl_{lvl}_alt"] = workbook.add_format({
            "font_name": FONT_FAMILY,
            "font_size": 10 if is_parent else 9.5,
            "bold": is_parent,
            "font_color": TEXT_PRIMARY if is_parent else "#334155",
            "bg_color": PARENT_BG if is_parent else ZEBRA_BG,
            "valign": "vcenter",
            "align": "left",
            "indent": min(lvl, 5),
            **thin_border,
        })

    return formats


def get_status_format(formats: Dict[str, Any], status: Optional[str]) -> Any:
    key = (status or "To Do").strip().lower()
    if key == "done":
        return formats["status_done"]
    if key in {"in progress", "in_progress"}:
        return formats["status_in_progress"]
    if key in {"to do", "todo", ""}:
        return formats["status_todo"]
    return formats["status_custom"]


def get_gantt_bar_format(
    formats: Dict[str, Any],
    status: Optional[str],
    is_milestone: bool = False,
) -> Any:
    if is_milestone:
        return formats["gantt_milestone"]
    key = (status or "To Do").strip().lower()
    if key == "done":
        return formats["gantt_bar_done"]
    if key in {"in progress", "in_progress"}:
        return formats["gantt_bar_in_progress"]
    if key in {"to do", "todo", ""}:
        return formats["gantt_bar_todo"]
    return formats["gantt_bar_custom"]


def get_priority_format(formats: Dict[str, Any], priority: Optional[str]) -> Any:
    key = (priority or "Low").strip().lower()
    if key == "high":
        return formats["priority_high"]
    if key == "medium":
        return formats["priority_medium"]
    return formats["priority_low"]


def configure_print_setup(
    worksheet: Any,
    landscape: bool = True,
    fit_width: int = 1,
    fit_height: int = 0,
) -> None:
    if landscape:
        worksheet.set_landscape()
    else:
        worksheet.set_portrait()
    worksheet.set_paper(9)  # A4
    worksheet.fit_to_pages(fit_width, fit_height)
    worksheet.set_margins(left=0.4, right=0.4, top=0.5, bottom=0.5)
    worksheet.hide_gridlines(0)
