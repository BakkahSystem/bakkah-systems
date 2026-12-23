"""
LLM Meeting Draft Agent (Step 3).

Converts a natural-language MeetingDraftRequest into a validated
MeetingDraftResponse by combining:
  1. Structured LLM extraction (via a swappable LLMExtractor protocol).
  2. Safe normalization into MeetingDraft (including partial pending details).
  3. Deterministic validation via app.meetings.service.prepare_draft.
"""
from __future__ import annotations

import json
import os
import re
from datetime import date, datetime, timezone
from typing import Literal, Optional, Protocol
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import BaseModel, ConfigDict, Field, ValidationError

from app.meetings.config import MeetingSettings, get_meeting_settings
from app.meetings.prompts import SYSTEM_PROMPT, build_user_prompt
from app.meetings.schemas import (
    ClarificationQuestion,
    DraftStatus,
    Language,
    MeetingDraft,
    MeetingDraftRequest,
    MeetingDraftResponse,
    MeetingTarget,
    PendingDetails,
    TargetType,
)
from app.meetings.service import clean_title, detect_language, prepare_draft


class MeetingAgentError(RuntimeError):
    """Raised when the upstream LLM call fails (network, auth, invalid output)."""


# --------------------------------------------------------------------------
# Lenient LLM output schema
# --------------------------------------------------------------------------

class LLMTarget(BaseModel):
    model_config = ConfigDict(extra="ignore")

    type: Optional[Literal["task", "project"]] = None
    id: Optional[str] = None
    reference: Optional[str] = None


class LLMExtraction(BaseModel):
    """
    What the LLM returns. Intentionally lenient (strings for datetimes, no
    upper bound on duration, separate/pending fields) so invalid or partial
    user values become remembered state and friendly ClarificationQuestions
    instead of Pydantic crashes.
    """

    model_config = ConfigDict(extra="ignore")

    title: Optional[str] = None
    description: Optional[str] = None
    start_at: Optional[str] = None
    end_at: Optional[str] = None
    duration_minutes: Optional[int] = None
    meeting_link: Optional[str] = None
    target_type: Optional[Literal["task", "project"]] = None
    target_id: Optional[str] = None
    target_reference: Optional[str] = None
    targets: Optional[list[LLMTarget]] = None
    # Partial values captured so multi-turn clarifications never forget prior turns
    pending_date: Optional[str] = None
    pending_time: Optional[str] = None
    pending_time_hint: Optional[str] = None
    pending_target_references: Optional[list[str]] = None
    ambiguous_time_question: Optional[str] = Field(default=None, max_length=300)
    ambiguous_target_question: Optional[str] = Field(default=None, max_length=300)


# --------------------------------------------------------------------------
# Provider abstraction (easy to mock in tests and swap in production)
# --------------------------------------------------------------------------

class LLMExtractor(Protocol):
    def extract(self, *, system_prompt: str, user_prompt: str) -> LLMExtraction:
        ...


_THINK_BLOCK_RE = re.compile(r"<think>.*?</think>", re.DOTALL | re.IGNORECASE)
_JSON_OUTPUT_INSTRUCTIONS = """\

OUTPUT FORMAT:
Return ONLY a single valid JSON object (no markdown fences, no commentary) matching these keys:
{
  "title": string | null,
  "description": string | null,
  "start_at": ISO-8601 string with timezone offset | null,
  "end_at": ISO-8601 string with timezone offset | null,
  "duration_minutes": integer | null,
  "meeting_link": string | null,
  "target_type": "task" | "project" | null,
  "target_id": string | null,
  "target_reference": string | null,
  "targets": [{"type": "task" | "project" | null, "id": string | null, "reference": string | null}] | null,
  "pending_date": "YYYY-MM-DD" | null,
  "pending_time": "HH:MM" (24-hour) | null,
  "pending_time_hint": string | null,
  "pending_target_references": [string] | null,
  "ambiguous_time_question": string | null,
  "ambiguous_target_question": string | null
}
"""


def _first_env(*names: str, default: str | None = None) -> str | None:
    for name in names:
        val = os.getenv(name, "").strip()
        if val:
            return val
    return default


