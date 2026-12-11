from collections import Counter

from app.schemas.contracts import (
    ExtractedTask,
    ExtractionWarning,
    ProjectConfig,
)


def validate_task(
    task: ExtractedTask,
    config: ProjectConfig | None = None,
) -> list[ExtractionWarning]:
    """Validate an individual extracted task."""

    warnings: list[ExtractionWarning] = []

    if not task.title.strip():
        warnings.append(
            ExtractionWarning(
                code="EMPTY_TASK_TITLE",
                message="Task title cannot be empty.",
                source=task.source,
            )
        )

    # Only compared when BOTH dates exist in the source. A task that has
    # only a due date is perfectly valid (start_date stays null).
    if (
        task.start_date is not None
        and task.due_date is not None
        and task.start_date > task.due_date
    ):
        warnings.append(
            ExtractionWarning(
                code="INVALID_DATE_RANGE",
                message="Start date is after due date.",
                source=task.source,
            )
        )

    if (
        task.is_milestone
        and task.duration_days is not None
        and task.duration_days > 0
    ):
        warnings.append(
            ExtractionWarning(
                code="MILESTONE_HAS_DURATION",
                message="A milestone usually has zero duration. Please review this value.",
                source=task.source,
            )
        )

    # Validate task dates against the project's timeline (when provided)
    if config:
        for field_name, task_date in (
            ("start_date", task.start_date),
            ("due_date", task.due_date),
        ):
            if task_date is None:
                continue

            if config.project_start_date and task_date < config.project_start_date:
                warnings.append(
                    ExtractionWarning(
                        code="DATE_BEFORE_PROJECT_START",
                        message=(
                            f"{field_name} ({task_date}) is before project start "
                            f"date ({config.project_start_date})."
                        ),
                        field=field_name,
                        raw_value=str(task_date),
                        source=task.source,
                    )
                )

            if config.project_due_date and task_date > config.project_due_date:
                warnings.append(
                    ExtractionWarning(
                        code="DATE_AFTER_PROJECT_DUE",
                        message=(
                            f"{field_name} ({task_date}) is after project due "
                            f"date ({config.project_due_date})."
                        ),
                        field=field_name,
                        raw_value=str(task_date),
                        source=task.source,
                    )
                )

    return warnings


def validate_tasks(
    tasks: list[ExtractedTask],
    config: ProjectConfig | None = None,
) -> list[ExtractionWarning]:
    """Validate a collection of extracted tasks and their relationships."""

    warnings: list[ExtractionWarning] = []

    for task in tasks:
        warnings.extend(validate_task(task, config))

    source_ids = [
        task.source_id
        for task in tasks
        if task.source_id is not None
    ]

    duplicates = {
        source_id
        for source_id, count in Counter(source_ids).items()
        if count > 1
    }

    for task in tasks:
        if task.source_id in duplicates:
            warnings.append(
                ExtractionWarning(
                    code="DUPLICATE_SOURCE_ID",
                    message=f"Duplicate source ID: {task.source_id}",
                    source=task.source,
                )
            )

    existing_ids = set(source_ids)

    for task in tasks:
        if (
            task.parent_source_id is not None
            and task.parent_source_id not in existing_ids
        ):
            warnings.append(
                ExtractionWarning(
                    code="PARENT_NOT_FOUND",
                    message=(
                        f"Parent source ID '{task.parent_source_id}' "
                        "does not exist."
                    ),
                    source=task.source,
                )
            )

    for task in tasks:
        if (
            task.source_id is not None
            and task.source_id == task.parent_source_id
        ):
            warnings.append(
                ExtractionWarning(
                    code="SELF_PARENT_REFERENCE",
                    message="A task cannot be its own parent.",
                    source=task.source,
                )
            )

        if task.depends_on_source_id is not None:
            if (
                task.source_id is not None
                and task.depends_on_source_id == task.source_id
            ):
                warnings.append(
                    ExtractionWarning(
                        code="SELF_DEPENDENCY_REFERENCE",
                        message="A task cannot depend on itself.",
                        field="depends_on_source_id",
                        raw_value=task.depends_on_source_id,
                        source=task.source,
                    )
                )
            elif task.depends_on_source_id not in existing_ids:
                warnings.append(
                    ExtractionWarning(
                        code="DEPENDENCY_NOT_FOUND",
                        message=(
                            f"Dependency source ID '{task.depends_on_source_id}' "
                            "does not exist."
                        ),
                        field="depends_on_source_id",
                        raw_value=task.depends_on_source_id,
                        source=task.source,
                    )
                )

    return warnings