"""Project Excel export options shared by the API, data loader and workbook."""

from enum import StrEnum


class ExportScope(StrEnum):
    ALL = "all"
    TASKS = "tasks"
    GANTT = "gantt"
    METRICS = "metrics"
    COST = "cost"

    def includes(self, sheet: "ExportScope") -> bool:
        return self == ExportScope.ALL or self == sheet
