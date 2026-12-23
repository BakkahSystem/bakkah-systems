"""
Meeting invitation email rendering, idempotency, and sending orchestration (Step 4).

Responsibilities:
  - Enforce idempotency by `request_id` (same request_id never sends twice).
  - Re-validate draft & recipients right before sending (check_send_request).
  - Render clean, escaped HTML + plain-text emails (EN LTR / AR RTL) + .ics.
  - Send one email per recipient so addresses remain private.
  - Isolate per-recipient failures so one error never stops the rest.
"""
from __future__ import annotations

import html
from datetime import datetime
from email.utils import parseaddr
from typing import Protocol
from zoneinfo import ZoneInfo

from app.meetings.config import MeetingSettings, get_meeting_settings
from app.meetings.email_provider import (
    EmailAttachment,
    EmailMessage,
    EmailProvider,
    is_reply_to_organizer_enabled,
)
from app.meetings.ics import build_meeting_ics
from app.meetings.schemas import (
    DeliveryStatus,
    Language,
    MeetingDraft,
    MeetingSendRequest,
    MeetingSendResponse,
    Organizer,
    Recipient,
    RecipientResult,
    TargetType,
    build_send_response,
)
from app.meetings.service import check_send_request


# --------------------------------------------------------------------------
# Idempotency store
# --------------------------------------------------------------------------

class IdempotencyStore(Protocol):
    def get(self, request_id: str) -> MeetingSendResponse | None:
        ...

    def set(self, request_id: str, response: MeetingSendResponse) -> None:
        ...


class InMemoryIdempotencyStore:
    """Simple in-memory idempotency store (swap for Redis/DB in multi-worker prod)."""

    def __init__(self) -> None:
        self._store: dict[str, MeetingSendResponse] = {}

    def get(self, request_id: str) -> MeetingSendResponse | None:
        return self._store.get(request_id)

    def set(self, request_id: str, response: MeetingSendResponse) -> None:
        self._store[request_id] = response


# --------------------------------------------------------------------------
# Email template rendering (EN LTR & AR RTL, fully escaped)
# --------------------------------------------------------------------------

_LABELS = {
    "en": {
        "default_subject": "Meeting Invitation",
        "greeting": "Hello {name},",
        "intro": "You are invited to a meeting via Bakkah.",
        "task": "Task",
        "tasks": "Tasks",
        "project": "Project",
        "projects": "Projects",
        "date": "Date",
        "time": "Time",
        "timezone": "Timezone",
        "duration": "Duration",
        "minutes": "{n} minutes",
        "created_by": "Created by",
        "join_cta": "Join Meeting",
        "link_fallback": "Or copy this link into your browser:",
        "calendar_note": "A calendar invitation (.ics) is attached to this email.",
    },
    "ar": {
        "default_subject": "دعوة اجتماع",
        "greeting": "مرحبًا {name}،",
        "intro": "تمت دعوتك لحضور اجتماع عبر نظام Bakkah.",
        "task": "المهمة",
        "tasks": "المهام",
        "project": "المشروع",
        "projects": "المشاريع",
        "date": "التاريخ",
        "time": "الوقت",
        "timezone": "المنطقة الزمنية",
        "duration": "المدة",
        "minutes": "{n} دقيقة",
        "created_by": "بواسطة",
        "join_cta": "انضمام للاجتماع",
        "link_fallback": "أو انسخ الرابط التالي في المتصفح:",
        "calendar_note": "مرفق مع هذا البريد ملف دعوة تقويم (.ics).",
    },
}


def _extract_target_info(draft: MeetingDraft) -> tuple[TargetType | None, list[str]]:
    items = list(draft.targets) if draft.targets else ([draft.target] if draft.target else [])
    names: list[str] = []
    target_type: TargetType | None = None
    for item in items:
        if target_type is None:
            target_type = item.type
        if item.reference and item.reference.strip():
            ref = item.reference.strip()
            if ref not in names:
                names.append(ref)
    return target_type, names


def render_email_subject(draft: MeetingDraft) -> str:
    labels = _LABELS[draft.language.value]
    if draft.title:
        return draft.title
    _, names = _extract_target_info(draft)
    if names:
        prefix = "اجتماع:" if draft.language == Language.AR else "Meeting:"
        return f"{prefix} {', '.join(names)}"
    return labels["default_subject"]


