"""Comprehensive tests for the Project Excel Export feature."""

from __future__ import annotations

import datetime
import io
import zipfile
import xml.etree.ElementTree as ET
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import pytest

from app.modules.pmp.services.excel_export.calculations import (
    build_gantt_groups,
    build_hierarchical_task_rows,
    compute_cost_summary,
    compute_project_metrics,
    get_table_duration_days,
    resolve_task_days,
)
from app.modules.pmp.services.excel_export.data_loader import load_project_export_data
from app.modules.pmp.services.excel_export.export_service import build_project_workbook_bytes
from app.modules.pmp.services.excel_export.sheets.gantt_sheet import _build_timeline_buckets
from app.modules.pmp.services.excel_export.styles import (
    build_content_disposition,
    build_export_filename,
)

# XML namespaces for OOXML inspection (independent of xlsxwriter)
NS_MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
NS_REL = "http://schemas.openxmlformats.org/package/2006/relationships"
NS_DOC_REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"


def _parse_xlsx(xlsx_bytes: bytes) -> dict:
    """
    Independently parse an .xlsx ZIP archive into sheets, cells, formulas,
    shared strings, charts, and autofilters using only the Python stdlib.
    """
    zf = zipfile.ZipFile(io.BytesIO(xlsx_bytes), "r")
    names = zf.namelist()

    # Validate ZIP integrity
    assert zf.testzip() is None, "XLSX zip archive is corrupted"

    # Shared strings
    shared_strings: list[str] = []
    if "xl/sharedStrings.xml" in names:
        ss_root = ET.fromstring(zf.read("xl/sharedStrings.xml"))
        for si in ss_root.findall(f"{{{NS_MAIN}}}si"):
            texts = [t.text or "" for t in si.iter(f"{{{NS_MAIN}}}t")]
            shared_strings.append("".join(texts))

    # Workbook sheet names -> target xml paths
    wb_root = ET.fromstring(zf.read("xl/workbook.xml"))
    rels_root = ET.fromstring(zf.read("xl/_rels/workbook.xml.rels"))
    rid_to_target = {
        rel.attrib["Id"]: rel.attrib["Target"]
        for rel in rels_root.findall(f"{{{NS_REL}}}Relationship")
    }

    sheet_order: list[str] = []
    sheets: dict[str, dict] = {}

    for sheet_el in wb_root.findall(f".//{{{NS_MAIN}}}sheet"):
        name = sheet_el.attrib["name"]
        rid = sheet_el.attrib[f"{{{NS_DOC_REL}}}id"]
        target = rid_to_target[rid].lstrip("/")
        if not target.startswith("xl/"):
            target = f"xl/{target}"
        sheet_order.append(name)

        ws_root = ET.fromstring(zf.read(target))
        cells: dict[str, dict] = {}
        formulas: dict[str, str] = {}
        for c_el in ws_root.findall(f".//{{{NS_MAIN}}}c"):
            ref = c_el.attrib["r"]
            c_type = c_el.attrib.get("t", "n")
            f_el = c_el.find(f"{{{NS_MAIN}}}f")
            v_el = c_el.find(f"{{{NS_MAIN}}}v")
            is_el = c_el.find(f"{{{NS_MAIN}}}is")

            val = None
            if c_type == "s" and v_el is not None and v_el.text is not None:
                val = shared_strings[int(v_el.text)]
            elif c_type == "inlineStr" and is_el is not None:
                val = "".join(t.text or "" for t in is_el.iter(f"{{{NS_MAIN}}}t"))
            elif c_type == "str" and v_el is not None:
                val = v_el.text
            elif v_el is not None and v_el.text is not None:
                try:
                    val = float(v_el.text)
                except ValueError:
                    val = v_el.text

            cells[ref] = {"type": c_type, "value": val, "formula": f_el.text if f_el is not None else None}
            if f_el is not None and f_el.text:
                formulas[ref] = f_el.text

        has_autofilter = ws_root.find(f"{{{NS_MAIN}}}autoFilter") is not None
        has_freeze = any(
            pane.attrib.get("state") == "frozen"
            for pane in ws_root.findall(f".//{{{NS_MAIN}}}pane")
        )
        sheets[name] = {
            "cells": cells,
            "formulas": formulas,
            "has_autofilter": has_autofilter,
            "has_freeze": has_freeze,
            "all_text": "\n".join(str(c["value"]) for c in cells.values() if c["value"] is not None),
            "raw_xml": zf.read(target).decode("utf-8"),
        }

    chart_files = sorted(n for n in names if n.startswith("xl/charts/chart") and n.endswith(".xml"))
    return {
        "sheet_order": sheet_order,
        "sheets": sheets,
        "chart_files": chart_files,
        "all_files": names,
    }


