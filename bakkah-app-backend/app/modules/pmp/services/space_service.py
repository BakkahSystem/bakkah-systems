from fastapi import HTTPException
from app.core.database import supabase
from app.modules.pmp.schemas.space import SpaceCreate, SpaceUpdate

class SpaceService:
    @staticmethod
    def create_space(space_data: SpaceCreate, user_id: str):
        try:
            data = space_data.model_dump()
            data["owner_id"] = user_id
            
            response = supabase.table("spaces").insert(data).execute()
            return response.data[0]
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))

    @staticmethod
    def get_spaces(user_id: str):
        try:
            owner_spaces_res = supabase.table("spaces").select("*").eq("owner_id", user_id).execute()
            owner_spaces = owner_spaces_res.data
            
            memberships_res = supabase.table("space_members").select("space_id").eq("user_id", user_id).execute()
            member_space_ids = [m["space_id"] for m in memberships_res.data]
            
            member_spaces = []
            if member_space_ids:
                member_spaces_res = supabase.table("spaces").select("*").in_("id", member_space_ids).execute()
                member_spaces = member_spaces_res.data
                
            all_spaces = {s["id"]: s for s in owner_spaces + member_spaces}.values()
            return list(all_spaces)
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))

    # 🌟 دالة التعديل الجديدة 🌟
    @staticmethod
    def update_space(space_id: str, space_data: SpaceUpdate):
        try:
            # exclude_unset=True عشان نبعت بس الحقول اللي اتغيرت وموجودة في الـ Request
            data = space_data.model_dump(exclude_unset=True)
            if not data:
                raise HTTPException(status_code=400, detail="No data provided to update")
                
            response = supabase.table("spaces").update(data).eq("id", space_id).execute()
            if not response.data:
                raise HTTPException(status_code=404, detail="Space not found")
                
            return response.data[0]
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))

    @staticmethod
    def delete_space(space_id: str):
        try:
            response = supabase.table("spaces").delete().eq("id", space_id).execute()
            return True
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))

    @staticmethod
    def get_master_gantt_data(space_id: str):
        try:
            # 1. نجيب كل الفولدرات اللي في الـ Space
            folders_res = supabase.table("folders").select("*").eq("space_id", space_id).execute()
            folders = folders_res.data if folders_res.data else []

            # 2. نجيب كل المشاريع اللي في الـ Space
            projects_res = supabase.table("projects").select("*").eq("space_id", space_id).execute()
            projects = projects_res.data if projects_res.data else []

            # 3. نجيب كل المهام اللي تخص المشاريع دي
            project_ids = [p["id"] for p in projects]
            tasks = []
            if project_ids:
                # بنقسمهم عشان لو الـ list كبيرة
                tasks_res = supabase.table("tasks").select("*").in_("project_id", project_ids).execute()
                tasks = tasks_res.data if tasks_res.data else []

            # 4. بناء الهيكل الهرمي (Tree Structure) للفرونت إند
            # هنقسم المشاريع اللي جوة فولدرات واللي بره الفولدرات
            master_data = []

            # تجميع المشاريع اللي جوة فولدرات
            for folder in folders:
                folder_projects = [p for p in projects if p.get("folder_id") == folder["id"]]
                
                # تجميع المهام جوة كل مشروع
                for proj in folder_projects:
                    proj["tasks"] = [t for t in tasks if t.get("project_id") == proj["id"]]
                
                master_data.append({
                    "id": folder["id"],
                    "name": folder["name"],
                    "type": "folder",
                    "projects": folder_projects
                })

            # تجميع المشاريع المستقلة (اللي ملهاش فولدر)
            standalone_projects = [p for p in projects if not p.get("folder_id")]
            for proj in standalone_projects:
                proj["tasks"] = [t for t in tasks if t.get("project_id") == proj["id"]]
                
            if standalone_projects:
                master_data.append({
                    "id": "standalone",
                    "name": "Standalone Projects",
                    "type": "folder",
                    "projects": standalone_projects
                })

            return master_data

        except Exception as e:
            print(f"Error fetching master gantt: {e}")
            raise HTTPException(status_code=500, detail="Failed to fetch master gantt data")