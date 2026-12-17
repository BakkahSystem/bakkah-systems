# Meeting & Email Invitation: Backend & Frontend Integration Contract (v1.0)

Models: `app/meetings/schemas.py` · Examples: `samples/meetings/meeting_samples.json`  
Health Check: `GET /health` (public, returns `{"status": "ok", "contract_version": "1.0"}`)

## 1. Responsibilities

| Who | Does |
|---|---|
| **AI service** | Understands the request (AR/EN), remembers partial answers across turns (`draft.pending`), returns a validated **draft**, and sends the emails + `.ics` invites **only** on `/send`. Never reads the DB. |
| **Backend** | Authenticates the user, checks permission on the Task(s)/Project, resolves recipients from the DB (`profiles.email`), populates official DB names in `target.reference`, returns the preview, and calls `/send` **only** after explicit confirmation. |
| **Frontend** | Sends the message + user IANA timezone + open `context` + `previous_draft` verbatim, shows clarification questions or the preview (details, timezone, recipients, count), and lets the user edit, remove recipients, cancel, or confirm. |

## 2. Flow

```text
Frontend -> Backend -> AI POST /api/v1/meetings/draft   (understand + validate)
  if status == "needs_clarification":
      Frontend shows questions[] and sends the user's reply + draft verbatim as previous_draft
  if status == "ready":
      Backend  : permission check + resolve targets & recipients (PostgreSQL)
      Backend  -> Frontend : preview (draft + RecipientsResult)
      User edits, cancels, or confirms
      Backend  -> AI POST /api/v1/meetings/send         (send + per-recipient result)
```

The AI service is protected with the `X-API-Key` header (`MEETING_API_KEY`); **only the Backend calls it** (never expose API keys in Frontend code or Git).

## 3. POST /api/v1/meetings/draft

Request (`MeetingDraftRequest`):
- `message`: raw user message (1–2000 chars, non-blank).
- `timezone`: the user's IANA zone (e.g. `Africa/Cairo`, `Asia/Riyadh`; fallback `Africa/Cairo`).
- `context` *(preferred)*: the task/project currently open in the UI (`{ "type", "id", "reference" }`).
- `previous_draft`: when the user answers a clarification question or edits a ready preview, **send the exact `draft` object from the previous response back verbatim** (including `draft.pending`) along with the user's reply as `message`.
- `now` *(optional, tests only)*: timezone-aware ISO-8601 timestamp; omit in production to use the server clock.

Response (`MeetingDraftResponse`), `status`:
- `ready`: `start_at`, `end_at`, `duration_minutes`, `timezone`, `meeting_link`, `target`, and `targets` are all set; `pending` is `null`.
  `warnings` are friendly notes to show next to the preview (e.g. `TITLE_MISSING`, `DATE_FAR_AHEAD`, `LINK_IP_HOST`, `TIMEZONE_FALLBACK`).
- `needs_clarification`: show each `questions[].question` to the user as the assistant's message.
  The text is ready to display, in the language of the request. **The user never sees an error message**:
  a missing value, a time in the past, a bad link, or a too-long duration all come back as a friendly question
  (e.g. `"That time has already passed. What date and time should the meeting be?"`).
  `questions[].code` is stable (for logs/UI): `MISSING_DATE`, `MISSING_LINK`, `MISSING_TARGET`,
  `TARGET_TYPE_MISMATCH`, `DATE_IN_PAST`, `INVALID_LINK`, `DURATION_TOO_LONG`, `INVALID_DURATION`.
  Unusable values are removed from `draft`, while partial values collected so far (e.g. a date without time, a time without date, a target name without type, or a type without name) are preserved in `draft.pending` and automatically combined once the user replies.
- `invalid` is reserved and is not used for user mistakes. `errors` stays empty.

Frontend notes:
- Question text can contain text the user typed (e.g. a malformed link): **HTML-escape it** when rendering.
- Always preserve and return the entire `draft` object as `previous_draft` during multi-turn clarifications and edits; clear `previous_draft` in UI state when the user clicks **Cancel** or after a successful send.

HTTP status codes (`/draft`):
- `200`: valid `MeetingDraftResponse` (`ready` or `needs_clarification`).
- `401`: missing or invalid `X-API-Key`.
- `422`: malformed request payload (blank message, invalid IANA timezone, etc.).
- `502`: upstream LLM failure (safe to show a retry message to the user).

`start_at`/`end_at` are timezone-aware (offset included). Defaults: 60 minutes, 480 max.
The AI never invents a date, time, link, or target: it asks.

## 4. What the Backend must resolve (Phase 1 — no schema changes)

