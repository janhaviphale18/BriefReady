# Architecture

## Shape

```text
Browser
  Next.js app (Vercel)
    /, /workspace, /briefs      Round 2 workflow
    /scope                      Round 3 Scope Reality Engine
    /api/* rewrite
        |
        v
  Express API (Vercel function, 120 s)
    /api/health
    /api/analyze
    /api/reply
    /api/simulate
        |
        +--> deterministic rules engine (explicit rules mode and tests)
        |
        +--> provider orchestrator
             Gemini primary
             Groq fallback
             bounded retries and timeouts
        |
        v
  Zod validation + quote/hedge/negation checks
```

The backend is stateless. The browser keeps workspace state, scope projects and saved briefs in IndexedDB. Round 3 extraction is computed in the browser from the API response plus the static decision library; the backend does not build the graph.

## Repository layout

```text
backend/
  api/index.js              Vercel function entry; imports the built app
  src/app.ts                Express app and middleware
  src/server.ts             Local server entry
  src/config.ts             Environment schema and provider selection
  src/routes/               health, analyze, reply
  src/schemas/              Request and response contracts
  src/domain/               Decision catalogue, rules engine, samples, text utilities
  src/llm/                  Providers, orchestrator, prompts and JSON schema
  src/validators/           Analysis and reply validation
  tests/                    Vitest suites
  vercel.json               Build, 120-second function duration and rewrites

frontend/
  app/page.tsx              Landing
  app/workspace/page.tsx    Round 2 workspace
  app/scope/page.tsx        Round 3 shell
  app/briefs/page.tsx       Saved briefs
  components/workspace/     Round 2 steps
  components/scope/         Seven Round 3 stages, graph, receipt and drift
  lib/types.ts              Shared frontend domain types
  lib/api.ts                Zod-validated API client
  lib/apiSchemas.ts         Response schemas for analysis, reply and health
  lib/store.ts              Round 2 workspace state
  lib/scope/
    constants.ts            Limits and shared constants
    schema.ts               Zod schemas for every persisted Round 3 record
    apiTypes.ts             Atomic fact, change and open-item response types
    model.ts                TypeScript types inferred from the schemas
    ids.ts                  Content-addressed IDs (FNV-1a 64)
    quote.ts                Quote location, offsets and verification
    guards.ts               Hedge, negation and bare-agreement checks
    graph.ts                Graph invariants and cycle detection
    graphHealth.ts          Health and evidence counts
    graphMutations.ts       Approval and status mutations
    templateGraph.ts        Deterministic template expansion
    templates.ts            Static 13-decision library (over the line cap by design)
    build.ts                Analysis response to project graph
    simulate.ts             Plan A/B construction, template diff and variant application
    aiSimulate.ts           Compact AI context, AI response mapping and source labels
    aiApply.ts              Applying a chosen AI plan without approving it
    changes.ts              Reply verdict application and child refresh
    proposals.ts            Reply proposal conversion and impact summary
    baseline.ts             Freeze, snapshot diff and receipt Markdown
    flows.ts                Network flows into project mutations
    legacy.ts               Round 2 brief conversion
    legacySchema.ts         Round 2 saved-brief schema
    exportImport.ts         Project file validation and file names
    project.ts              Project factory and naming
    stages.ts               Stage readiness
    displayName.ts          Local display-name normalisation
    store.ts                Zustand store (250 lines)
    storeTypes.ts           Store interface and initial state
    storeFlows.ts           Analyse, reply and simulate actions
    storeHistory.ts         Undo and redo history helpers
    search.ts               Graph search, filters and evidence-mode selection
  lib/storage/
    db.ts                   Dexie database: projects, meta
    repository.ts           Project list, read, save, delete
    stateStorage.ts         Dexie-backed Zustand StateStorage
    migrate.ts             Lazy, idempotent Round 2 migration
    keys.ts                 Storage key names
  tests/                    Vitest and Playwright
```

`templates.ts` is the only frontend code file above 250 lines. It is a static decision library, not logic.

## Round 2 decision model

The backend and frontend share the same decision keys:

`booking`, `ordering`, `payment`, `pages`, `launch`, `finishLine`, `content`, `accounts`, `notifications`, `cancellation`, `style`, `hosting`, `updates`.

Each requirement has `status` (Confirmed, Unclear, Missing or Excluded), `value`, `quote`, `source` and `reason`.

## Round 3 graph model

A project contains:

