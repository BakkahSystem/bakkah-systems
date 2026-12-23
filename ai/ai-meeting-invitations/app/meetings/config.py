"""
Meeting feature settings (all configurable through environment variables).

MEETING_DEFAULT_TIMEZONE          default: Africa/Cairo
MEETING_DEFAULT_DURATION_MINUTES  default: 60
MEETING_MAX_DURATION_MINUTES      default: 480
MEETING_MAX_RECIPIENTS            default: 50
"""
import os
from dataclasses import dataclass
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError


@dataclass(frozen=True)
class MeetingSettings:
    default_timezone: str = "Africa/Cairo"
    default_duration_minutes: int = 60
    max_duration_minutes: int = 480
    max_recipients: int = 50


def _int_env(name: str, default: int) -> int:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    try:
        value = int(raw)
    except ValueError as exc:
        raise ValueError(f"{name} must be an integer, got {raw!r}") from exc
    if value < 1:
        raise ValueError(f"{name} must be >= 1, got {value}")
    return value


def get_meeting_settings() -> MeetingSettings:
    """Read the settings from the environment (a wrong value fails loudly)."""
    timezone = os.getenv("MEETING_DEFAULT_TIMEZONE", "").strip() or "Africa/Cairo"

    try:
        ZoneInfo(timezone)
    except (ZoneInfoNotFoundError, ValueError) as exc:
        raise ValueError(
            f"MEETING_DEFAULT_TIMEZONE is not a valid IANA timezone: {timezone!r}. "
            "On Windows install the 'tzdata' package."
        ) from exc

    return MeetingSettings(
        default_timezone=timezone,
        default_duration_minutes=_int_env("MEETING_DEFAULT_DURATION_MINUTES", 60),
        max_duration_minutes=_int_env("MEETING_MAX_DURATION_MINUTES", 480),
        max_recipients=_int_env("MEETING_MAX_RECIPIENTS", 50),
    )