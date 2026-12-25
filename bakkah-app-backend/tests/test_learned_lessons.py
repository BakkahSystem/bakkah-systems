from unittest.mock import MagicMock, patch

from app.modules.pmp.services.learned_lessons_service import (
    LearnedLessonsService,
    _MEM_LESSONS,
)


def test_learned_lessons_crud_and_new_project_notification():
    _MEM_LESSONS.clear()
    user_id = "user-test-1"
    old_project_id = "proj-old-1"
    new_project_id = "proj-new-2"

    created = LearnedLessonsService.create_lesson(
        project_id=old_project_id,
        user_id=user_id,
        content="Always confirm dependencies before starting QA.",
        color="amber",
    )
    assert created["project_id"] == old_project_id
    assert created["color"] == "amber"

    listed = LearnedLessonsService.list_lessons(old_project_id)
    assert any(n["id"] == created["id"] for n in listed)

    updated = LearnedLessonsService.update_lesson(
        project_id=old_project_id,
        note_id=created["id"],
        content="Always confirm dependencies and milestone dates before QA.",
        color="emerald",
    )
    assert updated["color"] == "emerald"
    assert "milestone dates" in updated["content"]

    inserted_notifications = []

    fake_table = MagicMock()
    fake_table.insert.side_effect = lambda payload: (
        inserted_notifications.append(payload)
        or MagicMock(execute=MagicMock(return_value=MagicMock(data=[payload])))
    )

    with patch("app.modules.pmp.services.learned_lessons_service.supabase") as mock_sb:
        mock_sb.table.side_effect = lambda name: fake_table if name == "notifications" else MagicMock(
            select=MagicMock(return_value=MagicMock(
                eq=MagicMock(return_value=MagicMock(execute=MagicMock(return_value=MagicMock(data=[])))),
                in_=MagicMock(return_value=MagicMock(execute=MagicMock(return_value=MagicMock(data=[])))),
            ))
        )
        notif = LearnedLessonsService.notify_past_learned_lessons(
            user_id=user_id,
            new_project_id=new_project_id,
            new_project_name="Website Redesign v2",
        )

    assert notif is not None
    assert len(inserted_notifications) == 1
    assert "Website Redesign v2" in inserted_notifications[0]["title"]
    assert "milestone dates" in inserted_notifications[0]["message"]
    assert inserted_notifications[0]["metadata"]["type"] == "learned_lessons"

    LearnedLessonsService.delete_lesson(old_project_id, created["id"])
    assert LearnedLessonsService.list_lessons(old_project_id) == []