def _build_reference_screenshot_fixture():
    """
    Construct a synthetic dataset whose calculated totals match the reference
    screenshots (14 main tasks, 2 Done, 12 To Do, 4 High, 10 Medium,
    68 subtasks, 8 Done, 236d total duration, 61d done duration,
    50,000 USD budget, 10,500 spent [5,500 tools paid + 5,000 subcontract pending]).
    """
    ref_today = datetime.date(2026, 12, 31)
    project = {
        "id": "proj-eng-001",
        "name": "Engineering & Consultancy",
        "space_id": "space-001",
        "status": "In Progress",
        "statuses": ["To Do", "In Progress", "Done"],
        "start_date": "2026-11-01",
        "due_date": "2027-02-28",
        "budget": 50000.0,
        "currency": "USD",
    }

    users_map = {
        "u-ha": "Hana Ahmed",
        "u-sa": "Sami Ali",
        "u-de": "Dina Emad",
    }
    teams_map = {
        "team-eng": "Engineering Discipline",
    }

    tasks = []
    base_ts = datetime.datetime(2026, 12, 1, 9, 0, tzinfo=datetime.timezone.utc)

    # 2 Done main tasks whose own durations sum to 61d (30d + 31d)
    # 12 To Do main tasks
    # Priorities: 4 High, 10 Medium, 0 Low
    # Total duration across subtasks sums to 236d across 68 subtasks (8 Done)
    sub_counts = [5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 4, 4]  # sum = 68
    done_sub_counts = [5, 3] + [0] * 12  # sum = 8

    # Allocate subtask durations summing to 236d
    main_sub_day_totals = [30, 31] + [15] * 11 + [10]  # 61 + 165 + 10 = 236

    for i in range(14):
        is_done = i < 2
        tid = f"task-{i + 1:02d}"
        own_dur = 30 if i == 0 else (31 if i == 1 else 15)
        start_d = datetime.date(2026, 12, 1) + datetime.timedelta(days=i * 3)
        end_d = start_d + datetime.timedelta(days=own_dur - 1)
        priority = "High" if i < 4 else "Medium"

        tasks.append({
            "id": tid,
            "title": f"Phase {i + 1}",
            "project_id": project["id"],
            "parent_task_id": None,
            "team_id": "team-eng" if i < 2 else None,
            "assignee_id": "u-ha" if i == 2 else None,
            "status": "Done" if is_done else "To Do",
            "priority": priority,
            "start_date": start_d.isoformat(),
            "due_date": end_d.isoformat(),
            "progress": 100 if is_done else 0,
            "is_milestone": False,
            "created_at": (base_ts + datetime.timedelta(hours=i)).isoformat(),
        })

        n_subs = sub_counts[i]
        target_sum = main_sub_day_totals[i]
        base_sub_dur = target_sum // n_subs
        remainder = target_sum - base_sub_dur * n_subs

        prev_sub_id = None
        cursor = start_d
        for j in range(n_subs):
            dur = base_sub_dur + (1 if j < remainder else 0)
            s_id = f"{tid}-sub-{j + 1:02d}"
            s_start = cursor
            s_end = s_start + datetime.timedelta(days=max(dur, 1) - 1)
            cursor = s_end + datetime.timedelta(days=1)

            tasks.append({
                "id": s_id,
                "title": f"Phase {i + 1} - Subtask {j + 1}",
                "project_id": project["id"],
                "parent_task_id": tid,
                "assignee_id": ["u-ha", "u-sa", "u-de"][j % 3],
                "status": "Done" if j < done_sub_counts[i] else "To Do",
                "priority": "High" if j == 0 else "Medium",
                "start_date": s_start.isoformat(),
                "due_date": s_end.isoformat(),
                "progress": 100 if j < done_sub_counts[i] else 0,
                "depends_on_task_id": prev_sub_id,
                "is_milestone": False,
                "created_at": (base_ts + datetime.timedelta(hours=i, minutes=j + 1)).isoformat(),
            })
            prev_sub_id = s_id

    expenses = [
        {
            "id": "exp-001",
            "project_id": project["id"],
            "title": "CAD & BIM Software Licenses",
            "amount": 5500.0,
            "category": "tools",
            "status": "paid",
            "expense_date": "2026-12-10",
            "task_id": "task-01",
            "notes": "Annual engineering suite",
        },
        {
            "id": "exp-002",
            "project_id": project["id"],
            "title": "Soil Investigation Subcontract",
            "amount": 5000.0,
            "category": "subcontract",
            "status": "pending",
            "expense_date": "2026-12-20",
            "task_id": "task-02",
            "notes": "Pending final sign-off",
        },
    ]

    return project, tasks, expenses, users_map, teams_map, ref_today