def render_invitation_bodies(
    *,
    draft: MeetingDraft,
    organizer: Organizer,
    recipient: Recipient,
) -> tuple[str, str]:
    """Return (html_body, text_body) in the draft's language (Arabic uses RTL)."""
    lang = draft.language
    labels = _LABELS[lang.value]
    is_rtl = lang == Language.AR
    direction = "rtl" if is_rtl else "ltr"
    align = "right" if is_rtl else "left"

    tz_name = draft.timezone or "Africa/Cairo"
    tz = ZoneInfo(tz_name)
    start_local = draft.start_at.astimezone(tz)
    end_local = draft.end_at.astimezone(tz)

    date_str = start_local.strftime("%Y-%m-%d")
    time_str = f"{start_local.strftime('%H:%M')} - {end_local.strftime('%H:%M')}"
    duration_str = labels["minutes"].format(n=draft.duration_minutes)

    title = render_email_subject(draft)
    recipient_display = recipient.name or recipient.email
    greeting = labels["greeting"].format(name=recipient_display)

    # Escape every dynamic field before interpolating into HTML
    esc_title = html.escape(title)
    esc_greeting = html.escape(greeting)
    esc_desc = html.escape(draft.description).replace("\n", "<br>") if draft.description else ""
    esc_org = html.escape(organizer.name)
    esc_tz = html.escape(tz_name)
    esc_link = html.escape(draft.meeting_link or "", quote=True)

    target_type, target_names = _extract_target_info(draft)
    target_row_html = ""
    target_text_line = None
    if target_type is not None and target_names:
        plural = len(target_names) > 1
        key = (
            ("tasks" if plural else "task")
            if target_type == TargetType.TASK
            else ("projects" if plural else "project")
        )
        target_label = labels[key]
        targets_display = ", ".join(target_names)
        target_row_html = (
            f'<tr><td style="font-weight:700;width:35%;">{target_label}</td>'
            f"<td>{html.escape(targets_display)}</td></tr>"
        )
        target_text_line = f"{target_label}: {targets_display}"

    desc_block = (
        f'<p style="margin:0 0 20px;color:#334155;font-size:15px;line-height:1.6;">'
        f"{esc_desc}</p>"
        if esc_desc
        else ""
    )

    html_body = f"""<!DOCTYPE html>
<html lang="{lang.value}" dir="{direction}">
<head><meta charset="utf-8"><title>{esc_title}</title></head>
<body style="margin:0;padding:24px;background-color:#f8fafc;font-family:Arial,Helvetica,sans-serif;direction:{direction};text-align:{align};">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
    <tr>
      <td style="padding:24px 28px;background:#0f172a;color:#ffffff;">
        <h1 style="margin:0;font-size:20px;font-weight:700;">{esc_title}</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:24px 28px;">
        <p style="margin:0 0 8px;color:#0f172a;font-size:15px;font-weight:600;">{esc_greeting}</p>
        <p style="margin:0 0 20px;color:#475569;font-size:15px;">{labels["intro"]}</p>
        {desc_block}
        <table role="presentation" width="100%" cellspacing="0" cellpadding="8" style="background:#f8fafc;border-radius:8px;margin-bottom:24px;font-size:14px;color:#1e293b;">
          {target_row_html}
          <tr><td style="font-weight:700;width:35%;">{labels["date"]}</td><td>{date_str}</td></tr>
          <tr><td style="font-weight:700;">{labels["time"]}</td><td>{time_str}</td></tr>
          <tr><td style="font-weight:700;">{labels["timezone"]}</td><td>{esc_tz}</td></tr>
          <tr><td style="font-weight:700;">{labels["duration"]}</td><td>{duration_str}</td></tr>
          <tr><td style="font-weight:700;">{labels["created_by"]}</td><td>{esc_org}</td></tr>
        </table>
        <p style="margin:0 0 18px;">
          <a href="{esc_link}" style="display:inline-block;padding:12px 24px;background:#2563eb;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:700;font-size:15px;">{labels["join_cta"]}</a>
        </p>
        <p style="margin:0 0 6px;color:#64748b;font-size:12px;">{labels["link_fallback"]}</p>
        <p style="margin:0 0 18px;font-size:12px;word-break:break-all;"><a href="{esc_link}" style="color:#2563eb;">{esc_link}</a></p>
        <p style="margin:0;color:#64748b;font-size:12px;">{labels["calendar_note"]}</p>
      </td>
    </tr>
  </table>
</body>
</html>"""

    text_lines = [
        title,
        "",
        greeting,
        labels["intro"],
    ]
    if draft.description:
        text_lines.extend(["", draft.description])
    text_lines.append("")
    if target_text_line:
        text_lines.append(target_text_line)
    text_lines.extend(
        [
            f"{labels['date']}: {date_str}",
            f"{labels['time']}: {time_str}",
            f"{labels['timezone']}: {tz_name}",
            f"{labels['duration']}: {duration_str}",
            f"{labels['created_by']}: {organizer.name}",
            f"{labels['join_cta']}: {draft.meeting_link}",
            "",
            labels["calendar_note"],
        ]
    )
    return html_body, "\n".join(text_lines)


