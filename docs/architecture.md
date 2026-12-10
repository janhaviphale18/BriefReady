# Architecture

## Shape

```text
Browser
  Next.js app (Vercel)
    /workspace, /briefs, /
    /api/* rewrite
        |
        v
  Express API (Vercel function)
    /api/health
    /api/analyze
    /api/reply
        |
        +--> deterministic rules engine
        |
        +--> Gemini primary model
             retry
             fallback model
        |
        v
  Zod validation + quote/hedge/negation checks
```

There is no database. The API is stateless. The browser keeps workspace state and saved briefs in local storage with Zustand `persist`.

## Repository layout

```text
backend/
  api/index.js              Vercel function entry; imports the built app
  src/app.ts                Express app and middleware
  src/server.ts             Local server entry
  src/config.ts             Environment schema and engine mode
  src/routes/               health, analyze, reply
  src/schemas/              Request contracts
  src/domain/               Decision catalog, rules engine, samples, text utilities
  src/llm/                  Gemini client, prompts and JSON schema
  src/validators/           Analysis and reply validation
  tests/                    Vitest suites
  vercel.json               Build, function duration and rewrites

frontend/
  app/page.tsx              Landing
  app/workspace/page.tsx    Workspace server entry
  app/briefs/page.tsx       Local saved briefs
  components/landing/       Animated fork example
  components/site/          Shared header
  components/ui/            Buttons, badges, dialogs, feedback, stats
  components/workspace/     Request panel and the five steps
  lib/types.ts              Shared frontend domain types
  lib/decisions.ts          Decision metadata and fork templates
  lib/ranking.ts            Open-decision ranking and fork selection
  lib/quotes.ts             Quote location, annotation, hedge and negation checks
  lib/checklist.ts          Checklist and blocker derivation
  lib/brief.ts              Markdown brief generator
  lib/ledger.ts             Audit entry constructors
  lib/api.ts                Zod-validated API client
  lib/store.ts              Workspace state and actions
  lib/library.ts            Saved-brief library
  tests/                    Vitest and Playwright
```

## Decision model

The backend and frontend share the same decision keys:

`booking`, `ordering`, `payment`, `pages`, `launch`, `finishLine`, `content`, `accounts`, `notifications`, `cancellation`, `style`, `hosting`, `updates`.

Each requirement has:

- `status`: Confirmed, Unclear, Missing or Excluded.
- `value`: the wording on the receipt.
- `quote`: the evidence from the original request or client reply.
- `source`: request, reply or manual.
- `reason`: why the label was chosen.

Decision priority drives ranking. A decision is open when it is Unclear or Missing. Booking, ordering and cancellation are optional and only appear when the request or reply makes them relevant.

## Analysis flow

1. The frontend sends the exact request text to `POST /api/analyze`.
2. The route checks the request length with Zod.
3. In Gemini mode it asks for structured JSON against a JSON schema, validates the shape with Zod, then runs `validateAnalysis`.
4. `validateAnalysis` verifies every quote appears in the request, filters out quotes that do not, and refuses to confirm hedged or negated evidence.
5. The frontend receives requirements, vague terms and fork cards. It ranks open decisions and selects up to three forks, falling back to deterministic templates when the API did not supply one.
6. The frontend builds the Markdown brief and checklist locally.

The three samples can return a saved rule-based result. The response carries `engine: "rules"` and `saved: true`, and the UI labels it as a saved sample, not a fresh AI call.

## Reply flow

1. The frontend sends the original request, the client reply and the current requirement summaries to `POST /api/reply`.
2. A bare affirmation is short-circuited into no proposals with an explanatory notice.
3. Gemini proposals are validated against the reply text. Rules-mode proposals come from the deterministic engine.
4. Each proposal contains before/after status and value, the exact quote, a reason, warnings, conflict and prior-rejection flags, and an optional follow-up.
5. The frontend adds every proposal as pending. Nothing changes until the freelancer approves it.
6. Approve applies the proposal to the requirement list, writes a ledger verdict and pushes an undo snapshot.
7. Edit changes the receipt wording while keeping the client quote.
8. Reject records the verdict and leaves the requirement untouched.
9. Reading a new reply is blocked while any proposal is pending, so proposals cannot be silently overwritten.

Conflicts are not auto-resolved. The UI requires an explicit confirmation before approving a change to a settled decision or a proposal the freelancer rejected earlier.

## Deterministic derivations

These run in the browser from the current requirement list:

