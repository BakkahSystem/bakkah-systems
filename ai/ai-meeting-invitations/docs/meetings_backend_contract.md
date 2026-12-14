# Meeting & Email Invitation: Backend Integration Contract (v1.0)

Models: `app/meetings/schemas.py` · Examples: `samples/meetings/meeting_samples.json`

## 1. Responsibilities

| Who | Does |
|---|---|
| **AI service** | Understands the request, returns a validated **draft**, sends the emails **only** on `/send`. Never reads the DB. |
| **Backend** | Authenticates the user, checks permission on the Task/Project, resolves recipients from the DB, asks the user to confirm, calls `/send`. |
| **Frontend** | Sends the message + user timezone, shows the preview (details, timezone, recipients, count), lets the user remove recipients and confirm. |

## 2. Flow

```
Frontend -> Backend -> AI /meetings/draft          (understand + validate)
Backend  : permission check + resolve recipients   (DB)
Backend  -> Frontend : preview (draft + recipients)
User confirms
Backend  -> AI /meetings/send                      (send + per-recipient result)
```

The AI service must be protected with `X-API-Key`; only the Backend calls it.

## 3. POST /api/v1/meetings/draft

Request (`MeetingDraftRequest`): `message`, `timezone` (the user's IANA zone; fallback
`Africa/Cairo`), `context` (the task/project open in the UI, preferred), `previous_draft`
(when the user answers a question, send the last draft back with the answer as `message`).

Response (`MeetingDraftResponse`), `status`:
- `ready`: `start_at`, `end_at`, `duration_minutes`, `timezone`, `meeting_link`, `target` are all set.
  `warnings` are friendly notes to show next to the preview (e.g. no title, date more than 180 days away).
- `needs_clarification`: show each `questions[].question` to the user as the assistant's message.
  The text is ready to display, in the language of the request. **The user never sees an error message**:
  a missing value, a time in the past, a bad link or a too-long duration all come back as a question
  (e.g. "That time has already passed. What date and time should the meeting be?").
  `questions[].code` is stable (for logs/UI): `MISSING_DATE`, `MISSING_LINK`, `MISSING_TARGET`,
  `TARGET_TYPE_MISMATCH`, `DATE_IN_PAST`, `INVALID_LINK`, `DURATION_TOO_LONG`, `INVALID_DURATION`.
  The unusable value is removed from `draft`; send the draft back as `previous_draft` with the
  user's answer as `message`.
- `invalid` is reserved and is not used for user mistakes. `errors` stays empty.

Question text can contain text the user typed (e.g. the wrong link): **escape it** when rendering.

`start_at`/`end_at` are timezone-aware (offset included). Defaults: 60 minutes, 480 max.
The AI never invents a date, time, link or target: it asks.

## 4. What the Backend must resolve

`target.id` may be missing: the user may only have typed a name (`target.reference`).
Search it **only among Tasks/Projects the user can access**. If several match, ask the user to
choose; if none, tell the user.

Recipients (emails only from `profiles.email`; never from the AI or the message text):

| Target | Recipients |
|---|---|
| Task | `tasks.assignee_id` + members of `tasks.team_id` (`team_members.user_id`) |
| Project | members of the project's space: `projects.space_id` -> `space_members.user_id` |

Rules:
- Remove duplicate emails (case-insensitive).
- The requester is included **only if already a member**; they are always the organizer.
- Maximum **50** recipients (configurable). Over the limit: ask the user to reduce the list.
- No recipients (task without assignee/team, project without space): tell the user, do not call `/send`.
- Display name = `profiles.username`; if null, show the email.
- Return `RecipientsResult` to the frontend for the preview.

## 5. POST /api/v1/meetings/send

Only after the explicit user confirmation. Request (`MeetingSendRequest`):
`request_id` (idempotency key: the same id never sends twice), the final `draft`, `organizer`
(name/email of the user who asked; **from the DB, not from the AI**), the final `recipients`,
and `confirmed: true` (the request is rejected if it is missing or false).

Response (`MeetingSendResponse`): overall `status` (`sent` / `partial` / `failed` / `rejected`),
counts, and one `RecipientResult` per email (`sent` / `failed` / `skipped`, provider id, error).
A failure for one recipient never stops the others.

`rejected` means nothing was sent: `questions` explain what to fix, again as friendly questions
(the meeting time passed between preview and confirm: `DATE_IN_PAST`; more than 50 recipients:
`TOO_MANY_RECIPIENTS`, "Please remove 10 of them..."; details incomplete). The draft is
re-validated and duplicate emails are removed right before sending.

## 6. Email (Resend)

- `From`: official Bakkah address (`EMAIL_FROM`, verified company domain); `Created by`: organizer name.
- `Reply-To`: organizer email only if the company enables it (off by default).
- One email per recipient (recipients do not see each other's addresses); `.ics` attached.
- Language = language of the user's request (Arabic: RTL template).

## 7. Defaults (env)

`MEETING_DEFAULT_TIMEZONE=Africa/Cairo` · `MEETING_DEFAULT_DURATION_MINUTES=60` ·
`MEETING_MAX_DURATION_MINUTES=480` · `MEETING_MAX_RECIPIENTS=50` ·
`RESEND_API_KEY` · `EMAIL_FROM` (never in frontend code or Git).