"""Orchestrator for building a complete or single-sheet Project Excel workbook."""

from __future__ import annotations

import datetime
import io
from typing import Any, Dict, List, Optional, Tuple

import xlsxwriter

from app.modules.pmp.services.excel_export import ExportScope
from app.modules.pmp.services.excel_export.calculations import (
    build_gantt_groups,
    build_hierarchical_task_rows,
    compute_cost_summary,
    compute_project_metrics,
)
from app.modules.pmp.services.excel_export.data_loader import load_project_export_data
from app.modules.pmp.services.excel_export.sheets.cost_sheet import write_cost_sheet
from app.modules.pmp.services.excel_export.sheets.gantt_sheet import write_gantt_sheet
from app.modules.pmp.services.excel_export.sheets.metrics_sheet import write_metrics_sheet
from app.modules.pmp.services.excel_export.sheets.tasks_sheet import write_tasks_sheet
from app.modules.pmp.services.excel_export.styles import (
    build_export_filename,
    create_formats,
)


def build_project_workbook_bytes(
    *,
    project: Dict[str, Any],
    tasks: List[Dict[str, Any]],
    expenses: Optional[List[Dict[str, Any]]] = None,
    users_map: Optional[Dict[str, str]] = None,
    teams_map: Optional[Dict[str, str]] = None,
    can_view_cost: bool = True,
    export_date: Optional[datetime.date] = None,
    scope: ExportScope = ExportScope.ALL,
) -> Tuple[bytes, str, str]:
    """
    Pure, deterministic workbook generator.
    Returns (xlsx_bytes, unicode_filename, ascii_fallback_filename).
    """
    ref_date = export_date or datetime.date.today()
    safe_users = users_map or {}
    safe_teams = teams_map or {}
    scope = ExportScope(scope)
    if scope == ExportScope.COST and not can_view_cost:
        raise PermissionError("Cost export requires financial access.")

    currency = str(project.get("currency") or "USD").strip().upper() or "USD"
    report_label = "Report" if scope == ExportScope.ALL else scope.title()
    output = io.BytesIO()
    workbook = xlsxwriter.Workbook(
        output,
        {
            "in_memory": True,
            "strings_to_formulas": False,  # Defense in depth: never auto-convert strings to formulas
            "strings_to_urls": False,
            "nan_inf_to_errors": True,
        },
    )
    workbook.set_properties({
        "title": f"{project.get('name') or 'Project'} {report_label}",
        "author": "Bakkah Systems PMP",
        "comments": f"Generated on {ref_date.isoformat()}",
    })

    formats = create_formats(workbook, currency=currency)

    tasks_meta = None
    if scope.includes(ExportScope.TASKS):
        task_rows = build_hierarchical_task_rows(tasks, safe_users, safe_teams)
        tasks_meta = write_tasks_sheet(workbook, formats, project, task_rows, ref_date)

    if scope.includes(ExportScope.GANTT):
        gantt_groups = build_gantt_groups(tasks, safe_users, safe_teams)
        write_gantt_sheet(workbook, formats, project, gantt_groups, ref_date)

    if scope.includes(ExportScope.METRICS):
        statuses = project.get("statuses") if isinstance(project.get("statuses"), list) else None
        metrics = compute_project_metrics(tasks, project_statuses=statuses, today=ref_date)
        write_metrics_sheet(workbook, formats, project, metrics, tasks_meta, ref_date)

    if scope.includes(ExportScope.COST):
        safe_expenses = (expenses or []) if can_view_cost else []
        budget = float(project.get("budget") or 0.0) if can_view_cost else 0.0
        cost_summary = compute_cost_summary(budget, currency, safe_expenses)
        task_title_map = {str(t["id"]): str(t.get("title") or "") for t in tasks if t.get("id") is not None}
        write_cost_sheet(
            workbook, formats, project, cost_summary, safe_expenses, task_title_map,
            can_view_cost=can_view_cost, export_date=ref_date,
        )

    workbook.close()
    unicode_name, ascii_name = build_export_filename(project.get("name"), ref_date, report_label)
    return output.getvalue(), unicode_name, ascii_name


class ProjectExcelExportService:
    @staticmethod
    def export_project(
        project_id: str, user_id: str, scope: ExportScope = ExportScope.ALL
    ) -> Tuple[bytes, str, str, bool]:
        """
        Load authorized project data from Supabase and generate the Excel workbook.
        Returns (xlsx_bytes, unicode_filename, ascii_fallback_filename, cost_included).
        """
        data = load_project_export_data(project_id=project_id, user_id=user_id, scope=scope)
        xlsx_bytes, unicode_name, ascii_name = build_project_workbook_bytes(
            project=data["project"],
            tasks=data["tasks"],
            expenses=data["expenses"],
            users_map=data["users_map"],
            teams_map=data["teams_map"],
            can_view_cost=data["can_view_cost"],
            export_date=data["export_date"],
            scope=scope,
        )
        cost_included = data["can_view_cost"] and scope.includes(ExportScope.COST)
        return xlsx_bytes, unicode_name, ascii_name, cost_included
