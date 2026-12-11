import json
import os
import secrets
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import Optional

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile
from pydantic import ValidationError

from app.schemas.contracts import ExtractionResponse, ProjectConfig
from app.services.extraction_service import extract_from_spreadsheet

load_dotenv()

MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB
SUPPORTED_EXTENSIONS = {".xlsx", ".csv"}

app = FastAPI(
    title="AI Project Extraction Service",
    description="AI-powered project data extraction for Bakkah PMP System",
    version="1.1.0",
)


def verify_api_key(x_api_key: Optional[str] = Header(default=None)) -> None:
    """
    Optional shared secret between Backend and AI service.
    Enabled only when AI_SERVICE_API_KEY is set in .env.
    """

    expected = os.getenv("AI_SERVICE_API_KEY")

    if expected and not secrets.compare_digest(x_api_key or "", expected):
        raise HTTPException(status_code=401, detail="Invalid or missing API key.")


@app.get("/")
def root():
    return {"message": "AI Project Extraction Service is running", "status": "healthy"}


@app.get("/health")
def health_check():
    return {"status": "ok", "service": "ai-project-extraction"}


@app.post(
    "/api/v1/extraction/spreadsheet",
    response_model=ExtractionResponse,
    dependencies=[Depends(verify_api_key)],
)
def extract_spreadsheet(
    file: UploadFile = File(...),
    config: Optional[str] = Form(
        default=None,
        description=(
            'Optional JSON with the project\'s allowed values and timeline, e.g. '
            '{"statuses": ["To Do","In Progress","Done"], '
            '"priorities": ["Low","Medium","High"], '
            '"project_start_date": "2026-01-01", '
            '"project_due_date": "2027-07-15"}'
        ),
    ),
):
    original_filename = (file.filename or "").replace("\\", "/")
    safe_filename = Path(original_filename).name
    extension = Path(safe_filename).suffix.lower()

    if extension not in SUPPORTED_EXTENSIONS:
        raise HTTPException(
            status_code=415,
            detail="Unsupported file format. Please upload an XLSX or CSV file.",
        )

    try:
        project_config = ProjectConfig(**json.loads(config)) if config else ProjectConfig()
    except (json.JSONDecodeError, ValidationError, TypeError) as exc:
        raise HTTPException(status_code=422, detail=f"Invalid config: {exc}")

    try:
        with TemporaryDirectory() as temp_dir:
            temp_file_path = Path(temp_dir) / safe_filename
            total_size = 0

            with temp_file_path.open("wb") as temp_file:
                while True:
                    chunk = file.file.read(1024 * 1024)

                    if not chunk:
                        break

                    total_size += len(chunk)

                    if total_size > MAX_FILE_SIZE:
                        raise HTTPException(
                            status_code=413,
                            detail="File size exceeds the 10 MB limit.",
                        )

                    temp_file.write(chunk)

            if total_size == 0:
                raise HTTPException(status_code=400, detail="Uploaded file is empty.")

            return extract_from_spreadsheet(temp_file_path, project_config)

    finally:
        file.file.close()