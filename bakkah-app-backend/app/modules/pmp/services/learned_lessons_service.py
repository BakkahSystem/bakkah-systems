from __future__ import annotations

import datetime
import logging
import uuid
from typing import Any, Dict, List, Optional

from fastapi import HTTPException, status

from app.core.database import supabase

logger = logging.getLogger(__name__)

# Graceful in-memory fallback when project_learned_lessons table is not yet created
_MEM_LESSONS: Dict[str, List[Dict[str, Any]]] = {}


def _now_iso() -> str:
    return datetime.datetime.now(datetime.timezone.utc).isoformat()


class LearnedLessonsService:
    @staticmethod
    def list_lessons(project_id: str) -> List[Dict[str, Any]]:
        try:
            res = (
                supabase.table("project_learned_lessons")
                .select("*")
                .eq("project_id", str(project_id))
                .order("created_at", desc=True)
                .execute()
            )
            return res.data or []
        except Exception as exc:
            logger.debug("Supabase project_learned_lessons unavailable, using memory: %s", exc)
            return list(_MEM_LESSONS.get(str(project_id), []))

    @staticmethod
    def create_lesson(
        project_id: str,
        user_id: str,
        content: str,
        color: str = "amber",
    ) -> Dict[str, Any]:
        clean_content = content.strip()
        if not clean_content:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Learned lesson content cannot be empty.",
            )

        now = _now_iso()
        try:
            res = (
                supabase.table("project_learned_lessons")
                .insert(
                    {
                        "project_id": str(project_id),
                        "user_id": str(user_id),
                        "content": clean_content,
                        "color": color,
                    }
                )
                .execute()
            )
            if res.data:
                return res.data[0]
        except Exception as exc:
            logger.debug("Supabase insert learned lesson failed, using memory: %s", exc)

        note = {
            "id": str(uuid.uuid4()),
            "project_id": str(project_id),
            "user_id": str(user_id),
            "content": clean_content,
            "color": color,
            "created_at": now,
            "updated_at": now,
        }
        _MEM_LESSONS.setdefault(str(project_id), []).insert(0, note)
        return note

    @staticmethod
    def update_lesson(
        project_id: str,
        note_id: str,
        content: Optional[str] = None,
        color: Optional[str] = None,
    ) -> Dict[str, Any]:
        updates: Dict[str, Any] = {"updated_at": _now_iso()}
        if content is not None:
            clean = content.strip()
            if not clean:
                raise HTTPException(status_code=400, detail="Content cannot be empty.")
            updates["content"] = clean
        if color is not None:
            updates["color"] = color

        try:
            res = (
                supabase.table("project_learned_lessons")
                .update(updates)
                .eq("id", str(note_id))
                .eq("project_id", str(project_id))
                .execute()
            )
            if res.data:
                return res.data[0]
        except Exception as exc:
            logger.debug("Supabase update learned lesson failed, using memory: %s", exc)

        notes = _MEM_LESSONS.get(str(project_id), [])
        for note in notes:
            if note["id"] == str(note_id):
                note.update(updates)
                return note
        raise HTTPException(status_code=404, detail="Learned lesson note not found.")

    @staticmethod
    def delete_lesson(project_id: str, note_id: str) -> bool:
        try:
            supabase.table("project_learned_lessons").delete().eq(
                "id", str(note_id)
            ).eq("project_id", str(project_id)).execute()
        except Exception as exc:
            logger.debug("Supabase delete learned lesson failed, using memory: %s", exc)

        notes = _MEM_LESSONS.get(str(project_id), [])
        _MEM_LESSONS[str(project_id)] = [n for n in notes if n["id"] != str(note_id)]
        return True

    @staticmethod
    def get_past_lessons_for_user(
        user_id: str,
        exclude_project_id: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        """Collect learned lessons from all other projects the user has access to."""
        lessons: List[Dict[str, Any]] = []
        proj_names: Dict[str, str] = {}

        try:
            owner_spaces = (
                supabase.table("spaces").select("id").eq("owner_id", user_id).execute().data or []
            )
            member_spaces = (
                supabase.table("space_members").select("space_id").eq("user_id", user_id).execute().data
                or []
            )
            space_ids = list(
                {s["id"] for s in owner_spaces if s.get("id")}
                | {m["space_id"] for m in member_spaces if m.get("space_id")}
            )
            if space_ids:
                projs = (
                    supabase.table("projects")
                    .select("id, name")
                    .in_("space_id", space_ids)
                    .execute()
                    .data
                    or []
                )
                for p in projs:
                    pid = str(p["id"])
                    if exclude_project_id and pid == str(exclude_project_id):
                        continue
                    proj_names[pid] = str(p.get("name") or "Previous Project")
        except Exception as exc:
            logger.debug("Failed loading user projects for learned lessons: %s", exc)

        other_pids = list(proj_names.keys())

        # Try Supabase table first
        if other_pids:
            try:
                res = (
                    supabase.table("project_learned_lessons")
                    .select("*")
                    .in_("project_id", other_pids)
                    .order("created_at", desc=True)
                    .limit(10)
                    .execute()
                )
                for row in res.data or []:
                    pid = str(row.get("project_id") or "")
                    lessons.append(
                        {
                            "project_id": pid,
                            "project_name": proj_names.get(pid, "Previous Project"),
                            "content": str(row.get("content") or "").strip(),
                        }
                    )
            except Exception as exc:
                logger.debug("Supabase past learned lessons query failed, checking memory: %s", exc)

        # Also include any in-memory lessons from other projects
        seen_contents = {(l["project_id"], l["content"]) for l in lessons}
        for pid, notes in _MEM_LESSONS.items():
            if exclude_project_id and pid == str(exclude_project_id):
                continue
            for n in notes:
                if str(n.get("user_id")) == str(user_id) or pid in proj_names:
                    content = str(n.get("content") or "").strip()
                    if content and (pid, content) not in seen_contents:
                        seen_contents.add((pid, content))
                        lessons.append(
                            {
                                "project_id": pid,
                                "project_name": proj_names.get(pid, "Previous Project"),
                                "content": content,
                            }
                        )

        return [l for l in lessons if l["content"]][:10]

    @staticmethod
    def notify_past_learned_lessons(
        user_id: str,
        new_project_id: str,
        new_project_name: str,
    ) -> Optional[Dict[str, Any]]:
        """Send a notification containing learned lessons from past projects when a new project starts."""
        past_lessons = LearnedLessonsService.get_past_lessons_for_user(
            user_id=user_id,
            exclude_project_id=new_project_id,
        )
        if not past_lessons:
            return None

        preview_lines = [
            f"• [{item['project_name']}] {item['content'][:140]}"
            for item in past_lessons[:5]
        ]
        if len(past_lessons) > 5:
            preview_lines.append(f"... and {len(past_lessons) - 5} more lesson(s).")

        notif_payload = {
            "user_id": str(user_id),
            "title": f"Lessons Learned for {new_project_name}",
            "message": "Remember these lessons from your past projects:\n" + "\n".join(preview_lines),
            "is_read": False,
            "metadata": {
                "type": "learned_lessons",
                "new_project_id": str(new_project_id),
                "lessons_count": len(past_lessons),
            },
        }
        try:
            res = supabase.table("notifications").insert(notif_payload).execute()
            return res.data[0] if res.data else notif_payload
        except Exception as exc:
            logger.warning("Failed to insert learned lessons notification: %s", exc)
            return None
