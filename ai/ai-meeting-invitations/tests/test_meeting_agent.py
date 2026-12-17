import json
from datetime import datetime
from types import SimpleNamespace
from zoneinfo import ZoneInfo

import pytest

from app.meetings.agent import (
    LLMExtraction,
    LLMTarget,
    MeetingAgentError,
    MeetingDraftAgent,
    OpenAIExtractor,
    parse_llm_json,
)
from app.meetings.config import MeetingSettings
from app.meetings.schemas import (
    DraftStatus,
    Language,
    MeetingDraft,
    MeetingDraftRequest,
    MeetingTarget,
    TargetType,
)

CAIRO = ZoneInfo("Africa/Cairo")
NOW = datetime(2026, 12, 14, 9, 30, tzinfo=CAIRO)
LINK = "https://meet.google.com/abc-defg-hij"
SETTINGS = MeetingSettings()


class FakeExtractor:
    def __init__(self, result: LLMExtraction | Exception):
        self.result = result
        self.calls: list[dict[str, str]] = []

    def extract(self, *, system_prompt: str, user_prompt: str) -> LLMExtraction:
        self.calls.append({"system_prompt": system_prompt, "user_prompt": user_prompt})
        if isinstance(self.result, Exception):
            raise self.result
        return self.result


def make_agent(result: LLMExtraction | Exception) -> tuple[MeetingDraftAgent, FakeExtractor]:
    fake = FakeExtractor(result)
    return MeetingDraftAgent(fake, settings=SETTINGS), fake


# --- Happy paths ---------------------------------------------------------

def test_complete_english_request_returns_ready_draft():
    agent, fake = make_agent(
        LLMExtraction(
            title="Site Survey Sync",
            start_at="2026-12-15T18:00:00+02:00",
            meeting_link=LINK,
            target_type="task",
            target_reference="Site Survey",
        )
    )
    req = MeetingDraftRequest(
        message=f"Send a meeting invitation to task Site Survey tomorrow at 6 PM {LINK}",
        timezone="Africa/Cairo",
        now=NOW,
    )

    res = agent.draft(req)

    assert res.status == DraftStatus.READY
    assert res.draft.title == "Site Survey Sync"
    assert res.draft.start_at == datetime(2026, 12, 15, 18, 0, tzinfo=CAIRO)
    assert res.draft.end_at == datetime(2026, 12, 15, 19, 0, tzinfo=CAIRO)
    assert res.draft.target == MeetingTarget(type=TargetType.TASK, reference="Site Survey")
    assert res.draft.pending is None
    assert res.draft.language == Language.EN
    assert len(fake.calls) == 1
    assert "Monday" in fake.calls[0]["user_prompt"]


def test_arabic_request_with_context_returns_ready_draft():
    agent, fake = make_agent(
        LLMExtraction(
            title="اجتماع المشروع",
            start_at="2026-12-15T18:00:00+02:00",
            meeting_link="https://zoom.us/j/123456789",
            target_type="project",
        )
    )
    req = MeetingDraftRequest(
        message="ابعت دعوة اجتماع لكل أعضاء المشروع بكرة الساعة 6 مساءً https://zoom.us/j/123456789",
        timezone="Africa/Cairo",
        now=NOW,
        context=MeetingTarget(type=TargetType.PROJECT, id="p-1"),
    )

    res = agent.draft(req)

    assert res.status == DraftStatus.READY
    assert res.draft.language == Language.AR
    assert res.draft.target.id == "p-1"
    prompt_json = json.loads(fake.calls[0]["user_prompt"].split(":\n", 1)[1])
    assert prompt_json["response_language"] == "ar"


def test_multiple_tasks_extracted_into_targets_list():
    agent, _ = make_agent(
        LLMExtraction(
            start_at="2026-12-15T18:00:00+02:00",
            meeting_link=LINK,
            targets=[
                LLMTarget(type="task", reference="Subconsultant Listing"),
                LLMTarget(type="task", reference="SOW per each Subconsultant"),
            ],
        )
    )
    req = MeetingDraftRequest(
        message=f"Meeting with Subconsultant Listing and SOW per each Subconsultant tomorrow at 6 PM {LINK}",
        now=NOW,
    )

    res = agent.draft(req)

    assert res.status == DraftStatus.READY
    assert len(res.draft.targets) == 2
    assert [t.reference for t in res.draft.targets] == [
        "Subconsultant Listing",
        "SOW per each Subconsultant",
    ]
    assert res.draft.target == res.draft.targets[0]


