
from datetime import date
from decimal import Decimal

import pytest
from pydantic import ValidationError

from app.schemas.contracts import (
    ExtractedTask,
    ExtractionResponse,
    ExtractionStatus,
    SourceType,
    TaskLevel,
)


def test_create_extracted_task():
    task = ExtractedTask(
        source_id="1",
        title="Project Planning",
        level=TaskLevel.MAIN_STAGE,
        duration_days=Decimal("10"),
    )

    assert task.title == "Project Planning"
    assert task.source_id == "1"
    assert task.duration_days == Decimal("10")


def test_create_task_with_parent():
    task = ExtractedTask(
        source_id="2",
        parent_source_id="1",
        title="Design Phase",
        level=TaskLevel.PHASE,
    )

    assert task.parent_source_id == "1"
    assert task.level == TaskLevel.PHASE


def test_create_task_with_dates():
    task = ExtractedTask(
        source_id="3",
        title="Site Survey",
        start_date=date(2026, 12, 1),
        due_date=date(2026, 12, 10),
    )

    assert task.start_date == date(2026, 12, 1)
    assert task.due_date == date(2026, 12, 10)


def test_task_requires_title():
    with pytest.raises(ValidationError):
        ExtractedTask(title="")


def test_create_extraction_response():
    response = ExtractionResponse(
        status=ExtractionStatus.SUCCESS,
        source_type=SourceType.EXCEL,
        project_name="Test Project",
        tasks=[
            ExtractedTask(
                source_id="1",
                title="Planning",
                level=TaskLevel.MAIN_STAGE,
            )
        ],
        total_tasks=1,
    )

    assert response.status == ExtractionStatus.SUCCESS
    assert response.source_type == SourceType.EXCEL
    assert len(response.tasks) == 1
    assert response.total_tasks == 1
