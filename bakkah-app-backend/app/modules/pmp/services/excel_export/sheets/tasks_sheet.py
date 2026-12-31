"""Worksheet 1: Tasks (full hierarchy matching TableView.tsx)."""

from __future__ import annotations

import datetime
from typing import Any, Dict, List

from app.modules.pmp.services.excel_export.styles import (
    BORDER_COLOR,
    configure_print_setup,
    get_priority_format,
    get_status_format,
    write_safe_date,
    write_safe_str,
)

TASKS_HEADERS = [
    ("Task ID", 12, "table_header"),
    ("Task Name", 40, "table_header_left"),
    ("Parent Task", 26, "table_header_left"),
    ("Task Type", 15, "table_header"),
    ("Hierarchy Level", 13, "table_header"),
    ("Discipline / Team", 20, "table_header_left"),
    ("Assignee", 22, "table_header_left"),
    ("Status", 15, "table_header"),
    ("Priority", 13, "table_header"),
    ("Added On", 13, "table_header"),
    ("Start Date", 13, "table_header"),
    ("End Date", 13, "table_header"),
    ("Duration (Days)", 14, "table_header"),
    ("Progress %", 12, "table_header"),
    ("Milestone", 11, "table_header"),
    ("Dependencies (Depends On)", 28, "table_header_left"),
]

# 0-based column indices (kept exported so Metrics sheet formulas stay synced)
COL_ID = 0
COL_NAME = 1
COL_PARENT = 2
COL_TYPE = 3
COL_LEVEL = 4       # Column E
COL_DISCIPLINE = 5
COL_ASSIGNEE = 6
COL_STATUS = 7      # Column H
COL_PRIORITY = 8    # Column I
COL_ADDED = 9
COL_START = 10
COL_END = 11
COL_DURATION = 12   # Column M
COL_PROGRESS = 13
COL_MILESTONE = 14
COL_DEPS = 15

FIRST_DATA_ROW_IDX = 4  # 0-based -> Excel row 5