def parse_llm_json(raw_text: str) -> LLMExtraction:
    """Extract and validate LLMExtraction from raw text (handles <think> & fences)."""
    if not raw_text or not raw_text.strip():
        raise MeetingAgentError("LLM returned an empty response.")

    cleaned = _THINK_BLOCK_RE.sub("", raw_text).strip()
    start = cleaned.find("{")
    if start == -1:
        raise MeetingAgentError("LLM response did not contain a JSON object.")

    try:
        data, _ = json.JSONDecoder().raw_decode(cleaned, start)
    except json.JSONDecodeError as exc:
        raise MeetingAgentError(f"LLM returned invalid JSON: {exc}") from exc

    if not isinstance(data, dict):
        raise MeetingAgentError("LLM JSON payload must be an object.")

    try:
        return LLMExtraction.model_validate(data)
    except ValidationError as exc:
        raise MeetingAgentError(f"LLM JSON failed schema validation: {exc}") from exc


class OpenAIExtractor:
    """
    OpenAI-compatible extractor (works with Groq, OpenRouter, NVIDIA/Nemotron, OpenAI).

    Env var priority:
      API key : MEETING_LLM_API_KEY -> GROQ_API_KEY -> OPENROUTER_API_KEY -> NVIDIA_API_KEY -> OPENAI_API_KEY
      Base URL: MEETING_LLM_BASE_URL -> GROQ_BASE_URL -> OPENROUTER_BASE_URL -> NVIDIA_BASE_URL -> OPENAI_BASE_URL
      Model   : MEETING_LLM_MODEL -> GROQ_MODEL -> OPENROUTER_MODEL -> NVIDIA_MODEL -> "openai/gpt-oss-120b"
    """

    def __init__(
        self,
        *,
        api_key: str | None = None,
        model: str | None = None,
        base_url: str | None = None,
        timeout: float | None = None,
        use_json_mode: bool = True,
        client=None,
    ) -> None:
        self.model = (
            model
            or _first_env(
                "MEETING_LLM_MODEL",
                "GROQ_MODEL",
                "OPENROUTER_MODEL",
                "NVIDIA_MODEL",
            )
            or "openai/gpt-oss-120b"
        )
        self._use_json_mode = use_json_mode

        if client is not None:
            self._client = client
            return

        resolved_key = api_key or _first_env(
            "MEETING_LLM_API_KEY",
            "GROQ_API_KEY",
            "OPENROUTER_API_KEY",
            "NVIDIA_API_KEY",
            "OPENAI_API_KEY",
        )
        if not resolved_key:
            raise ValueError(
                "Missing LLM API key: set MEETING_LLM_API_KEY, GROQ_API_KEY, "
                "OPENROUTER_API_KEY, NVIDIA_API_KEY, or OPENAI_API_KEY."
            )

        try:
            from openai import OpenAI
        except ImportError as exc:
            raise ImportError(
                "Install the 'openai' package to use OpenAIExtractor."
            ) from exc

        resolved_timeout = timeout or float(
            _first_env("MEETING_LLM_TIMEOUT_SECONDS") or "30"
        )
        resolved_base_url = (
            base_url
            or _first_env(
                "MEETING_LLM_BASE_URL",
                "GROQ_BASE_URL",
                "OPENROUTER_BASE_URL",
                "NVIDIA_BASE_URL",
                "OPENAI_BASE_URL",
            )
            or ("https://api.groq.com/openai/v1" if _first_env("GROQ_API_KEY") else None)
        )
        self._client = OpenAI(
            api_key=resolved_key,
            base_url=resolved_base_url,
            timeout=resolved_timeout,
        )

    def _call_completion(self, messages: list[dict], *, json_mode: bool):
        kwargs: dict = {
            "model": self.model,
            "temperature": 0,
            "messages": messages,
        }
        if json_mode:
            kwargs["response_format"] = {"type": "json_object"}
        return self._client.chat.completions.create(**kwargs)

    def extract(self, *, system_prompt: str, user_prompt: str) -> LLMExtraction:
        messages = [
            {"role": "system", "content": system_prompt + _JSON_OUTPUT_INSTRUCTIONS},
            {"role": "user", "content": user_prompt},
        ]

        try:
            response = self._call_completion(messages, json_mode=self._use_json_mode)
        except Exception as exc:
            # Some providers/models reject response_format=json_object with 400
            if self._use_json_mode and getattr(exc, "status_code", None) == 400:
                try:
                    response = self._call_completion(messages, json_mode=False)
                except Exception as retry_exc:
                    raise MeetingAgentError(
                        f"LLM extraction failed: {retry_exc}"
                    ) from retry_exc
            else:
                raise MeetingAgentError(f"LLM extraction failed: {exc}") from exc

        try:
            content = response.choices[0].message.content
        except (AttributeError, IndexError) as exc:
            raise MeetingAgentError("Unexpected LLM response structure.") from exc

        return parse_llm_json(content or "")