Workspace hierarchy in Bakkah DB:
`spaces` -> `folders` (optional) -> `projects` -> `tasks` (Parent Task) -> `tasks` (Subtasks via `tasks.parent_task_id`).

Always iterate over **`draft.targets`** (which holds all extracted targets; `draft.target` is always `draft.targets[0]` for backward compatibility).

For every target in `draft.targets`:
- `target.id` may be missing: the user may only have typed a name (`target.reference`).
  Search it **only among Tasks/Projects the requester can access** (preferring the open `context` project/space when available).
  - If several match: ask the user to choose.
  - If none match (or no access): tell the user and do not proceed to preview.
- **Important for dynamic emails:** once resolved, populate `target.id` and **overwrite `target.reference`** (in both `draft.targets` and `draft.target`) with the official DB title/name (`tasks.title` or `projects.name`) before calling `/send`. The email service automatically displays these names in the details table and uses them as the default subject (e.g. `اجتماع: Subconsultant Listing` / `Meeting: Phase 1 - Selecting`) when `draft.title` is `null`.

Recipients (emails **only** from `public.profiles.email`; never from the AI or the message text):

| Target | Recipients |
|---|---|
| **Single Task / Subtask** | `tasks.assignee_id` + members of `tasks.team_id` (`team_members.user_id`). |
| **Parent Task** (e.g. `Phase 1 - Selecting`) | Direct `assignee_id` & `team_id` **PLUS** recursively all descendant subtasks (`tasks.parent_task_id`) assignees & team members. |
| **Multiple Tasks** (e.g. `Subconsultant Listing` + `SOW per each Subconsultant`) | Check permission on every task in `draft.targets`, resolve each (including any subtasks), union all recipients, and deduplicate. |
| **Whole Project** (e.g. `NMR - King Saud university Project`) | All assignees & team members across all tasks in the project (`tasks.project_id = :project_id`), optionally unioned with the project's space members (`projects.space_id` -> `space_members.user_id`). |

### Reference PostgreSQL Queries

**1) Task(s) — supports single task, Parent Task with nested subtasks, and multiple tasks (`:task_ids` as `uuid[]`):**
```sql
WITH RECURSIVE task_tree AS (
    SELECT id, assignee_id, team_id
    FROM public.tasks
    WHERE id = ANY(:task_ids)
    UNION ALL
    SELECT t.id, t.assignee_id, t.team_id
    FROM public.tasks t
    INNER JOIN task_tree tt ON t.parent_task_id = tt.id
),
recipient_ids AS (
    SELECT assignee_id AS user_id, 'assignee' AS source
    FROM task_tree
    WHERE assignee_id IS NOT NULL
    UNION
    SELECT tm.user_id, 'team_member' AS source
    FROM task_tree tt
    INNER JOIN public.team_members tm ON tm.team_id = tt.team_id
    WHERE tm.user_id IS NOT NULL
)
SELECT DISTINCT ON (LOWER(TRIM(p.email)))
    p.id::text AS user_id,
    p.username AS name,
    LOWER(TRIM(p.email)) AS email,
    r.source
FROM recipient_ids r
INNER JOIN public.profiles p ON p.id = r.user_id
WHERE p.email IS NOT NULL AND TRIM(p.email) <> ''
ORDER BY LOWER(TRIM(p.email)), CASE r.source WHEN 'assignee' THEN 1 ELSE 2 END;
```

**2) Project — all assignees & team members across the project's tasks (optionally union `space_members`):**
```sql
WITH recipient_ids AS (
    SELECT t.assignee_id AS user_id, 'assignee' AS source
    FROM public.tasks t
    WHERE t.project_id = :project_id AND t.assignee_id IS NOT NULL
    UNION
    SELECT tm.user_id, 'team_member' AS source
    FROM public.tasks t
    INNER JOIN public.team_members tm ON tm.team_id = t.team_id
    WHERE t.project_id = :project_id AND tm.user_id IS NOT NULL
    -- Optional: uncomment to also include space members who have no assigned task yet
    -- UNION
    -- SELECT sm.user_id, 'space_member' AS source
    -- FROM public.projects pr
    -- INNER JOIN public.space_members sm ON sm.space_id = pr.space_id
    -- WHERE pr.id = :project_id AND sm.user_id IS NOT NULL
)
SELECT DISTINCT ON (LOWER(TRIM(p.email)))
    p.id::text AS user_id,
    p.username AS name,
    LOWER(TRIM(p.email)) AS email,
    r.source
FROM recipient_ids r
INNER JOIN public.profiles p ON p.id = r.user_id
WHERE p.email IS NOT NULL AND TRIM(p.email) <> ''
ORDER BY LOWER(TRIM(p.email)), CASE r.source WHEN 'assignee' THEN 1 WHEN 'team_member' THEN 2 ELSE 3 END;
```

