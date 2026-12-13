"""
Deterministic reader for WBS trees drawn with shapes (diagram templates).

Some WBS templates keep the tree in text boxes instead of cells, e.g.
"1 Activity Title", "1.1 Task", "1.1.1 Subtask". The WBS number at the start
of each text is the only reliable hierarchy information, so it is used as
source_id and the existing dotted-WBS hierarchy rule builds the tree.
No LLM is involved and nothing is guessed.
"""
import re

from app.excel.mapping_applier import normalize_digits
from app.schemas.contracts import (
    ExtractedTask,
    ExtractionWarning,
    SourceReference,
    WarningSeverity,
)

_WBS_TEXT = re.compile(r"^(\d+(?:\.\d+)*)[\s.:\-)]+(.+)$")
MIN_SHAPES = 3


def tasks_from_drawing_texts(
    texts: list[str],
    file_name: str,
    sheet_name: str,
) -> tuple[list[ExtractedTask], list[ExtractionWarning]]:
    tasks: list[ExtractedTask] = []
    seen: set[str] = set()

    for index, raw in enumerate(texts, start=1):
        match = _WBS_TEXT.match(normalize_digits(" ".join(raw.split())))
        if not match:
            continue

        wbs, title = match.group(1), match.group(2).strip()

        if wbs in seen:
            continue
        seen.add(wbs)

        tasks.append(
            ExtractedTask(
                source_id=wbs,
                title=title,
                source=SourceReference(
                    file_name=file_name,
                    sheet_name=sheet_name,
                    row_number=None,
                    source_id=wbs,
                ),
            )
        )

    if len(tasks) < MIN_SHAPES:
        return [], []

    return tasks, [
        ExtractionWarning(
            code="DIAGRAM_SOURCE",
            message=(
                f"Sheet '{sheet_name}' draws the WBS with shapes, not cells. "
                "Only the WBS number and title could be extracted; dates, "
                "owners and durations are not available in this layout."
            ),
            severity=WarningSeverity.INFO,
            raw_value=None,
        )
    ]