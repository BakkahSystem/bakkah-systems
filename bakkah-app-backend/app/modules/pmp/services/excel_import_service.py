import contextlib
import datetime
import importlib
import json
import os
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import Any, Dict, List, Optional
import httpx
from fastapi import HTTPException, UploadFile, status

from app.core.config import settings
from app.core.database import supabase
from app.modules.pmp.schemas.excel_import import (
    ExcelImportResult,
    ExcelImportWarningItem,
)
from app.modules.pmp.services.ai_health_context import (
    invalidate_project_dashboard_cache,
    verify_project_access,
)

SUPPORTED_EXTENSIONS = {".xlsx", ".csv"}
MAX_IMPORT_BYTES = 10 * 1024 * 1024  # 10 MB
HOURS_PER_DAY = 8.0

_EXTRACTION_LOADED = False
_EXTRACT_FN = None
_PROJECT_CONFIG_CLS = None


def _find_extraction_root_dir() -> Optional[Path]:
    current = Path(__file__).resolve()
    for parent in current.parents:
        candidates = [
            parent / "ai" / "ai-project-extraction",
            parent / "ai" / "ai_project_extraction",
            parent / "bakkah-app-ai" / "ai-project-extraction",
            parent / "ai-project-extraction",
        ]
        for candidate in candidates:
            if (candidate / "app" / "services" / "extraction_service.py").exists():
                return candidate
    return None


@contextlib.contextmanager
def _temporary_sys_path(path: Path):
    path_str = str(path)
    ext_app_str = str(path / "app")
    added_sys = False
    added_app_path = False

    if path_str not in sys.path:
        sys.path.insert(0, path_str)
        added_sys = True

    existing_app = sys.modules.get("app")
    app_path_obj = getattr(existing_app, "__path__", None) if existing_app is not None else None
    inner_list = getattr(app_path_obj, "_path", app_path_obj)

    if isinstance(inner_list, list) and ext_app_str not in inner_list:
        inner_list.append(ext_app_str)
        added_app_path = True

    try:
        yield
    finally:
        if added_app_path and isinstance(inner_list, list) and ext_app_str in inner_list:
            inner_list.remove(ext_app_str)
        if added_sys and path_str in sys.path:
            sys.path.remove(path_str)


def _apply_ai_env_bridge() -> None:
    """Bridge Groq (preferred) or OpenRouter settings to NVIDIA_* env vars expected by mapping_agent."""
    api_key = (
        getattr(settings, "GROQ_API_KEY", None)
        or os.getenv("GROQ_API_KEY")
        or getattr(settings, "OPENROUTER_API_KEY", None)
        or os.getenv("OPENROUTER_API_KEY")
        or ""
    ).strip()
    base_url = (
        getattr(settings, "GROQ_BASE_URL", None)
        or os.getenv("GROQ_BASE_URL")
        or getattr(settings, "OPENROUTER_BASE_URL", None)
        or "https://api.groq.com/openai/v1"
    ).strip()
    model_name = (
        getattr(settings, "GROQ_MODEL", None)
        or getattr(settings, "GROQ_DEFAULT_MODEL", None)
        or os.getenv("GROQ_MODEL")
        or getattr(settings, "OPENROUTER_MODEL", None)
        or ""
    ).strip()

    if api_key and not (os.getenv("NVIDIA_API_KEY") or "").strip():
        os.environ["NVIDIA_API_KEY"] = api_key
    if base_url and not (os.getenv("NVIDIA_BASE_URL") or "").strip():
        os.environ["NVIDIA_BASE_URL"] = base_url
    if model_name and not (os.getenv("NVIDIA_MODEL") or "").strip():
        os.environ["NVIDIA_MODEL"] = model_name


def _load_local_extraction_service() -> tuple[Any, Any]:
    global _EXTRACTION_LOADED, _EXTRACT_FN, _PROJECT_CONFIG_CLS
    if _EXTRACTION_LOADED:
        return _EXTRACT_FN, _PROJECT_CONFIG_CLS

    root_dir = _find_extraction_root_dir()
    if not root_dir:
        _EXTRACTION_LOADED = True
        return None, None

    with _temporary_sys_path(root_dir):
        contracts_mod = importlib.import_module("app.schemas.contracts")
        ext_mod = importlib.import_module("app.services.extraction_service")

    _PROJECT_CONFIG_CLS = getattr(contracts_mod, "ProjectConfig", None)
    _EXTRACT_FN = getattr(ext_mod, "extract_from_spreadsheet", None)
    _EXTRACTION_LOADED = True
    return _EXTRACT_FN, _PROJECT_CONFIG_CLS


