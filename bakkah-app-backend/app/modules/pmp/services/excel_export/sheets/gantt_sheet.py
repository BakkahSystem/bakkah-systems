"""Worksheet 2: Gantt Timeline (structured schedule + adaptive visual Excel grid)."""

from __future__ import annotations

import datetime
from typing import Any, Dict, List, Optional, Tuple

from app.modules.pmp.services.excel_export.calculations import parse_date
from app.modules.pmp.services.excel_export.styles import (
    configure_print_setup,
    get_gantt_bar_format,
    get_status_format,
    write_safe_date,
    write_safe_str,
)

STRUCTURED_HEADERS = [
    ("Task ID", 11, "table_header"),
    ("Task Name", 34, "table_header_left"),
    ("Parent Task", 22, "table_header_left"),
    ("Discipline / Team", 18, "table_header_left"),
    ("Assignee", 18, "table_header_left"),
    ("Start Date", 12, "table_header"),
    ("End Date", 12, "table_header"),
    ("Duration (d)", 11, "table_header"),
    ("Status", 13, "table_header"),
    ("Progress %", 10, "table_header"),
    ("Predecessor Tasks", 24, "table_header_left"),
    ("Dependency Type", 17, "table_header"),
    ("Milestone", 10, "table_header"),
]

GRID_START_COL = len(STRUCTURED_HEADERS)  # Column N (index 13)
MAX_TIMELINE_COLS = 150