# --- Multi-turn memory across ALL partial fields -------------------------

def test_multi_turn_remembers_date_then_combines_with_time():
    # Turn 1: user says "tomorrow at 6" (date known, AM/PM missing)
    agent1, _ = make_agent(
        LLMExtraction(
            target_type="task",
            target_reference="Subconsultant Listing",
            pending_date="2026-12-15",
            pending_time_hint="6",
            ambiguous_time_question="هل الاجتماع الساعة 6 صباحاً أم 6 مساءً؟",
        )
    )
    turn1 = agent1.draft(
        MeetingDraftRequest(
            message="اعمل اجتماع لتاسك Subconsultant Listing بكرة الساعة 6",
            timezone="Africa/Cairo",
            now=NOW,
        )
    )
    assert turn1.status == DraftStatus.NEEDS_CLARIFICATION
    assert turn1.draft.pending is not None
    assert turn1.draft.pending.date == "2026-12-15"
    assert turn1.draft.pending.time_hint == "6"

    # Turn 2: user replies ONLY with time + link (doesn't repeat date!)
    agent2, _ = make_agent(
        LLMExtraction(pending_time="18:00", meeting_link=LINK)
    )
    turn2 = agent2.draft(
        MeetingDraftRequest(
            message=f"خليها 6 مساء {LINK}",
            timezone="Africa/Cairo",
            now=NOW,
            previous_draft=turn1.draft,
        )
    )
    assert turn2.status == DraftStatus.READY
    assert turn2.draft.start_at == datetime(2026, 12, 15, 18, 0, tzinfo=CAIRO)
    assert turn2.draft.end_at == datetime(2026, 12, 15, 19, 0, tzinfo=CAIRO)
    assert turn2.draft.pending is None
    assert turn2.draft.target.reference == "Subconsultant Listing"


def test_multi_turn_remembers_time_then_combines_with_date():
    # Turn 1: time only ("at 6 PM")
    agent1, _ = make_agent(
        LLMExtraction(
            target_type="task",
            target_reference="Subconsultant Listing",
            meeting_link=LINK,
            pending_time="18:00",
        )
    )
    turn1 = agent1.draft(
        MeetingDraftRequest(message=f"اجتماع لتاسك Subconsultant Listing الساعة 6 مساءً {LINK}", now=NOW)
    )
    assert turn1.status == DraftStatus.NEEDS_CLARIFICATION
    assert turn1.draft.pending.time == "18:00"
    assert "18:00" in turn1.questions[0].question

    # Turn 2: date only ("غداً")
    agent2, _ = make_agent(LLMExtraction(pending_date="2026-12-15"))
    turn2 = agent2.draft(
        MeetingDraftRequest(message="غداً", now=NOW, previous_draft=turn1.draft)
    )
    assert turn2.status == DraftStatus.READY
    assert turn2.draft.start_at == datetime(2026, 12, 15, 18, 0, tzinfo=CAIRO)
    assert turn2.draft.pending is None


def test_multi_turn_remembers_target_reference_then_combines_with_type():
    # Turn 1: user gives target name without saying task/project
    agent1, _ = make_agent(
        LLMExtraction(
            start_at="2026-12-15T18:00:00+02:00",
            meeting_link=LINK,
            target_reference="Subconsultant Listing",
        )
    )
    turn1 = agent1.draft(
        MeetingDraftRequest(
            message=f"اجتماع لـ Subconsultant Listing بكرة الساعة 6 مساءً {LINK}",
            now=NOW,
        )
    )
    assert turn1.status == DraftStatus.NEEDS_CLARIFICATION
    assert turn1.draft.pending.target_references == ["Subconsultant Listing"]
    assert "Subconsultant Listing" in turn1.questions[0].question

    # Turn 2: user replies ONLY "مهمة" (doesn't repeat the name!)
    agent2, _ = make_agent(LLMExtraction(target_type="task"))
    turn2 = agent2.draft(
        MeetingDraftRequest(message="مهمة", now=NOW, previous_draft=turn1.draft)
    )
    assert turn2.status == DraftStatus.READY
    assert turn2.draft.target == MeetingTarget(type=TargetType.TASK, reference="Subconsultant Listing")
    assert turn2.draft.pending is None


