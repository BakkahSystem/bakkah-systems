"""
RFC 5545 (.ics) calendar invitation generator.

Generates one personalized invite per recipient so recipients never see each
other's email addresses. Folded safely at 75 UTF-8 octets (Arabic-safe).
"""
from __future__ import annotations

import hashlib
import re
from datetime import datetime, timezone

from app.meetings.schemas import Language, MeetingDraft, Organizer, Recipient

_PARAM_BAD_CHARS = re.compile(r'["\r\n;:,]')


def _escape_text(value: str) -> str:
    return (
        value.replace("\\", "\\\\")
        .replace(";", r"\;")
        .replace(",", r"\,")
        .replace("\r\n", r"\n")
        .replace("\r", r"\n")
        .replace("\n", r"\n")
    )


def _escape_param(value: str) -> str:
    return _PARAM_BAD_CHARS.sub(" ", value).strip()


def _format_utc(dt: datetime) -> str:
    return dt.astimezone(timezone.utc).strftime("%Y%m%dT%H%M%SZ")


def _fold_line(line: str, max_octets: int = 75) -> str:
    """Fold a single ICS content line at <= 75 UTF-8 bytes without splitting characters."""
    if len(line.encode("utf-8")) <= max_octets:
        return line

    chunks: list[str] = []
    current: list[str] = []
    current_bytes = 0
    limit = max_octets

    for ch in line:
        ch_bytes = len(ch.encode("utf-8"))
        if current and current_bytes + ch_bytes > limit:
            chunks.append("".join(current))
            current = [ch]
            current_bytes = ch_bytes
            limit = max_octets - 1  # account for leading space on folded lines
        else:
            current.append(ch)
            current_bytes += ch_bytes

    if current:
        chunks.append("".join(current))

    return "\r\n ".join(chunks)


def _default_title(draft: MeetingDraft) -> str:
    items = list(draft.targets) if draft.targets else ([draft.target] if draft.target else [])
    names: list[str] = []
    for item in items:
        if item.reference and item.reference.strip():
            ref = item.reference.strip()
            if ref not in names:
                names.append(ref)
    if names:
        prefix = "اجتماع:" if draft.language == Language.AR else "Meeting:"
        return f"{prefix} {', '.join(names)}"
    return "دعوة اجتماع" if draft.language == Language.AR else "Meeting Invitation"


def build_meeting_ics(
    *,
    request_id: str,
    draft: MeetingDraft,
    organizer: Organizer,
    recipient: Recipient,
    sender_email: str | None = None,
    now: datetime | None = None,
) -> bytes:
    """
    Build a UTF-8 RFC 5545 VCALENDAR invite for a single recipient.

    Using `sender_email` (from EMAIL_FROM) as the ICS ORGANIZER keeps it aligned
    with the SMTP From header and prevents Gmail's "Unable to load event" error
    when the requester is also a recipient. If organizer and recipient still match,
    falls back to METHOD:PUBLISH so the recipient can still add it to their calendar.
    """
    if draft.start_at is None or draft.end_at is None:
        raise ValueError("draft must have start_at and end_at to generate .ics")

    dtstamp = _format_utc(now or datetime.now(timezone.utc))
    uid_hash = hashlib.sha256(
        f"{request_id}:{recipient.email}".encode("utf-8")
    ).hexdigest()[:24]
    uid = f"{uid_hash}@bakkah.ai"

    summary = draft.title or _default_title(draft)
    desc_parts: list[str] = []
    if draft.description:
        desc_parts.append(draft.description)
    if draft.meeting_link:
        label = "رابط الاجتماع:" if draft.language == Language.AR else "Meeting link:"
        desc_parts.append(f"{label} {draft.meeting_link}")
    created_label = "بواسطة:" if draft.language == Language.AR else "Created by:"
    desc_parts.append(f"{created_label} {organizer.name}")
    description = "\n\n".join(desc_parts)

    org_email = (sender_email or organizer.email).strip().lower()
    self_invite = org_email == recipient.email.strip().lower()
    method = "PUBLISH" if self_invite else "REQUEST"

    org_cn = _escape_param(organizer.name)
    att_cn = _escape_param(recipient.name or recipient.email)

    raw_lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Bakkah AI//Meeting Invitations//EN",
        "CALSCALE:GREGORIAN",
        f"METHOD:{method}",
        "BEGIN:VEVENT",
        f"UID:{uid}",
        f"DTSTAMP:{dtstamp}",
        f"DTSTART:{_format_utc(draft.start_at)}",
        f"DTEND:{_format_utc(draft.end_at)}",
        "SEQUENCE:0",
        f"SUMMARY:{_escape_text(summary)}",
        f"DESCRIPTION:{_escape_text(description)}",
    ]
    if draft.meeting_link:
        raw_lines.append(f"LOCATION:{_escape_text(draft.meeting_link)}")
        raw_lines.append(f"URL:{draft.meeting_link}")

    raw_lines.append(f'ORGANIZER;CN="{org_cn}":mailto:{org_email}')
    if not self_invite:
        raw_lines.append(
            "ATTENDEE;CUTYPE=INDIVIDUAL;ROLE=REQ-PARTICIPANT;"
            f'PARTSTAT=NEEDS-ACTION;RSVP=TRUE;CN="{att_cn}":mailto:{recipient.email}'
        )

    raw_lines.extend(
        [
            "STATUS:CONFIRMED",
            "TRANSP:OPAQUE",
            "END:VEVENT",
            "END:VCALENDAR",
        ]
    )

    folded = [_fold_line(line) for line in raw_lines]
    return ("\r\n".join(folded) + "\r\n").encode("utf-8")