# --------------------------------------------------------------------------
# Conversion helpers (LLMExtraction -> MeetingDraft + extra questions)
# --------------------------------------------------------------------------

_EXTRA_MESSAGES = {
    "INVALID_DURATION": {
        "en": "I couldn't work out the meeting length from the end time. "
              "How many minutes should the meeting last?",
        "ar": "لم أتمكن من تحديد مدة الاجتماع من وقت النهاية. كم دقيقة يجب أن يستغرق الاجتماع؟",
    },
    "DURATION_TOO_LONG": {
        "en": "A meeting can last up to {n} minutes. How long should this meeting be?",
        "ar": "أقصى مدة للاجتماع {n} دقيقة. كم يجب أن تكون مدة هذا الاجتماع؟",
    },
    "TARGET_TYPE_MISMATCH": {
        "en": "Is this meeting for a task or for a project?",
        "ar": "هل الاجتماع لمهمة أم لمشروع؟",
    },
}


def _resolve_tz(
    request: MeetingDraftRequest, settings: MeetingSettings
) -> tuple[str, ZoneInfo]:
    for candidate in (
        request.timezone,
        request.previous_draft.timezone if request.previous_draft else None,
    ):
        if not candidate:
            continue
        try:
            return candidate, ZoneInfo(candidate)
        except (ZoneInfoNotFoundError, ValueError):
            continue
    return settings.default_timezone, ZoneInfo(settings.default_timezone)


def _parse_iso_datetime(value: str | None, tz: ZoneInfo) -> datetime | None:
    if not value or not value.strip():
        return None
    raw = value.strip()
    if raw.endswith("Z"):
        raw = raw[:-1] + "+00:00"
    try:
        dt = datetime.fromisoformat(raw)
    except ValueError:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=tz)
    return dt


def _parse_iso_date(value: str | None) -> str | None:
    if not value or not value.strip():
        return None
    raw = value.strip()[:10]
    try:
        return date.fromisoformat(raw).isoformat()
    except ValueError:
        return None


def _parse_24h_time(value: str | None) -> str | None:
    if not value or not value.strip():
        return None
    parts = value.strip().split(":")
    if len(parts) not in (2, 3):
        return None
    try:
        hh, mm = int(parts[0]), int(parts[1])
    except ValueError:
        return None
    if 0 <= hh <= 23 and 0 <= mm <= 59:
        return f"{hh:02d}:{mm:02d}"
    return None


def _clean_str(value: str | None) -> str | None:
    if value is None:
        return None
    stripped = value.strip()
    return stripped or None


