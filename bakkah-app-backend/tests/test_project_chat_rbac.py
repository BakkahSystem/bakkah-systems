from unittest.mock import patch

import pytest
from fastapi import HTTPException

from app.modules.pmp.services.project_chat_tools import (
    build_tool_schemas,
    get_budget_summary,
)


def _tool_names(role: str) -> set[str]:
    return {t["function"]["name"] for t in build_tool_schemas(role)}


def test_budget_tool_hidden_from_member():
    names = _tool_names("member")
    assert "get_budget_summary" not in names
    assert "get_project_task_summary" in names
    assert "list_delayed_tasks" in names
    assert "get_team_or_member_workload" in names
    assert "draft_meeting_invitation" in names


@pytest.mark.parametrize("role", ["owner", "admin"])
def test_budget_tool_visible_to_owner_and_admin(role: str):
    names = _tool_names(role)
    assert "get_budget_summary" in names


def test_get_budget_summary_raises_403_for_member():
    fake_project = {"id": "proj-1", "name": "Demo", "budget": 50000, "currency": "USD"}
    with patch(
        "app.modules.pmp.services.project_chat_tools.resolve_project_role",
        return_value=(fake_project, "member"),
    ):
        with pytest.raises(HTTPException) as exc_info:
            get_budget_summary("proj-1", "member-user-id")
        assert exc_info.value.status_code == 403