def test_multi_turn_remembers_target_type_then_combines_with_name():
    # Turn 1: user says "for a task" without naming it
    agent1, _ = make_agent(
        LLMExtraction(
            start_at="2026-12-15T18:00:00+02:00",
            meeting_link=LINK,
            target_type="task",
        )
    )
    turn1 = agent1.draft(
        MeetingDraftRequest(message=f"Meeting for a task tomorrow at 6 PM {LINK}", now=NOW)
    )
    assert turn1.status == DraftStatus.NEEDS_CLARIFICATION
    assert turn1.draft.pending.target_type == TargetType.TASK

    # Turn 2: user replies ONLY with the name
    agent2, _ = make_agent(LLMExtraction(target_reference="Phase 1 - Selecting"))
    turn2 = agent2.draft(
        MeetingDraftRequest(message="Phase 1 - Selecting", now=NOW, previous_draft=turn1.draft)
    )
    assert turn2.status == DraftStatus.READY
    assert turn2.draft.target == MeetingTarget(type=TargetType.TASK, reference="Phase 1 - Selecting")
    assert turn2.draft.pending is None


def test_followup_edit_only_time_or_only_date_on_ready_draft():
    ready = MeetingDraft(
        title="Planning",
        start_at=datetime(2026, 12, 15, 18, 0, tzinfo=CAIRO),
        end_at=datetime(2026, 12, 15, 19, 0, tzinfo=CAIRO),
        duration_minutes=60,
        timezone="Africa/Cairo",
        meeting_link=LINK,
        target=MeetingTarget(type=TargetType.PROJECT, id="p-1"),
        language=Language.AR,
    )
    # Edit only the time
    agent_time, _ = make_agent(LLMExtraction(pending_time="20:30"))
    res1 = agent_time.draft(
        MeetingDraftRequest(message="خليها 8 ونص مساءً", now=NOW, previous_draft=ready)
    )
    assert res1.status == DraftStatus.READY
    assert res1.draft.start_at == datetime(2026, 12, 15, 20, 30, tzinfo=CAIRO)
    assert res1.draft.end_at == datetime(2026, 12, 15, 21, 30, tzinfo=CAIRO)

    # Edit only the date
    agent_date, _ = make_agent(LLMExtraction(pending_date="2026-12-20"))
    res2 = agent_date.draft(
        MeetingDraftRequest(message="خليها يوم 20", now=NOW, previous_draft=res1.draft)
    )
    assert res2.status == DraftStatus.READY
    assert res2.draft.start_at == datetime(2026, 12, 20, 20, 30, tzinfo=CAIRO)
    assert res2.draft.end_at == datetime(2026, 12, 20, 21, 30, tzinfo=CAIRO)


# --- Clarification & ambiguity handling ----------------------------------

def test_ambiguous_am_pm_uses_llm_specific_question():
    agent, _ = make_agent(
        LLMExtraction(
            meeting_link=LINK,
            target_type="task",
            target_reference="Site Survey",
            ambiguous_time_question="Is the meeting at 6 AM or 6 PM, and on which day?",
        )
    )
    req = MeetingDraftRequest(
        message=f"Invite task Site Survey at 6 {LINK}",
        timezone="Africa/Cairo",
        now=NOW,
    )

    res = agent.draft(req)

    assert res.status == DraftStatus.NEEDS_CLARIFICATION
    assert len(res.questions) == 1
    assert res.questions[0].code == "MISSING_DATE"
    assert res.questions[0].question == "Is the meeting at 6 AM or 6 PM, and on which day?"


def test_ambiguous_target_uses_llm_specific_question():
    agent, _ = make_agent(
        LLMExtraction(
            start_at="2026-12-15T18:00:00+02:00",
            meeting_link=LINK,
            target_reference="Site Survey",
            ambiguous_target_question='Is "Site Survey" a task or a project?',
        )
    )
    req = MeetingDraftRequest(
        message=f"Meeting for Site Survey tomorrow at 6 PM {LINK}",
        now=NOW,
    )

    res = agent.draft(req)

    assert res.status == DraftStatus.NEEDS_CLARIFICATION
    assert res.questions[0].code == "MISSING_TARGET"
    assert "Site Survey" in res.questions[0].question


