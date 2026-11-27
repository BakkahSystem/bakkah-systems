import os
import asyncio
import inspect
from datetime import datetime, timedelta, timezone
from apscheduler.schedulers.background import BackgroundScheduler
from app.core.database import supabase
from app.modules.pmp.services.email_service import send_real_email

FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000")


def _send_email_safe(to_email: str, subject: str, html_body: str):
    try:
        if inspect.iscoroutinefunction(send_real_email):
            asyncio.run(send_real_email(to_email, subject, html_body))
        else:
            send_real_email(to_email, subject, html_body)
        print(f"📧 Deadline email sent successfully to {to_email}")
    except Exception as email_err:
        print(f"❌ Failed to send deadline email to {to_email}: {email_err}")


def _parse_iso_dt(value: str | None):
    if not value:
        return None
    try:
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            return dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    except Exception:
        return None


def check_approaching_deadlines():
    print("⏳ Scanning for tasks approaching deadlines...")

    now_dt = datetime.now(timezone.utc)
    tomorrow_dt = now_dt + timedelta(hours=24)
    now = now_dt.isoformat()
    tomorrow = tomorrow_dt.isoformat()

    try:
        res = (
            supabase.table("tasks")
            .select("id, title, assignee_id, due_date")
            .neq("status", "Done")
            .gte("due_date", now)
            .lte("due_date", tomorrow)
            .execute()
        )
        tasks = res.data or []

        if not tasks:
            print("✅ No tasks with approaching deadlines right now.")
            return

        for task in tasks:
            assignee_id = task.get("assignee_id")
            if not assignee_id:
                continue

            user_res = supabase.table("profiles").select("email, username").eq("id", assignee_id).execute()
            if not user_res.data:
                continue

            user_data = user_res.data[0]
            user_email = user_data.get("email")
            user_name = user_data.get("username") or "Team Member"

            notif_data = {
                "user_id": assignee_id,
                "title": "Task Deadline Approaching! ⏰",
                "message": f"Your task '{task['title']}' is due soon. Please wrap it up!",
                "is_read": False,
            }
            supabase.table("notifications").insert(notif_data).execute()

            if user_email:
                subject = f"Action Required: Deadline Approaching for '{task['title']}' ⏰"
                due_str = str(task.get("due_date") or "")[:10]
                html_body = f"""
                <div style="font-family: Arial, sans-serif; color: #1F2937; max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 12px; overflow: hidden;">
                    <div style="background-color: #1E5A7A; padding: 20px; text-align: center;">
                        <h2 style="color: #ffffff; margin: 0;">Task Deadline Alert</h2>
                    </div>
                    <div style="padding: 20px;">
                        <p style="font-size: 16px;">Hello <b>{user_name}</b>,</p>
                        <p style="font-size: 16px; color: #4B5563;">This is a friendly reminder that your task is due within the next 24 hours.</p>
                        <div style="background-color: #F8FAFC; padding: 15px; border-left: 4px solid #B03052; border-radius: 4px; margin: 20px 0;">
                            <h3 style="margin: 0 0 5px 0; color: #1E5A7A;">{task['title']}</h3>
                            <p style="margin: 0; font-size: 14px; color: #6B7280;">Due Date: {due_str}</p>
                        </div>
                        <p style="font-size: 14px; color: #6B7280;">Please ensure to update the task status in your dashboard once completed.</p>
                        <br>
                        <div style="text-align: center;">
                            <a href="{FRONTEND_URL.rstrip('/')}/pmp/my-tasks" style="display: inline-block; padding: 12px 24px; background-color: #1E5A7A; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: bold;">View My Tasks</a>
                        </div>
                    </div>
                    <div style="background-color: #F9FAFB; padding: 15px; text-align: center; font-size: 12px; color: #9CA3AF; border-top: 1px solid #e5e7eb;">
                        This is an automated message from Bakkah PMP.<br>Please do not reply to this email.
                    </div>
                </div>
                """
                _send_email_safe(user_email, subject, html_body)

    except Exception as e:
        print(f"❌ Error checking deadlines: {e}")


def _get_workspace_member_ids(space_id: str) -> set[str]:
    member_ids: set[str] = set()
    if not space_id:
        return member_ids

    try:
        space_res = supabase.table("spaces").select("owner_id").eq("id", space_id).execute()
        if space_res.data and space_res.data[0].get("owner_id"):
            member_ids.add(str(space_res.data[0]["owner_id"]))
    except Exception as err:
        print(f"⚠️ Failed fetching space owner for {space_id}: {err}")

    try:
        members_res = supabase.table("space_members").select("user_id").eq("space_id", space_id).execute()
        for row in members_res.data or []:
            if row.get("user_id"):
                member_ids.add(str(row["user_id"]))
    except Exception as err:
        print(f"⚠️ Failed fetching space members for {space_id}: {err}")

    return member_ids


def _already_notified_project_today(user_id: str, project_id: str, cutoff_iso: str) -> bool:
    try:
        existing = (
            supabase.table("notifications")
            .select("id, metadata")
            .eq("user_id", user_id)
            .gte("created_at", cutoff_iso)
            .execute()
        )
        for item in existing.data or []:
            meta = item.get("metadata") or {}
            if meta.get("type") == "project_deadline_warning" and str(meta.get("project_id")) == str(project_id):
                return True
    except Exception:
        return False
    return False