- **Ranking:** open decisions sort by decision priority, then Unclear before Missing.
- **Forks:** the top three open decisions use supplied fork cards or deterministic templates.
- **Checklist:** definitions list a primary decision and true dependencies. Items whose primary decision is Excluded are removed. An item is Ready only when none of its existing, non-excluded dependencies are open.
- **Blockers:** each open decision is grouped with the checklist items it holds up.
- **Brief:** Markdown with original request, confirmed scope, unclear wording, missing decisions, excluded scope, deliverables checklist and client questions.
- **Ledger:** analysis, reply, proposal, verdict and edit entries with timestamps and before/after states.

This keeps the expensive output reproducible and editable even if the model changes.

## Persistence and state

`lib/store.ts` holds the workspace:

- Current step and request.
- Requirements, vague terms, forks and questions.
- Reply rounds, pending proposals and the ledger.
- Brief Markdown and edited flag.
- Engine and notice labels.
- Draft reply, loading flags, errors and notices.
- Up to ten undo snapshots for verdicts.

The persisted slice is versioned under `briefready-workspace-v1`. Saved briefs live under `briefready-library-v1`. Both use local storage. Clearing browser data removes them.

Hydration is guarded so server rendering never assumes browser storage. The workspace shows a loading state until Zustand finishes rehydrating.

## API contracts

### `POST /api/analyze`

Request:

```json
{ "request": "..." }
```

Response:

```json
{
  "engine": "gemini",
  "model": "gemini-3.8-flash",
  "saved": false,
  "requirements": [],
  "vagueTerms": [],
  "forks": [],
  "notice": "",
  "analysedAt": "2026-12-10T10:00:00.000Z"
}
```

### `POST /api/reply`

Request:

```json
{
  "request": "...",
  "reply": "...",
  "requirements": [{ "decisionKey": "booking", "status": "Unclear", "value": "A booking flow" }]
}
```

Response:

```json
{
  "engine": "gemini",
  "model": "gemini-3.8-flash",
  "saved": false,
  "proposals": [],
  "notice": "",
  "readAt": "2026-12-10T10:05:00.000Z"
}
```

### `GET /api/health`

Returns `ok`, `aiConfigured`, `mode`, primary and fallback model names, saved sample count and the current time.

Errors use a consistent envelope:

```json
{
  "error": {
    "code": "AI_UNAVAILABLE",
    "message": "Gemini did not reply in time. Your text is kept.",
    "keepText": true
  }
}
```

## Failure strategy

- Per-attempt timeout from `AI_TIMEOUT_MS`, default 25 seconds.
- Model plan: primary, fallback, fallback. When both names match, the same model is tried three times.
- AbortSignal cancels the in-flight model call on timeout.
- JSON is parsed and Zod-validated before it can reach the UI.
- Failed analysis keeps the request text. Failed reply reading keeps the reply text.
- The frontend API client has a 95-second overall timeout.
- Sample requests can fall back to a clearly labelled saved result.
- Error messages never include request text.
- Server logs contain the event, model, attempt, HTTP status, Google error code and a truncated error message. API keys and request text are never logged.

On Vercel, use `AI_TIMEOUT_MS=15000` so three attempts fit inside the 60-second function limit configured in `backend/vercel.json`.

## Security and privacy

- `helmet` sets security headers.
- JSON bodies are limited to 32 KB.
- `express-rate-limit` allows 20 checks per 15 minutes per browser by default.
- No API key is exposed to the browser.
- The frontend calls same-origin `/api/*` and Next rewrites to the backend.
- No request or reply text is written to logs or a database.
- The input carries the required privacy warning.
- The app sends English text to Google Gemini only when Gemini is configured and the user presses a check or read action.

## Testing

- Backend Vitest covers rules analysis, reply reading, validators, text utilities and route contracts.
- Frontend Vitest covers ranking, forks, checklist dependencies and blockers, brief Markdown, quote location and annotation, ledger entries and workspace store guards/verdicts.
- Playwright runs the restaurant demo through analysis, immediate receipt access, reply verdicts, receipt verification and saving.
- Typecheck and production build run for both projects.

## Deployment

Two Vercel projects share one repository:

1. `backend` root: Vercel builds with `npm run build`, runs `api/index.js`, and rewrites all paths to the Express app. The function has a 60-second limit.
2. `frontend` root: Next.js builds the app. `BACKEND_URL` points at the backend deployment. Next rewrites `/api/*` to that URL.

The exact click-by-click deployment steps, including environment variables and deployment protection, are in the root README.