def test_workbook_structure_and_reference_screenshot_parity():
    project, tasks, expenses, users_map, teams_map, ref_today = _build_reference_screenshot_fixture()

    xlsx_bytes, unicode_name, ascii_name = build_project_workbook_bytes(
        project=project,
        tasks=tasks,
        expenses=expenses,
        users_map=users_map,
        teams_map=teams_map,
        can_view_cost=True,
        export_date=ref_today,
    )

    assert xlsx_bytes[:2] == b"PK"
    assert unicode_name == "Engineering_&_Consultancy_Report_2026-12-31.xlsx"
    assert ascii_name.endswith("_Report_2026-12-31.xlsx")

    parsed = _parse_xlsx(xlsx_bytes)

    # Exactly 4 worksheets in required order
    assert parsed["sheet_order"] == ["Tasks", "Gantt Timeline", "Metrics", "Cost"]

    # Native Excel charts generated (2 on Metrics + 2 on Cost = 4)
    assert len(parsed["chart_files"]) == 4

    # Sheet 1: Tasks (14 main + 68 subtasks = 82 data rows)
    tasks_sheet = parsed["sheets"]["Tasks"]
    assert tasks_sheet["has_autofilter"] is True
    assert tasks_sheet["has_freeze"] is True
    assert tasks_sheet["cells"]["A5"]["value"] == "task-01"
    assert tasks_sheet["cells"]["B5"]["value"] == "Phase 1"
    assert tasks_sheet["cells"]["B6"]["value"] == "↳ Phase 1 - Subtask 1"
    assert tasks_sheet["cells"]["G6"]["value"] == "Hana Ahmed"
    # Verify total row formula exists (row 4 header + 82 data rows = row 87 total)
    assert "SUMIF(" in tasks_sheet["formulas"]["M87"]

    # Sheet 2: Gantt Timeline
    gantt_sheet = parsed["sheets"]["Gantt Timeline"]
    assert gantt_sheet["has_freeze"] is True
    assert "Phase 1 - Subtask 1" in gantt_sheet["all_text"]
    assert "FS (Finish-to-Start)" in gantt_sheet["all_text"]

    # Sheet 3: Metrics (exact match to screenshot figures)
    metrics_sheet = parsed["sheets"]["Metrics"]
    mc = metrics_sheet["cells"]
    assert mc["A6"]["value"] == 14       # Total Tasks
    assert mc["C6"]["value"] == 2        # Completed Tasks
    assert mc["E6"]["value"] == 236      # Total Duration (days)
    assert mc["G7"]["value"] == "61.0d in Done tasks" or "61" in str(mc["E7"]["value"])
    assert abs(mc["G6"]["value"] - (2 / 14)) < 1e-6  # Completion Rate ~14%
    assert mc["A11"]["value"] == 68      # Total Subtasks
    assert mc["B11"]["value"] == 8       # Completed Subtasks
    assert abs(mc["C11"]["value"] - (8 / 68)) < 1e-6  # Subtasks Progress ~12%
    # Status Distribution
    assert mc["B16"]["value"] == 2       # Done
    assert mc["B17"]["value"] == 0       # In Progress
    assert mc["B18"]["value"] == 12      # To Do
    # Priority Risks
    assert mc["F16"]["value"] == 4       # High
    assert mc["F17"]["value"] == 10      # Medium
    assert mc["F18"]["value"] == 0       # Low
    # Live Excel formulas used
    assert "COUNTIF(" in metrics_sheet["formulas"]["A6"]
    assert "IFERROR(" in metrics_sheet["formulas"]["G6"]

    # Sheet 4: Cost (exact match to screenshot figures)
    cost_sheet = parsed["sheets"]["Cost"]
    cc = cost_sheet["cells"]
    assert cc["A6"]["value"] == 50000.0  # Project Budget
    assert cc["C6"]["value"] == 10500.0  # Total Spent (paid + pending)
    assert cc["E6"]["value"] == 39500.0  # Remaining Budget
    assert abs(cc["G6"]["value"] - 0.21) < 1e-6  # Budget Used 21%
    assert cc["I6"]["value"] == "USD"
    # Spending by Category (including zero-expense defaults!)
    assert cc["A11"]["value"] == "General"
    assert cc["B11"]["value"] == 0.0
    assert cc["A12"]["value"] == "Labor / Team"
    assert cc["B12"]["value"] == 0.0
    assert cc["A13"]["value"] == "Tools / Software"
    assert cc["B13"]["value"] == 5500.0
    assert cc["A14"]["value"] == "Materials"
    assert cc["B14"]["value"] == 0.0
    assert cc["A15"]["value"] == "Subcontract"
    assert cc["B15"]["value"] == 5000.0
    # Paid vs. Pending
    assert cc["F11"]["value"] == 5500.0
    assert cc["F12"]["value"] == 5000.0
    # Live Excel formulas
    assert "SUM(" in cost_sheet["formulas"]["C6"]
    assert "SUMIF(" in cost_sheet["formulas"]["B13"]
    assert "IFERROR(" in cost_sheet["formulas"]["G6"]
    assert cost_sheet["has_autofilter"] is True


def test_full_ids_and_dependencies_survive_shared_prefixes():
    project, tasks, expenses, users, teams, today = _build_reference_screenshot_fixture()
    ids = ["commonID-00000001", "commonID-00000002"]
    tasks = tasks[:2]
    tasks[0].update(id=ids[0], title="Repeated title")
    tasks[1].update(id=ids[1], title="Repeated title", parent_task_id=ids[0], depends_on_task_id=ids[0])
    for expense, uid in zip(expenses, ids):
        expense["id"] = uid

    content, _, _ = build_project_workbook_bytes(
        project=project, tasks=tasks, expenses=expenses, users_map=users,
        teams_map=teams, export_date=today,
    )
    sheets = _parse_xlsx(content)["sheets"]
    for sheet, dependency_col in [("Tasks", "P"), ("Gantt Timeline", "K")]:
        cells = sheets[sheet]["cells"]
        exported = {cell["value"]: ref[1:] for ref, cell in cells.items() if ref.startswith("A")}
        assert all(uid in exported for uid in ids)
        assert cells[dependency_col + exported[ids[1]]]["value"] == f"Repeated title ({ids[0]})"

    cost = sheets["Cost"]["cells"]
    assert {cell["value"] for ref, cell in cost.items() if ref.startswith("A")} >= set(ids)


