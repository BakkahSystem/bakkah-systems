import re
from collections import Counter
from typing import Any

from app.schemas.contracts import (
    ExtractedTask,
    ExtractionWarning,
    TaskLevel,
    WarningSeverity,
)

LEVEL_RANK = {
    TaskLevel.MAIN_STAGE.value: 0,
    TaskLevel.PHASE.value: 1,
    TaskLevel.TASK.value: 2,
    TaskLevel.SUB_TASK.value: 3,
}

_WBS_ID = re.compile(r"^\d+(\.\d+)+$")


def _get_level(task: ExtractedTask) -> str | None:
    """Return a normalized level value."""
    if task.level is None:
        return None

    return (
        task.level.value
        if isinstance(task.level, TaskLevel)
        else str(task.level)
    )


def _skip_warning(task: ExtractedTask, message: str) -> ExtractionWarning:
    return ExtractionWarning(
        code="HIERARCHY_INFERENCE_SKIPPED",
        message=message,
        source=task.source,
    )


def infer_parent_source_ids(
    tasks: list[ExtractedTask],
) -> tuple[list[ExtractedTask], list[ExtractionWarning]]:
    """
    Infer parent IDs conservatively from explicit task levels and row order.

    Parent = the nearest previous row with a HIGHER level (so a Sub-Task
    directly under a Phase, or a Task directly under a Main Stage, still gets
    a parent). Existing parent_source_id values are never overwritten.
    Tasks without reliable parent evidence remain independent.

    When the sheet has no level column but uses dotted WBS ids
    (1, 1.1, 1.1.1), the parent is the id without its last segment.
    """

    warnings: list[ExtractionWarning] = []

    known_levels = {
        _get_level(task)
        for task in tasks
        if _get_level(task) is not None
    }

    # One level alone is not enough evidence for a level-based hierarchy.
    if len(known_levels) < 2:
        return _infer_from_wbs_ids(tasks)

    id_counts = Counter(
        task.source_id
        for task in tasks
        if task.source_id is not None
    )

    stack: list[tuple[int, ExtractedTask]] = []
    inferred_tasks: list[ExtractedTask] = []

    for task in tasks:
        level = _get_level(task)
        rank = LEVEL_RANK.get(level) if level else None

        if rank is None:
            # Unknown or missing level: do not reuse an old hierarchy context.
            stack.clear()
            inferred_tasks.append(task)
            continue

        while stack and stack[-1][0] >= rank:
            stack.pop()

        candidate_parent = stack[-1][1] if stack else None
        stack.append((rank, task))

        # Preserve any parent explicitly provided by the source.
        if task.parent_source_id is not None or candidate_parent is None:
            inferred_tasks.append(task)
            continue

        child_id = task.source_id
        parent_id = candidate_parent.source_id

        if child_id is None or id_counts[child_id] != 1:
            warnings.append(
                _skip_warning(
                    task,
                    "Could not infer parent because the task "
                    "has a missing or duplicate source ID.",
                )
            )
            inferred_tasks.append(task)
            continue

        if parent_id is None or id_counts[parent_id] != 1:
            warnings.append(
                _skip_warning(
                    task,
                    "Could not infer parent because the candidate "
                    "parent has a missing or duplicate source ID.",
                )
            )
            inferred_tasks.append(task)
            continue

        if child_id == parent_id:
            inferred_tasks.append(task)
            continue

        inferred_tasks.append(
            task.model_copy(update={"parent_source_id": parent_id})
        )

    return inferred_tasks, warnings


def _infer_from_wbs_ids(
    tasks: list[ExtractedTask],
) -> tuple[list[ExtractedTask], list[ExtractionWarning]]:
    """Parent from dotted WBS ids, only when the parent id really exists."""

    dotted = [t for t in tasks if t.source_id and _WBS_ID.match(t.source_id)]

    if len(dotted) < 2:
        return tasks, []

    id_counts = Counter(t.source_id for t in tasks if t.source_id)
    result = []

    for task in tasks:
        if (
            task.parent_source_id is None
            and task.source_id
            and _WBS_ID.match(task.source_id)
            and id_counts[task.source_id] == 1
        ):
            parent_id = task.source_id.rsplit(".", 1)[0]
            if id_counts.get(parent_id) == 1:
                task = task.model_copy(update={"parent_source_id": parent_id})
        result.append(task)

    return result, []