def _parse_date_str(val: Any) -> Optional[str]:
    if not val:
        return None
    if isinstance(val, datetime.datetime):
        return val.date().isoformat()
    if isinstance(val, datetime.date):
        return val.isoformat()
    s = str(val).strip()[:10]
    try:
        return datetime.date.fromisoformat(s).isoformat()
    except ValueError:
        return None


def _resolve_duration_days(
    item: Dict[str, Any],
    start_date_str: Optional[str],
    due_date_str: Optional[str],
    is_milestone: bool,
) -> float:
    """
    Resolve duration in days from extracted duration_days, dates, milestone flag,
    or fallback to 1 day.
    """
    raw_duration = item.get("duration_days")
    if raw_duration is not None and raw_duration != "":
        try:
            dur = float(raw_duration)
            if dur >= 0:
                return round(dur, 2)
        except (TypeError, ValueError):
            pass

    if is_milestone:
        return 0.0

    if start_date_str and due_date_str:
        try:
            d1 = datetime.date.fromisoformat(start_date_str)
            d2 = datetime.date.fromisoformat(due_date_str)
            return float(max(1, (d2 - d1).days + 1))
        except ValueError:
            pass

    raw_hours = item.get("estimated_hours")
    if raw_hours is not None and raw_hours != "":
        try:
            hrs = float(raw_hours)
            if hrs >= 0:
                return round(hrs / HOURS_PER_DAY, 2)
        except (TypeError, ValueError):
            pass

    return 1.0


def _build_project_config_dict(project: Dict[str, Any]) -> Dict[str, Any]:
    raw_statuses = project.get("statuses")
    statuses: List[str] = []
    if isinstance(raw_statuses, list):
        for st in raw_statuses:
            s = str(st).strip()
            if s and s.lower() not in {x.lower() for x in statuses}:
                statuses.append(s)
    if not statuses:
        statuses = ["To Do", "In Progress", "Done"]

    cfg: Dict[str, Any] = {
        "statuses": statuses,
        "priorities": ["Low", "Medium", "High"],
    }
    start_d = _parse_date_str(project.get("start_date"))
    due_d = _parse_date_str(project.get("due_date"))
    if start_d:
        cfg["project_start_date"] = start_d
    if due_d:
        cfg["project_due_date"] = due_d
    return cfg


def _call_extraction_service(
    temp_file_path: Path,
    safe_filename: str,
    file_bytes: bytes,
    project_cfg: Dict[str, Any],
) -> Dict[str, Any]:
    remote_url = (
        getattr(settings, "AI_EXTRACTION_SERVICE_URL", None)
        or os.getenv("AI_EXTRACTION_SERVICE_URL")
        or ""
    ).strip()

    if remote_url:
        endpoint = (
            remote_url
            if remote_url.endswith("/api/v1/extraction/spreadsheet")
            else f"{remote_url.rstrip('/')}/api/v1/extraction/spreadsheet"
        )
        headers: Dict[str, str] = {}
        api_key = (
            getattr(settings, "AI_SERVICE_API_KEY", None)
            or os.getenv("AI_SERVICE_API_KEY")
        )
        if api_key:
            headers["X-API-Key"] = api_key

        with httpx.Client(timeout=120.0) as client:
            resp = client.post(
                endpoint,
                headers=headers,
                files={"file": (safe_filename, file_bytes)},
                data={"config": json.dumps(project_cfg, ensure_ascii=False)},
            )
            resp.raise_for_status()
            return resp.json()

    root_dir = _find_extraction_root_dir()
    if not root_dir:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="AI Project Extraction service is not available on the server.",
        )

    with _temporary_sys_path(root_dir):
        _apply_ai_env_bridge()
        extract_fn, config_cls = _load_local_extraction_service()
        if not callable(extract_fn) or config_cls is None:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="AI Project Extraction service is not available on the server.",
            )

        cfg_obj = config_cls(**project_cfg)
        result = extract_fn(temp_file_path, cfg_obj)
        if hasattr(result, "model_dump"):
            return result.model_dump(mode="json")
        return dict(result)


