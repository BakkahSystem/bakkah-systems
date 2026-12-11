
from app.schemas.contracts import ExtractedTask, TaskLevel
from app.services.hierarchy_builder import (
    build_hierarchy,
    infer_parent_source_ids,
)


def test_build_nested_hierarchy():
    tasks = [
        ExtractedTask(
            source_id="1",
            title="Main Stage",
            level=TaskLevel.MAIN_STAGE,
        ),
        ExtractedTask(
            source_id="2",
            parent_source_id="1",
            title="Phase",
            level=TaskLevel.PHASE,
        ),
        ExtractedTask(
            source_id="3",
            parent_source_id="2",
            title="Task",
            level=TaskLevel.TASK,
        ),
        ExtractedTask(
            source_id="4",
            parent_source_id="3",
            title="Sub-task",
            level=TaskLevel.SUB_TASK,
        ),
    ]

    roots, warnings = build_hierarchy(tasks)

    assert len(roots) == 1
    assert roots[0]["task"].title == "Main Stage"
    assert roots[0]["children"][0]["task"].title == "Phase"
    assert (
        roots[0]["children"][0]["children"][0]["task"].title
        == "Task"
    )
    assert warnings == []


def test_missing_parent():
    tasks = [
        ExtractedTask(
            source_id="1",
            parent_source_id="999",
            title="Orphan Task",
        )
    ]

    roots, warnings = build_hierarchy(tasks)

    assert len(roots) == 1
    assert any(w.code == "PARENT_NOT_FOUND" for w in warnings)


def test_duplicate_source_ids():
    tasks = [
        ExtractedTask(source_id="1", title="Task A"),
        ExtractedTask(source_id="1", title="Task B"),
    ]

    roots, warnings = build_hierarchy(tasks)

    assert len(roots) == 2
    assert any(w.code == "DUPLICATE_SOURCE_ID" for w in warnings)


def test_self_parent_reference():
    tasks = [
        ExtractedTask(
            source_id="1",
            parent_source_id="1",
            title="Invalid Task",
        )
    ]

    roots, warnings = build_hierarchy(tasks)

    assert len(roots) == 1
    assert any(
        w.code == "SELF_PARENT_REFERENCE"
        for w in warnings
    )


def test_circular_reference():
    tasks = [
        ExtractedTask(
            source_id="1",
            parent_source_id="2",
            title="Task A",
        ),
        ExtractedTask(
            source_id="2",
            parent_source_id="1",
            title="Task B",
        ),
    ]

    roots, warnings = build_hierarchy(tasks)

    assert len(roots) >= 1
    assert any(
        w.code == "CIRCULAR_REFERENCE"
        for w in warnings
    )


def test_infer_parent_ids_from_levels():
    tasks = [
        ExtractedTask(
            source_id="1",
            title="Main Stage",
            level=TaskLevel.MAIN_STAGE,
        ),
        ExtractedTask(
            source_id="2",
            title="Phase",
            level=TaskLevel.PHASE,
        ),
        ExtractedTask(
            source_id="3",
            title="Task",
            level=TaskLevel.TASK,
        ),
        ExtractedTask(
            source_id="4",
            title="Sub-task",
            level=TaskLevel.SUB_TASK,
        ),
    ]

    inferred, warnings = infer_parent_source_ids(tasks)

    assert inferred[0].parent_source_id is None
    assert inferred[1].parent_source_id == "1"
    assert inferred[2].parent_source_id == "2"
    assert inferred[3].parent_source_id == "3"
    assert warnings == []


def test_no_inference_when_all_tasks_have_same_level():
    tasks = [
        ExtractedTask(
            source_id="1",
            title="Task A",
            level=TaskLevel.TASK,
        ),
        ExtractedTask(
            source_id="2",
            title="Task B",
            level=TaskLevel.TASK,
        ),
    ]

    inferred, warnings = infer_parent_source_ids(tasks)

    assert all(task.parent_source_id is None for task in inferred)
    assert warnings == []


def test_task_without_clear_parent_remains_independent():
    tasks = [
        ExtractedTask(
            source_id="1",
            title="Main Stage",
            level=TaskLevel.MAIN_STAGE,
        ),
        ExtractedTask(
            source_id="2",
            title="Unclassified Row",
            level=None,
        ),
        ExtractedTask(
            source_id="3",
            title="Independent Task",
            level=TaskLevel.TASK,
        ),
    ]

    inferred, warnings = infer_parent_source_ids(tasks)

    assert inferred[2].parent_source_id is None
    assert warnings == []


def test_existing_parent_is_preserved():
    tasks = [
        ExtractedTask(
            source_id="1",
            title="Main Stage",
            level=TaskLevel.MAIN_STAGE,
        ),
        ExtractedTask(
            source_id="2",
            title="Another Main Stage",
            level=TaskLevel.MAIN_STAGE,
        ),
        ExtractedTask(
            source_id="3",
            parent_source_id="1",
            title="Phase",
            level=TaskLevel.PHASE,
        ),
    ]

    inferred, warnings = infer_parent_source_ids(tasks)

    assert inferred[2].parent_source_id == "1"
    assert warnings == []


def test_duplicate_parent_id_prevents_inference():
    tasks = [
        ExtractedTask(
            source_id="1",
            title="Main Stage A",
            level=TaskLevel.MAIN_STAGE,
        ),
        ExtractedTask(
            source_id="1",
            title="Main Stage B",
            level=TaskLevel.MAIN_STAGE,
        ),
        ExtractedTask(
            source_id="2",
            title="Phase",
            level=TaskLevel.PHASE,
        ),
    ]

    inferred, warnings = infer_parent_source_ids(tasks)

    assert inferred[2].parent_source_id is None
    assert any(
        warning.code == "HIERARCHY_INFERENCE_SKIPPED"
        for warning in warnings
    )


def test_missing_source_id_prevents_inference():
    tasks = [
        ExtractedTask(
            source_id="1",
            title="Main Stage",
            level=TaskLevel.MAIN_STAGE,
        ),
        ExtractedTask(
            title="Phase",
            level=TaskLevel.PHASE,
        ),
    ]

    inferred, warnings = infer_parent_source_ids(tasks)

    assert inferred[1].parent_source_id is None
    assert any(
        warning.code == "HIERARCHY_INFERENCE_SKIPPED"
        for warning in warnings
    )
