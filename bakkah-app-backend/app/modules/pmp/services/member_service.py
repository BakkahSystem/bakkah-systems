import os
from fastapi import HTTPException
from app.core.database import supabase
from app.modules.pmp.schemas.member import SpaceMemberCreate, InvitationCreate
from app.modules.pmp.services.email_service import send_real_email

FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000")


class MemberService:
    @staticmethod
    def get_space_members(space_id: str):
        response = supabase.table("space_members").select("*").eq("space_id", space_id).execute()
        members = response.data or []
        if not members:
            return []

        user_ids = list({str(m["user_id"]) for m in members if m.get("user_id")})
        profile_map: dict[str, dict[str, str]] = {}

        if user_ids:
            try:
                profiles_res = (
                    supabase.table("profiles")
                    .select("id, username, email")
                    .in_("id", user_ids)
                    .execute()
                )
                for p in profiles_res.data or []:
                    pid = str(p.get("id") or "")
                    if pid:
                        profile_map[pid] = {
                            "username": (p.get("username") or "").strip(),
                            "email": (p.get("email") or "").strip(),
                        }
            except Exception as e:
                print("Profiles fetch warning in get_space_members:", e)

        enriched = []
        for m in members:
            uid = str(m.get("user_id") or "")
            prof = profile_map.get(uid, {})
            resolved_name = (
                prof.get("username")
                or prof.get("email")
                or m.get("name")
                or (f"Team Member {uid[:4]}" if uid else "Unknown User")
            )
            enriched.append({
                **m,
                "name": resolved_name,
                "username": prof.get("username") or m.get("username"),
                "email": prof.get("email") or m.get("email"),
            })

        return enriched

    @staticmethod
    def create_invitation(data: InvitationCreate, user_id: str, background_tasks):
        space_id_str = str(data.space_id)
        normalized_email = data.email.strip().lower()

        existing_invite = (
            supabase.table("invitations")
            .select("*")
            .eq("space_id", space_id_str)
            .ilike("email", normalized_email)
            .execute()
        )

        if existing_invite.data:
            old_invite = existing_invite.data[0]
            if old_invite["status"] == "pending":
                raise HTTPException(status_code=400, detail="Invitation already pending for this email.")
            else:
                supabase.table("invitations").delete().eq("id", old_invite["id"]).execute()

        dump = data.model_dump()
        dump["space_id"] = space_id_str
        dump["email"] = normalized_email
        dump["created_by"] = user_id

        try:
            response = supabase.table("invitations").insert(dump).execute()
            invite = response.data[0]

            # جلب اسم المساحة إن أمكن
            space_name = "a workspace"
            try:
                space_res = supabase.table("spaces").select("name").eq("id", space_id_str).execute()
                if space_res.data and space_res.data[0].get("name"):
                    space_name = space_res.data[0]["name"]
            except Exception:
                pass

            # إرسال إشعار داخل الموقع إذا كان المدعو يملك حساباً في profiles
            try:
                profile_res = (
                    supabase.table("profiles")
                    .select("id")
                    .ilike("email", normalized_email)
                    .execute()
                )
                if profile_res.data:
                    invited_user_id = profile_res.data[0]["id"]
                    supabase.table("notifications").insert({
                        "user_id": invited_user_id,
                        "title": "Workspace Invitation",
                        "message": f"You have been invited to join '{space_name}' as {data.role}.",
                        "is_read": False,
                        "metadata": {
                            "type": "workspace_invitation",
                            "invitation_id": str(invite["id"]),
                            "space_id": space_id_str,
                            "role": data.role,
                        },
                    }).execute()
            except Exception as notif_err:
                print("In-app invitation notification warning:", notif_err)

            invite_token = invite.get("token") or invite["id"]
            invite_link = f"{FRONTEND_URL.rstrip('/')}/pmp/invitations/{invite_token}"

            html_body = f"""
            <h3>You have been invited!</h3>
            <p>You have been invited to join <b>{space_name}</b> on Bakkah PMP as a <b>{data.role}</b>.</p>
            <a href="{invite_link}" style="display:inline-block; padding:10px 20px; background:#1E5A7A; color:#fff; text-decoration:none; border-radius:8px;">View Invitation</a>
            """
            background_tasks.add_task(send_real_email, normalized_email, "Workspace Invitation - Bakkah PMP", html_body)

            return invite
        except HTTPException:
            raise
        except Exception as e:
            if "duplicate key" in str(e).lower():
                raise HTTPException(status_code=400, detail="Invitation already sent to this email.")
            raise HTTPException(status_code=400, detail=str(e))

    @staticmethod
    def get_space_invitations(space_id: str):
        response = (
            supabase.table("invitations")
            .select("*")
            .eq("space_id", space_id)
            .eq("status", "pending")
            .execute()
        )
        return response.data

    @staticmethod
    def respond_to_invitation(invite_id: str, user_id: str, action: str):
        if action not in ["accept", "decline"]:
            raise HTTPException(status_code=400, detail="Invalid action. Must be 'accept' or 'decline'.")

        invite_res = supabase.table("invitations").select("*").eq("id", invite_id).execute()
        if not invite_res.data:
            raise HTTPException(status_code=404, detail="Invitation not found")

        invite = invite_res.data[0]
        if invite["status"] != "pending":
            raise HTTPException(status_code=400, detail="Invitation already processed")

        new_status = "accepted" if action == "accept" else "declined"
        supabase.table("invitations").update({"status": new_status}).eq("id", invite_id).execute()

        if action == "accept":
            existing_member = (
                supabase.table("space_members")
                .select("user_id")
                .eq("space_id", invite["space_id"])
                .eq("user_id", user_id)
                .execute()
            )
            if not existing_member.data:
                supabase.table("space_members").insert({
                    "space_id": invite["space_id"],
                    "user_id": user_id,
                    "role": invite["role"],
                }).execute()

        notification_title = "Invitation Accepted" if action == "accept" else "Invitation Declined"
        notification_msg = f"{invite['email']} has {new_status} your workspace invitation."

        supabase.table("notifications").insert({
            "user_id": invite["created_by"],
            "title": notification_title,
            "message": notification_msg,
            "is_read": False,
        }).execute()

        return {"message": f"Invitation {new_status} successfully", "space_id": invite["space_id"]}