def _load_space_lookup(space_id: Optional[str]) -> tuple[Dict[str, str], Dict[str, str]]:
    """Return (member_name_to_id, team_name_to_id) for matching extracted names."""
    member_map: Dict[str, str] = {}
    team_map: Dict[str, str] = {}
    if not space_id:
        return member_map, team_map

    try:
        teams_res = (
            supabase.table("teams").select("id, name").eq("space_id", space_id).execute()
        )
        for tm in teams_res.data or []:
            tname = str(tm.get("name") or "").strip().casefold()
            tid = str(tm.get("id") or "").strip()
            if tname and tid:
                team_map[tname] = tid
    except Exception:
        pass

    try:
        sm_res = (
            supabase.table("space_members").select("user_id").eq("space_id", space_id).execute()
        )
        user_ids = [
            str(r.get("user_id") or "").strip()
            for r in (sm_res.data or [])
            if r.get("user_id")
        ]
        if user_ids:
            prof_res = (
                supabase.table("profiles")
                .select("id, username, full_name, email")
                .in_("id", user_ids)
                .execute()
            )
            for p in prof_res.data or []:
                uid = str(p.get("id") or "").strip()
                if not uid:
                    continue
                for candidate in (p.get("username"), p.get("full_name"), p.get("email")):
                    key = str(candidate or "").strip().casefold()
                    if key and key not in member_map:
                        member_map[key] = uid
    except Exception:
        pass

    return member_map, team_map