def test_empty_project_produces_valid_workbook_no_div_zero():
    project = {"id": "p-empty", "name": "Empty Project", "budget": 0, "currency": "USD"}
    xlsx_bytes, _, _ = build_project_workbook_bytes(
        project=project,
        tasks=[],
        expenses=[],
        can_view_cost=True,
        export_date=datetime.date(2026, 12, 31),
    )
    parsed = _parse_xlsx(xlsx_bytes)
    assert parsed["sheet_order"] == ["Tasks", "Gantt Timeline", "Metrics", "Cost"]

    # No Excel error literals anywhere
    for sname, sdata in parsed["sheets"].items():
        for err in ("#DIV/0!", "#REF!", "#VALUE!", "#NAME?", "#N/A"):
            assert err not in sdata["raw_xml"], f"Found {err} in sheet {sname}"

    assert "No tasks have been created" in parsed["sheets"]["Tasks"]["all_text"]
    assert "No tasks available" in parsed["sheets"]["Gantt Timeline"]["all_text"]
    assert "No expenses have been logged" in parsed["sheets"]["Cost"]["all_text"]
    assert parsed["sheets"]["Metrics"]["cells"]["A6"]["value"] == 0
    assert parsed["sheets"]["Metrics"]["cells"]["G6"]["value"] == 0
    assert parsed["sheets"]["Cost"]["cells"]["G6"]["value"] == 0


def test_formula_injection_is_neutralized():
    evil_project = {
        "id": "p-sec",
        "name": "=CMD|' /C calc'!A0",
        "budget": 1000,
        "currency": "SAR",
    }
    evil_tasks = [
        {
            "id": "t-1",
            "title": "=SUM(1,2)",
            "parent_task_id": None,
            "status": "To Do",
            "priority": "High",
            "assignee_id": "u-evil",
            "start_date": "2026-12-01",
            "due_date": "2026-12-05",
            "created_at": "2026-12-01T00:00:00Z",
        },
        {
            "id": "t-2",
            "title": "+10+20",
            "parent_task_id": "t-1",
            "status": "Done",
            "priority": "Low",
            "is_milestone": True,
            "due_date": "2026-12-05",
            "created_at": "2026-12-02T00:00:00Z",
        },
    ]
    evil_expenses = [
        {
            "id": "e-1",
            "title": "@HYPERLINK(\"http://evil.example\")",
            "amount": 250,
            "category": "general",
            "status": "paid",
            "expense_date": "2026-12-03",
            "notes": "-2+3+cmd|' /C calc'!A0",
        }
    ]

    xlsx_bytes, _, _ = build_project_workbook_bytes(
        project=evil_project,
        tasks=evil_tasks,
        expenses=evil_expenses,
        users_map={"u-evil": "=1+1"},
        can_view_cost=True,
    )
    parsed = _parse_xlsx(xlsx_bytes)

    # Every untrusted text cell MUST be a string cell (t="s"), NEVER a formula!
    tc = parsed["sheets"]["Tasks"]["cells"]
    assert tc["B5"]["type"] == "s" and tc["B5"]["formula"] is None
    assert tc["B5"]["value"] == "=SUM(1,2)"
    assert tc["G5"]["type"] == "s" and tc["G5"]["formula"] is None
    assert tc["G5"]["value"] == "=1+1"
    assert tc["B6"]["type"] == "s" and tc["B6"]["formula"] is None
    assert tc["B6"]["value"] == "◆ ↳ +10+20"

    # Untrusted expense title & notes MUST be literal strings
    cost_xml = parsed["sheets"]["Cost"]["raw_xml"]
    for f_expr in parsed["sheets"]["Cost"]["formulas"].values():
        assert "HYPERLINK" not in f_expr.upper()
        assert "CMD" not in f_expr.upper()
    assert parsed["sheets"]["Cost"]["cells"]["A1"]["formula"] is None
    assert "No" not in str(parsed["sheets"]["Tasks"]["cells"]["O6"]["value"])  # Milestone = Yes ◆
    assert cost_xml


