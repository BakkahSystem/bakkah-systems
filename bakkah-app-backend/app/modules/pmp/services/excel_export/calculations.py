"""
Authoritative calculation and hierarchy normalization logic for Excel export.
Mirrors the exact rules used in:
  - TableView.tsx (duration, ordering, hierarchy)
  - useGanttView.ts (effective dates, grouping, dependencies)
  - MetricsView.tsx (main task vs subtask counts, durations, rates, risks)
  - ExpenseService & CostCharts.tsx (total spent, paid/pending, categories)
"""

from __future__ import annotations

import datetime
from typing import Any, Dict, List, Optional, Tuple

# Default expense categories matching CostView.tsx
DEFAULT_EXPENSE_CATEGORIES: List[Tuple[str, str]] = [
    ("general", "General"),
    ("labor", "Labor / Team"),
    ("tools", "Tools / Software"),
    ("materials", "Materials"),
    ("subcontract", "Subcontract"),
]
CATEGORY_LABEL_MAP: Dict[str, str] = dict(DEFAULT_EXPENSE_CATEGORIES)

DEFAULT_STATUSES: List[str] = ["To Do", "In Progress", "Done"]
PRIORITY_ORDER: List[str] = ["High", "Medium", "Low"]


def parse_date(raw: Any) -> Optional[datetime.date]:
    """Parse ISO date/datetime strings or date objects safely into a local date."""
    if raw is None or raw == "":
        return None
    if isinstance(raw, datetime.datetime):
        return raw.date()
    if isinstance(raw, datetime.date):
        return raw
    text = str(raw).strip()
    if not text:
        return None
    # Match YYYY-MM-DD prefix first (matching useGanttView.ts parseLocalDate)
    if len(text) >= 10 and text[4] == "-" and text[7] == "-":
        try:
            return datetime.date(int(text[0:4]), int(text[5:7]), int(text[8:10]))
        except ValueError:
            pass
    try:
        return datetime.datetime.fromisoformat(text.replace("Z", "+00:00")).date()
    except ValueError:
        return None


def parse_datetime_ts(raw: Any) -> float:
    """Return epoch timestamp for ascending created_at sorting."""
    if raw is None or raw == "":
        return 0.0
    if isinstance(raw, datetime.datetime):
        return raw.timestamp()
    if isinstance(raw, datetime.date):
        return datetime.datetime(raw.year, raw.month, raw.day).timestamp()
    text = str(raw).strip()
    if not text:
        return 0.0
    try:
        dt = datetime.datetime.fromisoformat(text.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=datetime.timezone.utc)
        return dt.timestamp()
    except ValueError:
        d = parse_date(text)
        if d:
            return datetime.datetime(d.year, d.month, d.day, tzinfo=datetime.timezone.utc).timestamp()
        return 0.0