class ExcelImportService:
    @staticmethod
    async def import_tasks_to_project(
        project_id: str,
        file: UploadFile,
        user_id: str,
    ) -> ExcelImportResult:
        project = verify_project_access(project_id, user_id)

        raw_name = (file.filename or "").replace("\\", "/")
        safe_filename = Path(raw_name).name
        ext = Path(safe_filename).suffix.lower()

        if ext not in SUPPORTED_EXTENSIONS:
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail="Unsupported file format. Please upload an .xlsx or .csv file.",
            )

        file_bytes = await file.read()
        if not file_bytes:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uploaded file is empty.",
            )
        if len(file_bytes) > MAX_IMPORT_BYTES:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail="File size exceeds the 10 MB limit.",
            )

        project_cfg = _build_project_config_dict(project)
        default_status = (
            project_cfg["statuses"][0] if project_cfg["statuses"] else "To Do"
        )

        try:
            with TemporaryDirectory() as tmp_dir:
                tmp_path = Path(tmp_dir) / safe_filename
                tmp_path.write_bytes(file_bytes)
                extraction = _call_extraction_service(
                    temp_file_path=tmp_path,
                    safe_filename=safe_filename,
                    file_bytes=file_bytes,
                    project_cfg=project_cfg,
                )
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Spreadsheet extraction failed: {str(exc)}",
            )

        extraction_status = str(extraction.get("status") or "unknown")
        extracted_tasks: List[Dict[str, Any]] = extraction.get("tasks") or []
        raw_warnings: List[Dict[str, Any]] = extraction.get("warnings") or []

        warnings: List[ExcelImportWarningItem] = []
        for w in raw_warnings:
            src = w.get("source") if isinstance(w.get("source"), dict) else {}
            warnings.append(
                ExcelImportWarningItem(
                    code=str(w.get("code") or "EXTRACTION_WARNING"),
                    message=str(w.get("message") or ""),
                    severity=str(w.get("severity") or "warning"),
                    field=w.get("field"),
                    raw_value=w.get("raw_value"),
                    sheet_name=src.get("sheet_name"),
                    row_number=src.get("row_number"),
                    source_id=src.get("source_id"),
                )
            )

        if extraction_status == "failed" and not extracted_tasks:
            first_msg = warnings[0].message if warnings else "No tasks extracted."
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Failed to extract tasks from spreadsheet: {first_msg}",
            )

        space_id = str(project.get("space_id") or "").strip() or None
        member_map, team_map = _load_space_lookup(space_id)

        source_to_db_id: Dict[str, str] = {}
        created_task_ids: List[str] = []
        pending_deps: List[tuple[str, str]] = []
        linked_parents_count = 0

        for item in extracted_tasks:
            title = str(item.get("title") or "").strip()
            if not title:
                continue

            src_id = (
                str(item.get("source_id")).strip() if item.get("source_id") else None
            )
            parent_src_id = (
                str(item.get("parent_source_id")).strip()
                if item.get("parent_source_id")
                else None
            )
            dep_src_id = (
                str(item.get("depends_on_source_id")).strip()
                if item.get("depends_on_source_id")
                else None
            )

            parent_db_id: Optional[str] = None
            if parent_src_id and parent_src_id in source_to_db_id:
                parent_db_id = source_to_db_id[parent_src_id]
                linked_parents_count += 1

            assignee_id: Optional[str] = None
            team_id: Optional[str] = None

            raw_team_name = str(item.get("team_name") or "").strip().casefold()
            raw_assignee_name = str(item.get("assignee_name") or "").strip().casefold()

            if raw_team_name and raw_team_name in team_map:
                team_id = team_map[raw_team_name]
            elif raw_assignee_name and raw_assignee_name in member_map:
                assignee_id = member_map[raw_assignee_name]

            status_val = str(item.get("status") or "").strip() or default_status
            priority_val = str(item.get("priority") or "").strip() or "Medium"

            progress_val = item.get("progress")
            try:
                progress_num = (
                    float(progress_val) if progress_val is not None else 0.0
                )
            except (TypeError, ValueError):
                progress_num = 0.0

            start_date_str = _parse_date_str(item.get("start_date"))
            due_date_str = _parse_date_str(item.get("due_date"))
            is_milestone_val = bool(item.get("is_milestone", False))

            duration_days_num = _resolve_duration_days(
                item=item,
                start_date_str=start_date_str,
                due_date_str=due_date_str,
                is_milestone=is_milestone_val,
            )
            est_hours_num = round(duration_days_num * HOURS_PER_DAY, 2)

            row_payload: Dict[str, Any] = {
                "title": title,
                "description": item.get("description"),
                "project_id": str(project_id),
                "parent_task_id": parent_db_id,
                "assignee_id": assignee_id,
                "team_id": team_id,
                "status": status_val,
                "priority": priority_val,
                "start_date": start_date_str,
                "due_date": due_date_str,
                "progress": progress_num,
                "estimated_hours": est_hours_num,
                "is_milestone": is_milestone_val,
                "created_by": str(user_id),
            }

            clean_payload = {
                k: v for k, v in row_payload.items() if v is not None
            }
            clean_payload["project_id"] = str(project_id)
            clean_payload["created_by"] = str(user_id)
            clean_payload["title"] = title
            clean_payload["status"] = status_val
            clean_payload["priority"] = priority_val
            clean_payload["progress"] = progress_num
            clean_payload["estimated_hours"] = est_hours_num
            clean_payload["is_milestone"] = is_milestone_val

            ins_res = supabase.table("tasks").insert(clean_payload).execute()
            if not ins_res.data:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Failed to insert task '{title}' into database.",
                )

            created_row = ins_res.data[0]
            created_id = str(created_row["id"])
            created_task_ids.append(created_id)

            if src_id:
                source_to_db_id[src_id] = created_id

            if dep_src_id:
                pending_deps.append((created_id, dep_src_id))

        linked_dependencies_count = 0
        for child_db_id, dep_src_id in pending_deps:
            target_dep_db_id = source_to_db_id.get(dep_src_id)
            if target_dep_db_id:
                try:
                    supabase.table("tasks").update(
                        {"depends_on_task_id": target_dep_db_id}
                    ).eq("id", child_db_id).execute()
                    linked_dependencies_count += 1
                except Exception as dep_exc:
                    warnings.append(
                        ExcelImportWarningItem(
                            code="DEPENDENCY_LINK_FAILED",
                            message=f"Could not link dependency '{dep_src_id}': {dep_exc}",
                            severity="warning",
                        )
                    )

        if created_task_ids:
            invalidate_project_dashboard_cache(str(project_id))

        return ExcelImportResult(
            project_id=str(project_id),
            file_name=safe_filename,
            extraction_status=extraction_status,
            extracted_project_name=extraction.get("project_name"),
            extracted_project_description=extraction.get("project_description"),
            total_extracted_tasks=len(extracted_tasks),
            created_tasks_count=len(created_task_ids),
            linked_parents_count=linked_parents_count,
            linked_dependencies_count=linked_dependencies_count,
            created_task_ids=created_task_ids,
            warnings=warnings,
            sheet_reports=extraction.get("sheet_reports") or [],
        )