- `messages`: the original request plus every client reply, with stable IDs and optional sample keys.
- `nodes`: decisions, deliverables, acceptance tests, assumptions, constraints, exclusions, requirements and questions.
- `edges`: `depends_on`, `produces`, `requires_test`, `blocks`, `relates_to`, `supersedes` and `requires_approval`.
- `baselines`: immutable graph snapshots with version, approval record and changelog.
- `proposals`: pending, accepted, rejected or deferred client changes.
- `scenarios`: recorded Plan A/B simulations.
- `admissions`: the audit trail for analysis, replies, approvals, edits, simulations, verdicts and baselines.

A node carries a status (`open`, `proposed`, `stated`, `approved`, `excluded`, `deferred`, `conflicted`), an origin (`client`, `template`, `inferred`, `freelancer`), optional evidence with offsets, an optional decision key and a bounded history.

IDs are content-addressed with FNV-1a 64, so the same request, quote or decision produces the same ID across reloads and imports.

## Storage and migration

Dexie database `briefready`:

- `projects`: one record per project, indexed by `updatedAt` and name.
- `meta`: small key/value records, including the Zustand persisted slices.

Round 2 keys stay the same. A Zustand `StateStorage` adapter reads and writes them through Dexie. On the first read, `ensureStorageReady()` copies the legacy local-storage blobs into `meta` and converts saved Round 2 briefs into projects. The migration is memoised and idempotent. Legacy blobs are not deleted, so a failure never destroys the original data.

Migrated quotes are marked `unverified` even when the quote can be found again. Offsets are recomputed. Each migrated Confirmed decision gets an approval record, but the UI still shows a visible unverified warning until the user re-checks the quote.

The scope store is `briefready-scope-v1`. It persists the stage, the open project, both drafts and the display name. Project records are also written to the `projects` table so the Projects dialog can list, open and delete them. A save failure is shown as an error; it is never silent.

## Analysis flow

1. The frontend sends the exact request text to `POST /api/analyze`.
2. The route checks the request length with Zod (20 to 20,000 characters).
3. In AI mode it asks the primary provider for structured JSON against a shared JSON schema, validates the shape with Zod, then runs `validateAnalysis`. Gemini and Groq use the same prompts and schema.
4. `validateAnalysis` verifies every quote appears in the request and refuses to confirm hedged or negated evidence.
5. In `LLM_MODE=rules`, the deterministic engine answers. The response carries `engine: "rules"`, `provider: "rules"`, `sample` and `saved: false`. A sample is a live rules computation, not a stored result.
6. The frontend builds the Round 3 graph: decisions from the requirements, quotes located and verified, vague terms as question nodes, template deliverables and acceptance tests, and dependency edges.
7. Round 3 never self-approves. A Confirmed quote becomes `stated`; Missing and Unclear become `open`; Excluded becomes `excluded`. Only a user action creates `approved`.

Normal AI requests never substitute a sample, rules result or cached response.

## Reply and change flow

1. The frontend sends the original request, the reply and the current decision summaries to `POST /api/reply`.
2. A bare affirmation is short-circuited into no proposals with an explanatory notice.
3. AI proposals are validated against the reply through the same provider path. Rules proposals come from the deterministic engine.
4. Each proposal contains a before/after status and value, the exact quote, a reason, warnings, conflict and prior-rejection flags, and an optional follow-up.
5. The frontend converts the proposal into a change record with target node IDs and an impact summary. Everything starts pending.
6. Accept, reject, clarify, defer or edit is recorded with the display name and time. Accept applies the change, locates the new quote, updates node history and expands or removes template work. Accepting while watching drift freezes the next immutable baseline.
7. Accepting a change to an already approved decision returns it to `stated`; the card warns before the click and the decision needs approval again.
8. Reading another reply is blocked while a proposal is pending, so proposals cannot be silently overwritten.

## Simulation flow

The simulator sends one open decision plus a compact context to `POST /api/simulate`: the decision title and question, approved nodes as `agreed`, excluded nodes as `excluded`, and same-decision nodes as `related`. The route asks Gemini, with Groq as fallback, for two plans in a shared JSON schema and validates the shape with Zod. Each plan contains a title, deliverables with a required `linksTo`, dependencies, new decisions, questions, risks and acceptance tests.

Code then enforces the semantic rules before anything reaches the browser:

- Plan A and plan B name two different outcomes of the same decision.
- Both plans share the same dependencies and new decisions.
- Each plan has at least one deliverable the other does not have.
- No excluded feature is reintroduced as a deliverable, dependency, question or new decision.
- No agreed node is renamed, reopened or re-proposed; agreed links use the exact title.
- Every deliverable links to the decision or a known requirement title.
- A deliverable that appears in both plans has the same `linksTo` in both.
- No hours, prices, currencies, dates, weekdays or deadlines appear.

If semantic validation fails, the route runs the provider path once more with the validation errors in the prompt. If the second answer also fails, or both providers fail, the route returns `source: "template"`, `plans: null` and a notice instead of a 503. The frontend then shows the labelled template plans. A successful answer is mapped to a scenario with `origin: "ai"` and the label `From AI (provider, model)`. Counts and the shared/only-A/only-B diff are always computed by frontend code from the returned plans.

`buildScenario` remains the deterministic template path, and `applyVariant` handles a chosen template plan. `applySimulatedPlan` applies a chosen AI plan: it replaces the decision detail, creates proposed deliverables and acceptance tests tagged for that plan, records the scenario and writes an admission. It never approves anything. A later simulation removes the previous plan's tagged nodes before adding the next one.

## Baseline and drift flow

`freezeBaseline` snapshots messages, nodes and edges, increments the version, writes an approval record and adds an audit entry. The previous snapshot is the parent; the changelog is the diff against it.

`diffSnapshots` reports status, wording, evidence, added, removed and relation changes. `driftSinceBaseline` always compares the live project with the latest baseline, not with `updatedAt` and not with any client clock.

The receipt is generated deterministically from the live graph and the latest baseline. It includes agreed scope, open decisions, excluded scope, deliverables, acceptance tests, assumptions, the evidence ledger, the approval record and drift since the baseline.

## Invariants and guards

- Every edge endpoint must exist; self-relations are rejected.
- Dependency cycles are detected and reported.
- Excluded decisions must not produce deliverables.
- An approved inference is flagged; approving it changes the origin to `freelancer`.
- A client-origin node needs verified evidence, or the graph health reports it.
- A decision with empty, "Not decided" or unedited open wording cannot be approved.
- Approval must go through the approval path; the plain status setter rejects `approved`.
- A proposal can only be decided once.
- A reply cannot be read while a proposal is pending.
- An AI plan that breaks a scope rule is retried once, then replaced by the labelled template plans.
- A chosen AI plan proposes its deliverables and acceptance tests; it never approves them or changes agreed scope.
- A project import is schema-validated before it can replace the open project.
- A project save failure is visible to the user.
- Rules and sample data are labelled at every layer: API notice, shell chip, receipt line and engine label.

## API contracts

### `POST /api/analyze`

```json
{ "request": "..." }
```

```json
{
  "engine": "gemini",
  "provider": "gemini",
  "model": "gemini-3.5-flash-lite",
  "attempts": 1,
  "saved": false,
  "sample": false,
  "requirements": [],
  "vagueTerms": [],
  "forks": [],
  "notice": "",
  "analysedAt": "2026-12-15T10:00:00.000Z"
}
```

### `POST /api/reply`

```json
{
  "request": "...",
  "reply": "...",
  "requirements": [{ "decisionKey": "booking", "status": "Unclear", "value": "A booking flow" }]
}
```

```json
{
  "engine": "gemini",
  "provider": "gemini",
  "model": "gemini-3.5-flash-lite",
  "attempts": 1,
  "saved": false,
  "proposals": [],
  "notice": "",
  "readAt": "2026-12-15T10:05:00.000Z"
}
```

### `POST /api/simulate`

```json
{
  "decision": { "id": "node_decision_booking", "key": "booking", "title": "Booking flow" },
  "agreed": [{ "id": "node_statement_content", "title": "Content supplier" }],
  "excluded": [{ "id": "node_exclusion_payment", "title": "Online payment" }],
  "related": [{ "id": "node_requirement_style", "title": "Calm visual style" }]
}
```