def test_cost_sheet_restricted_for_non_privileged_member():
    project, tasks, expenses, users_map, teams_map, ref_today = _build_reference_screenshot_fixture()
    xlsx_bytes, _, _ = build_project_workbook_bytes(
        project=project,
        tasks=tasks,
        expenses=expenses,
        users_map=users_map,
        teams_map=teams_map,
        can_view_cost=False,
        export_date=ref_today,
    )
    parsed = _parse_xlsx(xlsx_bytes)
    assert parsed["sheet_order"] == ["Tasks", "Gantt Timeline", "Metrics", "Cost"]

    cost_sheet = parsed["sheets"]["Cost"]
    assert "Access Restricted" in cost_sheet["all_text"]
    # Ensure ZERO financial numbers leaked into Cost sheet
    assert "50000" not in cost_sheet["all_text"]
    assert "10500" not in cost_sheet["all_text"]
    assert "5500" not in cost_sheet["all_text"]
    assert "CAD & BIM" not in cost_sheet["all_text"]
    # Only 2 charts (Metrics), zero Cost charts
    assert len(parsed["chart_files"]) == 2


def test_data_loader_rbac_skips_expenses_for_member_and_rejects_unauthorized():
    import sys

    queried_tables: list[str] = []

    def fake_table(name: str):
        queried_tables.append(name)
        m = MagicMock()
        m.select.return_value = m
        m.eq.return_value = m
        m.in_.return_value = m
        m.order.return_value = m
        m.range.return_value = m
        m.execute.return_value = SimpleNamespace(data=[])
        return m

    fake_sb = MagicMock()
    fake_sb.table.side_effect = fake_table
    fake_project = {"id": "p1", "name": "Demo", "space_id": "s1", "budget": 99999, "currency": "USD"}

    fake_db_mod = SimpleNamespace(supabase=fake_sb)

    class Fake403(Exception):
        status_code = 403

    # 1. Member: expenses table MUST NOT be queried
    with patch.dict(sys.modules, {"app.core.database": fake_db_mod}), patch(
        "app.modules.pmp.services.excel_export.data_loader.resolve_export_project_role",
        return_value=(fake_project, "member"),
    ):
        result = load_project_export_data("p1", "member-uid")
        assert result["can_view_cost"] is False
        assert result["expenses"] == []
        assert "project_expenses" not in queried_tables

    # 2. Owner: expenses table IS queried
    queried_tables.clear()
    with patch.dict(sys.modules, {"app.core.database": fake_db_mod}), patch(
        "app.modules.pmp.services.excel_export.data_loader.resolve_export_project_role",
        return_value=(fake_project, "owner"),
    ):
        result = load_project_export_data("p1", "owner-uid")
        assert result["can_view_cost"] is True
        assert "project_expenses" in queried_tables

    # 3. Unauthorized user: HTTPException 403 propagates directly
    def raise_403(pid, uid):
        raise Fake403("Forbidden")

    with patch.dict(sys.modules, {"app.core.database": fake_db_mod}), patch(
        "app.modules.pmp.services.excel_export.data_loader.resolve_export_project_role",
        side_effect=raise_403,
    ):
        with pytest.raises(Fake403):
            load_project_export_data("p1", "stranger-uid")


def test_export_handles_server_row_limit_and_fractional_duration():
    from app.modules.pmp.services.excel_export.data_loader import _fetch_all

    offsets = []
    records = [{"id": "first"}, {"id": "second"}, {"id": "third"}]

    class CappedQuery:
        def range(self, start, end):
            offsets.append(start)
            self.page = records[start:min(start + 2, end + 1)]
            return self

        def execute(self):
            return SimpleNamespace(data=self.page)

    assert _fetch_all(CappedQuery) == records
    assert offsets == [0, 2, 3]

    # The Table and Metrics views both use Number((hours / 8).toFixed(1)).
    task = {"estimated_hours": 10}
    assert resolve_task_days(task) == get_table_duration_days(task) == 1.3