# --------------------------------------------------------------------------
# Sending orchestrator
# --------------------------------------------------------------------------

class MeetingSender:
    """Orchestrates validation, idempotency, template/ICS rendering, and sending."""

    def __init__(
        self,
        provider: EmailProvider,
        *,
        idempotency_store: IdempotencyStore | None = None,
        settings: MeetingSettings | None = None,
        reply_to_organizer: bool | None = None,
    ) -> None:
        self._provider = provider
        self._idempotency = idempotency_store or InMemoryIdempotencyStore()
        self._settings = settings
        self._reply_to_organizer = reply_to_organizer

    def send(
        self,
        request: MeetingSendRequest,
        *,
        now: datetime | None = None,
    ) -> MeetingSendResponse:
        # 1. Idempotency: never send twice for the same request_id
        cached = self._idempotency.get(request.request_id)
        if cached is not None:
            return cached

        # 2. Re-validate draft & recipients right before sending
        settings = self._settings or get_meeting_settings()
        check = check_send_request(request, now=now, settings=settings)
        if not check.ok:
            return build_send_response(
                request.request_id,
                [],
                questions=check.questions,
            )

        assert check.draft is not None
        draft = check.draft
        subject = render_email_subject(draft)
        use_reply_to = (
            self._reply_to_organizer
            if self._reply_to_organizer is not None
            else is_reply_to_organizer_enabled()
        )
        reply_to = request.organizer.email if use_reply_to else None

        _, parsed_from = parseaddr(getattr(self._provider, "from_email", "") or "")
        sender_email = parsed_from.strip().lower() or None

        results: list[RecipientResult] = []

        # 3. Send one personalized email per unique recipient
        for recipient in check.recipients:
            html_body, text_body = render_invitation_bodies(
                draft=draft,
                organizer=request.organizer,
                recipient=recipient,
            )
            ics_bytes = build_meeting_ics(
                request_id=request.request_id,
                draft=draft,
                organizer=request.organizer,
                recipient=recipient,
                sender_email=sender_email,
                now=now,
            )
            ics_method = "PUBLISH" if b"METHOD:PUBLISH" in ics_bytes else "REQUEST"
            message = EmailMessage(
                to_email=recipient.email,
                subject=subject,
                html=html_body,
                text=text_body,
                reply_to=reply_to,
                attachments=[
                    EmailAttachment(
                        filename="invite.ics",
                        content=ics_bytes,
                        content_type=f"text/calendar; method={ics_method}; charset=UTF-8",
                    )
                ],
            )
            try:
                outcome = self._provider.send(message)
                results.append(
                    RecipientResult(
                        email=recipient.email,
                        name=recipient.name,
                        status=DeliveryStatus.SENT,
                        provider_message_id=outcome.provider_message_id,
                    )
                )
            except Exception as exc:
                results.append(
                    RecipientResult(
                        email=recipient.email,
                        name=recipient.name,
                        status=DeliveryStatus.FAILED,
                        error=str(exc) or "Email delivery failed",
                    )
                )

        # 4. Record deduplicated addresses as SKIPPED
        for dup in check.duplicates:
            results.append(
                RecipientResult(
                    email=dup.email,
                    name=dup.name,
                    status=DeliveryStatus.SKIPPED,
                    error="duplicate email",
                )
            )

        response = build_send_response(request.request_id, results)
        self._idempotency.set(request.request_id, response)
        return response