def _build_draft_from_extraction(
    extraction: LLMExtraction,
    *,
    tz: ZoneInfo,
    lang: Language,
    context: MeetingTarget | None,
    previous_draft: MeetingDraft | None,
    settings: MeetingSettings,
) -> tuple[MeetingDraft, list[ClarificationQuestion], bool]:
    """
    Safely convert LLMExtraction to a partial MeetingDraft (only setting fields
    present in this turn so merge_drafts preserves previous_draft).

    Returns (extracted_draft, extra_questions, drop_duration_after_validate).
    """
    fields: dict = {}
    pending_fields: dict = {}
    extra_questions: list[ClarificationQuestion] = []
    drop_duration = False

    if (title := _clean_str(extraction.title)) is not None:
        fields["title"] = title[:200]
    if (description := _clean_str(extraction.description)) is not None:
        fields["description"] = description[:2000]
    if (link := _clean_str(extraction.meeting_link)) is not None:
        fields["meeting_link"] = link[:2000]

    # --- dates, partial dates & duration --------------------------------
    start_at = _parse_iso_datetime(extraction.start_at, tz)
    end_at = _parse_iso_datetime(extraction.end_at, tz)

    if start_at is not None:
        fields["start_at"] = start_at
    else:
        if (p_date := _parse_iso_date(extraction.pending_date)) is not None:
            pending_fields["date"] = p_date
        if (p_time := _parse_24h_time(extraction.pending_time)) is not None:
            pending_fields["time"] = p_time
        elif (p_hint := _clean_str(extraction.pending_time_hint)) is not None:
            pending_fields["time_hint"] = p_hint[:50]

    effective_start = start_at or (previous_draft.start_at if previous_draft else None)
    if end_at is not None:
        if effective_start is not None and end_at <= effective_start:
            extra_questions.append(
                ClarificationQuestion(
                    field="duration",
                    code="INVALID_DURATION",
                    question=_EXTRA_MESSAGES["INVALID_DURATION"][lang.value],
                )
            )
            drop_duration = True
        else:
            fields["end_at"] = end_at

    if extraction.duration_minutes is not None:
        dur = extraction.duration_minutes
        if dur <= 0:
            extra_questions.append(
                ClarificationQuestion(
                    field="duration",
                    code="INVALID_DURATION",
                    question=_EXTRA_MESSAGES["INVALID_DURATION"][lang.value],
                )
            )
            drop_duration = True
        elif dur > 1440:
            # Exceeds MeetingDraft's schema cap (1440); handle gracefully
            extra_questions.append(
                ClarificationQuestion(
                    field="duration",
                    code="DURATION_TOO_LONG",
                    question=_EXTRA_MESSAGES["DURATION_TOO_LONG"][lang.value].format(
                        n=settings.max_duration_minutes
                    ),
                )
            )
            drop_duration = True
        else:
            fields["duration_minutes"] = dur

    # --- target(s) & partial targets ------------------------------------
    extracted_targets: list[MeetingTarget] = []
    pending_refs: list[str] = []

    for item in extraction.targets or []:
        tid = _clean_str(item.id)
        tref = _clean_str(item.reference)
        if item.type is not None and (tid or tref):
            mt = MeetingTarget(type=TargetType(item.type), id=tid, reference=tref)
            if mt not in extracted_targets:
                extracted_targets.append(mt)
        elif tref and tref not in pending_refs:
            pending_refs.append(tref)

    for ref in extraction.pending_target_references or []:
        cleaned_ref = _clean_str(ref)
        if cleaned_ref and cleaned_ref not in pending_refs:
            pending_refs.append(cleaned_ref)

    target_id = _clean_str(extraction.target_id)
    target_ref = _clean_str(extraction.target_reference)
    prev_pending_refs = (
        previous_draft.pending.target_references
        if (previous_draft and previous_draft.pending)
        else []
    )

    if extraction.target_type is not None:
        target_type = TargetType(extraction.target_type)
        if target_id or target_ref:
            mt = MeetingTarget(type=target_type, id=target_id, reference=target_ref)
            if mt not in extracted_targets:
                extracted_targets.insert(0, mt)
        elif not extracted_targets:
            if prev_pending_refs:
                # User answered "task" / "project" to a previously remembered target name
                pending_fields["target_type"] = target_type
            elif context is not None and context.type != target_type:
                extra_questions.append(
                    ClarificationQuestion(
                        field="target",
                        code="TARGET_TYPE_MISMATCH",
                        question=_EXTRA_MESSAGES["TARGET_TYPE_MISMATCH"][lang.value],
                    )
                )
            else:
                pending_fields["target_type"] = target_type
    elif target_ref and target_ref not in pending_refs:
        pending_refs.append(target_ref)

    if extracted_targets:
        fields["target"] = extracted_targets[0]
        fields["targets"] = extracted_targets
    elif pending_refs:
        pending_fields["target_references"] = pending_refs

    if pending_fields:
        fields["pending"] = PendingDetails(**pending_fields)

    return MeetingDraft(**fields), extra_questions, drop_duration