def test_over_budget_and_missing_dates_and_unicode_and_multilevel():
    project = {
        "id": "p-edge",
        "name": 'مشروع البناء / Phase: "Alpha"? *2026*',
        "budget": 1000.0,
        "currency": "AED",
        "statuses": ["To Do", "In Progress", "QA Review", "Done"],
    }
    tasks = [
        {
            "id": "root-1",
            "title": "تصميم الواجهة",
            "parent_task_id": None,
            "status": "QA Review",
            "priority": "High",
            "created_at": "2026-01-01T00:00:00Z",
        },
        {
            "id": "lvl1-1",
            "title": "مخطط الطابق الأول",
            "parent_task_id": "root-1",
            "status": "In Progress",
            "priority": "Medium",
            "start_date": None,
            "due_date": None,
            "created_at": "2026-01-02T00:00:00Z",
        },
        {
            "id": "lvl2-1",
            "title": "Deep Subtask L2",
            "parent_task_id": "lvl1-1",
            "status": "Done",
            "priority": "Low",
            "start_date": "2026-01-10",
            "due_date": "2026-01-15",
            "created_at": "2026-01-03T00:00:00Z",
        },
        {
            "id": "ms-1",
            "title": "Client Approval Milestone",
            "parent_task_id": "root-1",
            "status": "To Do",
            "priority": "High",
            "is_milestone": True,
            "due_date": "2026-01-20",
            "depends_on_task_id": "lvl2-1",
            "created_at": "2026-01-04T00:00:00Z",
        },
    ]
    # Cyclic task pair safety test
    tasks.extend([
        {"id": "cyc-a", "title": "Cycle A", "parent_task_id": "cyc-b", "status": "To Do", "priority": "Low", "created_at": "2026-01-05T00:00:00Z"},
        {"id": "cyc-b", "title": "Cycle B", "parent_task_id": "cyc-a", "status": "To Do", "priority": "Low", "created_at": "2026-01-06T00:00:00Z"},
    ])
    expenses = [
        {"id": "e1", "title": "Steel", "amount": 1500.0, "category": "materials", "status": "paid", "expense_date": "2026-01-12"},
        {"id": "e2", "title": "Permit Fee", "amount": 300.0, "category": "permits_custom", "status": "partial", "expense_date": "2026-01-13"},
    ]

    xlsx_bytes, unicode_name, ascii_name = build_project_workbook_bytes(
        project=project,
        tasks=tasks,
        expenses=expenses,
        can_view_cost=True,
        export_date=datetime.date(2026, 12, 31),
    )

    # Filename sanitized cleanly
    for bad in ('/', '\\', ':', '*', '?', '"', '<', '>', '|'):
        assert bad not in unicode_name
        assert bad not in ascii_name
    assert unicode_name.endswith("_Report_2026-12-31.xlsx")
    cd = build_content_disposition(unicode_name, ascii_name)
    assert "filename*=" in cd and "UTF-8''" in cd

    parsed = _parse_xlsx(xlsx_bytes)
    assert "تصميم الواجهة" in parsed["sheets"]["Tasks"]["all_text"]
    assert "Deep Subtask L2" in parsed["sheets"]["Tasks"]["all_text"]
    assert "Cycle A" in parsed["sheets"]["Tasks"]["all_text"]
    assert "Cycle B" in parsed["sheets"]["Tasks"]["all_text"]

    # Over-budget & custom category
    cost_cells = parsed["sheets"]["Cost"]["cells"]
    assert cost_cells["C6"]["value"] == 1800.0   # 1500 + 300 (non-pending counted as paid!)
    assert cost_cells["E6"]["value"] == -800.0   # 1000 - 1800 (over budget!)
    assert abs(cost_cells["G6"]["value"] - 1.8) < 1e-6  # 180%
    assert "Permits Custom" in parsed["sheets"]["Cost"]["all_text"]

    # Custom status "QA Review" included on Metrics
    assert "QA Review" in parsed["sheets"]["Metrics"]["all_text"]
    # Verify orphan/cycle tasks never inflate Metrics Level-0 count (COUNTIF(E,0) == main_tasks)
    assert parsed["sheets"]["Metrics"]["cells"]["A6"]["value"] == 1
    assert parsed["sheets"]["Metrics"]["cells"]["A11"]["value"] == 5


def test_gantt_adaptive_granularity():
    g_daily, b_daily, _ = _build_timeline_buckets(datetime.date(2026, 1, 1), datetime.date(2026, 1, 30))
    assert g_daily == "Daily" and len(b_daily) == 30

    g_weekly, b_weekly, _ = _build_timeline_buckets(datetime.date(2026, 1, 1), datetime.date(2026, 5, 1))
    assert g_weekly == "Weekly" and 15 <= len(b_weekly) <= 20

    g_monthly, b_monthly, _ = _build_timeline_buckets(datetime.date(2026, 1, 1), datetime.date(2027, 6, 1))
    assert g_monthly == "Monthly" and len(b_monthly) == 18

    g_quarterly, b_quarterly, _ = _build_timeline_buckets(datetime.date(2026, 1, 1), datetime.date(2033, 1, 1))
    assert g_quarterly == "Quarterly" and len(b_quarterly) <= 150

    g_yearly, b_yearly, _ = _build_timeline_buckets(datetime.date(2000, 1, 1), datetime.date(2035, 1, 1))
    assert g_yearly == "Yearly" and len(b_yearly) == 36


def test_dynamic_updates_reflected_immediately():
    project, tasks, expenses, users_map, teams_map, ref_today = _build_reference_screenshot_fixture()
    b1, _, _ = build_project_workbook_bytes(
        project=project, tasks=tasks, expenses=expenses,
        users_map=users_map, teams_map=teams_map, export_date=ref_today,
    )
    p1 = _parse_xlsx(b1)
    assert p1["sheets"]["Metrics"]["cells"]["C6"]["value"] == 2
    assert p1["sheets"]["Cost"]["cells"]["C6"]["value"] == 10500.0

    # Mutate a main task status & add an expense
    task_3 = next(t for t in tasks if t["id"] == "task-03")
    task_3["status"] = "Done"
    expenses.append({
        "id": "exp-003", "title": "QA Audit", "amount": 2500.0,
        "category": "labor", "status": "paid", "expense_date": "2026-12-29",
    })
    project["budget"] = 60000.0

    b2, _, _ = build_project_workbook_bytes(
        project=project, tasks=tasks, expenses=expenses,
        users_map=users_map, teams_map=teams_map, export_date=ref_today,
    )
    p2 = _parse_xlsx(b2)
    assert p2["sheets"]["Metrics"]["cells"]["C6"]["value"] == 3
    assert p2["sheets"]["Cost"]["cells"]["A6"]["value"] == 60000.0
    assert p2["sheets"]["Cost"]["cells"]["C6"]["value"] == 13000.0
    assert p2["sheets"]["Cost"]["cells"]["E6"]["value"] == 47000.0