def test_naive_datetime_from_llm_gets_user_timezone():
    agent, _ = make_agent(
        LLMExtraction(
            start_at="2026-12-15T18:00:00",  # naive string from LLM
            meeting_link=LINK,
            target_type="project",
            target_id="p-1",
        )
    )
    req = MeetingDraftRequest(
        message="Invite project tomorrow at 6 PM",
        timezone="Asia/Riyadh",
        now=NOW,
    )

    res = agent.draft(req)

    assert res.status == DraftStatus.READY
    assert res.draft.timezone == "Asia/Riyadh"
    assert res.draft.start_at.tzinfo == ZoneInfo("Asia/Riyadh")
    assert res.draft.start_at.hour == 18


def test_malformed_link_is_passed_to_validator_for_friendly_question():
    agent, _ = make_agent(
        LLMExtraction(
            title="اجتماع التخطيط",
            start_at="2026-12-15T18:00:00+02:00",
            meeting_link="meet.google.com/abc",
            target_type="project",
            target_id="p-1",
        )
    )
    req = MeetingDraftRequest(
        message="اجتماع بكرة الساعة 6 الرابط meet.google.com/abc",
        now=NOW,
    )

    res = agent.draft(req)

    assert res.status == DraftStatus.NEEDS_CLARIFICATION
    assert res.questions[0].code == "INVALID_LINK"
    assert "meet.google.com/abc" in res.questions[0].question
    assert res.draft.meeting_link is None


# --- Follow-up & multi-turn merging --------------------------------------

def test_followup_updating_start_time_recalculates_end_time_without_crashing():
    previous = MeetingDraft(
        title="Project Planning",
        start_at=datetime(2026, 12, 15, 18, 0, tzinfo=CAIRO),
        end_at=datetime(2026, 12, 15, 19, 0, tzinfo=CAIRO),
        duration_minutes=60,
        timezone="Africa/Cairo",
        meeting_link=LINK,
        target=MeetingTarget(type=TargetType.PROJECT, id="p-1"),
        language=Language.AR,
    )
    # User moves meeting later than previous end_at (19:00 -> 20:00)
    agent, _ = make_agent(LLMExtraction(start_at="2026-12-15T20:00:00+02:00"))
    req = MeetingDraftRequest(
        message="خليها الساعة 8 مساءً",
        now=NOW,
        previous_draft=previous,
    )

    res = agent.draft(req)

    assert res.status == DraftStatus.READY
    assert res.draft.start_at == datetime(2026, 12, 15, 20, 0, tzinfo=CAIRO)
    assert res.draft.end_at == datetime(2026, 12, 15, 21, 0, tzinfo=CAIRO)
    assert res.draft.language == Language.AR


def test_followup_pasting_missing_link_completes_draft():
    previous = MeetingDraft(
        title="Project Planning",
        start_at=datetime(2026, 12, 15, 18, 0, tzinfo=CAIRO),
        end_at=datetime(2026, 12, 15, 19, 0, tzinfo=CAIRO),
        duration_minutes=60,
        timezone="Africa/Cairo",
        meeting_link=None,
        target=MeetingTarget(type=TargetType.PROJECT, id="p-1"),
        language=Language.AR,
    )
    agent, _ = make_agent(LLMExtraction(meeting_link=LINK))
    req = MeetingDraftRequest(message=LINK, now=NOW, previous_draft=previous)

    res = agent.draft(req)

    assert res.status == DraftStatus.READY
    assert res.draft.meeting_link == LINK
    assert res.draft.language == Language.AR


# --- Defensive guards against extreme/weird LLM output -------------------

def test_end_before_start_becomes_invalid_duration_question():
    agent, _ = make_agent(
        LLMExtraction(
            start_at="2026-12-15T18:00:00+02:00",
            end_at="2026-12-15T17:00:00+02:00",
            meeting_link=LINK,
            target_type="project",
            target_id="p-1",
        )
    )
    req = MeetingDraftRequest(message="Tomorrow from 6 PM to 5 PM", now=NOW)

    res = agent.draft(req)

    assert res.status == DraftStatus.NEEDS_CLARIFICATION
    assert res.questions[0].code == "INVALID_DURATION"
    assert res.draft.end_at is None
    assert res.draft.duration_minutes is None


