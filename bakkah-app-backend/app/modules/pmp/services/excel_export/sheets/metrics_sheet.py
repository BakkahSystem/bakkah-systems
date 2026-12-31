"""Worksheet 3: Metrics (KPI summary, distributions, data bars, and native Excel charts)."""

from __future__ import annotations

import datetime
from typing import Any, Dict

from app.modules.pmp.services.excel_export.styles import (
    DONE_BAR,
    HIGH_BAR,
    IN_PROGRESS_BAR,
    LOW_BAR,
    MEDIUM_BAR,
    TODO_BAR,
    configure_print_setup,
    write_safe_str,
)


def write_metrics_sheet(
    workbook: Any,
    formats: Dict[str, Any],
    project: Dict[str, Any],
    metrics: Dict[str, Any],
    tasks_meta: Dict[str, int] | None,
    export_date: datetime.date,
) -> None:
    ws = workbook.add_worksheet("Metrics")
    ws.set_tab_color("#8B5CF6")
    configure_print_setup(ws, landscape=True, fit_width=1, fit_height=1)

    # Grid columns (A..H = 8 balanced columns for KPI cards, tables & charts)
    col_widths = [24, 14, 20, 4, 24, 14, 16, 18]
    for c, w in enumerate(col_widths):
        ws.set_column(c, c, w)

    project_name = str(project.get("name") or "Project")
    # A standalone Metrics sheet must never reference a missing Tasks worksheet.
    link_tasks = bool(tasks_meta and tasks_meta["row_count"] > 0)
    if link_tasks:
        r1 = tasks_meta["first_data_row_excel"]
        r2 = tasks_meta["last_data_row_excel"]
    scope_label = "Linked to Tasks" if link_tasks else "Project snapshot at export"

    # Title banner (Row 0) & Subtitle (Row 1)
    ws.set_row(0, 30)
    ws.merge_range(0, 0, 0, 7, "", formats["title"])
    write_safe_str(ws, 0, 0, f"{project_name}  —  Project Metrics & Performance", formats["title"])

    ws.set_row(1, 20)
    ws.merge_range(1, 0, 1, 7, "", formats["subtitle"])
    write_safe_str(
        ws,
        1,
        0,
        f"Export Date: {export_date.isoformat()}   |   Scope: {scope_label}",
        formats["subtitle"],
    )

    # ------------------------------------------------------------------
    # Section A: Core Task KPIs (Rows 3..6)
    # ------------------------------------------------------------------
    ws.set_row(2, 10)
    ws.set_row(3, 22)
    ws.merge_range(3, 0, 3, 7, "KEY PERFORMANCE INDICATORS  (MAIN TASKS)", formats["section_header"])

    ws.set_row(4, 20)
    ws.set_row(5, 36)
    ws.set_row(6, 17)

    # Card 1: Total Tasks (A..B)
    ws.merge_range(4, 0, 4, 1, "TOTAL TASKS", formats["kpi_label"])
    if link_tasks:
        ws.merge_range(5, 0, 5, 1, "", formats["kpi_value_int"])
        ws.write_formula(5, 0, f"=COUNTIF(Tasks!$E${r1}:$E${r2},0)", formats["kpi_value_int"], metrics["total_tasks"])
    else:
        ws.merge_range(5, 0, 5, 1, metrics["total_tasks"], formats["kpi_value_int"])
    ws.merge_range(6, 0, 6, 1, "Main tasks (Level 0)", formats["kpi_sub"])

    # Card 2: Completed Tasks (C..C merged to C? Use A-B, C-D? Let's make 4 clean pairs with adjusted widths)
    ws.write_string(4, 2, "COMPLETED", formats["kpi_label_green"])
    if link_tasks:
        ws.write_formula(5, 2, f'=COUNTIFS(Tasks!$E${r1}:$E${r2},0,Tasks!$H${r1}:$H${r2},"Done")', formats["kpi_value_int"], metrics["completed_tasks"])
    else:
        ws.write_number(5, 2, metrics["completed_tasks"], formats["kpi_value_int"])
    ws.write_string(6, 2, "Status = Done", formats["kpi_sub"])

    # Card 3: Total Duration (E..F)
    tot_dur = float(metrics["total_duration_days"])
    dur_fmt = formats["kpi_value_days"] if tot_dur == int(tot_dur) else formats["kpi_value_days_dec"]
    done_dur = float(metrics["completed_duration_days"])
    done_dur_label = f"{int(done_dur)}d" if done_dur == int(done_dur) else f"{done_dur:.1f}d"
    ws.merge_range(4, 4, 4, 5, "TOTAL DURATION", formats["kpi_label_blue"])
    ws.merge_range(5, 4, 5, 5, tot_dur, dur_fmt)
    ws.merge_range(6, 4, 6, 5, f"{done_dur_label} in Done tasks", formats["kpi_sub"])

    # Card 4: Completion Rate (G..H)
    ws.merge_range(4, 6, 4, 7, "COMPLETION RATE", formats["kpi_label_blue"])
    ws.merge_range(5, 6, 5, 7, "", formats["kpi_value_pct"])
    ws.write_formula(
        5, 6,
        "=IFERROR(C6/A6,0)",
        formats["kpi_value_pct"],
        metrics["completion_rate"],
    )
    ws.merge_range(6, 6, 6, 7, "Completed / Total Tasks", formats["kpi_sub"])

    # ------------------------------------------------------------------
    # Section B: Subtasks Summary & Schedule Risks (Rows 8..11)
    # ------------------------------------------------------------------
    ws.set_row(7, 10)
    ws.set_row(8, 22)
    ws.merge_range(8, 0, 8, 2, "SUBTASKS SUMMARY", formats["section_header"])
    ws.merge_range(8, 4, 8, 7, "SCHEDULE & TIME RISKS", formats["section_header"])

    ws.set_row(9, 20)
    ws.set_row(10, 34)
    ws.set_row(11, 17)

    # Subtask KPIs (A, B, C)
    ws.write_string(9, 0, "TOTAL SUBTASKS", formats["kpi_label"])
    if link_tasks:
        ws.write_formula(10, 0, f'=COUNTIF(Tasks!$E${r1}:$E${r2},">0")', formats["kpi_value_int"], metrics["total_subtasks"])
    else:
        ws.write_number(10, 0, metrics["total_subtasks"], formats["kpi_value_int"])
    ws.write_string(11, 0, "All nested levels", formats["kpi_sub"])

    ws.write_string(9, 1, "SUBTASKS DONE", formats["kpi_label_green"])
    if link_tasks:
        ws.write_formula(10, 1, f'=COUNTIFS(Tasks!$E${r1}:$E${r2},">0",Tasks!$H${r1}:$H${r2},"Done")', formats["kpi_value_int"], metrics["completed_subtasks"])
    else:
        ws.write_number(10, 1, metrics["completed_subtasks"], formats["kpi_value_int"])
    ws.write_string(11, 1, "Status = Done", formats["kpi_sub"])

    ws.write_string(9, 2, "SUBTASKS PROGRESS", formats["kpi_label_blue"])
    ws.write_formula(10, 2, "=IFERROR(B11/A11,0)", formats["kpi_value_pct_light"], metrics["subtask_completion_rate"])
    ws.write_string(11, 2, "Done / Total Subtasks", formats["kpi_sub"])

    # Schedule Risks (E..F Overdue, G..H Upcoming)
    ws.merge_range(9, 4, 9, 5, "OVERDUE TASKS", formats["kpi_label_red"])
    ws.merge_range(10, 4, 10, 5, int(metrics["overdue_tasks"]), formats["kpi_value_int"])
    ws.merge_range(11, 4, 11, 5, "Past due & not Done", formats["kpi_sub"])

    ws.merge_range(9, 6, 9, 7, "UPCOMING DEADLINES", formats["kpi_label_amber"])
    ws.merge_range(10, 6, 10, 7, int(metrics["upcoming_deadlines"]), formats["kpi_value_int"])
    ws.merge_range(11, 6, 11, 7, "Due within next 7 days", formats["kpi_sub"])

    # ------------------------------------------------------------------
    # Section C: Status Distribution Table (Left: Cols A..C, Row 13+)
    # Section D: Priority Risks Table (Right: Cols E..G, Row 13+)
    # ------------------------------------------------------------------
    ws.set_row(12, 12)
    ws.set_row(13, 22)
    ws.merge_range(13, 0, 13, 2, "STATUS DISTRIBUTION", formats["section_header"])
    ws.merge_range(13, 4, 13, 6, "PRIORITY RISKS", formats["section_header"])

    ws.set_row(14, 24)
    ws.write_string(14, 0, "Status", formats["table_header_left"])
    ws.write_string(14, 1, "Count", formats["table_header_right"])
    ws.write_string(14, 2, "% of Tasks", formats["table_header_right"])

    ws.write_string(14, 4, "Priority Category", formats["table_header_left"])
    ws.write_string(14, 5, "Count", formats["table_header_right"])
    ws.write_string(14, 6, "% of Tasks", formats["table_header_right"])

    status_dist = metrics["status_distribution"]
    status_start_row = 15
    status_total_row = status_start_row + len(status_dist)

    for i, item in enumerate(status_dist):
        rr = status_start_row + i
        ws.set_row(rr, 22)
        alt = i % 2 == 1
        f_txt = formats["cell_text_alt"] if alt else formats["cell_text"]
        f_int = formats["cell_int_alt"] if alt else formats["cell_int"]
        f_pct = formats["cell_pct_alt"] if alt else formats["cell_pct"]

        write_safe_str(ws, rr, 0, item["label"], f_txt)
        if link_tasks:
            # Handle empty/null status falling under "To Do" just like MetricsView.tsx
            if item["label"] == "To Do":
                formula = (
                    f'=COUNTIFS(Tasks!$E${r1}:$E${r2},0,Tasks!$H${r1}:$H${r2},"To Do")'
                    f'+COUNTIFS(Tasks!$E${r1}:$E${r2},0,Tasks!$H${r1}:$H${r2},"")'
                )
            else:
                safe_label = item["label"].replace('"', '""')
                formula = f'=COUNTIFS(Tasks!$E${r1}:$E${r2},0,Tasks!$H${r1}:$H${r2},"{safe_label}")'
            ws.write_formula(rr, 1, formula, f_int, int(item["count"]))
        else:
            ws.write_number(rr, 1, int(item["count"]), f_int)

        excel_rr = rr + 1
        excel_tot = status_total_row + 1
        ws.write_formula(rr, 2, f"=IFERROR(B{excel_rr}/$B${excel_tot},0)", f_pct, float(item["pct"]))

    # Status Total row
    ws.set_row(status_total_row, 23)
    ws.write_string(status_total_row, 0, "Total", formats["total_label"])
    ws.write_formula(
        status_total_row, 1,
        f"=SUM(B{status_start_row + 1}:B{status_total_row})",
        formats["total_int"],
        int(metrics["total_tasks"]),
    )
    ws.write_formula(
        status_total_row, 2,
        f"=IFERROR(B{status_total_row + 1}/B{status_total_row + 1},0)",
        formats["total_pct"],
        1.0 if metrics["total_tasks"] > 0 else 0.0,
    )

    # Data bars on Status counts
    if status_dist:
        ws.conditional_format(
            status_start_row, 1, status_total_row - 1, 1,
            {"type": "data_bar", "bar_color": IN_PROGRESS_BAR, "min_type": "num", "min_value": 0},
        )

    # Priority Risks table
    priority_dist = metrics["priority_distribution"]
    prio_start_row = 15
    prio_total_row = prio_start_row + len(priority_dist)

    for i, item in enumerate(priority_dist):
        rr = prio_start_row + i
        alt = i % 2 == 1
        f_txt = formats["cell_text_alt"] if alt else formats["cell_text"]
        f_int = formats["cell_int_alt"] if alt else formats["cell_int"]
        f_pct = formats["cell_pct_alt"] if alt else formats["cell_pct"]

        write_safe_str(ws, rr, 4, item["label"], f_txt)
        if link_tasks:
            key = item["match_key"]
            if key == "Low":
                formula = (
                    f'=COUNTIFS(Tasks!$E${r1}:$E${r2},0,Tasks!$I${r1}:$I${r2},"Low")'
                    f'+COUNTIFS(Tasks!$E${r1}:$E${r2},0,Tasks!$I${r1}:$I${r2},"")'
                )
            else:
                formula = f'=COUNTIFS(Tasks!$E${r1}:$E${r2},0,Tasks!$I${r1}:$I${r2},"{key}")'
            ws.write_formula(rr, 5, formula, f_int, int(item["count"]))
        else:
            ws.write_number(rr, 5, int(item["count"]), f_int)

        excel_rr = rr + 1
        excel_tot = prio_total_row + 1
        ws.write_formula(rr, 6, f"=IFERROR(F{excel_rr}/$F${excel_tot},0)", f_pct, float(item["pct"]))

    ws.set_row(prio_total_row, 23)
    ws.write_string(prio_total_row, 4, "Total", formats["total_label"])
    ws.write_formula(
        prio_total_row, 5,
        f"=SUM(F{prio_start_row + 1}:F{prio_total_row})",
        formats["total_int"],
        int(metrics["total_tasks"]),
    )
    ws.write_formula(
        prio_total_row, 6,
        f"=IFERROR(F{prio_total_row + 1}/F{prio_total_row + 1},0)",
        formats["total_pct"],
        1.0 if metrics["total_tasks"] > 0 else 0.0,
    )

    # Data bars on Priority counts
    if priority_dist:
        ws.conditional_format(
            prio_start_row, 5, prio_total_row - 1, 5,
            {"type": "data_bar", "bar_color": HIGH_BAR, "min_type": "num", "min_value": 0},
        )

    # ------------------------------------------------------------------
    # Native Excel Charts (placed below the tables cleanly)
    # ------------------------------------------------------------------
    chart_row = max(status_total_row, prio_total_row) + 2

    # Chart 1: Status Distribution (Column chart)
    status_points = []
    for item in status_dist:
        lbl = item["label"].lower()
        if lbl == "done":
            color = DONE_BAR
        elif lbl in {"in progress", "in_progress"}:
            color = IN_PROGRESS_BAR
        elif lbl in {"to do", "todo"}:
            color = TODO_BAR
        else:
            color = "#8B5CF6"
        status_points.append({"fill": {"color": color}})

    status_chart = workbook.add_chart({"type": "column"})
    status_chart.add_series({
        "name": "Tasks",
        "categories": ["Metrics", status_start_row, 0, status_total_row - 1, 0],
        "values": ["Metrics", status_start_row, 1, status_total_row - 1, 1],
        "points": status_points,
        "data_labels": {"value": True, "font": {"bold": True, "size": 9}},
    })
    status_chart.set_title({"name": "Status Distribution", "name_font": {"size": 11, "bold": True}})
    status_chart.set_legend({"none": True})
    status_chart.set_y_axis({"major_unit": 1 if metrics["total_tasks"] <= 15 else None, "min": 0})
    status_chart.set_size({"width": 380, "height": 270})
    ws.insert_chart(chart_row, 0, status_chart)

    # Chart 2: Priority Risks (Column chart)
    prio_chart = workbook.add_chart({"type": "column"})
    prio_chart.add_series({
        "name": "Tasks",
        "categories": ["Metrics", prio_start_row, 4, prio_total_row - 1, 4],
        "values": ["Metrics", prio_start_row, 5, prio_total_row - 1, 5],
        "points": [
            {"fill": {"color": HIGH_BAR}},
            {"fill": {"color": MEDIUM_BAR}},
            {"fill": {"color": LOW_BAR}},
        ],
        "data_labels": {"value": True, "font": {"bold": True, "size": 9}},
    })
    prio_chart.set_title({"name": "Priority Risks", "name_font": {"size": 11, "bold": True}})
    prio_chart.set_legend({"none": True})
    prio_chart.set_y_axis({"major_unit": 1 if metrics["total_tasks"] <= 15 else None, "min": 0})
    prio_chart.set_size({"width": 440, "height": 270})
    ws.insert_chart(chart_row, 4, prio_chart)

    # Methodology footnote
    note_row = chart_row + 15
    ws.merge_range(
        note_row, 0, note_row, 7,
        "Calculation Notes: Matches the application's Metrics view exactly. Counts and status/priority distributions reflect main tasks (Level 0). "
        "Total Duration sums subtask durations when subtasks exist with positive duration, otherwise uses the main task's own duration. "
        "Completed Task Duration sums the own duration of main tasks marked 'Done'. Subtasks Progress reflects all nested subtasks.",
        formats["note"],
    )
    ws.freeze_panes(2, 0)