def test_export_filename_sanitization_edge_cases():
    u1, a1 = build_export_filename("   ///:::   ", datetime.date(2026, 12, 31))
    assert u1 == "Project_Report_2026-12-31.xlsx"
    assert a1 == "Project_Report_2026-12-31.xlsx"

    u2, a2 = build_export_filename("A" * 150, datetime.date(2026, 12, 31))
    assert len(u2) <= 105
    assert u2.endswith("_Report_2026-12-31.xlsx")


def test_fastapi_export_endpoint_auth_rbac_and_openpyxl_roundtrip():
    """
    Real FastAPI HTTP integration test covering 401/403/404/200(owner/admin/member)/500
    and independent openpyxl parsing of the streamed .xlsx response.
    """
    fastapi = pytest.importorskip("fastapi")
    openpyxl = pytest.importorskip("openpyxl")
    from fastapi import FastAPI, HTTPException
    from fastapi.testclient import TestClient

    from app.api.dependencies import get_current_user
    from app.modules.pmp.routers.excel_export import XLSX_MEDIA_TYPE, router

    project, tasks, expenses, users_map, teams_map, ref_today = _build_reference_screenshot_fixture()

    app = FastAPI()
    app.include_router(router, prefix="/api/pmp")
    client = TestClient(app)

    endpoint = "/api/pmp/projects/proj-eng-001/export/excel"
    assert client.get(endpoint + "?scope=metrics").status_code == 401

    # 1. Missing bearer token -> 401
    r_unauth = client.get("/api/pmp/projects/proj-eng-001/export/excel")
    assert r_unauth.status_code == 401

    # Helper to authenticate as a test user
    app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(id="owner-uid")

    def fake_supabase_tables(role_by_user: dict[str, str], project_exists: bool = True):
        def table(name: str):
            m = MagicMock()
            m.select.return_value = m
            m.in_.return_value = m
            m.order.return_value = m
            m.range.return_value = m

            captured_filters: dict[str, str] = {}

            def eq_side(col, val):
                captured_filters[col] = val
                return m

            m.eq.side_effect = eq_side

            def execute_side():
                if m.range.called and m.range.call_args.args[0] > 0:
                    return SimpleNamespace(data=[])
                if name == "projects":
                    return SimpleNamespace(data=[project] if project_exists else [])
                if name == "spaces":
                    owner_id = "owner-uid"
                    return SimpleNamespace(data=[{"id": "space-001", "owner_id": owner_id}])
                if name == "space_members":
                    if m.in_.called:
                        return SimpleNamespace(data=[{"user_id": "u-ha"}, {"user_id": "u-sa"}])
                    uid = captured_filters.get("user_id", "")
                    role = role_by_user.get(uid)
                    return SimpleNamespace(data=[{"role": role}] if role else [])
                if name == "tasks":
                    return SimpleNamespace(data=tasks)
                if name == "teams":
                    return SimpleNamespace(data=[{"id": k, "name": v} for k, v in teams_map.items()])
                if name == "profiles":
                    requested = m.in_.call_args.args[1]
                    assert set(requested) == {"u-ha", "u-sa"}
                    return SimpleNamespace(data=[{"id": k, "username": users_map[k]} for k in requested])
                if name == "project_expenses":
                    return SimpleNamespace(data=expenses)
                return SimpleNamespace(data=[])

            m.execute.side_effect = execute_side
            return m

        sb = MagicMock()
        sb.table.side_effect = table
        return sb

    # A project creator with member privileges must still get a restricted sheet.
    project["owner_id"] = "member-uid"

    # 2. Missing project -> 404
    with patch("app.core.database.supabase", fake_supabase_tables({}, project_exists=False)):
        r_404 = client.get("/api/pmp/projects/nonexistent/export/excel")
        assert r_404.status_code == 404

    # 3. Unauthorized non-member (cross-tenant) -> 403
    app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(id="stranger-uid")
    with patch("app.core.database.supabase", fake_supabase_tables({"member-uid": "member"})):
        r_403 = client.get("/api/pmp/projects/proj-eng-001/export/excel")
        assert r_403.status_code == 403

    app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(id="member-uid")
    with patch("app.core.database.supabase", fake_supabase_tables({})):
        assert client.get("/api/pmp/projects/proj-eng-001/export/excel").status_code == 403

    # 4. Authorized member -> 200 with X-Cost-Included: false & NO financial leakage
    app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(id="member-uid")
    with patch("app.core.database.supabase", fake_supabase_tables({"member-uid": "member"})):
        r_member = client.get("/api/pmp/projects/proj-eng-001/export/excel")
        assert r_member.status_code == 200
        assert r_member.headers["content-type"].startswith(XLSX_MEDIA_TYPE)
        assert r_member.headers["x-cost-included"] == "false"
        wb_mem = openpyxl.load_workbook(io.BytesIO(r_member.content), data_only=True)
        assert wb_mem.sheetnames == ["Tasks", "Gantt Timeline", "Metrics", "Cost"]
        assert "Access Restricted" in str(wb_mem["Cost"]["A4"].value)
        assert wb_mem["Cost"]["A6"].value is None

    with patch("app.core.database.supabase", fake_supabase_tables({"member-uid": "member"})) as db:
        assert client.get(endpoint + "?scope=cost").status_code == 403
        assert not any(call.args[0] in {"tasks", "project_expenses"} for call in db.table.call_args_list)
        member_tasks = client.get(endpoint + "?scope=tasks")
        assert member_tasks.status_code == 200
        assert openpyxl.load_workbook(io.BytesIO(member_tasks.content)).sheetnames == ["Tasks"]
        assert not any(call.args[0] == "project_expenses" for call in db.table.call_args_list)

    # 5. Authorized owner -> 200 with X-Cost-Included: true, full Cost sheet & openpyxl validation
    app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(id="owner-uid")
    with patch("app.core.database.supabase", fake_supabase_tables({"admin-uid": "admin"})):
        r_owner = client.get("/api/pmp/projects/proj-eng-001/export/excel")
        assert r_owner.status_code == 200
        assert r_owner.headers["x-cost-included"] == "true"
        assert "attachment;" in r_owner.headers["content-disposition"]
        assert "Report_" in r_owner.headers["content-disposition"]
        assert r_owner.headers["cache-control"] == "no-store"
        wb_own = openpyxl.load_workbook(io.BytesIO(r_owner.content), data_only=True)
        assert wb_own.sheetnames == ["Tasks", "Gantt Timeline", "Metrics", "Cost"]
        assert wb_own["Tasks"]["G6"].value == users_map["u-ha"]
        assert wb_own["Tasks"]["G8"].value == "Unassigned"
        assert wb_own["Metrics"]["A6"].value == 14
        assert wb_own["Metrics"]["C6"].value == 2
        assert wb_own["Metrics"]["A11"].value == 68
        assert wb_own["Metrics"]["B11"].value == 8
        assert wb_own["Cost"]["A6"].value == 50000
        assert wb_own["Cost"]["C6"].value == 10500
        assert wb_own["Cost"]["E6"].value == 39500
        assert abs(wb_own["Cost"]["G6"].value - 0.21) < 1e-6

    # An invalid option must not silently return a full report.
    assert client.get(endpoint + "?scope=invalid").status_code == 422
    for scope, expected in [
        ("all", wb_own.sheetnames),
        ("tasks", ["Tasks"]),
        ("gantt", ["Gantt Timeline"]),
        ("metrics", ["Metrics"]),
        ("cost", ["Cost"]),
    ]:
        with patch("app.core.database.supabase", fake_supabase_tables({})) as db:
            response = client.get(endpoint, params={"scope": scope})
        assert response.status_code == 200
        assert response.headers["x-export-scope"] == scope
        assert "X-Export-Scope" in response.headers["access-control-expose-headers"]
        label = "Report" if scope == "all" else scope.title()
        assert f"_{label}_" in response.headers["content-disposition"]
        tables = {call.args[0] for call in db.table.call_args_list}
        assert ("project_expenses" in tables) == (scope in {"cost", "all"})
        assert response.headers["x-cost-included"] == ("true" if scope in {"cost", "all"} else "false")
        if scope in {"cost", "metrics"}:
            assert not tables.intersection({"profiles", "teams"})
        report = openpyxl.load_workbook(io.BytesIO(response.content), data_only=True)
        assert report.sheetnames == expected
        assert not report._external_links
        if scope == "metrics":
            for cell in ("A6", "C6", "E6", "G6", "A11", "B11", "C11", "B16", "B18", "F16"):
                assert report["Metrics"][cell].value == wb_own["Metrics"][cell].value
            assert len(report["Metrics"]._charts) == 2
            with zipfile.ZipFile(io.BytesIO(response.content)) as archive:
                for name in archive.namelist():
                    if name.endswith(".xml"):
                        assert b"Tasks!" not in archive.read(name)
                        assert b"#REF!" not in archive.read(name)
        if scope == "cost":
            assert report["Cost"]["C6"].value == 10500
            assert len(report["Cost"]._charts) == 2

    # 6. Authorized admin -> 200 with X-Cost-Included: true
    app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(id="admin-uid")
    with patch("app.core.database.supabase", fake_supabase_tables({"admin-uid": "admin"})):
        r_admin = client.get("/api/pmp/projects/proj-eng-001/export/excel")
        assert r_admin.status_code == 200
        assert r_admin.headers["x-cost-included"] == "true"

    # 7. Unexpected backend failure -> clean 500 without leaking secrets/stack trace
    with patch(
        "app.modules.pmp.routers.excel_export.ProjectExcelExportService.export_project",
        side_effect=RuntimeError("SECRET_DB_CONNECTION_STRING"),
    ):
        r_500 = client.get("/api/pmp/projects/proj-eng-001/export/excel")
        assert r_500.status_code == 500
        assert "SECRET_DB_CONNECTION_STRING" not in r_500.text

    app.dependency_overrides.clear()
