"""
Configurable email provider abstraction + Resend implementation (Step 4).

Env vars (never exposed to the frontend or committed to Git):
  RESEND_API_KEY
  EMAIL_FROM                    e.g. "Bakkah Meetings <meetings@bakkah.com>"
  EMAIL_REPLY_TO_ORGANIZER      "true" to set Reply-To organizer email (default: false)
"""
from __future__ import annotations

import base64
import os
from dataclasses import dataclass, field
from typing import Any, Callable, Protocol


class EmailProviderError(RuntimeError):
    """Raised when an email provider fails to send a single message."""


@dataclass(frozen=True)
class EmailAttachment:
    filename: str
    content: bytes
    content_type: str = "text/calendar; method=REQUEST; charset=UTF-8"


@dataclass(frozen=True)
class EmailMessage:
    to_email: str
    subject: str
    html: str
    text: str
    reply_to: str | None = None
    attachments: list[EmailAttachment] = field(default_factory=list)


@dataclass(frozen=True)
class EmailSendOutcome:
    provider_message_id: str | None


class EmailProvider(Protocol):
    def send(self, message: EmailMessage) -> EmailSendOutcome:
        ...


def is_reply_to_organizer_enabled() -> bool:
    raw = os.getenv("EMAIL_REPLY_TO_ORGANIZER", "false").strip().lower()
    return raw in ("1", "true", "yes", "on")


class ResendEmailProvider:
    """
    Resend API email provider.

    Accepts an optional `send_fn` for unit tests so no network calls or SDK
    setup are needed during tests.
    """

    def __init__(
        self,
        *,
        api_key: str | None = None,
        from_email: str | None = None,
        send_fn: Callable[[dict[str, Any]], Any] | None = None,
    ) -> None:
        resolved_from = (from_email or os.getenv("EMAIL_FROM", "")).strip()
        if not resolved_from:
            raise ValueError("Missing EMAIL_FROM environment variable.")
        self.from_email = resolved_from

        if send_fn is not None:
            self._send_fn = send_fn
            return

        resolved_key = (api_key or os.getenv("RESEND_API_KEY", "")).strip()
        if not resolved_key:
            raise ValueError("Missing RESEND_API_KEY environment variable.")

        try:
            import resend
        except ImportError as exc:
            raise ImportError(
                "Install the 'resend' package to use ResendEmailProvider."
            ) from exc

        resend.api_key = resolved_key
        self._send_fn = resend.Emails.send

    def send(self, message: EmailMessage) -> EmailSendOutcome:
        payload: dict[str, Any] = {
            "from": self.from_email,
            "to": [message.to_email],
            "subject": message.subject,
            "html": message.html,
            "text": message.text,
        }
        if message.reply_to:
            payload["reply_to"] = message.reply_to
        if message.attachments:
            payload["attachments"] = [
                {
                    "filename": att.filename,
                    "content": base64.b64encode(att.content).decode("ascii"),
                    "content_type": att.content_type,
                }
                for att in message.attachments
            ]

        try:
            response = self._send_fn(payload)
        except Exception as exc:
            raise EmailProviderError(str(exc) or "Resend send failed") from exc

        msg_id = None
        if isinstance(response, dict):
            msg_id = response.get("id")
        else:
            msg_id = getattr(response, "id", None)

        return EmailSendOutcome(provider_message_id=str(msg_id) if msg_id else None)