def _sanitize_previous_draft(
    previous: MeetingDraft | None, extracted: MeetingDraft
) -> MeetingDraft | None:
    """
    Prevent merge conflicts when a follow-up updates `start_at` or
    `duration_minutes` while `previous_draft` still holds an old `end_at`.
    """
    if previous is None:
        return None
    updates: dict = {}
    if extracted.start_at is not None and extracted.end_at is None:
        updates["end_at"] = None
    if extracted.duration_minutes is not None and extracted.end_at is None:
        updates["end_at"] = None
    return previous.model_copy(update=updates) if updates else previous


# --------------------------------------------------------------------------
# Main Agent
# --------------------------------------------------------------------------

class MeetingDraftAgent:
    """
    Public interface for Step 3 and future integration with Bakkah Main AI Agent.
    """

    def __init__(
        self,
        extractor: LLMExtractor,
        *,
        settings: MeetingSettings | None = None,
    ) -> None:
        self._extractor = extractor
        self._settings = settings

    def extract(
        self,
        request: MeetingDraftRequest,
        *,
        now: datetime | None = None,
    ) -> LLMExtraction:
        settings = self._settings or get_meeting_settings()
        tz_name, tz = _resolve_tz(request, settings)
        ref_now = (request.now or now or datetime.now(timezone.utc)).astimezone(tz)
        lang = (
            request.previous_draft.language
            if request.previous_draft
            else detect_language(request.message)
        )

        user_prompt = build_user_prompt(
            message=request.message,
            now_local=ref_now,
            timezone_name=tz_name,
            response_language=lang,
            context=request.context,
            previous_draft=request.previous_draft,
        )
        return self._extractor.extract(
            system_prompt=SYSTEM_PROMPT,
            user_prompt=user_prompt,
        )

    def draft(
        self,
        request: MeetingDraftRequest,
        *,
        now: datetime | None = None,
    ) -> MeetingDraftResponse:
        settings = self._settings or get_meeting_settings()
        _, tz = _resolve_tz(request, settings)
        lang = (
            request.previous_draft.language
            if request.previous_draft
            else detect_language(request.message)
        )

        extraction = self.extract(request, now=now)

        extracted_draft, extra_questions, drop_duration = _build_draft_from_extraction(
            extraction,
            tz=tz,
            lang=lang,
            context=request.context,
            previous_draft=request.previous_draft,
            settings=settings,
        )

        clean_previous = _sanitize_previous_draft(
            request.previous_draft, extracted_draft
        )
        adjusted_request = (
            request.model_copy(update={"previous_draft": clean_previous})
            if clean_previous is not request.previous_draft
            else request
        )

        response = prepare_draft(
            adjusted_request,
            extracted_draft,
            now=now,
            settings=settings,
        )

        return self._apply_agent_questions(
            response,
            extraction=extraction,
            extra_questions=extra_questions,
            drop_duration=drop_duration,
        )

    @staticmethod
    def _apply_agent_questions(
        response: MeetingDraftResponse,
        *,
        extraction: LLMExtraction,
        extra_questions: list[ClarificationQuestion],
        drop_duration: bool,
    ) -> MeetingDraftResponse:
        questions = list(response.questions)

        # Refine generic MISSING_DATE / MISSING_TARGET with the LLM's specific wording
        refined_time = clean_title(extraction.ambiguous_time_question)
        if refined_time:
            questions = [
                q.model_copy(update={"question": refined_time})
                if q.code == "MISSING_DATE"
                else q
                for q in questions
            ]

        refined_target = clean_title(extraction.ambiguous_target_question)
        if refined_target:
            questions = [
                q.model_copy(update={"question": refined_target})
                if q.code == "MISSING_TARGET"
                else q
                for q in questions
            ]

        existing_keys = {(q.field, q.code) for q in questions}
        for q in extra_questions:
            if (q.field, q.code) not in existing_keys:
                questions.append(q)
                existing_keys.add((q.field, q.code))

        draft = response.draft
        if drop_duration:
            draft = draft.model_copy(update={"duration_minutes": None, "end_at": None})

        if questions == response.questions and draft == response.draft:
            return response

        status = DraftStatus.NEEDS_CLARIFICATION if questions else DraftStatus.READY
        return MeetingDraftResponse(
            status=status,
            draft=draft,
            questions=questions,
            warnings=response.warnings,
        )