from fastapi import APIRouter, Depends
from typing import List
from app.modules.pmp.schemas.folder import FolderCreate, FolderResponse, FolderUpdate
from app.modules.pmp.services.folder_service import FolderService
from app.api.dependencies import get_current_user

router = APIRouter(prefix="/folders", tags=["Folders"])

@router.post("/", response_model=FolderResponse)
async def create_folder(folder: FolderCreate, current_user = Depends(get_current_user)):
    return FolderService.create_folder(folder)

@router.get("/{space_id}", response_model=List[FolderResponse])
async def get_space_folders(space_id: str, current_user = Depends(get_current_user)):
    return FolderService.get_space_folders(space_id)

# 🌟 الـ Endpoint الجديدة للتعديل 🌟
@router.patch("/{folder_id}", response_model=FolderResponse)
async def update_folder(folder_id: str, folder: FolderUpdate, current_user = Depends(get_current_user)):
    return FolderService.update_folder(folder_id, folder)

@router.delete("/{folder_id}")
async def delete_folder(folder_id: str, current_user = Depends(get_current_user)):
    FolderService.delete_folder(folder_id)
    return {"message": "Folder deleted successfully"}

# 🌟 الـ Endpoint الجديدة لـ Master Gantt الخاصة بالفولدر 🌟
@router.get("/{folder_id}/master-gantt")
async def get_folder_master_gantt(folder_id: str, current_user = Depends(get_current_user)):
    return FolderService.get_folder_master_gantt(folder_id)