def sanitize_hierarchy(
    tasks: list[ExtractedTask],
) -> tuple[list[ExtractedTask], list[ExtractionWarning]]:
    """
    REMOVE invalid parent references (self, missing, circular) so the
    Backend never receives a parent_source_id it cannot resolve.
    """

    warnings: list[ExtractionWarning] = []
    ids = {t.source_id for t in tasks if t.source_id is not None}
    parents: dict[int, str | None] = {}

    for index, task in enumerate(tasks):
        parent_id = task.parent_source_id

        if parent_id is None:
            parents[index] = None
        elif parent_id == task.source_id:
            warnings.append(
                ExtractionWarning(
                    code="SELF_PARENT_REFERENCE",
                    message="A task cannot be its own parent. Parent removed.",
                    source=task.source,
                )
            )
            parents[index] = None
        elif parent_id not in ids:
            warnings.append(
                ExtractionWarning(
                    code="PARENT_NOT_FOUND",
                    message=f"Parent source ID '{parent_id}' does not exist. Parent removed.",
                    source=task.source,
                )
            )
            parents[index] = None
        else:
            parents[index] = parent_id

    first_index = {}
    for index, task in enumerate(tasks):
        if task.source_id is not None:
            first_index.setdefault(task.source_id, index)

    for start in range(len(tasks)):
        seen: set[int] = set()
        current: int | None = start

        while current is not None:
            if current in seen:
                parents[current] = None
                warnings.append(
                    ExtractionWarning(
                        code="CIRCULAR_REFERENCE",
                        message="Circular parent relationship detected. Parent removed.",
                        source=tasks[current].source,
                    )
                )
                break
            seen.add(current)
            parent_id = parents[current]
            current = first_index.get(parent_id) if parent_id is not None else None

    cleaned = [
        task if parents[i] == task.parent_source_id
        else task.model_copy(update={"parent_source_id": parents[i]})
        for i, task in enumerate(tasks)
    ]

    return cleaned, warnings


def order_parents_first(tasks: list[ExtractedTask]) -> list[ExtractedTask]:
    """Depth-first order (siblings keep row order): parents always precede children."""

    first_index: dict[str, int] = {}
    for index, task in enumerate(tasks):
        if task.source_id is not None:
            first_index.setdefault(task.source_id, index)

    children: dict[int, list[int]] = {}
    roots: list[int] = []

    for index, task in enumerate(tasks):
        parent_index = (
            first_index.get(task.parent_source_id)
            if task.parent_source_id is not None
            else None
        )
        if parent_index is None or parent_index == index:
            roots.append(index)
        else:
            children.setdefault(parent_index, []).append(index)

    ordered: list[ExtractedTask] = []
    emitted: set[int] = set()

    def emit(index: int) -> None:
        if index in emitted:
            return
        emitted.add(index)
        ordered.append(tasks[index])
        for child in children.get(index, []):
            emit(child)

    for root in roots:
        emit(root)

    # Safety net: never lose a task.
    for index in range(len(tasks)):
        emit(index)

    return ordered


def compute_depths(tasks: list[ExtractedTask]) -> list[ExtractedTask]:
    """Set depth (0 = top level). Expects parents before children."""

    depth_by_id: dict[str, int] = {}
    result = []

    for task in tasks:
        depth = 0
        if task.parent_source_id is not None:
            depth = depth_by_id.get(task.parent_source_id, -1) + 1
        if task.source_id is not None:
            depth_by_id.setdefault(task.source_id, depth)
        result.append(task.model_copy(update={"depth": depth}))

    return result


def build_hierarchy(
    tasks: list[ExtractedTask],
) -> tuple[list[dict[str, Any]], list[ExtractionWarning]]:
    """
    Build a nested task hierarchy using source_id and parent_source_id.

    Returns:
        A list of root nodes and a list of hierarchy warnings.
    """

    warnings: list[ExtractionWarning] = []

    nodes = [
        {
            "task": task,
            "children": [],
        }
        for task in tasks
    ]

    id_to_index: dict[str, int] = {}

    for index, task in enumerate(tasks):
        if task.source_id is None:
            continue

        if task.source_id in id_to_index:
            warnings.append(
                ExtractionWarning(
                    code="DUPLICATE_SOURCE_ID",
                    message=f"Duplicate source ID: {task.source_id}",
                    source=task.source,
                )
            )
        else:
            id_to_index[task.source_id] = index

    parent_by_index: dict[int, int | None] = {}

    for index, task in enumerate(tasks):
        parent_id = task.parent_source_id

        if parent_id is None:
            parent_by_index[index] = None
            continue

        if task.source_id == parent_id:
            warnings.append(
                ExtractionWarning(
                    code="SELF_PARENT_REFERENCE",
                    message="A task cannot be its own parent.",
                    source=task.source,
                )
            )
            parent_by_index[index] = None
            continue

        parent_index = id_to_index.get(parent_id)

        if parent_index is None:
            warnings.append(
                ExtractionWarning(
                    code="PARENT_NOT_FOUND",
                    message=f"Parent source ID '{parent_id}' does not exist.",
                    source=task.source,
                )
            )
            parent_by_index[index] = None
            continue

        if tasks[parent_index].source_id == task.source_id:
            parent_by_index[index] = None
            continue

        parent_by_index[index] = parent_index

    # Detect circular parent relationships.
    for start_index in range(len(tasks)):
        current_index = start_index
        visited: set[int] = set()

        while current_index is not None:
            if current_index in visited:
                parent_by_index[current_index] = None

                warnings.append(
                    ExtractionWarning(
                        code="CIRCULAR_REFERENCE",
                        message=(
                            "Circular parent relationship detected. "
                            "The relationship was removed to keep "
                            "the hierarchy valid."
                        ),
                        source=tasks[current_index].source,
                    )
                )
                break

            visited.add(current_index)
            current_index = parent_by_index.get(current_index)

    roots = []

    for index, node in enumerate(nodes):
        parent_index = parent_by_index[index]

        if parent_index is None:
            roots.append(node)
        else:
            nodes[parent_index]["children"].append(node)

    return roots, warnings
