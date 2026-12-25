import json
import os
import re
from typing import Literal, Optional

from dotenv import load_dotenv
from openai import BadRequestError, OpenAI
from pydantic import BaseModel, Field, ValidationError

from app.agent.prompts import SYSTEM_PROMPT, build_mapping_prompt


load_dotenv()


CanonicalField = Literal[
    "source_id",
    "title",
    "level",
    "description",
    "duration_days",
    "estimated_hours",
    "progress",
    "stage_department",
    "start_date",
    "due_date",
    "is_milestone",
    "status",
    "priority",
    "assignee_name",
    "team_name",
    "parent_source_id",
    "depends_on_source_id",
]

NormalizedLevel = Literal[
    "main_stage",
    "phase",
    "task",
    "sub_task",
]


class ColumnMapping(BaseModel):
    column_index: int = Field(ge=0)
    original_header: str
    canonical_field: CanonicalField
    confidence: float = Field(ge=0, le=1)


SheetType = Literal[
    "detailed_schedule",
    "summary",
    "other",
]


class SheetMapping(BaseModel):
    sheet_name: str
    sheet_type: SheetType
    include_for_task_extraction: bool
    header_row_number: Optional[int] = Field(default=None, ge=1)
    columns: list[ColumnMapping] = Field(default_factory=list)
    level_mappings: dict[str, NormalizedLevel] = Field(default_factory=dict)
    date_format: Optional[str] = None
    summary_row_indicators: list[str] = Field(default_factory=list)


class WorkbookMapping(BaseModel):
    workspace_name: Optional[str] = None
    folder_name: Optional[str] = None
    project_name: Optional[str] = None
    project_description: Optional[str] = None
    sheets: list[SheetMapping] = Field(default_factory=list)


class MappingAgentError(Exception):
    """Raised when the AI mapping agent cannot complete its task."""


def get_nvidia_client() -> tuple[OpenAI, str]:
    """
    Create an OpenAI-compatible client.
    Priority: Groq -> OpenRouter -> NVIDIA -> OpenAI.
    """
    groq_key = (os.getenv("GROQ_API_KEY") or "").strip()
    if groq_key:
        base_url = (os.getenv("GROQ_BASE_URL") or "https://api.groq.com/openai/v1").strip().rstrip("/")
        model = (os.getenv("GROQ_MODEL") or os.getenv("GROQ_DEFAULT_MODEL") or "openai/gpt-oss-120b").strip()
        return (
            OpenAI(
                api_key=groq_key,
                base_url=base_url,
                timeout=90.0,
                max_retries=2,
                default_headers={"User-Agent": "curl/8.0"},
            ),
            model,
        )

    openrouter_key = (os.getenv("OPENROUTER_API_KEY") or "").strip()
    if openrouter_key:
        base_url = (os.getenv("OPENROUTER_BASE_URL") or "https://openrouter.ai/api/v1").strip().rstrip("/")
        model = (os.getenv("OPENROUTER_MODEL") or "google/gemma-4-26b-a4b-it:free").strip()
        return (
            OpenAI(api_key=openrouter_key, base_url=base_url, timeout=90.0, max_retries=2),
            model,
        )

    api_key = os.getenv("NVIDIA_API_KEY") or os.getenv("OPENAI_API_KEY")
    base_url = os.getenv(
        "NVIDIA_BASE_URL",
        os.getenv("OPENAI_BASE_URL", "https://integrate.api.nvidia.com/v1"),
    )
    model = os.getenv("NVIDIA_MODEL") or os.getenv("OPENAI_MODEL")

    if not api_key or api_key == "your_api_key_here":
        raise MappingAgentError(
            "LLM API key is missing. Set GROQ_API_KEY in your .env file."
        )

    if not model:
        raise MappingAgentError(
            "LLM model is missing. Set GROQ_MODEL in your .env file."
        )

    client = OpenAI(
        api_key=api_key,
        base_url=base_url,
        timeout=90.0,
        max_retries=2,
        default_headers={"User-Agent": "curl/8.0"},
    )

    return client, model


def _extract_json(content: str) -> dict:
    """Parse JSON even if the model wrapped it in <think> or ``` fences."""

    text = re.sub(r"<think>.*?</think>", "", content, flags=re.DOTALL).strip()
    fenced = re.search(r"```(?:json)?\s*(.*?)```", text, flags=re.DOTALL)
    if fenced:
        text = fenced.group(1).strip()

    try:
        return json.loads(text)
    except json.JSONDecodeError:
        start, end = text.find("{"), text.rfind("}")
        if start != -1 and end > start:
            return json.loads(text[start : end + 1])
        raise


def _env_flag(name: str, default: bool) -> bool:
    return os.getenv(name, str(default)).strip().lower() in {"1", "true", "yes"}


def _request_mapping(client: OpenAI, model: str, messages: list[dict]) -> str:
    params = dict(
        model=model,
        messages=messages,
        temperature=0.1,
        max_tokens=int(os.getenv("GROQ_MAX_TOKENS") or os.getenv("NVIDIA_MAX_TOKENS") or "4096"),
    )

    # chat_template_kwargs is NVIDIA/vLLM-specific; Groq rejects it with HTTP 400.
    base_url_str = str(getattr(client, "base_url", "") or "").lower()
    if "nvidia" in base_url_str:
        params["extra_body"] = {
            "chat_template_kwargs": {
                "enable_thinking": _env_flag("NVIDIA_ENABLE_THINKING", False)
            }
        }

    try:
        response = client.chat.completions.create(
            response_format={"type": "json_object"}, **params
        )
    except BadRequestError:
        # Some hosted models do not support JSON mode: retry without it.
        response = client.chat.completions.create(**params)

    content = response.choices[0].message.content

    if not content:
        raise MappingAgentError("The AI provider returned an empty response.")

    return content


def analyze_spreadsheet(
    file_name: str,
    sheets_data: list[dict],
) -> WorkbookMapping:
    """
    Analyze spreadsheet samples and return workbook metadata
    and validated sheet mappings.

    This function identifies spreadsheet structure only.
    It does not create or modify project tasks.
    One automatic repair attempt is made when the answer is not valid.
    """

    if not sheets_data:
        raise MappingAgentError("No spreadsheet sheets were provided for analysis.")

    client, model = get_nvidia_client()

    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {
            "role": "user",
            "content": build_mapping_prompt(file_name=file_name, sheets_data=sheets_data),
        },
    ]

    last_error = ""

    for attempt in range(2):
        try:
            content = _request_mapping(client, model, messages)
            return WorkbookMapping.model_validate(_extract_json(content))

        except MappingAgentError:
            raise

        except (json.JSONDecodeError, ValidationError) as exc:
            last_error = f"{type(exc).__name__}: {exc}"
            if attempt == 0:
                messages = messages + [
                    {"role": "assistant", "content": content},
                    {
                        "role": "user",
                        "content": (
                            "Your answer was not valid for the required JSON "
                            f"structure ({last_error[:600]}). Return ONLY the "
                            "corrected JSON object."
                        ),
                    },
                ]
                continue

        except Exception as exc:
            raise MappingAgentError(
                f"AI mapping request failed: {type(exc).__name__}: {exc}"
            ) from exc

    raise MappingAgentError(
        f"The AI mapping response does not match the expected structure: {last_error}"
    )