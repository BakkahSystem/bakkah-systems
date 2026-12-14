# AI Meeting Invitations

Natural-language meeting invitations for the Bakkah PMP.

The AI understands the request and returns a validated draft. The Backend
checks permissions and resolves the recipients. Emails are sent (Resend) only
after the user confirms the preview.

Contract and Backend responsibilities: `docs/meetings_backend_contract.md`.

## Run the tests
    pip install -r requirements.txt
    python -m pytest -q

## Status
- [x] Step 1: contract (`app/meetings/schemas.py`, `config.py`)
- [x] Step 2: validation service (`app/meetings/service.py`)
- [ ] Step 3: LLM draft agent
- [ ] Step 4: recipients interface and Resend email provider (+ `.ics`)
- [ ] Step 5: FastAPI router