def sort_tasks_created_asc(tasks: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    return sorted(
        tasks,
        key=lambda t: (parse_datetime_ts(t.get("created_at")), str(t.get("id") or "")),
    )


def resolve_task_days(task: Dict[str, Any]) -> float:
    """
    Matches MetricsView.tsx `resolveDays(t)` exactly:
      - milestone -> 0
      - valid start_date & due_date -> max(1, (due - start).days + 1)
      - estimated_hours > 0 -> round(hours / 8, 1)
      - fallback -> 1
    """
    if bool(task.get("is_milestone")):
        return 0.0

    start = parse_date(task.get("start_date"))
    due = parse_date(task.get("due_date"))
    if start is not None and due is not None:
        return float(max(1, (due - start).days + 1))

    est_hrs = task.get("estimated_hours")
    if est_hrs is not None:
        try:
            hrs = float(est_hrs)
            if hrs > 0:
                return round(hrs / 8.0, 1)
        except (TypeError, ValueError):
            pass

    return 1.0


def get_table_duration_days(
    task: Dict[str, Any],
    subtasks: Optional[List[Dict[str, Any]]] = None,
) -> float:
    """
    Matches TableView.tsx `getDurationDays(task, subtasks)` exactly:
      - milestone -> 0
      - valid start_date & due_date -> max(1, (due - start).days + 1)
      - estimated_hours > 0 -> round(hours / 8, 1)
      - if subtasks exist and sum > 0 -> round(sum(subtask days), 1)
      - fallback -> 1
    """
    if bool(task.get("is_milestone")):
        return 0.0

    start = parse_date(task.get("start_date"))
    due = parse_date(task.get("due_date"))
    if start is not None and due is not None:
        return float(max(1, (due - start).days + 1))

    est_hrs = task.get("estimated_hours")
    if est_hrs is not None:
        try:
            hrs = float(est_hrs)
            if hrs > 0:
                return round(hrs / 8.0, 1)
        except (TypeError, ValueError):
            pass

    if subtasks:
        sub_sum = sum(get_table_duration_days(s, []) for s in subtasks)
        if sub_sum > 0:
            return round(sub_sum, 1)

    return 1.0


def build_task_lookup(tasks: List[Dict[str, Any]]) -> Dict[str, Dict[str, Any]]:
    return {str(t["id"]): t for t in tasks if t.get("id") is not None}


def resolve_assignee_display(
    task: Dict[str, Any],
    users_map: Dict[str, str],
    teams_map: Dict[str, str],
) -> tuple[str, str]:
    """
    Return (discipline_or_team_name, assignee_display_name).
    Matches useGanttView.ts grouping & TaskRow.tsx display rules.
    """
    team_id = str(task.get("team_id") or "").strip()
    assignee_id = str(task.get("assignee_id") or "").strip()

    team_name = teams_map.get(team_id, "") if team_id else ""
    if not team_name and team_id and len(team_id) < 30:
        team_name = team_id

    user_name = users_map.get(assignee_id, "") if assignee_id else ""
    if not user_name and assignee_id:
        user_name = assignee_id if len(assignee_id) < 30 else f"Member {assignee_id[:6]}"

    discipline = team_name or user_name or "General Tasks"
    assignee_display = f"{team_name} (Team)" if (team_id and team_name) else (user_name or "Unassigned")
    return discipline, assignee_display


def short_id(raw_id: Any) -> str:
    s = str(raw_id or "").strip()
    if not s:
        return ""
    return s[:8].upper() if len(s) > 12 else s


def infer_task_type(task: Dict[str, Any], level: int, has_children: bool) -> str:
    if bool(task.get("is_milestone")):
        return "Milestone"
    if level == 0 and has_children:
        return "Phase / Parent"
    if level == 0:
        return "Task"
    if has_children:
        return "Sub-Phase"
    return "Subtask"


def normalize_progress(task: Dict[str, Any]) -> float:
    """Return progress ratio in [0.0, 1.0] for Excel percentage formatting."""
    raw = task.get("progress")
    val: Optional[float] = None
    if raw is not None and raw != "":
        try:
            val = float(raw)
        except (TypeError, ValueError):
            val = None

    if val is None:
        return 1.0 if (task.get("status") or "").strip() == "Done" else 0.0

    # Some rows store 0..100, others 0..1
    if val > 1.0:
        val = val / 100.0
    return max(0.0, min(1.0, val))


def build_hierarchical_task_rows(
    raw_tasks: List[Dict[str, Any]],
    users_map: Dict[str, str],
    teams_map: Dict[str, str],
) -> List[Dict[str, Any]]:
    """
    Flatten all tasks & multi-level subtasks recursively while preserving exact
    hierarchy and ascending created_at order. Safe against cycles and orphans.
    """
    if not raw_tasks:
        return []

    task_map = build_task_lookup(raw_tasks)
    children_map: Dict[str, List[Dict[str, Any]]] = {}
    roots: List[Dict[str, Any]] = []

    for task in sort_tasks_created_asc(raw_tasks):
        pid = str(task.get("parent_task_id") or "").strip()
        if pid and pid in task_map and pid != str(task.get("id") or ""):
            children_map.setdefault(pid, []).append(task)
        else:
            roots.append(task)

    ordered: List[Dict[str, Any]] = []
    visited: set[str] = set()

    def visit(node: Dict[str, Any], level: int, parent_title: str) -> None:
        tid = str(node.get("id") or "")
        if tid in visited:
            return
        visited.add(tid)

        kids = children_map.get(tid, [])
        has_children = len(kids) > 0

        # For Team/Discipline column, subtasks inherit parent discipline when unassigned
        discipline, assignee_display = resolve_assignee_display(node, users_map, teams_map)
        if level > 0 and discipline == "General Tasks" and parent_title:
            pid = str(node.get("parent_task_id") or "").strip()
            parent_obj = task_map.get(pid)
            if parent_obj:
                p_disc, _ = resolve_assignee_display(parent_obj, users_map, teams_map)
                discipline = p_disc

        # TableView duration matches parent->subtask sum fallback
        duration_days = get_table_duration_days(node, kids if level == 0 else [])

        dep_id = str(node.get("depends_on_task_id") or "").strip()
        dep_task = task_map.get(dep_id) if dep_id else None
        dep_title = str(dep_task.get("title") or "").strip() if dep_task else ""
        if dep_id and not dep_title:
            dep_title = f"Task {short_id(dep_id)}"

        status_val = str(node.get("status") or "").strip() or "To Do"
        priority_val = str(node.get("priority") or "").strip() or "Low"

        raw_parent_id = str(node.get("parent_task_id") or "").strip()
        logical_level = max(level, 1) if raw_parent_id else 0

        ordered.append({
            "raw": node,
            "id": tid,
            "short_id": short_id(tid),
            "title": str(node.get("title") or "").strip() or "Untitled Task",
            "parent_task_id": raw_parent_id or None,
            "parent_title": parent_title,
            "task_type": infer_task_type(node, logical_level, has_children),
            "level": logical_level,
            "visual_level": level,
            "has_children": has_children,
            "discipline": discipline,
            "assignee": assignee_display,
            "status": status_val,
            "priority": priority_val,
            "added_on": parse_date(node.get("created_at")),
            "start_date": parse_date(node.get("start_date")),
            "due_date": parse_date(node.get("due_date")),
            "duration_days": duration_days,
            "progress_ratio": normalize_progress(node),
            "is_milestone": bool(node.get("is_milestone")),
            "depends_on_task_id": dep_id or None,
            "depends_on_title": dep_title,
            "dependency_type": "FS (Finish-to-Start)" if dep_id else "",
        })

        for child in kids:
            visit(child, level + 1, str(node.get("title") or "").strip())

    for root in roots:
        visit(root, 0, "")

    # Safety net: if any cycle prevented visiting a task, append it cleanly
    for task in sort_tasks_created_asc(raw_tasks):
        tid = str(task.get("id") or "")
        if tid not in visited:
            visit(task, 0, "")

    return ordered


def get_gantt_effective_dates(
    task: Dict[str, Any],
    subtasks_by_parent: Dict[str, List[Dict[str, Any]]],
    today: Optional[datetime.date] = None,
) -> Tuple[Optional[datetime.date], Optional[datetime.date], bool]:
    """
    Return (start_date, end_date, is_derived_from_fallback).
    Mirrors useGanttView.ts `getEffectiveDates`, but leaves genuinely undated
    tasks as (None, None, True) when neither start_date nor due_date exists
    (so we don't fabricate fake schedule dates for undated tasks).
    """
    is_milestone = bool(task.get("is_milestone"))
    own_start = parse_date(task.get("start_date"))
    own_due = parse_date(task.get("due_date"))

    tid = str(task.get("id") or "")
    is_main = not bool(str(task.get("parent_task_id") or "").strip())
    subs = subtasks_by_parent.get(tid, []) if is_main else []

    if is_main and subs:
        sub_starts: List[datetime.date] = []
        sub_dues: List[datetime.date] = []
        for s in subs:
            s_start, s_due, _ = get_gantt_effective_dates(s, subtasks_by_parent, today)
            if s_start:
                sub_starts.append(s_start)
            if s_due:
                sub_dues.append(s_due)

        if sub_starts or sub_dues:
            min_sub = min(sub_starts) if sub_starts else min(sub_dues)
            max_sub = max(sub_dues) if sub_dues else max(sub_starts)
            start = min(own_start, min_sub) if own_start else min_sub
            due = max(own_due, max_sub) if own_due else max_sub
            if due < start:
                due = start
            derived = own_start is None or own_due is None
            return start, due, derived

    if is_milestone:
        ms_date = own_due or own_start
        return ms_date, ms_date, False

    if own_start is None and own_due is None:
        return None, None, True

    start = own_start or own_due
    due = own_due or own_start
    if start and due and due < start:
        due = start
    return start, due, (own_start is None or own_due is None)


def build_gantt_groups(
    raw_tasks: List[Dict[str, Any]],
    users_map: Dict[str, str],
    teams_map: Dict[str, str],
) -> List[Tuple[str, List[Dict[str, Any]]]]:
    """
    Group tasks by discipline (team name -> assignee name -> 'General Tasks'),
    matching useGanttView.ts exactly. Returns ordered list of (group_name, rows),
    where each group contains main tasks followed recursively by all subtasks.
    """
    if not raw_tasks:
        return []

    task_map = build_task_lookup(raw_tasks)
    children_map: Dict[str, List[Dict[str, Any]]] = {}
    main_tasks: List[Dict[str, Any]] = []

    for task in sort_tasks_created_asc(raw_tasks):
        pid = str(task.get("parent_task_id") or "").strip()
        if pid and pid in task_map and pid != str(task.get("id") or ""):
            children_map.setdefault(pid, []).append(task)
        else:
            main_tasks.append(task)

    grouped_mains: Dict[str, List[Dict[str, Any]]] = {}
    group_order: List[str] = []

    for task in main_tasks:
        group_name, _ = resolve_assignee_display(task, users_map, teams_map)
        if group_name not in grouped_mains:
            grouped_mains[group_name] = []
            group_order.append(group_name)
        grouped_mains[group_name].append(task)

    result: List[Tuple[str, List[Dict[str, Any]]]] = []
    visited: set[str] = set()

    def build_entry(node: Dict[str, Any], level: int, parent_title: str, group_name: str) -> Dict[str, Any]:
        tid = str(node.get("id") or "")
        _, assignee_display = resolve_assignee_display(node, users_map, teams_map)
        eff_start, eff_due, _ = get_gantt_effective_dates(node, children_map)
        is_ms = bool(node.get("is_milestone"))

        if is_ms:
            duration_days = 0.0
        elif eff_start and eff_due:
            duration_days = float(max(1, (eff_due - eff_start).days + 1))
        else:
            duration_days = 0.0

        dep_id = str(node.get("depends_on_task_id") or "").strip()
        dep_task = task_map.get(dep_id) if dep_id else None
        dep_title = str(dep_task.get("title") or "").strip() if dep_task else ""
        if dep_id and not dep_title:
            dep_title = f"Task {short_id(dep_id)}"

        return {
            "id": tid,
            "short_id": short_id(tid),
            "title": str(node.get("title") or "").strip() or "Untitled Task",
            "parent_title": parent_title,
            "discipline": group_name,
            "assignee": assignee_display,
            "level": level,
            "start_date": eff_start,
            "end_date": eff_due,
            "duration_days": duration_days,
            "has_dates": eff_start is not None and eff_due is not None,
            "status": str(node.get("status") or "").strip() or "To Do",
            "progress_ratio": normalize_progress(node),
            "predecessor_label": (f"{dep_title} ({short_id(dep_id)})" if dep_id else ""),
            "dependency_type": "FS (Finish-to-Start)" if dep_id else "",
            "is_milestone": is_ms,
        }

    def flatten(node: Dict[str, Any], level: int, parent_title: str, group_name: str, out: List[Dict[str, Any]]) -> None:
        tid = str(node.get("id") or "")
        if tid in visited:
            return
        visited.add(tid)
        out.append(build_entry(node, level, parent_title, group_name))
        for child in children_map.get(tid, []):
            flatten(child, level + 1, str(node.get("title") or "").strip(), group_name, out)

    for g_name in group_order:
        rows: List[Dict[str, Any]] = []
        for main_task in sort_tasks_created_asc(grouped_mains[g_name]):
            flatten(main_task, 0, "", g_name, rows)
        result.append((g_name, rows))

    # Any cycle-orphans fallback
    leftover: List[Dict[str, Any]] = []
    for t in sort_tasks_created_asc(raw_tasks):
        tid = str(t.get("id") or "")
        if tid not in visited:
            flatten(t, 0, "", "General Tasks", leftover)
    if leftover:
        result.append(("General Tasks", leftover))

    return result


def compute_project_metrics(
    raw_tasks: List[Dict[str, Any]],
    project_statuses: Optional[List[str]] = None,
    today: Optional[datetime.date] = None,
) -> Dict[str, Any]:
    """
    Reproduce MetricsView.tsx calculation logic exactly.
    """
    ref_today = today or datetime.date.today()
    next_week = ref_today + datetime.timedelta(days=7)

    main_tasks = [t for t in raw_tasks if not str(t.get("parent_task_id") or "").strip()]
    subtasks = [t for t in raw_tasks if bool(str(t.get("parent_task_id") or "").strip())]

    total_tasks = len(main_tasks)
    done_tasks = sum(1 for t in main_tasks if (t.get("status") or "").strip() == "Done")
    in_progress_tasks = sum(1 for t in main_tasks if (t.get("status") or "").strip() == "In Progress")
    todo_tasks = sum(1 for t in main_tasks if not (t.get("status") or "").strip() or (t.get("status") or "").strip() == "To Do")

    total_subtasks = len(subtasks)
    done_subtasks = sum(1 for s in subtasks if (s.get("status") or "").strip() == "Done")

    subtasks_by_parent: Dict[str, List[Dict[str, Any]]] = {}
    for s in subtasks:
        pid = str(s.get("parent_task_id") or "").strip()
        if pid:
            subtasks_by_parent.setdefault(pid, []).append(s)

    total_duration_acc = 0.0
    for m in main_tasks:
        subs = subtasks_by_parent.get(str(m.get("id") or ""), [])
        if subs:
            sub_sum = sum(resolve_task_days(s) for s in subs)
            if sub_sum > 0:
                total_duration_acc += sub_sum
                continue
        total_duration_acc += resolve_task_days(m)
    total_duration_days = round(total_duration_acc, 1)

    completed_duration_days = round(
        sum(resolve_task_days(m) for m in main_tasks if (m.get("status") or "").strip() == "Done"),
        1,
    )

    high_priority = sum(1 for t in main_tasks if (t.get("priority") or "").strip() == "High")
    medium_priority = sum(1 for t in main_tasks if (t.get("priority") or "").strip() == "Medium")
    low_priority = sum(
        1 for t in main_tasks if not (t.get("priority") or "").strip() or (t.get("priority") or "").strip() == "Low"
    )

    completion_rate = (done_tasks / total_tasks) if total_tasks > 0 else 0.0
    subtask_completion_rate = (done_subtasks / total_subtasks) if total_subtasks > 0 else 0.0

    overdue_tasks = 0
    upcoming_deadlines = 0
    for t in main_tasks:
        if (t.get("status") or "").strip() == "Done":
            continue
        due = parse_date(t.get("due_date"))
        if due is None:
            continue
        if due < ref_today:
            overdue_tasks += 1
        elif ref_today <= due <= next_week:
            upcoming_deadlines += 1

    # Status distribution: always include Done, In Progress, To Do (matching MetricsView),
    # plus any additional project-configured or task-used custom statuses.
    status_counts: Dict[str, int] = {
        "Done": done_tasks,
        "In Progress": in_progress_tasks,
        "To Do": todo_tasks,
    }
    ordered_statuses = ["Done", "In Progress", "To Do"]

    for st in (project_statuses or []):
        label = str(st or "").strip()
        if label and label not in status_counts:
            status_counts[label] = sum(1 for t in main_tasks if (t.get("status") or "").strip() == label)
            ordered_statuses.append(label)

    for t in main_tasks:
        label = str(t.get("status") or "").strip() or "To Do"
        if label not in status_counts:
            status_counts[label] = sum(1 for x in main_tasks if (x.get("status") or "").strip() == label)
            ordered_statuses.append(label)

    status_distribution = [
        {
            "label": label,
            "count": status_counts[label],
            "pct": (status_counts[label] / total_tasks) if total_tasks > 0 else 0.0,
        }
        for label in ordered_statuses
    ]

    priority_distribution = [
        {
            "label": "High Priority",
            "match_key": "High",
            "count": high_priority,
            "pct": (high_priority / total_tasks) if total_tasks > 0 else 0.0,
        },
        {
            "label": "Medium Priority",
            "match_key": "Medium",
            "count": medium_priority,
            "pct": (medium_priority / total_tasks) if total_tasks > 0 else 0.0,
        },
        {
            "label": "Low Priority",
            "match_key": "Low",
            "count": low_priority,
            "pct": (low_priority / total_tasks) if total_tasks > 0 else 0.0,
        },
    ]

    return {
        "total_tasks": total_tasks,
        "completed_tasks": done_tasks,
        "in_progress_tasks": in_progress_tasks,
        "todo_tasks": todo_tasks,
        "total_duration_days": total_duration_days,
        "completed_duration_days": completed_duration_days,
        "completion_rate": completion_rate,
        "completion_rate_pct": round(completion_rate * 100) if total_tasks > 0 else 0,
        "total_subtasks": total_subtasks,
        "completed_subtasks": done_subtasks,
        "subtask_completion_rate": subtask_completion_rate,
        "subtask_completion_rate_pct": round(subtask_completion_rate * 100) if total_subtasks > 0 else 0,
        "overdue_tasks": overdue_tasks,
        "upcoming_deadlines": upcoming_deadlines,
        "status_distribution": status_distribution,
        "priority_distribution": priority_distribution,
        "high_priority": high_priority,
        "medium_priority": medium_priority,
        "low_priority": low_priority,
    }


def compute_cost_summary(
    budget: float,
    currency: str,
    expenses: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """
    Matches ExpenseService.get_project_cost_overview & CostCharts.tsx exactly.
    NOTE: Total Spent INCLUDES BOTH paid and pending expenses!
    """
    safe_budget = round(float(budget or 0.0), 2)
    safe_currency = (currency or "USD").strip().upper() or "USD"

    total_spent = 0.0
    paid_amount = 0.0
    pending_amount = 0.0
    by_category_raw: Dict[str, float] = {k: 0.0 for k, _ in DEFAULT_EXPENSE_CATEGORIES}
    extra_category_keys: List[str] = []

    for exp in expenses:
        try:
            amt = float(exp.get("amount") or 0.0)
        except (TypeError, ValueError):
            amt = 0.0
        cat_key = str(exp.get("category") or "general").strip().lower() or "general"
        exp_status = str(exp.get("status") or "paid").strip().lower()

        total_spent += amt
        if exp_status == "pending":
            pending_amount += amt
        else:
            paid_amount += amt

        if cat_key not in by_category_raw:
            by_category_raw[cat_key] = 0.0
            extra_category_keys.append(cat_key)
        by_category_raw[cat_key] = round(by_category_raw[cat_key] + amt, 2)

    total_spent = round(total_spent, 2)
    paid_amount = round(paid_amount, 2)
    pending_amount = round(pending_amount, 2)
    remaining_budget = round(safe_budget - total_spent, 2)
    spent_ratio = (total_spent / safe_budget) if safe_budget > 0 else 0.0
    is_over_budget = safe_budget > 0 and total_spent > safe_budget

    categories = []
    for key, label in DEFAULT_EXPENSE_CATEGORIES:
        amt = round(by_category_raw.get(key, 0.0), 2)
        categories.append({
            "key": key,
            "label": label,
            "amount": amt,
            "pct": (amt / total_spent) if total_spent > 0 else 0.0,
        })
    for key in extra_category_keys:
        amt = round(by_category_raw.get(key, 0.0), 2)
        categories.append({
            "key": key,
            "label": key.replace("_", " ").title(),
            "amount": amt,
            "pct": (amt / total_spent) if total_spent > 0 else 0.0,
        })

    paid_pct = (paid_amount / total_spent) if total_spent > 0 else 0.0
    pending_pct = (pending_amount / total_spent) if total_spent > 0 else 0.0

    return {
        "budget": safe_budget,
        "currency": safe_currency,
        "total_spent": total_spent,
        "paid_amount": paid_amount,
        "pending_amount": pending_amount,
        "remaining_budget": remaining_budget,
        "spent_ratio": spent_ratio,
        "spent_pct_display": round(spent_ratio * 100, 2),
        "is_over_budget": is_over_budget,
        "paid_pct": paid_pct,
        "pending_pct": pending_pct,
        "categories": categories,
    }


def format_category_label(raw_category: Optional[str]) -> str:
    key = str(raw_category or "general").strip().lower() or "general"
    return CATEGORY_LABEL_MAP.get(key, key.replace("_", " ").title())