def test_duration_over_schema_cap_becomes_duration_too_long_question():
    agent, _ = make_agent(
        LLMExtraction(
            start_at="2026-12-15T18:00:00+02:00",
            duration_minutes=3000,  # > 1440 MeetingDraft limit
            meeting_link=LINK,
            target_type="project",
            target_id="p-1",
        )
    )
    req = MeetingDraftRequest(message="Tomorrow at 6 PM for 50 hours", now=NOW)

    res = agent.draft(req)

    assert res.status == DraftStatus.NEEDS_CLARIFICATION
    assert res.questions[0].code == "DURATION_TOO_LONG"
    assert "480" in res.questions[0].question
    assert res.draft.duration_minutes is None


def test_target_type_mismatch_with_open_context_without_reference():
    agent, _ = make_agent(
        LLMExtraction(
            start_at="2026-12-15T18:00:00+02:00",
            meeting_link=LINK,
            target_type="task",
        )
    )
    req = MeetingDraftRequest(
        message="Send invite for this task tomorrow at 6 PM",
        now=NOW,
        context=MeetingTarget(type=TargetType.PROJECT, id="p-1"),
    )

    res = agent.draft(req)

    assert res.status == DraftStatus.NEEDS_CLARIFICATION
    assert res.questions[0].code == "TARGET_TYPE_MISMATCH"


def test_upstream_llm_error_propagates_as_meeting_agent_error():
    agent, _ = make_agent(MeetingAgentError("timeout"))
    req = MeetingDraftRequest(message="Invite everyone tomorrow at 6 PM", now=NOW)

    with pytest.raises(MeetingAgentError):
        agent.draft(req)


# --- OpenRouter / Nemotron JSON parsing & fallback -----------------------

def test_parse_llm_json_handles_think_blocks_and_markdown_fences():
    raw = (
        '<think>User means tomorrow {not: valid json}</think>\n'
        '```json\n'
        '{"title": "Sync", "start_at": "2026-12-15T18:00:00+02:00", "target_type": "task"}\n'
        '```\n'
        'Done!'
    )
    parsed = parse_llm_json(raw)
    assert parsed.title == "Sync"
    assert parsed.target_type == "task"


def test_parse_llm_json_rejects_missing_or_invalid_json():
    with pytest.raises(MeetingAgentError):
        parse_llm_json("Sorry, I cannot help with that.")
    with pytest.raises(MeetingAgentError):
        parse_llm_json("{bad json}")


def test_openai_extractor_falls_back_when_json_mode_returns_400():
    calls = []

    class FakeError(Exception):
        status_code = 400

    class FakeCompletions:
        def create(self, **kwargs):
            calls.append(kwargs)
            if "response_format" in kwargs:
                raise FakeError("response_format not supported")
            return SimpleNamespace(
                choices=[
                    SimpleNamespace(
                        message=SimpleNamespace(content='{"title": "Standup"}')
                    )
                ]
            )

    fake_client = SimpleNamespace(chat=SimpleNamespace(completions=FakeCompletions()))
    extractor = OpenAIExtractor(client=fake_client, model="nvidia/nemotron-test")

    result = extractor.extract(system_prompt="sys", user_prompt="usr")

    assert result.title == "Standup"
    assert len(calls) == 2
    assert "response_format" in calls[0]
    assert "response_format" not in calls[1]


def test_openai_extractor_reads_nvidia_openrouter_env(monkeypatch):
    for var in (
        "MEETING_LLM_MODEL", "OPENROUTER_MODEL",
        "MEETING_LLM_API_KEY", "OPENROUTER_API_KEY", "OPENAI_API_KEY",
    ):
        monkeypatch.delenv(var, raising=False)

    monkeypatch.setenv("NVIDIA_MODEL", "nvidia/nemotron-3-ultra-550b-a55b:free")
    extractor = OpenAIExtractor(client=SimpleNamespace())
    assert extractor.model == "nvidia/nemotron-3-ultra-550b-a55b:free"