def _build_timeline_buckets(
    start_date: datetime.date,
    end_date: datetime.date,
) -> Tuple[str, List[Tuple[datetime.date, datetime.date, str, str]], float]:
    """
    Build adaptive timeline columns covering the FULL project schedule.
    Returns (granularity_label, [(bucket_start, bucket_end, group_label, col_label)], col_width).
    """
    span_days = max(1, (end_date - start_date).days + 1)
    buckets: List[Tuple[datetime.date, datetime.date, str, str]] = []

    if span_days <= 62:
        granularity = "Daily"
        col_width = 4.2
        cur = start_date
        while cur <= end_date and len(buckets) < MAX_TIMELINE_COLS:
            group_label = cur.strftime("%B %Y")
            col_label = f"{cur.strftime('%a')[0]}\n{cur.day}"
            buckets.append((cur, cur, group_label, col_label))
            cur += datetime.timedelta(days=1)
    elif span_days <= 270:
        granularity = "Weekly"
        col_width = 6.5
        # Align to Monday of start week
        cur = start_date - datetime.timedelta(days=start_date.weekday())
        while cur <= end_date and len(buckets) < MAX_TIMELINE_COLS:
            b_end = cur + datetime.timedelta(days=6)
            group_label = cur.strftime("%b %Y")
            col_label = f"{cur.strftime('%d/%m')}"
            buckets.append((cur, b_end, group_label, col_label))
            cur += datetime.timedelta(days=7)
    elif span_days <= 1825:
        granularity = "Monthly"
        col_width = 7.2
        y, m = start_date.year, start_date.month
        while datetime.date(y, m, 1) <= end_date and len(buckets) < MAX_TIMELINE_COLS:
            b_start = datetime.date(y, m, 1)
            if m == 12:
                next_m_start = datetime.date(y + 1, 1, 1)
            else:
                next_m_start = datetime.date(y, m + 1, 1)
            b_end = next_m_start - datetime.timedelta(days=1)
            buckets.append((b_start, b_end, str(y), b_start.strftime("%b")))
            y, m = next_m_start.year, next_m_start.month
    elif span_days <= 7300:
        granularity = "Quarterly"
        col_width = 7.8
        y = start_date.year
        q = ((start_date.month - 1) // 3) + 1
        while len(buckets) < MAX_TIMELINE_COLS:
            m_start = (q - 1) * 3 + 1
            b_start = datetime.date(y, m_start, 1)
            if b_start > end_date:
                break
            if q == 4:
                next_q = datetime.date(y + 1, 1, 1)
            else:
                next_q = datetime.date(y, m_start + 3, 1)
            b_end = next_q - datetime.timedelta(days=1)
            buckets.append((b_start, b_end, str(y), f"Q{q}"))
            if q == 4:
                y += 1
                q = 1
            else:
                q += 1
    else:
        granularity = "Yearly"
        col_width = 8.0
        y = start_date.year
        while y <= end_date.year and len(buckets) < MAX_TIMELINE_COLS:
            b_start = datetime.date(y, 1, 1)
            b_end = datetime.date(y, 12, 31)
            buckets.append((b_start, b_end, "Years", str(y)))
            y += 1

    return granularity, buckets, col_width


def write_gantt_sheet(
    workbook: Any,
    formats: Dict[str, Any],
    project: Dict[str, Any],
    gantt_groups: List[Tuple[str, List[Dict[str, Any]]]],
    export_date: datetime.date,
) -> None:
    ws = workbook.add_worksheet("Gantt Timeline")
    ws.set_tab_color("#10B981")
    configure_print_setup(ws, landscape=True, fit_width=1, fit_height=0)

    project_name = str(project.get("name") or "Project")

    # Determine full schedule span across all tasks & project dates
    all_starts: List[datetime.date] = []
    all_ends: List[datetime.date] = []
    for _, rows in gantt_groups:
        for r in rows:
            if r["start_date"]:
                all_starts.append(r["start_date"])
            if r["end_date"]:
                all_ends.append(r["end_date"])

    proj_start = parse_date(project.get("start_date"))
    proj_end = parse_date(project.get("due_date"))
    if proj_start:
        all_starts.append(proj_start)
    if proj_end:
        all_ends.append(proj_end)

    has_schedule = bool(all_starts and all_ends)
    if has_schedule:
        min_date = min(all_starts)
        max_date = max(all_ends)
        if max_date < min_date:
            max_date = min_date
        granularity, buckets, bucket_width = _build_timeline_buckets(min_date, max_date)
    else:
        min_date = None
        max_date = None
        granularity = "N/A"
        buckets = []
        bucket_width = 5.0

    last_col = (GRID_START_COL + len(buckets) - 1) if buckets else (GRID_START_COL - 1)

    # Set structured column widths
    for col_idx, (_, width, _) in enumerate(STRUCTURED_HEADERS):
        ws.set_column(col_idx, col_idx, width)
    for b_idx in range(len(buckets)):
        ws.set_column(GRID_START_COL + b_idx, GRID_START_COL + b_idx, bucket_width)

    # Title banner (Row 0) & Subtitle (Row 1)
    ws.set_row(0, 30)
    ws.merge_range(0, 0, 0, last_col, "", formats["title"])
    write_safe_str(ws, 0, 0, f"{project_name}  —  Gantt Timeline & Schedule", formats["title"])

    ws.set_row(1, 20)
    range_text = (
        f"{min_date.isoformat()} → {max_date.isoformat()} ({(max_date - min_date).days + 1}d span)"
        if min_date and max_date
        else "No scheduled dates"
    )
    ws.merge_range(1, 0, 1, last_col, "", formats["subtitle"])
    write_safe_str(
        ws,
        1,
        0,
        f"Full Schedule: {range_text}   |   Granularity: {granularity}   |   "
        f"Export Date: {export_date.isoformat()}   |   Legend: Green = Done, Blue = In Progress, Gray = To Do, ◆ = Milestone",
        formats["subtitle"],
    )

    # Header band Row 2 (section banner + month/year groups)
    ws.set_row(2, 20)
    ws.merge_range(2, 0, 2, GRID_START_COL - 1, "STRUCTURED SCHEDULE DATA & DEPENDENCIES", formats["section_header"])

    if buckets:
        run_start = 0
        run_label = buckets[0][2]
        for idx in range(1, len(buckets) + 1):
            label = buckets[idx][2] if idx < len(buckets) else None
            if label != run_label:
                c1 = GRID_START_COL + run_start
                c2 = GRID_START_COL + idx - 1
                if c1 == c2:
                    ws.write_string(2, c1, run_label, formats["gantt_month"])
                else:
                    ws.merge_range(2, c1, 2, c2, run_label, formats["gantt_month"])
                if label is not None:
                    run_start = idx
                    run_label = label

    # Header Row 3 (Column headers + bucket date headers)
    ws.set_row(3, 28)
    for col_idx, (title, _, fmt_key) in enumerate(STRUCTURED_HEADERS):
        ws.write_string(3, col_idx, title, formats[fmt_key])

    today_col_flags: List[bool] = []
    for b_idx, (b_start, b_end, _, col_label) in enumerate(buckets):
        is_today_bucket = b_start <= export_date <= b_end
        today_col_flags.append(is_today_bucket)
        hdr_fmt = formats["gantt_col_hdr_today"] if is_today_bucket else formats["gantt_col_hdr"]
        ws.write_string(3, GRID_START_COL + b_idx, col_label, hdr_fmt)

    # Empty state
    if not gantt_groups:
        ws.set_row(4, 34)
        ws.merge_range(
            4, 0, 4, last_col,
            "No tasks available to plot on the Gantt Timeline.",
            formats["empty_state"],
        )
        ws.freeze_panes(4, 2)
        return

    cur_row = 4
    data_row_counter = 0

    for group_name, rows in gantt_groups:
        # Discipline Group Row
        ws.set_row(cur_row, 21)
        ws.merge_range(cur_row, 0, cur_row, GRID_START_COL - 1, "", formats["group_row"])
        write_safe_str(ws, cur_row, 0, f"  {group_name.upper()}  ({len(rows)} items)", formats["group_row"])
        for b_idx in range(len(buckets)):
            ws.write_blank(
                cur_row,
                GRID_START_COL + b_idx,
                None,
                formats["gantt_empty_today"] if today_col_flags[b_idx] else formats["group_row"],
            )
        cur_row += 1

        for item in rows:
            level = int(item["level"])
            is_parent = level == 0
            is_alt = (not is_parent) and (data_row_counter % 2 == 1)
            data_row_counter += 1

            ws.set_row(cur_row, 22 if is_parent else 19)

            f_mono = formats["cell_mono_sm_bold"] if is_parent else (formats["cell_mono_sm_alt"] if is_alt else formats["cell_mono_sm"])
            lvl_key = min(level, 5)
            f_name = formats[f"task_name_lvl_{lvl_key}_alt"] if is_alt else formats[f"task_name_lvl_{lvl_key}"]
            f_text = formats["cell_text_bold"] if is_parent else (formats["cell_text_alt"] if is_alt else formats["cell_text"])
            f_center = formats["cell_center_bold"] if is_parent else (formats["cell_center_alt"] if is_alt else formats["cell_center"])
            f_date = formats["cell_date_bold"] if is_parent else (formats["cell_date_alt"] if is_alt else formats["cell_date"])
            f_days = formats["cell_days_bold"] if is_parent else (formats["cell_days_alt"] if is_alt else formats["cell_days"])
            f_pct = formats["cell_pct_bold"] if is_parent else (formats["cell_pct_alt"] if is_alt else formats["cell_pct"])
            f_muted = formats["cell_muted_alt"] if is_alt else formats["cell_muted"]

            display_name = item["title"]
            if level > 0:
                display_name = f"↳ {display_name}"
            if item["is_milestone"]:
                display_name = f"◆ {display_name}"

            write_safe_str(ws, cur_row, 0, item["short_id"], f_mono)
            write_safe_str(ws, cur_row, 1, display_name, f_name)
            write_safe_str(ws, cur_row, 2, item["parent_title"], f_text)
            write_safe_str(ws, cur_row, 3, item["discipline"], f_text)
            write_safe_str(ws, cur_row, 4, item["assignee"], f_text)
            write_safe_date(ws, cur_row, 5, item["start_date"], f_date, f_muted)
            write_safe_date(ws, cur_row, 6, item["end_date"], f_date, f_muted)

            if item["has_dates"]:
                ws.write_number(cur_row, 7, float(item["duration_days"]), f_days)
            else:
                ws.write_string(cur_row, 7, "—", f_muted)

            write_safe_str(ws, cur_row, 8, item["status"], get_status_format(formats, item["status"]))
            ws.write_number(cur_row, 9, float(item["progress_ratio"]), f_pct)
            write_safe_str(ws, cur_row, 10, item["predecessor_label"], f_text)
            write_safe_str(ws, cur_row, 11, item["dependency_type"], f_center)

            if item["is_milestone"]:
                ws.write_string(cur_row, 12, "Yes ◆", formats["milestone_yes"])
            else:
                ws.write_string(cur_row, 12, "No", f_center)

            # Visual Gantt Timeline Cells
            t_start: Optional[datetime.date] = item["start_date"]
            t_end: Optional[datetime.date] = item["end_date"]
            is_ms = bool(item["is_milestone"])
            bar_fmt = get_gantt_bar_format(formats, item["status"], is_milestone=is_ms)
            empty_fmt = formats["gantt_empty_alt"] if is_alt else formats["gantt_empty"]

            first_bar_written = False
            for b_idx, (b_start, b_end, _, _) in enumerate(buckets):
                col = GRID_START_COL + b_idx
                overlaps = bool(t_start and t_end and t_start <= b_end and t_end >= b_start)
                if overlaps:
                    if is_ms:
                        ws.write_string(cur_row, col, "◆", bar_fmt)
                    elif not first_bar_written:
                        # Write compact status indicator in the first visible bucket of each bar
                        pct_label = f"{round(item['progress_ratio'] * 100)}%" if item["progress_ratio"] > 0 else "▪"
                        ws.write_string(cur_row, col, pct_label if bucket_width >= 6 else "", bar_fmt)
                        first_bar_written = True
                    else:
                        ws.write_blank(cur_row, col, None, bar_fmt)
                else:
                    ws.write_blank(
                        cur_row,
                        col,
                        None,
                        formats["gantt_empty_today"] if today_col_flags[b_idx] else empty_fmt,
                    )

            cur_row += 1

    # Legend & footnote
    ws.set_row(cur_row + 1, 20)
    ws.merge_range(
        cur_row + 1, 0, cur_row + 1, min(last_col, GRID_START_COL + 10),
        "Legend:   Green = Done   |   Blue = In Progress   |   Gray = To Do   |   Purple = Custom Status   |   ◆ = Milestone (0d)   |   Cyan column = Today. "
        "Note: Displays full project schedule across all tasks and subtasks (including collapsed groups). "
        "Exact start/end dates are preserved in columns F–G regardless of visual granularity. Dependency arrows use Finish-to-Start (FS) semantics; lag/lead and critical path are not tracked by the platform.",
        formats["note"],
    )

    # Freeze headers & task identity columns
    ws.freeze_panes(4, 2)