```json
{
  "source": "ai",
  "engine": "gemini",
  "provider": "gemini",
  "model": "gemini-3.5-flash-lite",
  "attempts": 1,
  "plans": {
    "planA": {
      "title": "Hosted booking form with a manual reply",
      "deliverables": [{ "title": "Booking request form", "linksTo": "Booking flow" }],
      "dependencies": ["Content supplier"],
      "newDecisions": ["Who replies to booking requests?"],
      "questions": ["Who replies to booking requests?"],
      "risks": ["The client may reply slowly."],
      "acceptance": ["A visitor can send a booking request and sees a confirmation."]
    },
    "planB": {
      "title": "Live slot picker with instant confirmation",
      "deliverables": [{ "title": "Availability calendar", "linksTo": "Booking flow" }],
      "dependencies": ["Content supplier"],
      "newDecisions": ["Who replies to booking requests?"],
      "questions": ["Who replies to booking requests?"],
      "risks": ["The client may reply slowly."],
      "acceptance": ["A visitor can pick a free slot and sees an instant confirmation."]
    }
  },
  "notice": "Plans were generated from this scope and checked by code. Counts and the diff are computed here.",
  "simulatedAt": "2026-12-16T10:10:00.000Z"
}
```

On a template fallback the response is `200` with `source: "template"`, `engine: "rules"`, `plans: null` and a notice. The frontend then builds and labels the template plans.

### `GET /api/health`

Returns `ok`, `aiConfigured`, `mode`, the primary and fallback providers, each provider's configured state and model names, `extraction`, `capabilities` (analysis, reply, scopeGraph, simulation, drift), the saved sample count and the current time. Keys are never returned.

The flags describe the workflow, not whether a paid provider is configured. In rules mode, analysis and reply still work through the deterministic rules engine, and simulation returns the template fallback. Graph, baseline and drift are browser-side. The `attemptOrder` list is empty in rules mode.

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
- At most three model calls. With both providers: Gemini once, then Groq twice. With one provider: its primary model, then its fallback model twice.
- Transient 408/425/429/500/502/503/504 responses, timeouts and network failures retry with bounded exponential backoff, jitter and `Retry-After` support. Permanent auth, configuration and schema failures move to the next provider.
- AbortSignal cancels the in-flight call on timeout.
- Invalid JSON or a Zod failure is a failed attempt, never a success.
- Failed analysis keeps the request text. Failed reply reading keeps the reply text.
- The frontend API client has a 110-second overall timeout, inside the 120-second function limit.
- Normal AI requests never fall back to rules or samples. If both providers fail, the API returns `AI_UNAVAILABLE` with `keepText: true`.
- Error messages never include request text.
- Server logs contain a request ID, provider, model, attempt, status, error category, duration, content/JSON/Zod flags and a truncated redacted message. Keys, prompts and client text are never logged.

On Vercel, set `AI_TIMEOUT_MS=15000` so the three-attempt cap fits inside the 120-second limit in `backend/vercel.json`.

## Security and privacy

- `helmet` sets security headers.
- JSON bodies are limited to 32 KB.
- `express-rate-limit` allows 20 checks per 15 minutes per browser by default.
- No API key is exposed to the browser.
- The frontend calls same-origin `/api/*`; Next rewrites to the backend.
- No request or reply text is written to logs or a database.
- The input carries the required privacy warning.
- Client text is untrusted data in every prompt. Quotes must exist in the source.
- Stored project files are validated before import. There is no server-side store to attack.

## Testing

- Backend Vitest: rules analysis, reply reading, validators, text utilities, route contracts, provider success/fallback/failure, invalid JSON, Zod rejection, timeouts, rate limiting, missing configuration, the no-mock failure path, simulation semantic rules and mocked Gemini/Groq simulation routes including a validation-error retry and template fallback.
- Frontend Vitest: quote location and verification, hedge and negation guards, graph invariants and cycles, template expansion, plan diffs and source labels, AI plan mapping and application, provider and template source labels, simulation fallback, graph search and evidence mode, change kinds including deferral, approval guards, proposal verdicts including clarify and edit, baseline freeze and drift, next-version freeze, undo and redo, receipt Markdown, export/import, legacy conversion, migration, API contracts, Round 2 store guards and Round 3 store actions.
- Playwright: the Round 2 restaurant journey, the full Round 3 journey through paste, label, undo/redo, search, evidence mode, graph, simulate, reply, accept, baseline, drift and a direct drift paste with quote and impact, and a second Round 3 test for the judge-tour demo project, plus an axe serious/critical check.
- Mocked provider tests are unit/integration tests. They do not prove a live external API call.
- Typecheck, lint, the comment gate and the production build run for both projects.

## Deployment

Two Vercel projects share one repository:

1. `backend` root: framework **Other**, builds with `npm run build`, runs `api/index.js`, 120-second function.
2. `frontend` root: Next.js build. `BACKEND_URL` points at the backend deployment. Next rewrites `/api/*` to that URL.

The exact click-by-click steps, environment variables, protection settings and verification checklist are in [deployment.md](deployment.md).
