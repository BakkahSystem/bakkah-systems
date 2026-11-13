from fastapi import HTTPException
from app.core.database import supabase
from app.modules.pmp.schemas.folder import FolderCreate, FolderUpdate

class FolderService:
    @staticmethod
    def create_folder(folder_data: FolderCreate):
        try:
            data = folder_data.model_dump()
            data["space_id"] = str(data["space_id"])
            response = supabase.table("folders").insert(data).execute()
            return response.data[0]
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))

    @staticmethod
    def get_space_folders(space_id: str):
        try:
            response = supabase.table("folders").select("*").eq("space_id", space_id).execute()
            return response.data
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))

    # 🌟 دالة التعديل 🌟
    @staticmethod
    def update_folder(folder_id: str, folder_data: FolderUpdate):
        try:
            data = folder_data.model_dump(exclude_unset=True)
            if not data:
                raise HTTPException(status_code=400, detail="No data provided to update")
                
            response = supabase.table("folders").update(data).eq("id", folder_id).execute()
            if not response.data:
                raise HTTPException(status_code=404, detail="Folder not found")
                
            return response.data[0]
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))

    @staticmethod
    def delete_folder(folder_id: str):
        try:
            supabase.table("folders").delete().eq("id", folder_id).execute()
            return True
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))

    # 🌟 الدالة الجديدة لـ Master Gantt الخاصة بالفولدر 🌟
    @staticmethod
    def get_folder_master_gantt(folder_id: str):
        try:
            # 1. نجيب بيانات الفولدر نفسه
            folder_res = supabase.table("folders").select("*").eq("id", folder_id).execute()
            if not folder_res.data:
                raise HTTPException(status_code=404, detail="Folder not found")
            folder = folder_res.data[0]

            # 2. نجيب المشاريع اللي تابعة للفولدر ده بس
            projects_res = supabase.table("projects").select("*").eq("folder_id", folder_id).execute()
            projects = projects_res.data if projects_res.data else []

            # 3. نجيب المهام الخاصة بالمشاريع دي
            project_ids = [p["id"] for p in projects]
            tasks = []
            if project_ids:
                tasks_res = supabase.table("tasks").select("*").in_("project_id", project_ids).execute()
                tasks = tasks_res.data if tasks_res.data else []

            # 4. نبني الهيكل الشجري (Tree) للفرونت إند
            for proj in projects:
                proj["tasks"] = [t for t in tasks if t.get("project_id") == proj["id"]]

            master_data = [{
                "id": folder["id"],
                "name": folder["name"],
                "type": "folder",
                "projects": projects
            }]

            return master_data
            
        except HTTPException:
            raise
        except Exception as e:
            print(f"Error fetching folder gantt: {e}")
            raise HTTPException(status_code=500, detail="Failed to fetch folder data")