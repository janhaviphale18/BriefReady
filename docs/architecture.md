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
        +--> deterministic rules engine (explicit rules mode and tests only)
        |
        +--> provider orchestrator
             Gemini primary
             Groq fallback
             bounded retries and timeouts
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
  src/config.ts             Environment schema, provider selection and model mapping
  src/routes/               health, analyze, reply
  src/schemas/              Request contracts
  src/domain/               Decision catalog, rules engine, samples, text utilities
  src/llm/                  Gemini/Groq providers, orchestrator, prompts and JSON schema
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
3. In AI mode it asks the primary provider (Gemini by default) for structured JSON against a shared JSON schema, validates the shape with Zod, then runs `validateAnalysis`. If Gemini fails, the same system prompt, user prompt, JSON schema and Zod gate are used with Groq.
4. `validateAnalysis` verifies every quote appears in the request, filters out quotes that do not, and refuses to confirm hedged or negated evidence.
5. The frontend receives requirements, vague terms, fork cards and the actual `provider`, `model` and `attempts`. It ranks open decisions and selects up to three forks, falling back to deterministic templates when the API did not supply one.
6. The frontend builds the Markdown brief and checklist locally.

In explicit `LLM_MODE=rules`, the three samples can return a saved rule-based result. The response carries `engine: "rules"`, `provider: "rules"` and `saved: true`, and the UI labels it as a saved sample, not a fresh AI call. Normal AI requests never substitute a sample, rules result or cached response.

## Reply flow

1. The frontend sends the original request, the client reply and the current requirement summaries to `POST /api/reply`.
2. A bare affirmation is short-circuited into no proposals with an explanatory notice.
3. AI proposals are validated against the reply text through the same Gemini-then-Groq path. Rules-mode proposals come from the deterministic engine.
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
  "provider": "gemini",
  "model": "gemini-3.5-flash-lite",
  "attempts": 1,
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
  "provider": "gemini",
  "model": "gemini-3.5-flash-lite",
  "attempts": 1,
  "saved": false,
  "proposals": [],
  "notice": "",
  "readAt": "2026-12-10T10:05:00.000Z"
}
```

### `GET /api/health`

Returns `ok`, `aiConfigured`, `mode`, the primary and fallback provider names, each provider's configured state and model names, saved sample count and the current time. Keys are never returned.

Errors use a consistent envelope:

```json
{
  "error": {
    "code": "AI_UNAVAILABLE",
    "message": "Gemini and Groq did not return a usable analysis. Your text is kept.",
    "keepText": true
  }
}
```

## Failure strategy

- Per-attempt timeout from `AI_TIMEOUT_MS`, default 25 seconds.
- Attempt plan is capped at three calls. With Gemini and Groq configured: Gemini once, then Groq twice. With one provider: that provider's primary model, then its fallback model twice.
- Transient 408/425/429/500/502/503/504 responses, timeouts and network failures are retried with bounded exponential backoff, jitter and provider `Retry-After` support. Permanent auth, configuration and schema-compatibility failures move to the next provider instead of retrying forever.
- AbortSignal cancels the in-flight model call on timeout.
- Both providers receive the same prompts and provider-facing JSON schema. JSON is parsed and Zod-validated before it can reach the UI.
- Invalid JSON or a Zod failure is recorded as a failed attempt, never as a success.
- Failed analysis keeps the request text. Failed reply reading keeps the reply text.
- The frontend API client has a 95-second overall timeout.
- Normal AI requests never fall back to rules or saved samples. If both providers fail, the API returns `AI_UNAVAILABLE` with `keepText: true`.
- Error messages never include request text.
- Server logs contain a request ID, provider, model, attempt, HTTP status, error category, duration, whether content/JSON/Zod succeeded, and a truncated redacted error message. API keys, prompts and client text are never logged.

On Vercel, use `AI_TIMEOUT_MS=15000` so the three-attempt cap fits inside the 60-second function limit configured in `backend/vercel.json`.

## Security and privacy

- `helmet` sets security headers.
- JSON bodies are limited to 32 KB.
- `express-rate-limit` allows 20 checks per 15 minutes per browser by default.
- No API key is exposed to the browser.
- The frontend calls same-origin `/api/*` and Next rewrites to the backend.
- No request or reply text is written to logs or a database.
- The input carries the required privacy warning.
- The app sends English text to Google Gemini, or to Groq when Gemini fails, only when the user presses a check or read action. No provider key reaches the browser.

## Testing

- Backend Vitest covers rules analysis, reply reading, validators, text utilities, route contracts, provider success/fallback/failure, invalid JSON, Zod rejection, timeouts, rate limiting, missing configuration, provider metadata and the no-mock failure path.
- Mocked provider tests are unit/integration tests; they do not prove a live external API call.
- Frontend Vitest covers ranking, forks, checklist dependencies and blockers, brief Markdown, quote location and annotation, ledger entries, provider labels, API response schemas and workspace store guards/verdicts.
- Playwright runs the restaurant demo through analysis, immediate receipt access, reply verdicts, receipt verification and saving.
- Typecheck and production build run for both projects.

## Deployment

Two Vercel projects share one repository:

1. `backend` root: Vercel builds with `npm run build`, runs `api/index.js`, and rewrites all paths to the Express app. The function has a 60-second limit.
2. `frontend` root: Next.js builds the app. `BACKEND_URL` points at the backend deployment. Next rewrites `/api/*` to that URL.

The exact click-by-click deployment steps, including environment variables and deployment protection, are in the root README.