def check_approaching_project_deadlines():
    print("⏳ Scanning for projects approaching deadlines (within 24 hours)...")

    now_dt = datetime.now(timezone.utc)
    window_end_dt = now_dt + timedelta(hours=24)
    cutoff_24h_iso = (now_dt - timedelta(hours=24)).isoformat()

    try:
        projects_res = supabase.table("projects").select("id, name, space_id, due_date, status").not_.is_("due_date", "null").execute()
        projects = projects_res.data or []

        if not projects:
            print("✅ No projects with approaching deadlines right now.")
            return

        matched_any = False

        for project in projects:
            status = (project.get("status") or "").strip().lower()
            if status in ["completed", "done", "archived"]:
                continue

            due_dt = _parse_iso_dt(project.get("due_date"))
            if not due_dt:
                continue

            # لو التاريخ جاي بصيغة YYYY-MM-DD فقط (منتصف الليل UTC)، نعتبره خلال الـ 24 ساعة القادمة إذا كان بين now_dt و window_end_dt
            if not (now_dt <= due_dt <= window_end_dt):
                continue

            matched_any = True
            project_id = str(project["id"])
            project_name = project.get("name") or "Project"
            space_id = str(project.get("space_id") or "")
            due_str = str(project.get("due_date"))[:10]

            member_ids = _get_workspace_member_ids(space_id)
            if not member_ids:
                continue

            profiles_map: dict[str, dict] = {}
            try:
                profiles_res = (
                    supabase.table("profiles")
                    .select("id, email, username")
                    .in_("id", list(member_ids))
                    .execute()
                )
                for p in profiles_res.data or []:
                    profiles_map[str(p["id"])] = p
            except Exception as p_err:
                print(f"⚠️ Failed fetching profiles for project {project_id}: {p_err}")

            for uid in member_ids:
                if _already_notified_project_today(uid, project_id, cutoff_24h_iso):
                    continue

                notif_data = {
                    "user_id": uid,
                    "title": "Project Deadline Approaching! 🚨",
                    "message": f"Project '{project_name}' is due within 24 hours ({due_str}).",
                    "is_read": False,
                    "metadata": {
                        "type": "project_deadline_warning",
                        "project_id": project_id,
                        "space_id": space_id,
                        "due_date": due_str,
                    },
                }
                try:
                    supabase.table("notifications").insert(notif_data).execute()
                except Exception as n_err:
                    # احتياطياً لو عمود metadata لم يُضف بعد في الداتابيز
                    if "metadata" in str(n_err).lower():
                        supabase.table("notifications").insert({
                            "user_id": uid,
                            "title": notif_data["title"],
                            "message": notif_data["message"],
                            "is_read": False,
                        }).execute()
                    else:
                        print(f"❌ Failed inserting project deadline notification for user {uid}: {n_err}")

                profile = profiles_map.get(uid) or {}
                user_email = profile.get("email")
                user_name = profile.get("username") or "Team Member"

                if user_email:
                    subject = f"Project Deadline Warning: '{project_name}' is due in 24 hours 🚨"
                    project_link = f"{FRONTEND_URL.rstrip('/')}/pmp/projects/{project_id}"
                    html_body = f"""
                    <div style="font-family: Arial, sans-serif; color: #1F2937; max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 12px; overflow: hidden;">
                        <div style="background-color: #B03052; padding: 20px; text-align: center;">
                            <h2 style="color: #ffffff; margin: 0;">Project Deadline Warning</h2>
                        </div>
                        <div style="padding: 20px;">
                            <p style="font-size: 16px;">Hello <b>{user_name}</b>,</p>
                            <p style="font-size: 16px; color: #4B5563;">This is an alert that a project in your workspace is due within the next 24 hours.</p>
                            <div style="background-color: #F8FAFC; padding: 15px; border-left: 4px solid #1E5A7A; border-radius: 4px; margin: 20px 0;">
                                <h3 style="margin: 0 0 5px 0; color: #1E5A7A;">{project_name}</h3>
                                <p style="margin: 0; font-size: 14px; color: #6B7280;">Due Date: {due_str}</p>
                            </div>
                            <p style="font-size: 14px; color: #6B7280;">Please review pending tasks and ensure milestones are on track before the deadline.</p>
                            <br>
                            <div style="text-align: center;">
                                <a href="{project_link}" style="display: inline-block; padding: 12px 24px; background-color: #1E5A7A; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: bold;">Open Project</a>
                            </div>
                        </div>
                        <div style="background-color: #F9FAFB; padding: 15px; text-align: center; font-size: 12px; color: #9CA3AF; border-top: 1px solid #e5e7eb;">
                            This is an automated message from Bakkah PMP.<br>Please do not reply to this email.
                        </div>
                    </div>
                    """
                    _send_email_safe(user_email, subject, html_body)

        if not matched_any:
            print("✅ No projects with approaching deadlines right now.")

    except Exception as e:
        print(f"❌ Error checking project deadlines: {e}")


# تهيئة الـ Scheduler
scheduler = BackgroundScheduler()

# فحص المهام والمشاريع كل ساعة لضمان التقاط أي مشروع يتبقى على موعد تسليمه 24 ساعة أو أقل
scheduler.add_job(check_approaching_deadlines, "interval", hours=1)
scheduler.add_job(check_approaching_project_deadlines, "interval", hours=1)