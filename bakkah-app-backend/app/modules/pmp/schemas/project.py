from pydantic import BaseModel
from typing import Optional, List
from uuid import UUID

class ProjectCreate(BaseModel):
    name: str
    space_id: UUID
    folder_id: Optional[UUID] = None
    status: str = "Planning"
    start_date: Optional[str] = None
    due_date: Optional[str] = None
    budget: Optional[float] = 0.0
    currency: Optional[str] = "USD"

class ProjectResponse(ProjectCreate):
    id: UUID
    owner_id: UUID
    statuses: Optional[List[str]] = None

    class Config:
        from_attributes = True

class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    statuses: Optional[List[str]] = None
    start_date: Optional[str] = None
    due_date: Optional[str] = None
    status: Optional[str] = None
    budget: Optional[float] = None
    currency: Optional[str] = None