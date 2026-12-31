from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

# Core Imports
from app.core.config import settings
from app.core.scheduler import scheduler

from app.modules.tools.routers.pdf_router import router as pdf_router

# PMP Routers
from app.modules.pmp.routers import (
    activities, attachments, comments, members,
    notifications, projects, spaces, tasks, teams, folders, expenses, ai_health, excel_export, excel_import, project_chat, learned_lessons
)

# Admin & Public Routers
from app.modules.admin.routers import contacts as admin_contacts_router
from app.modules.public.routers import contacts as public_contacts_router
from app.modules.pmp.routers import meetings as pmp_meetings_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    scheduler.start()
    yield
    scheduler.shutdown()


app = FastAPI(title=settings.PROJECT_NAME, lifespan=lifespan)

app.router.redirect_slashes = True

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "https://bakkah-frontend-1000661920451.europe-west1.run.app"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ==========================================
# 1. PMP Routes (نظام إدارة المشاريع)
# ==========================================
app.include_router(spaces.router, prefix="/api/pmp")
app.include_router(folders.router, prefix="/api/pmp")
app.include_router(projects.router, prefix="/api/pmp")
app.include_router(tasks.router, prefix="/api/pmp")
app.include_router(expenses.router, prefix="/api/pmp")
app.include_router(ai_health.router, prefix="/api/pmp")
app.include_router(project_chat.router, prefix="/api/pmp")
app.include_router(learned_lessons.router, prefix="/api/pmp")
app.include_router(excel_import.router, prefix="/api/pmp")
app.include_router(excel_export.router, prefix="/api/pmp")
app.include_router(excel_import.auto_router, prefix="/api/pmp")
app.include_router(comments.router, prefix="/api/pmp")
app.include_router(attachments.router, prefix="/api/pmp/attachments", tags=["Attachments"])
app.include_router(activities.router, prefix="/api/pmp")
app.include_router(notifications.router, prefix="/api/pmp")
app.include_router(members.router, prefix="/api/pmp")
app.include_router(teams.router, prefix="/api/pmp")

# ==========================================
# 2. Admin Routes (لوحة تحكم الإدارة)
# ==========================================
app.include_router(admin_contacts_router.router, prefix="/api")

# ==========================================
# 3. Public Routes (مسارات الموقع العام للزوار)
# ==========================================
app.include_router(public_contacts_router.router, prefix="/api")

# ==========================================
# 4. Tools Routes (مسارات الأدوات)
# ==========================================
app.include_router(pdf_router, prefix="/api")

app.include_router(pmp_meetings_router.router, prefix="/api")


@app.get("/")
def root():
    return {"message": "Bakkah API is running with Clean Architecture!"}