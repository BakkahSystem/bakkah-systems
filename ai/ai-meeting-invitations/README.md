# AI Meeting Invitations

Natural-language meeting invitation service for **Bakkah PMP**.

The AI parses natural-language meeting requests into a validated structured draft, the Backend verifies permissions and resolves recipients, and emails (with `.ics` calendar invites) are dispatched via **Resend** only after the user confirms the preview.

## Architecture & Flow

1. **Draft (`/draft`)** — Parses the user's message (and optional `previous_draft` for multi-turn edits) via LLM and returns a validated meeting draft.
2. **Preview & Permissions (Backend / Frontend)** — Backend checks authorization and resolves recipient emails; Frontend displays the confirmation preview.
3. **Send (`/send`)** — Dispatches individual invitation emails with `.ics` attachments via Resend (up to 50 recipients) with `request_id` idempotency protection.

For full endpoint paths, payload schemas, and Backend SQL queries, see:
- **Backend Integration Contract:** `docs/meetings_backend_contract.md`
- **Sample Payloads & Responses:** `samples/meetings/meeting_samples.json`
- **Pydantic Schemas:** `app/meetings/schemas.py`

## Prerequisites

- **Python 3.11+**
- API keys configured in `.env` (see `.env.example`)

## Setup & Local Run

```bash
# 1. Create and activate a virtual environment
python -m venv venv
# Windows:
venv\Scripts\activate
# Linux / macOS:
source venv/bin/activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. Configure environment variables
cp .env.example .env
# Fill in required keys in .env (LLM key, Resend key, MEETING_API_KEY, etc.)

# 4. Run the service (single worker — see Operational Notes)
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Once running:
- **Health Check:** `GET /health`
- **Interactive API Docs:** `GET /docs`

## Key Environment Variables

Refer to `.env.example` for the complete list. Notable settings:

| Variable | Description |
|---|---|
| `MEETING_API_KEY` | Required API key passed by the Backend in the `X-API-Key` header (never expose to Frontend or Git). |
| `EMAIL_FROM` | Sender address configured in Resend (defaults to `onboarding@resend.dev` during development). |
| `EMAIL_REPLY_TO_ORGANIZER` | Optional (`false` by default). Set to `true` to set the `Reply-To` header to the meeting organizer's email. |

## Operational Notes (Backend & Deployment)

- **HTTP Client Timeout:** Set Backend timeouts to at least **60 seconds** (`/draft` calls an external LLM and can take 10–30s; `/send` dispatches up to 50 individual emails). On `/send` timeout, retry with the **same `request_id`** to prevent duplicate sends.
- **Single Worker (Idempotency):** The current `InMemoryIdempotencyStore` requires running a **single Uvicorn worker**. Swap to a Redis-backed store before scaling to multiple workers in production.
- **Resend Dev Sandbox:** While `EMAIL_FROM` is set to `onboarding@resend.dev` (before domain verification), Resend only delivers to the Resend account email; other recipients will return `failed`. Once the company domain is verified and `EMAIL_FROM` is updated in `.env`, all recipients work normally.
- **Multi-Turn `previous_draft`:** Pass the entire `draft` object (including `draft.pending`) back on follow-up edits, and clear it immediately on Cancel or after a successful `/send`.

## Run the Tests

```bash
python -m pytest -q
```

Current suite: **141 passed**.

## Status

- [x] Step 1: Contract & config (`app/meetings/schemas.py`, `config.py`)
- [x] Step 2: Validation service (`app/meetings/service.py`)
- [x] Step 3: LLM draft agent
- [x] Step 4: Recipients interface and Resend email provider (+ `.ics`)
- [x] Step 5: FastAPI router, authentication (`X-API-Key`), idempotency, and integration docs