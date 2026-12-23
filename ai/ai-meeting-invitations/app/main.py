"""
FastAPI entrypoint for the standalone Meeting & Email Invitation AI service.
"""
from dotenv import load_dotenv
from fastapi import FastAPI

from app.meetings.router import router as meetings_router
from app.meetings.schemas import CONTRACT_VERSION

load_dotenv()

app = FastAPI(
    title="Bakkah AI - Meeting Invitations",
    version=CONTRACT_VERSION,
)


@app.get("/health", tags=["health"])
def health_check() -> dict[str, str]:
    return {"status": "ok", "contract_version": CONTRACT_VERSION}


app.include_router(meetings_router)