
from datetime import date
from decimal import Decimal

from app.schemas.contracts import (
    ExtractedTask,
    TaskLevel,
)
from app.validation.validators import (
    validate_task,
    validate_tasks,
)


def test_valid_task():
    task = ExtractedTask(
        source_id="1",
        title="Planning",
        level=TaskLevel.MAIN_STAGE,
        duration_days=Decimal("10"),
    )

    warnings = validate_task(task)

    assert warnings == []


def test_invalid_date_range():
    task = ExtractedTask(
        source_id="2",
        title="Design",
        start_date=date(2026, 12, 10),
        due_date=date(2026, 12, 5),
    )

    warnings = validate_task(task)

    assert any(
        warning.code == "INVALID_DATE_RANGE"
        for warning in warnings
    )


def test_duplicate_source_ids():
    tasks = [
        ExtractedTask(source_id="1", title="Planning"),
        ExtractedTask(source_id="1", title="Design"),
    ]

    warnings = validate_tasks(tasks)

    assert sum(
        warning.code == "DUPLICATE_SOURCE_ID"
        for warning in warnings
    ) == 2


def test_missing_parent_reference():
    task = ExtractedTask(
        source_id="2",
        parent_source_id="999",
        title="Design",
    )

    warnings = validate_tasks([task])

    assert any(
        warning.code == "PARENT_NOT_FOUND"
        for warning in warnings
    )


def test_milestone_with_duration():
    task = ExtractedTask(
        source_id="3",
        title="Client Approval",
        is_milestone=True,
        duration_days=Decimal("5"),
    )

    warnings = validate_task(task)

    assert any(
        warning.code == "MILESTONE_HAS_DURATION"
        for warning in warnings
    )