Rules:
- Remove duplicate emails (case-insensitive: `LOWER(TRIM(email))`).
- The requester is included in `recipients` **only if already a member**; they are always sent as the `organizer` (from `public.profiles`; if `username` is null, fallback to their email for `organizer.name`).
- Maximum **50** recipients (configurable). Over the limit: set `over_limit: true` and ask the user to reduce the list before confirming.
- No recipients (task without assignee/team/subtasks, project without members): tell the user, do not call `/send`.
- Display name = `profiles.username`; if null, show the email.
- Return `RecipientsResult` alongside `draft` to the Frontend for the preview.

## 5. POST /api/v1/meetings/send

Call **only** after explicit user confirmation on the preview.

Request (`MeetingSendRequest`):
- `request_id`: 8–64 chars matching `^[A-Za-z0-9_-]{8,64}$`. **Idempotency key**: generate one per confirmation click and reuse it on retries so the same id never sends twice.
- `draft`: the final `MeetingDraft` (with official DB `reference` names populated).
- `organizer`: `{ "user_id", "name", "email" }` of the user who asked (**from the DB, not from the AI**).
- `recipients`: final non-empty list after any user removals in the preview.
- `confirmed`: literal `true` (the request returns `422` and sends nothing if missing or `false`).

Response (`MeetingSendResponse`): overall `status` (`sent` / `partial` / `failed` / `rejected`),
counts (`total_recipients`, `sent_count`, `failed_count`, `skipped_count`), and one `RecipientResult` per email (`sent` / `failed` / `skipped`, `provider_message_id`, `error`).
A failure for one recipient never stops the others.

`rejected` means nothing was sent: `questions` explain what to fix, again as friendly questions
(the meeting time passed between preview and confirm: `DATE_IN_PAST`; more than 50 recipients:
`TOO_MANY_RECIPIENTS`, `"Please remove 10 of them..."`; details incomplete). The draft is
re-validated and duplicate emails are removed right before sending.

## 6. Email & Calendar (Resend)

- `From`: official Bakkah address (`EMAIL_FROM`, verified company domain); `Created by`: organizer name.
- `Reply-To`: organizer email only if `EMAIL_REPLY_TO_ORGANIZER=true` (off by default).
- Privacy: one separate email per recipient (recipients never see each other's addresses).
- Calendar invite: per-recipient RFC 5545 UTF-8 `.ics` attached (`METHOD:REQUEST` with `ORGANIZER` aligned to `EMAIL_FROM` for Gmail/Google Calendar compatibility; automatic `METHOD:PUBLISH` fallback on self-invite).
- Templates: responsive, XSS-escaped HTML + plain text in the request's language (Arabic: RTL template, English: LTR template), showing the dynamic Task/Project name(s), date, time, timezone, duration, organizer, and Join CTA.

## 7. Backend Integration Checklist

- [ ] Store AI service base URL and `MEETING_API_KEY` in Backend env vars (send in `X-API-Key` header).
- [ ] Forward user messages, IANA `timezone`, open `context`, and verbatim `previous_draft` to `POST /api/v1/meetings/draft`.
- [ ] On `status == "ready"`, verify permissions on all `draft.targets`, resolve missing IDs, overwrite `reference` with official DB names, resolve/dedupe recipients via PostgreSQL, and return preview to Frontend.
- [ ] On explicit confirmation, generate a unique `request_id`, attach DB `organizer` + final `recipients` + `confirmed: true`, call `POST /api/v1/meetings/send`, and return the delivery summary.
- [ ] Before production launch, verify the company domain on Resend and update `EMAIL_FROM` in the AI service `.env`.

## 8. Defaults & Environment Variables

`MEETING_API_KEY` (required; shared with Backend) ·
`NVIDIA_API_KEY` / `NVIDIA_BASE_URL` / `NVIDIA_MODEL` (or `MEETING_LLM_*` overrides) ·
`RESEND_API_KEY` · `EMAIL_FROM` · `EMAIL_REPLY_TO_ORGANIZER=false` ·
`MEETING_DEFAULT_TIMEZONE=Africa/Cairo` · `MEETING_DEFAULT_DURATION_MINUTES=60` ·
`MEETING_MAX_DURATION_MINUTES=480` · `MEETING_MAX_RECIPIENTS=50` (never in Frontend code or Git).