"""Worksheet 4: Cost (Financial summary, categories, paid/pending, allocation, expenses, and native pie charts)."""

from __future__ import annotations

import datetime
from typing import Any, Dict, List

from app.modules.pmp.services.excel_export.calculations import (
    format_category_label,
    parse_date,
    short_id,
)
from app.modules.pmp.services.excel_export.styles import (
    CATEGORY_HEX,
    DONE_BAR,
    MEDIUM_BAR,
    configure_print_setup,
    sanitize_currency_code,
    write_safe_date,
    write_safe_str,
)


def write_cost_sheet(
    workbook: Any,
    formats: Dict[str, Any],
    project: Dict[str, Any],
    cost_summary: Dict[str, Any],
    expenses: List[Dict[str, Any]],
    task_title_map: Dict[str, str],
    can_view_cost: bool,
    export_date: datetime.date,
) -> None:
    ws = workbook.add_worksheet("Cost")
    ws.set_tab_color("#F59E0B")
    configure_print_setup(ws, landscape=True, fit_width=1, fit_height=0)

    project_name = str(project.get("name") or "Project")

    # Columns A..I (9 columns)
    col_widths = [13, 30, 18, 17, 10, 14, 13, 24, 28]
    for c, w in enumerate(col_widths):
        ws.set_column(c, c, w)

    ws.set_row(0, 30)
    ws.merge_range(0, 0, 0, 8, "", formats["title"])
    write_safe_str(ws, 0, 0, f"{project_name}  —  Project Cost & Financials", formats["title"])

    ws.set_row(1, 20)
    ws.merge_range(1, 0, 1, 8, "", formats["subtitle"])

    # ------------------------------------------------------------------
    # RBAC Restriction for non-owner / non-admin members
    # ------------------------------------------------------------------
    if not can_view_cost:
        write_safe_str(
            ws,
            1,
            0,
            f"Export Date: {export_date.isoformat()}   |   Access Level: Restricted",
            formats["subtitle"],
        )
        ws.set_row(3, 52)
        ws.merge_range(
            3, 0, 4, 8,
            "Access Restricted: Financial summary, budget allocation, and expense records are available only to Workspace Owners and Admins.",
            formats["restricted_box"],
        )
        ws.freeze_panes(2, 0)
        return

    currency = sanitize_currency_code(cost_summary["currency"])
    budget = float(cost_summary["budget"])
    total_spent = float(cost_summary["total_spent"])
    remaining = float(cost_summary["remaining_budget"])
    spent_ratio = float(cost_summary["spent_ratio"])
    is_over = bool(cost_summary["is_over_budget"])
    paid_amount = float(cost_summary["paid_amount"])
    pending_amount = float(cost_summary["pending_amount"])

    budget_status = "Over Budget" if is_over else ("Within Budget" if budget > 0 else "No Budget Set")

    write_safe_str(
        ws,
        1,
        0,
        f"Export Date: {export_date.isoformat()}   |   Currency: {currency}   |   "
        f"Budget Status: {budget_status}   |   Expense Records: {len(expenses)}",
        formats["subtitle"],
    )

    # Pre-calculate Section E (Expense Records) row positions so Sections A-C can
    # reference them with live SUM / SUMIF formulas!
    categories = cost_summary["categories"]
    cat_header_row = 9
    cat_start_row = 10
    cat_total_row = cat_start_row + len(categories)

    paid_start_row = 10
    paid_total_row = paid_start_row + 2

    alloc_header_row = max(cat_total_row, paid_total_row) + 2
    alloc_end_row = alloc_header_row + 5

    chart_row = alloc_end_row + 2
    has_expenses = len(expenses) > 0
    show_charts = total_spent > 0
    exp_section_row = (chart_row + 15) if show_charts else (chart_row + 4)
    exp_header_row = exp_section_row + 1
    exp_start_row = exp_header_row + 1
    exp_last_row = (exp_start_row + len(expenses) - 1) if has_expenses else exp_start_row

    # 1-based Excel row numbers for formulas
    er1 = exp_start_row + 1
    er2 = exp_last_row + 1

    # ------------------------------------------------------------------
    # Section A: Financial Summary KPIs (Rows 3..6)
    # ------------------------------------------------------------------
    ws.set_row(2, 10)
    ws.set_row(3, 22)
    ws.merge_range(3, 0, 3, 8, "SECTION A  —  FINANCIAL SUMMARY", formats["section_header"])

    ws.set_row(4, 20)
    ws.set_row(5, 36)
    ws.set_row(6, 17)

    # Card 1: Project Budget (A..B)
    ws.merge_range(4, 0, 4, 1, "PROJECT BUDGET", formats["kpi_label_blue"])
    ws.merge_range(5, 0, 5, 1, budget, formats["kpi_value_currency"])
    ws.merge_range(6, 0, 6, 1, f"Currency: {currency}", formats["kpi_sub"])

    # Card 2: Total Spent (C..D) — includes BOTH Paid and Pending (matches ExpenseService)
    ws.merge_range(4, 2, 4, 3, "TOTAL SPENT", formats["kpi_label_red"])
    ws.merge_range(5, 2, 5, 3, "", formats["kpi_value_currency"])
    if has_expenses:
        ws.write_formula(5, 2, f"=SUM(D{er1}:D{er2})", formats["kpi_value_currency"], total_spent)
    else:
        ws.write_number(5, 2, 0.0, formats["kpi_value_currency"])
    ws.merge_range(6, 2, 6, 3, "Paid + Pending expenses", formats["kpi_sub"])

    # Card 3: Remaining Budget (E..F)
    rem_fmt = formats["kpi_value_currency_red"] if remaining < 0 else formats["kpi_value_currency_green"]
    ws.merge_range(4, 4, 4, 5, "REMAINING BUDGET", formats["kpi_label_green"] if remaining >= 0 else formats["kpi_label_red"])
    ws.merge_range(5, 4, 5, 5, "", rem_fmt)
    ws.write_formula(5, 4, "=A6-C6", rem_fmt, remaining)
    ws.merge_range(6, 4, 6, 5, budget_status, formats["kpi_sub"])

    # Card 4: Budget Used % (G..H)
    ws.merge_range(4, 6, 4, 7, "BUDGET USED", formats["kpi_label_amber"])
    ws.merge_range(5, 6, 5, 7, "", formats["kpi_value_pct_light"])
    ws.write_formula(5, 6, "=IFERROR(C6/A6,0)", formats["kpi_value_pct_light"], spent_ratio)
    ws.merge_range(6, 6, 6, 7, "Total Spent / Budget", formats["kpi_sub"])

    # Card 5: Currency (I)
    ws.write_string(4, 8, "CURRENCY", formats["kpi_label"])
    ws.write_string(5, 8, currency, formats["kpi_value_int"])
    ws.write_string(6, 8, "Project currency", formats["kpi_sub"])

    # Conditional formatting for budget overrun alerts on Remaining (E6) & Used % (G6)
    ws.conditional_format(5, 4, 5, 5, {"type": "cell", "criteria": "<", "value": 0, "format": formats["cond_bad"]})
    ws.conditional_format(5, 6, 5, 7, {"type": "cell", "criteria": ">", "value": 1.0, "format": formats["cond_bad"]})
    ws.conditional_format(5, 6, 5, 7, {"type": "cell", "criteria": "between", "minimum": 0.8, "maximum": 1.0, "format": formats["cond_warn"]})

    # ------------------------------------------------------------------
    # Section B: Spending by Category (Left: A..C, Row 8+)
    # Section C: Paid vs. Pending (Right: E..G, Row 8+)
    # ------------------------------------------------------------------
    ws.set_row(7, 12)
    ws.set_row(8, 22)
    ws.merge_range(8, 0, 8, 2, "SECTION B  —  SPENDING BY CATEGORY", formats["section_header"])
    ws.merge_range(8, 4, 8, 6, "SECTION C  —  PAID VS. PENDING", formats["section_header"])

    ws.set_row(cat_header_row, 24)
    ws.write_string(cat_header_row, 0, "Category", formats["table_header_left"])
    ws.write_string(cat_header_row, 1, "Total Amount", formats["table_header_right"])
    ws.write_string(cat_header_row, 2, "% of Total", formats["table_header_right"])

    ws.write_string(cat_header_row, 4, "Payment Status", formats["table_header_left"])
    ws.write_string(cat_header_row, 5, "Amount", formats["table_header_right"])
    ws.write_string(cat_header_row, 6, "% of Total", formats["table_header_right"])

    for i, cat in enumerate(categories):
        rr = cat_start_row + i
        ws.set_row(rr, 21)
        alt = i % 2 == 1
        f_txt = formats["cell_text_alt"] if alt else formats["cell_text"]
        f_cur = formats["cell_currency_alt"] if alt else formats["cell_currency"]
        f_pct = formats["cell_pct_alt"] if alt else formats["cell_pct"]

        write_safe_str(ws, rr, 0, cat["label"], f_txt)
        if has_expenses:
            safe_lbl = cat["label"].replace('"', '""')
            ws.write_formula(rr, 1, f'=SUMIF($C${er1}:$C${er2},"{safe_lbl}",$D${er1}:$D${er2})', f_cur, float(cat["amount"]))
        else:
            ws.write_number(rr, 1, 0.0, f_cur)

        ws.write_formula(
            rr, 2,
            f"=IFERROR(B{rr + 1}/$B${cat_total_row + 1},0)",
            f_pct,
            float(cat["pct"]),
        )

    ws.set_row(cat_total_row, 23)
    ws.write_string(cat_total_row, 0, "Total Expenses", formats["total_label"])
    ws.write_formula(
        cat_total_row, 1,
        f"=SUM(B{cat_start_row + 1}:B{cat_total_row})",
        formats["total_currency"],
        total_spent,
    )
    ws.write_formula(
        cat_total_row, 2,
        f"=IFERROR(B{cat_total_row + 1}/B{cat_total_row + 1},0)",
        formats["total_pct"],
        1.0 if total_spent > 0 else 0.0,
    )

    # Section C: Paid vs. Pending
    paid_rows = [
        ("Paid", paid_amount, float(cost_summary["paid_pct"]), f'=SUMIF($F${er1}:$F${er2},"<>Pending",$D${er1}:$D${er2})'),
        ("Pending", pending_amount, float(cost_summary["pending_pct"]), f'=SUMIF($F${er1}:$F${er2},"Pending",$D${er1}:$D${er2})'),
    ]
    for i, (label, amt, pct, formula) in enumerate(paid_rows):
        rr = paid_start_row + i
        alt = i % 2 == 1
        f_txt = formats["exp_paid"] if label == "Paid" else formats["exp_pending"]
        f_cur = formats["cell_currency_alt"] if alt else formats["cell_currency"]
        f_pct = formats["cell_pct_alt"] if alt else formats["cell_pct"]

        ws.write_string(rr, 4, label, f_txt)
        if has_expenses:
            ws.write_formula(rr, 5, formula, f_cur, float(amt))
        else:
            ws.write_number(rr, 5, 0.0, f_cur)

        ws.write_formula(
            rr, 6,
            f"=IFERROR(F{rr + 1}/$F${paid_total_row + 1},0)",
            f_pct,
            float(pct),
        )

    ws.write_string(paid_total_row, 4, "Total", formats["total_label"])
    ws.write_formula(
        paid_total_row, 5,
        f"=SUM(F{paid_start_row + 1}:F{paid_total_row})",
        formats["total_currency"],
        total_spent,
    )
    ws.write_formula(
        paid_total_row, 6,
        f"=IFERROR(F{paid_total_row + 1}/F{paid_total_row + 1},0)",
        formats["total_pct"],
        1.0 if total_spent > 0 else 0.0,
    )

    # ------------------------------------------------------------------
    # Section D: Budget Allocation
    # ------------------------------------------------------------------
    ws.set_row(alloc_header_row - 1, 10)
    ws.set_row(alloc_header_row, 22)
    ws.merge_range(alloc_header_row, 0, alloc_header_row, 3, "SECTION D  —  BUDGET ALLOCATION", formats["section_header"])

    alloc_items = [
        ("Planned Project Budget", budget, formats["cell_currency"], None),
        ("Project Currency", currency, formats["cell_center"], None),
        ("Total Spent (Paid + Pending)", total_spent, formats["cell_currency"], "=C6"),
        ("Remaining Budget", remaining, formats["cell_currency"], "=E6"),
        ("Budget Utilization", spent_ratio, formats["cell_pct"], "=G6"),
    ]
    for idx, (label, val, val_fmt, formula) in enumerate(alloc_items):
        rr = alloc_header_row + 1 + idx
        ws.set_row(rr, 21)
        ws.merge_range(rr, 0, rr, 1, label, formats["cell_text_alt"] if idx % 2 else formats["cell_text"])
        if formula:
            ws.merge_range(rr, 2, rr, 3, "", val_fmt)
            ws.write_formula(rr, 2, formula, val_fmt, val)
        elif isinstance(val, (int, float)):
            ws.merge_range(rr, 2, rr, 3, val, val_fmt)
        else:
            ws.merge_range(rr, 2, rr, 3, str(val), val_fmt)

    # ------------------------------------------------------------------
    # Native Excel Pie Charts (placed cleanly between Sections D and E)
    # ------------------------------------------------------------------
    if show_charts:
        cat_points = [{"fill": {"color": CATEGORY_HEX.get(c["key"], "#64748B")}} for c in categories]
        cat_chart = workbook.add_chart({"type": "pie"})
        cat_chart.add_series({
            "name": "Spending by Category",
            "categories": ["Cost", cat_start_row, 0, cat_total_row - 1, 0],
            "values": ["Cost", cat_start_row, 1, cat_total_row - 1, 1],
            "points": cat_points,
            "data_labels": {"percentage": True, "font": {"size": 8.5, "bold": True}},
        })
        cat_chart.set_title({"name": "Spending by Category", "name_font": {"size": 11, "bold": True}})
        cat_chart.set_legend({"position": "right"})
        cat_chart.set_size({"width": 425, "height": 270})
        ws.insert_chart(chart_row, 0, cat_chart)

        paid_chart = workbook.add_chart({"type": "pie"})
        paid_chart.add_series({
            "name": "Paid vs. Pending",
            "categories": ["Cost", paid_start_row, 4, paid_total_row - 1, 4],
            "values": ["Cost", paid_start_row, 5, paid_total_row - 1, 5],
            "points": [
                {"fill": {"color": DONE_BAR}},
                {"fill": {"color": MEDIUM_BAR}},
            ],
            "data_labels": {"percentage": True, "font": {"size": 9, "bold": True}},
        })
        paid_chart.set_title({"name": "Paid vs. Pending", "name_font": {"size": 11, "bold": True}})
        paid_chart.set_legend({"position": "right"})
        paid_chart.set_size({"width": 425, "height": 270})
        ws.insert_chart(chart_row, 4, paid_chart)
    else:
        ws.merge_range(
            chart_row, 0, chart_row + 2, 8,
            "No positive expenses logged yet — charts will populate automatically once expense records are added.",
            formats["empty_state"],
        )

    # ------------------------------------------------------------------
    # Section E: Expense Records Table
    # ------------------------------------------------------------------
    ws.set_row(exp_section_row, 22)
    ws.merge_range(exp_section_row, 0, exp_section_row, 8, f"SECTION E  —  EXPENSE RECORDS  ({len(expenses)} ITEMS)", formats["section_header"])

    exp_headers = [
        ("Expense ID", "table_header"),
        ("Expense Name / Description", "table_header_left"),
        ("Category", "table_header"),
        ("Amount", "table_header_right"),
        ("Currency", "table_header"),
        ("Payment Status", "table_header"),
        ("Expense Date", "table_header"),
        ("Related Task", "table_header_left"),
        ("Notes", "table_header_left"),
    ]
    ws.set_row(exp_header_row, 26)
    for col_idx, (title, fmt_key) in enumerate(exp_headers):
        ws.write_string(exp_header_row, col_idx, title, formats[fmt_key])

    if not has_expenses:
        ws.set_row(exp_start_row, 30)
        ws.merge_range(
            exp_start_row, 0, exp_start_row, 8,
            "No expenses have been logged for this project yet.",
            formats["empty_state"],
        )
        ws.freeze_panes(2, 0)
        return

    for idx, exp in enumerate(expenses):
        rr = exp_start_row + idx
        alt = idx % 2 == 1
        ws.set_row(rr, 21)

        f_mono = formats["cell_mono_sm_alt"] if alt else formats["cell_mono_sm"]
        f_txt = formats["cell_text_alt"] if alt else formats["cell_text"]
        f_ctr = formats["cell_center_alt"] if alt else formats["cell_center"]
        f_cur = formats["cell_currency_alt"] if alt else formats["cell_currency"]
        f_date = formats["cell_date_alt"] if alt else formats["cell_date"]
        f_muted = formats["cell_muted_alt"] if alt else formats["cell_muted"]

        raw_status = str(exp.get("status") or "paid").strip().lower()
        display_status = "Pending" if raw_status == "pending" else ("Paid" if raw_status == "paid" else raw_status.title())
        status_fmt = formats["exp_pending"] if raw_status == "pending" else formats["exp_paid"]

        task_id = str(exp.get("task_id") or "").strip()
        related_task = task_title_map.get(task_id, "") if task_id else ""

        try:
            amt = float(exp.get("amount") or 0.0)
        except (TypeError, ValueError):
            amt = 0.0

        write_safe_str(ws, rr, 0, short_id(exp.get("id")), f_mono)
        write_safe_str(ws, rr, 1, exp.get("title") or "Untitled Expense", f_txt)
        write_safe_str(ws, rr, 2, format_category_label(exp.get("category")), f_ctr)
        ws.write_number(rr, 3, amt, f_cur)
        ws.write_string(rr, 4, currency, f_ctr)
        write_safe_str(ws, rr, 5, display_status, status_fmt)
        write_safe_date(ws, rr, 6, parse_date(exp.get("expense_date")), f_date, f_muted)
        write_safe_str(ws, rr, 7, related_task, f_txt)
        write_safe_str(ws, rr, 8, exp.get("notes") or "", f_txt)

    # Total row for Section E
    exp_total_row = exp_last_row + 1
    ws.set_row(exp_total_row, 24)
    for c in range(9):
        ws.write_blank(exp_total_row, c, None, formats["total_label"])
    ws.write_string(exp_total_row, 0, "TOTAL", formats["total_label"])
    ws.write_formula(
        exp_total_row, 1,
        f'=COUNTA(A{er1}:A{er2})&" expenses"',
        formats["total_label"],
        f"{len(expenses)} expenses",
    )
    ws.write_formula(
        exp_total_row, 3,
        f"=SUM(D{er1}:D{er2})",
        formats["total_currency"],
        total_spent,
    )

    ws.autofilter(exp_header_row, 0, exp_last_row, 8)
    ws.freeze_panes(2, 0)

    # Footnote
    note_row = exp_total_row + 2
    ws.merge_range(
        note_row, 0, note_row, 8,
        "Note: Matches the application's ExpenseService and Cost view rules. Total Spent includes BOTH Paid and Pending expenses. "
        "Any expense status other than 'pending' is counted under Paid. Vendor/Supplier is not currently stored by the platform.",
        formats["note"],
    )