def write_tasks_sheet(
    workbook: Any,
    formats: Dict[str, Any],
    project: Dict[str, Any],
    task_rows: List[Dict[str, Any]],
    export_date: datetime.date,
) -> Dict[str, int]:
    """
    Generate the 'Tasks' worksheet.
    Returns metadata (first_data_row_excel, last_data_row_excel, row_count)
    for formula references on the Metrics sheet.
    """
    ws = workbook.add_worksheet("Tasks")
    ws.set_tab_color("#38BDF8")
    configure_print_setup(ws, landscape=True, fit_width=1, fit_height=0)

    last_col = len(TASKS_HEADERS) - 1
    project_name = str(project.get("name") or "Project")
    project_id = str(project.get("id") or "")

    main_count = sum(1 for r in task_rows if r["level"] == 0)
    sub_count = len(task_rows) - main_count

    # Title banner (Row 0) & Subtitle (Row 1)
    ws.set_row(0, 30)
    ws.merge_range(0, 0, 0, last_col, "", formats["title"])
    write_safe_str(ws, 0, 0, f"{project_name}  —  Project Tasks", formats["title"])

    ws.set_row(1, 20)
    ws.merge_range(1, 0, 1, last_col, "", formats["subtitle"])
    write_safe_str(
        ws,
        1,
        0,
        f"Project ID: {project_id}   |   Export Date: {export_date.isoformat()}   |   "
        f"Main Tasks: {main_count}   |   Subtasks: {sub_count}   |   Total Rows: {len(task_rows)}",
        formats["subtitle"],
    )

    ws.set_row(2, 8)

    # Headers (Row 3)
    header_row = 3
    ws.set_row(header_row, 28)
    for col_idx, (title, width, fmt_key) in enumerate(TASKS_HEADERS):
        ws.write_string(header_row, col_idx, title, formats[fmt_key])
        ws.set_column(col_idx, col_idx, width)

    if not task_rows:
        ws.set_row(FIRST_DATA_ROW_IDX, 34)
        ws.merge_range(
            FIRST_DATA_ROW_IDX,
            0,
            FIRST_DATA_ROW_IDX,
            last_col,
            "No tasks have been created for this project yet.",
            formats["empty_state"],
        )
        ws.freeze_panes(4, 2)
        return {
            "first_data_row_excel": FIRST_DATA_ROW_IDX + 1,
            "last_data_row_excel": FIRST_DATA_ROW_IDX + 1,
            "row_count": 0,
        }

    # Populate rows
    for idx, row_data in enumerate(task_rows):
        r = FIRST_DATA_ROW_IDX + idx
        level = int(row_data["level"])
        vis_level = int(row_data.get("visual_level", level))
        is_parent = vis_level == 0
        is_alt = (not is_parent) and (idx % 2 == 1)

        ws.set_row(r, 23 if is_parent else 20)

        f_mono = formats["cell_mono_sm_bold"] if is_parent else (formats["cell_mono_sm_alt"] if is_alt else formats["cell_mono_sm"])
        lvl_key = min(vis_level, 5)
        f_name = formats[f"task_name_lvl_{lvl_key}_alt"] if is_alt else formats[f"task_name_lvl_{lvl_key}"]
        f_text = formats["cell_text_bold"] if is_parent else (formats["cell_text_alt"] if is_alt else formats["cell_text"])
        f_center = formats["cell_center_bold"] if is_parent else (formats["cell_center_alt"] if is_alt else formats["cell_center"])
        f_int = formats["cell_int_bold"] if is_parent else (formats["cell_int_alt"] if is_alt else formats["cell_int"])
        f_date = formats["cell_date_bold"] if is_parent else (formats["cell_date_alt"] if is_alt else formats["cell_date"])
        dur_val = float(row_data["duration_days"])
        is_int_dur = dur_val == int(dur_val)
        if is_int_dur:
            f_days = formats["cell_days_bold"] if is_parent else (formats["cell_days_alt"] if is_alt else formats["cell_days"])
        else:
            f_days = formats["cell_days_dec_bold"] if is_parent else (formats["cell_days_dec_alt"] if is_alt else formats["cell_days_dec"])
        f_pct = formats["cell_pct_bold"] if is_parent else (formats["cell_pct_alt"] if is_alt else formats["cell_pct"])
        f_muted = formats["cell_muted_alt"] if is_alt else formats["cell_muted"]

        display_name = row_data["title"]
        if level > 0:
            display_name = f"↳ {display_name}"
        if row_data["is_milestone"]:
            display_name = f"◆ {display_name}"

        write_safe_str(ws, r, COL_ID, row_data["short_id"], f_mono)
        write_safe_str(ws, r, COL_NAME, display_name, f_name)
        write_safe_str(ws, r, COL_PARENT, row_data["parent_title"], f_text)
        write_safe_str(ws, r, COL_TYPE, row_data["task_type"], f_center)
        ws.write_number(r, COL_LEVEL, level, f_int)
        write_safe_str(ws, r, COL_DISCIPLINE, row_data["discipline"], f_text)
        write_safe_str(ws, r, COL_ASSIGNEE, row_data["assignee"], f_text)
        write_safe_str(ws, r, COL_STATUS, row_data["status"], get_status_format(formats, row_data["status"]))
        write_safe_str(ws, r, COL_PRIORITY, row_data["priority"], get_priority_format(formats, row_data["priority"]))

        write_safe_date(ws, r, COL_ADDED, row_data["added_on"], f_date, f_muted)
        write_safe_date(ws, r, COL_START, row_data["start_date"], f_date, f_muted)
        write_safe_date(ws, r, COL_END, row_data["due_date"], f_date, f_muted)

        ws.write_number(r, COL_DURATION, dur_val, f_days)
        ws.write_number(r, COL_PROGRESS, float(row_data["progress_ratio"]), f_pct)

        if row_data["is_milestone"]:
            ws.write_string(r, COL_MILESTONE, "Yes ◆", formats["milestone_yes"])
        else:
            ws.write_string(r, COL_MILESTONE, "No", f_center)

        write_safe_str(ws, r, COL_DEPS, row_data["depends_on_title"], f_text)

    last_data_row_idx = FIRST_DATA_ROW_IDX + len(task_rows) - 1
    first_excel = FIRST_DATA_ROW_IDX + 1
    last_excel = last_data_row_idx + 1

    # Conditional formatting data bar on Progress column
    ws.conditional_format(
        FIRST_DATA_ROW_IDX, COL_PROGRESS, last_data_row_idx, COL_PROGRESS,
        {
            "type": "data_bar",
            "bar_color": "#38BDF8",
            "min_type": "num", "min_value": 0,
            "max_type": "num", "max_value": 1,
        },
    )

    # Summary / Total Row (outside autofilter range so filtering doesn't hide totals)
    total_row = last_data_row_idx + 1
    ws.set_row(total_row, 24)
    for c in range(last_col + 1):
        ws.write_blank(total_row, c, None, formats["total_label"])

    ws.write_string(total_row, COL_ID, "TOTAL", formats["total_label"])
    ws.write_formula(
        total_row,
        COL_NAME,
        f'=COUNTA(A{first_excel}:A{last_excel})&" total rows ("&COUNTIF(E{first_excel}:E{last_excel},0)&" main tasks)"',
        formats["total_label"],
        f"{len(task_rows)} total rows ({main_count} main tasks)",
    )
    table_total_duration = round(sum(float(r["duration_days"]) for r in task_rows if r["level"] == 0), 1)
    total_days_fmt = formats["total_days"] if table_total_duration == int(table_total_duration) else formats["total_days_dec"]
    ws.write_formula(
        total_row,
        COL_DURATION,
        f"=SUMIF(E{first_excel}:E{last_excel},0,M{first_excel}:M{last_excel})",
        total_days_fmt,
        table_total_duration,
    )
    avg_progress = (
        sum(float(r["progress_ratio"]) for r in task_rows if r["level"] == 0) / main_count
        if main_count > 0
        else 0.0
    )
    ws.write_formula(
        total_row,
        COL_PROGRESS,
        f"=IFERROR(AVERAGEIF(E{first_excel}:E{last_excel},0,N{first_excel}:N{last_excel}),0)",
        formats["total_pct"],
        round(avg_progress, 4),
    )

    # Autofilter & Freeze panes
    ws.autofilter(header_row, 0, last_data_row_idx, last_col)
    ws.freeze_panes(4, 2)
    ws.set_selection(header_row, 0, header_row, 0)

    # Footnote
    note_row = total_row + 2
    ws.merge_range(
        note_row, 0, note_row, last_col,
        "Note: Includes all main tasks, phases, and subtasks regardless of UI collapse state. "
        "Duration matches Table View rules (milestones = 0d; dated tasks = inclusive days; undated parents roll up subtask durations).",
        formats["note"],
    )

    return {
        "first_data_row_excel": first_excel,
        "last_data_row_excel": last_excel,
        "row_count": len(task_rows),
        "border_color": BORDER_COLOR,
    }
