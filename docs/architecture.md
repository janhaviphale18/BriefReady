# Architecture

## Current shape

```text
Browser (Next.js App Router)
  /                      product homepage
  /workspace             seven-stage project workspace
  /projects              browser-saved project library
  redirects: /scope* -> /workspace, /briefs* -> /projects
  /api/:path* rewrite -> ${BACKEND_URL}/api/:path*
        |
        v
Express 5 API (Vercel function in deployment; stateless)
  GET  /api/health       configuration and capabilities
  POST /api/analyze      request extraction (AI or rules)
  POST /api/reply        client reply reconciliation (AI or rules)
  POST /api/simulate     parallel-build plans with semantic validation
        |
        +--> deterministic rules engine (LLM_MODE=rules, tests, offline)
        |
        +--> provider orchestrator (attempt plan, timeout, retries, fallback)
             Gemini primary / Groq fallback (both configurable)

Browser state
  IndexedDB `briefready` (Dexie): projects { id, updatedAt, data }, meta { key, value }
  Zustand persisted key `briefready-scope-v1` for workspace draft state
  Legacy localStorage keys preserved and migrated once
```

The backend is stateless: it does not store projects, results or user accounts. Project state, the decision graph, baselines and drift comparisons live in the browser. The frontend builds and mutates the graph from API responses plus the static decision template library (`frontend/lib/scope/templates.ts`); the backend does not build the graph.

## Routes and redirects

- `/` — homepage with hero "Turn unclear requests into clear, controlled projects.", CTAs "Create a project" / "See how it works", seven-stage strip, six feature cards, and links to `/workspace?sample=bakery`.
- `/workspace` — renders `ScopeShell` and the seven stages. The optional `?sample=<key>` query pre-fills the draft with a sample only if the draft is empty after hydration.
- `/projects` — lists saved projects ordered by `updatedAt` descending; supports create (name up to 120 characters), open, rename, delete. Opening loads the project and goes to `/workspace` (Graph stage if it has nodes, otherwise Paste).
- `frontend/next.config.ts` sets permanent redirects for `/scope`, `/scope/:path*` to `/workspace` and `/briefs`, `/briefs/:path*` to `/projects`. It rewrites `/api/:path*` to `${process.env.BACKEND_URL ?? "http://localhost:8080"}/api/:path*`.
- `SiteHeader` navigation links only Workspace (`/workspace`) and Projects (`/projects`).

## Repository layout

```text
backend/
  api/index.js                 imports ../dist/env.js and ../dist/app.js; default exports app
  src/
    app.ts                     Express app: trust proxy 1, helmet, JSON 32kb, rate limit, routes
    config.ts                  Zod environment schema; configured flags; aiMode/model helpers
    env.ts                     loads backend/.env when present
    server.ts                  HTTP listener
    types.ts                   shared backend types (Engine, Status, Requirement, Proposal, ScopeFact, ScopeChange...)
    domain/
      decisions.ts             13 decision definitions with priority, trigger, question, values, blocks
      factCatalog.ts + factData*.ts + factValues.ts   34 atomic fact definitions
      extractFacts.ts, factText.ts, factDraft.ts      atomic extraction helpers
      rules*.ts, forks.ts, forkOptions*.ts, vagueTerms.ts, support.ts, text.ts
      replyDetails.ts, replyReconcile.ts, replyOpenItems.ts, reconcile*.ts
    llm/
      attemptPlan.ts           buildAttemptPlan, backoffDelay, nextEligibleStep, wait
      attempt.ts               one provider call: content, JSON parse, Zod schema parse
      attemptTypes.ts          AttemptStep, AttemptOutcome, GenerateOptions
      providers.ts             Gemini (@google/genai) and Groq (OpenAI-compatible chat completions) adapters
      providerErrors.ts        ProviderError, retryable sets, Retry-After parsing, secret redaction
      client.ts                generateJson, LlmUnavailableError, diagnostics, attempt loop
      prompts.ts               analyze/reply/simulate system and user prompts
      jsonSchema.ts            JSON schemas sent as structured-output config
    validators/
      analyze.ts, facts.ts, reply.ts, proposal.ts, simulate.ts
    routes/                    analyze.ts, reply.ts, simulate.ts, health.ts
    middleware/                errors.ts, errorHandler.ts
  tests/                       Vitest suites + contract tests
  vercel.json                  buildCommand, function maxDuration 120, rewrite /(.*) -> /api/index
  .env.example
frontend/
  app/                         page.tsx (/), workspace/page.tsx, projects/page.tsx, layout.tsx, globals.css
  components/
    site/SiteHeader.tsx, brand/Logo.tsx
    scope/                     ScopeShell, StageRail, PasteStage, LabelStage, GraphStage,
                               GraphCanvas, HealthPanel, NodeInspector, SimulateStage,
                               ReplyStage, ReplyParts, BaselineStage, BaselinePanels, ScopeBadges
    projects/                  ProjectRow, ProjectDialogs
    ui/                        Button, Dialog, Feedback, etc.
  lib/
    api.ts                     POST client with 110 s timeout; health with 10 s timeout; Zod response validation
    apiSchemas.ts              response schemas
    samples.ts                 four frontend samples
    scope/
      constants.ts, schema.ts, model.ts, ids.ts, quote.ts, project.ts, displayName.ts
      build.ts, factGraph.ts, templateGraph.ts, graph.ts, graphMutations.ts, graphRefresh.ts
      search.ts, stages.ts, suggestions.ts, exclusions.ts
      changes.ts, proposals.ts, flows.ts, storeFlows.ts, storeHistory.ts, storeTypes.ts, store.ts
      simulate.ts, aiSimulate.ts, aiApply.ts
      baseline.ts, exportImport.ts, legacy.ts, legacySchema.ts
      templates.ts             static decision template library (exempt from the 250-line cap)
      apiTypes.ts
    storage/                   db.ts, repository.ts, migrate.ts, stateStorage.ts, keys.ts
  tests/                       Vitest suites, fixtures, Playwright E2E under tests/e2e
  next.config.ts
  .env.example
contract/                      analyze.rules.json, health.rules.json
scripts/check-comments.mjs
docs/
.github/workflows/ci.yml
```

Non-template source and test files are kept within the 250-line hard cap (`store.ts` is currently the largest at 244 lines; `templates.ts` is static data at 603 lines). A repository comment gate rejects comments in `.ts/.tsx/.js/.mjs/.cjs/.css` files under `frontend`, `backend`, `scripts` and `contract`, skipping `next-env.d.ts` and build directories.

## Domain model

`frontend/lib/scope/schema.ts` (Zod) and `model.ts` define the persisted project:

- `Project`: `schemaVersion: 1`, `id`, `name` (max 120), `createdAt`, `updatedAt`, `sampleKey`, `engine` (`gemini | groq | rules | null`), `messages`, `nodes`, `edges`, `baselines`, `proposals`, `scenarios`, `admissions`, `openItems`.
- `Message`: `id`, `kind` (`request | reply | change`), `text` (max 20,000), `receivedAt`, `sampleKey`.
- `ScopeNode`: `id`, `type`, `title`, `detail`, `status`, `origin`, `evidence`, `scenarioTag`, `decisionKey`, `normalised`, `support`, `supportSource`, `refinement`, `createdAt`, `history`.
  - Types: `statement`, `requirement`, `decision`, `assumption`, `constraint`, `exclusion`, `deliverable`, `acceptance`, `question`.
  - Statuses: `stated`, `open`, `proposed`, `approved`, `excluded`, `deferred`, `conflicted`.
  - Origins: `client`, `inferred`, `freelancer`, `template`.
  - Evidence: `messageId`, `quote` (max 1200), `start`, `end`, `status` (`verified | unverified`).
  - History actions: `created`, `edited`, `status_changed`, `evidence_added`, `approved`, `excluded`, `deferred`, `merged`; each entry stores `at`, action, note (max 300), `fromStatus`, `toStatus`; history is capped at the last 60 entries on mutation.
- `ScopeEdge`: relation with `id`, `type`, `from`, `to`, `createdAt`, `note`. Types: `supported_by`, `depends_on`, `blocks`, `conflicts_with`, `produces`, `requires_test`, `changes`, `requires_approval`.
- `Baseline`: `id`, `version`, `projectId`, `graph` (`messages`, `nodes`, `edges` snapshot), `createdAt`, `approval { approvedBy, approvedAt, note }`, `changelog`, `parentVersion`.
- `ChangeProposal`: `id`, `sourceMessageId`, `title`, `summary`, `decisionKey`, `changes[]` (each with `kind`, `before {status,value,quote}`, `after {status,value}`, `quote`, `proposedStatus`, `proposedKey`, `warnings`, `refinement`, etc.), `status` (`pending | accepted | rejected | clarification_requested | deferred | edited`), `decidedAt`, `decidedBy`, `createdAt`.
- `Scenario`: `id`, `projectId`, `decisionId`, `valueA`, `valueB`, `planA`, `planB`, `diff`, `status` (`draft | chosen_a | chosen_b`), `origin`, `sourceLabel`, `createdAt`.
- `Admission`: audit entry with `kind` (`analysis | reply | verdict | edit | simulation | baseline | change`), `at`, `title`, `detail`, `quote`, `actor`.
- `OpenItem`: `key`, `decisionKey`, `title`, `kind` (`open | missing | deferred | exclusion_conflict | clarification`), `status`, `quote`, `reason`.

Backend types mirror the engine-facing shapes: `Requirement`, `ScopeFact`, `Proposal`, `ScopeChange`, `OpenItem`, `VagueTerm`, `ForkCard`. `ScopeChange` adds `key`, `refinement`, `normalised`, `support`, `supportSource`, `previousQuote`, `rejectedPrior`, `source`.

### Decision and fact catalogues

- 13 decision keys: `booking`, `ordering`, `payment`, `pages`, `launch`, `finishLine`, `content`, `accounts`, `notifications`, `cancellation`, `style`, `hosting`, `updates`. Each definition carries a priority, optional flag, trigger regex, plain-language question, fallback/unclear values and template blocks.
- 34 atomic fact definitions: base keys cover booking, ordering, delivery, online payment, payment method, pages, launch, review date, promotion date, finish line, content supplier, written content, privacy/legal pages, placeholder content, content admin, updates after launch, maintenance, contact route, notifications, cancellation, visual style, hosting, domain, search visibility, accounts; extra keys cover booking method, online deposit, design details, admin platform, domain purchase, class descriptions, class schedule, class offerings and shop. Unknown fact keys are accepted by the Zod fact draft schema (1–60 characters) so genuinely new topics can be recorded.
- Date/reference helpers in `factValues.ts` normalise month, day-month and weekday/date references for reconciliation.

## Graph construction and invariants

`POST /api/analyze` returns requirements, atomic facts, vague terms and fork cards.

- **Atomic path** (response includes `facts`): `buildProjectFromAnalysis` creates one node per atomic fact through `factGraph.ts`. Fact statuses map `Confirmed → stated`, `Excluded → excluded`, `Deferred → deferred`, otherwise `open`. Evidence is `verified` when the quote matches the request; origin is `client` for verified evidence, `inferred` for an unverified quote, and `template` for `Missing` or no evidence. Requirement-level decision nodes are not duplicated from facts.
- **Legacy requirement path** (no facts): uses `requirements`, mapping `Confirmed → stated` only with verified evidence, `Excluded`, `Deferred`, else `open`; origins follow the same verified/inferred/template rule. `skeletonGraph` expands template deliverables and acceptance tests for each decision.
- **Questions** are added from fork cards/vague terms as question nodes linked with `blocks`.
- **Template expansion** (`templateGraph.ts`) creates decision, deliverable and acceptance nodes with stable IDs, adds `produces`, `requires_test` and `depends_on` relations, tags scenario variants, and drops work behind an excluded decision.
- **Graph health** (`graph.ts`) reports issue codes: `duplicate_node`, `duplicate_edge`, `edge_missing_node`, `self_edge`, `depends_on_cycle`, `client_without_evidence`, `approved_without_support`, `approved_inferred`, `deliverable_without_producer`, `produces_excluded`.
- **Mutations** (`graphMutations.ts`): approval (`approveNode`) records actor/time, clears `inferred` origin to `freelancer`, and refuses to approve an unanswered decision (empty detail, "Not decided", or an `open` decision with no prior edit). `setNodeStatus` refuses `approved` so approval always goes through the recorded path. Excluding/deferring/reopening records history. Deleting a node removes touching edges.
- **Evidence re-check** (`refreshEvidenceInProject`): relocates the stored quote in the source message; updates offsets and status to `verified` or marks `unverified` and appends an `evidence_added` history entry.

## Flows

### Paste and analyse

1. User pastes 20–20,000 characters or picks a sample/guided example and sets an approval name (defaults to "This browser", stored in localStorage `briefready-display-name`).
2. `POST /api/analyze { request }`.
3. On success the project is built and the stage moves to Label; history/future clear; admissions record the analysis.
4. Frontend notice override: for a sample, "Sample request checked. This is a rules result, not an AI call on your text."; otherwise `Checked with ${engine}. Every quote is marked verified or missing.`
5. Errors keep the draft and show the API error message; text is never discarded on failure.

### Label and Graph

- Label lists decision nodes in template priority order with status, origin, evidence and support badges. Actions: Approve, Exclude, Defer, Reopen, Edit in graph. Manual exclusion is detected by an `excluded` status plus an `excluded` history note matching `Marked excluded by ...` (`isManualExclusion`). Template suggestions come from the decision library and can be dismissed (persisted in `dismissedSuggestions`).
- Graph shows React Flow canvas plus HealthPanel, relation legend, search/filter (all, open/deferred, approved, excluded, template), evidence mode (only nodes with a verified quote), node list with Focus, and NodeInspector for edits/evidence refresh. Stage readiness requires a project; Simulate requires an open decision; Drift requires a baseline.

### Simulate

- Eligible decisions are `type === "decision"` with status `open`, `proposed` or `conflicted` (`isSimulatable`).
- `buildSimulateContext` builds `{ decision: { id, key, title, question }, agreed, excluded, related }`:
  - `agreed`: approved nodes other than the decision, first 20.
  - `excluded`: nodes with status `excluded`, first 20.
  - `related`: other nodes sharing the decision key, not excluded, not already agreed, first 20.
  - `question`: template question for the key, else a plain fallback.
- `POST /api/simulate`:
  - `LLM_MODE=rules` or `aiMode === "rules"`: returns 200 template response, `attempts: 0`, `plans: null`, notice "AI is off, so the template plans are shown. Counts and the diff are still computed by code."
  - AI: `generateJson` once; run `validateSimulation`. If invalid, call `generateJson` a second time with the semantic errors appended; validate again. Success returns `source: "ai"` with `engine`, `provider`, `model`, `attempts` (summed across both calls), `plans` and the exact AI notice. If the second semantic check fails or the provider call throws, returns 200 template response with `attempts: 0`, `plans: null` and the corresponding template notice.
- Frontend: if AI response has plans, `simulationScenario` maps both plans to `Plan` objects, computes `diff` in code (`scenarioDiff`) and sets source label `From AI (provider, model)`. Otherwise it shows template plans from the static library and label `From templates`.
- Choosing plan A/B:
  - Template path (`applyVariant`): records the scenario and appends tagged template work.
  - AI path (`applySimulatedPlan`): replaces the decision detail with the plan title, sets status `proposed` and origin `freelancer`, replaces prior tagged deliverable/acceptance nodes with tags `a`/`b`, links them with `produces`/`requires_test`. Deliverables stay proposed, never approved. Choosing again removes the earlier tagged work first.
  - Notice: `Plan X recorded. Its deliverables are proposed, not approved.`

### Reply reconciliation

- User pastes a reply. While any proposal is pending, a new reply is blocked: "Decide the pending changes first."
- Frontend collects requirements from decision nodes (legacy decision keys, max 13, mapped status `approved|stated → Confirmed`, `excluded → Excluded`, `deferred → Deferred`, else `Unclear`) and context:
  - `facts`: decision nodes mapped to `{ key, decisionKey, title, status, value, quote, start, end, reason, normalised? }`.
  - `messages`: all project messages as `{ role: kind, text }`.
  - `exclusions`: manual exclusion nodes only.
  - `deferred`: nodes with deferred status.
- Backend `/api/reply`:
  - Bare affirmation (e.g. "yes", "yes, that works") returns 200 immediately in every mode with empty `proposals`, `facts`, `scopeChanges`, `openItems`, `attempts: 0`, and notice "A bare yes changes nothing. Ask the client to state which outcome they agree to."
  - Rules mode: `readReplyDetails` produces proposals, scopeChanges, facts and open items. `notice` is: empty when proposals exist; `<n> item${n === 1 ? "" : "s"} kept open. Nothing was applied automatically.` when open items exist without proposals; `No scope change. The reply repeats what is already agreed or adds nothing new.` when facts exist without proposals; otherwise `replyNotice(...)` gives "No decision found. A bare yes changes nothing, so ask the client to state the outcome in a full sentence." when there is nothing at all.
  - AI mode: sends original request, reply, requirements and context; validates proposals and facts; merges deterministic reconciliation with AI changes by `key` (deterministic first, AI extras appended, all tagged with provider as source); maps matching proposals to reconciled after values/warnings/conflict/refinement; open items merged and capped at 20; notices follow outcome logic. On provider failure returns 503 `AI_UNAVAILABLE` with message "Gemini and Groq did not return a usable reply read. The client reply is kept. Retry, or add the decision by hand."
- Frontend `readReplyIntoProject`:
  - Always appends the reply as a new `reply` message with deterministic ID from reply text and occurrence index (same reply can be read twice safely) and a `reply` admission with counts and the reply quote (first 1200 chars).
  - Prefers `result.scopeChanges` when non-empty; otherwise maps legacy `result.proposals`. Filters out any change whose `key` matches a manual exclusion set.
  - Notice override for frontend: `${n} change(s) waiting for your decision.` when proposals exist; else exclusion-conflict notice when `openItems` contain `exclusion_conflict`; else clarification notice; else deferral notice; else backend notice or "No usable change was found in that reply."
- Verdicts (`applyProposal`):
  - Reject/defer/clarification request leave the graph unchanged, set the proposal status (`rejected`, `deferred` or `clarification_requested`) and record a `change` admission. Accepted changes record a `verdict` admission.
  - Accept sets the decision node status to `proposedStatus` or `existing`/`open`, edits detail to the after value (stripping a leading label prefix when displaying drafts), attaches verified evidence if the quote is found in the reply message, appends history (`excluded`, `deferred` or `status_changed`, note prefixed "Client refinement accepted" when `refinement`), adds `verdict` admission, removes accepted keys from `openItems`, and refreshes template children unless deferred.
  - Manual exclusion guard: accepting a proposal that targets a manually excluded node fails with `${title} was excluded by you. Reopen it in the graph before applying a client change.`
  - Override edit: proposal status becomes `edited`; notice "Change edited and accepted." vs "Change accepted."; admissions title "Client change edited and accepted".
  - Drift behaviour lives in the store (below).

### Baseline

- `baselineReady` requires at least one approved node.
- `freezeBaseline(project, actor, note, at)`:
  - `version = project.baselines.length + 1`; `parentVersion` = latest baseline version or `null`.
  - Snapshot is `{ messages, nodes, edges }` (history, proposals, scenarios and admissions are not part of the baseline graph).
  - `changelog` = diff for each item in `diffSnapshots(parent?.graph, current)` (max 40), formatted as `Added ...`, `Removed ...`, `${title}: ${before} to ${after}`, `Reworded ...`, `Evidence ...: before to after`, `Relation ... added/removed`; when empty, `["First baseline."]`.
  - `approval = { approvedBy: actor, approvedAt: at, note: note.slice(0, 300) }`.
  - Appends a `baseline` admission: title `Baseline vN frozen`, detail `${nodes} nodes, ${edges} relations. Approved by ${actor}.`
  - Appends the new baseline; existing baselines are never modified.
- Baseline stage shows receipt Markdown with tabs Receipt / Evidence / History / Export. Receipt sections in order: `Agreed scope`, `Open decisions`, `Excluded`, `Stated by the client, not approved`, `Client statements`, `Deliverables, approved only`, `Deliverables still proposed`, `Acceptance tests, approved only`, `Inferred, awaiting your decision`, `Template suggestions, not client requests`, `Evidence ledger`, `Approval`, `Approval history`, `Drift since baseline`. Only approved decisions/deliverables/acceptance count as agreed; template-origin nodes are excluded from regular sections and listed under template suggestions.
- Receipt header label: sample project → "Sample request. Rule-based result, not an AI call on the client text."; rules-engine project → "Rules-engine result. Limited extraction, not AI parity."; otherwise `Engine: <engine>.`
- Export: Markdown receipt download/copy; project JSON export and import validated by the project schema, with file name based on project name and `.briefready.json` (receipt download swaps to `.receipt.md`). Importing replaces the current project and opens Graph.

### Drift

- `diffSnapshots(previous, current)` compares a baseline snapshot with the live graph and emits `DriftItem` kinds:
  - `added` (node not in baseline), `removed` (baseline node missing now), `status` (status differs), `wording` (detail differs), `evidence` (evidence status differs, including `none`), `relation` (edge added or removed).
- `driftSinceBaseline` diffs the latest baseline against the current project. Drift stage is blocked until a baseline exists.
- Store accept handler on Drift: if accepting a proposal while `stage === "drift"` and baselines exist, it immediately calls `freezeBaseline` with note "Edited client change accepted after baseline." or "Client change accepted after baseline.", then appends ` Baseline v${version} frozen; v${previous} kept.` to the notice. The new baseline becomes latest, so drift since it resets to 0.
- Observed canonical example: accepting the online-payment contradiction on Drift freezes v2 (parent 1), keeps v1, resets drift to 0, and leaves online payment `conflicted`.

### Undo, redo and persistence

- Store mutations push the previous project snapshot onto `history` (capped) and clear `future`. Undo/redo restore snapshots and persist; notices "Last change undone." / "Last change restored." / no-op messages when stacks are empty.
- Project save is immediate: mutations call `persistProject()` which writes through `saveProject`, sets `saving`, and reports "The project could not be saved to this browser." on failure.
- New project resets state but keeps `displayName`.

## Persistence and legacy migration

- Dexie database name `briefready`, version 1, tables:
  - `projects: "id, updatedAt"` storing `{ id, updatedAt, data: Project }`.
  - `meta: "key"` storing `{ key, value }`.
- `repository.ts` provides list/get/save/delete/count for projects and get/set/remove meta; saves clone data to avoid shared-mutation leaks.
- Zustand `persist` uses storage key `briefready-scope-v1` through `dexieStateStorage` (Dexie-backed key-value state storage). Partialized fields: `stage`, `project`, `draftRequest`, `draftReply`, `displayName`, `dismissedSuggestions`.
- LocalStorage keys:
  - `briefready-workspace-v1` (legacy workspace draft)
  - `briefready-library-v1` (legacy saved briefs library)
  - `briefready-display-name` (display name)
- Migration (`migrate.ts`) runs once via `ensureStorageReady()`:
  - If a completion marker already exists in `meta`, it stops.
  - Copies raw legacy strings into `meta` under their legacy keys if absent (legacy blobs preserved), parses and converts legacy saved briefs and workspace through `lib/scope/legacy.ts` + `legacySchema.ts`, and writes converted projects into `projects` if IDs do not already exist.
  - Legacy statuses keep their meaning (Confirmed → approved, Unclear/Missing → open, Excluded → excluded, Deferred → deferred). Quotes are re-located against source text; offsets recomputed; unmatched quotes marked `unverified`. Confirmed legacy decisions get an approval record with the local actor; legacy ledger entries become admissions; converted decisions get template dependency links.
  - Sets the completion marker in `meta`; legacy localStorage values are left untouched. Tests cover idempotence, preserved legacy data, recovery of an unsaved workspace and storage round trips.

## API contracts

### Common middleware and errors

- `trust proxy` 1; `x-powered-by` disabled; `helmet` with `crossOriginResourcePolicy: cross-origin`; `express.json({ limit: "32kb" })`.
- Rate limiter on `/api/analyze`, `/api/reply`, `/api/simulate`: 15-minute fixed window, limit `RATE_LIMIT_MAX` (default 20), `standardHeaders: true`, `legacyHeaders: false`, skipped when `NODE_ENV === "test"`. 429 body: `{"error":{"code":"RATE_LIMITED","message":"Too many checks from this browser. Wait a few minutes and try again.","keepText":true}}`. `/api/health` is not rate-limited.
- 404: `{"error":{"code":"NOT_FOUND","message":"No route for <METHOD> <path>"}}`.
- Invalid JSON syntax: 400 `INVALID_JSON`, message "The request body is not valid JSON.", `keepText: true`.
- Zod errors: 400 `VALIDATION_ERROR` (or route-specific `HttpError` 400) with `keepText: true` and `issues: [{ path, message }]`.
- Unhandled errors: 500 `INTERNAL_ERROR`, message "Something went wrong on the server. Your text is still in the browser.", `keepText: true`; logs only method, path and error name.
- `HttpError(status, code, message, { keepText, issues })` renders `{ error: { code, message, keepText, issues? } }`.

Frontend `api.ts`: POST requests use `AbortSignal.timeout(110000)`; network failure → `NETWORK_ERROR`, timeout → `TIMEOUT`; non-OK responses parse the error envelope into `ApiError` preserving `code`, `message`, `keepText` (default true). Unparseable success responses become 502 `BAD_RESPONSE`. Health fetch times out at 10,000 ms. All response bodies are validated with Zod schemas in `apiSchemas.ts`.

### GET /api/health

Returns 200 JSON with keys:

`ok` (`true`), `aiConfigured` (boolean), `mode` (active engine: `gemini | groq | rules`), `provider` (`AI_PRIMARY_PROVIDER`), `fallbackProvider` (`AI_FALLBACK_PROVIDER` or `null` when `none`), `model` (active primary/engine model), `fallbackModel` (`null` when fallback is `none`, else the configured fallback provider's model), `attemptOrder` (planned steps `[{ provider, model }]`; `[]` in rules mode), `extraction` (`rules` or `ai`), `capabilities` (`{ analysis: true, reply: true, scopeGraph: true, simulation: true, drift: true }`), `providers` (`{ gemini: { configured, model, fallbackModel }, groq: { configured, model } }`), `savedSamples` (4), `now` (ISO timestamp).

No API keys are returned. Contract fixture: `contract/health.rules.json`.

### POST /api/analyze

Request: `{ "request": string }`, trimmed 20–20,000 characters. 400 message: "Paste a request between 20 and 20000 characters."

Success response keys:

- Always: `engine` (`gemini | groq | rules`), `provider` (same as engine for success), `attempts`, `saved` (always `false`), `sample` (boolean: exact built-in sample match), `requirements`, `facts`, `vagueTerms`, `forks`, `notice`, `analysedAt`.
- AI responses add `model`.

Backend notices: sample → "Sample request. Rule-based result only, not an AI call on your text. Configure an AI provider to analyse any request."; rules mode non-sample → "Offline rules mode. No AI provider is configured, so this is rule-based, not AI."; AI → empty string (frontend shows `Checked with ${engine}. Every quote is marked verified or missing.`).

Rules mode never checks provider keys and makes no AI attempt. AI failures (both providers, invalid output, missing config in forced AI mode) return 503 `AI_UNAVAILABLE`: "Gemini and Groq did not return a usable analysis. Your text is kept. Retry, or add and edit decisions by hand." The sample shortcut does not bypass AI when AI mode is active.

Validation of analysis drafts: requirements are rebuilt for every relevant decision (optional decisions only when relevant or explicitly triggered); missing/unknown quotes downgrade status to `Missing`/`Unclear`; quote checks downgrade hedged Confirmed or negated Confirmed to `Unclear`; values fall back to the decision's unclear value; vague terms must be exact substrings (deterministic terms deduped, capped at 8); forks kept only for open decisions, require both `a` and `b` options; template forks fill remaining open decisions.

### POST /api/reply

Request:

```json
{
  "request": "string 20..20000",
  "reply": "string 1..20000",
  "requirements": [{ "decisionKey": "one of 13 keys", "status": "Confirmed|Unclear|Missing|Excluded|Deferred", "value": "<=180" }],
  "context": {
    "facts": [{ "key", "decisionKey?", "title?", "status", "value", "quote?", "start?", "end?", "reason?", "normalised?" }],
    "messages": [{ "role?", "text" }],
    "exclusions": ["key" or { "key", "title?" }],
    "deferred": ["key" or { "key", "title?" }]
  }
}
```

Schema limits: `requirements` max 13; context `facts` max 80, `messages` max 20, `exclusions` max 80, `deferred` max 80. 400 message: "Check the client reply and try again."

Success response keys: `engine`, `provider`, `attempts`, `saved` (`false`), `proposals`, `facts`, `scopeChanges`, `openItems`, `notice`, `readAt`; AI adds `model`.

- Bare affirmation: 200 in every mode with `attempts: 0` and empty `proposals`, `facts`, `scopeChanges`, `openItems`; notice "A bare yes changes nothing. Ask the client to state which outcome they agree to."
- Rules mode: `attempts: 0`, `engine: "rules"`, `provider: "rules"`.
- AI mode failure: 503 `AI_UNAVAILABLE`, message "Gemini and Groq did not return a usable reply read. The client reply is kept. Retry, or add the decision by hand."
- Validation: quotes must resolve in the reply (invented proposals dropped); hedged wording cannot confirm; negated wording cannot confirm; Excluded needs negation/exclusion wording else stays Unclear; conflict detected against prior confirmed value without overwriting; duplicate/irrelevant proposals capped at 8; facts validated similarly and capped at 30.

### POST /api/simulate

Request:

```json
{
  "decision": { "id": "string", "key": "string|null?", "title": "string", "question?": "string" },
  "agreed": [{ "id?": "string", "key?": "string", "title": "string" }],
  "excluded": [{ "id?": "string", "key?": "string", "title": "string" }],
  "related": [{ "id?": "string", "key?": "string", "title": "string" }]
}
```

Limits: `agreed`, `excluded`, `related` each max 40; frontend slices each to 20. Optional arrays default to `[]`. 400 message: "Check the simulation context and try again."

Draft schema limits: deliverable `title` max 120 + `linksTo` max 160, 1–12 deliverables; dependencies 0–12 each max 120; newDecisions 0–8 each max 160; questions 0–8 each max 200; risks 0–8 each max 200; acceptance 1–8 each max 200; plan titles max 200. HTTP attempts are bounded by the provider policy.

Success responses (always HTTP 200 for valid context):

| Case | Body summary |
|---|---|
| Rules mode (`AI is off`) | `{ source: "template", engine: "rules", provider: "rules", attempts: 0, plans: null, notice: "AI is off, so the template plans are shown. Counts and the diff are still computed by code.", simulatedAt }` |
| AI success | `{ source: "ai", engine, provider, model, attempts, plans: { planA, planB }, notice: "Plans were generated from this scope and checked by code. Counts and the diff are computed here.", simulatedAt }` |
| Provider failure/unavailable | Same template shape with notice "Gemini and Groq did not return usable plans, so the template plans are shown." |
| Both AI answers fail semantic validation | Same template shape with notice "The AI plans broke a scope rule, so the template plans are shown. No excluded or agreed item was changed." |

Semantic validator (`validators/simulate.ts`) rejects with specific messages:

- Plan A and B titles identical.
- Dependencies or newDecisions not the same set across both plans.
- Either plan has no deliverable unique to it.
- A shared deliverable (same normalised title) links to different `linksTo` in the two plans.
- Any plan text matches price, duration, month, weekday or date/time patterns.
- A deliverable `linksTo` is not exactly (normalised) the decision id/key/title, or an agreed/related reference title/id/key.
- A plan reintroduces an excluded title in deliverables, links, newDecisions or questions (titles length ≥ 4 substring check).
- A plan re-proposes an agreed title as a deliverable, links to an agreed title inexactly, or mentions an agreed title in newDecisions/questions.

Errors are deduped and capped at 12; the second `generateJson` call includes them as `validationErrors`.

## Provider orchestration details

- `buildAttemptPlan()`:
  - Both primary and fallback configured, distinct: `[primary model, fallback model]`.
  - Otherwise one provider (primary if configured, else fallback, else `[]`): `[provider primary model, provider fallback model]`, deduped. Gemini has `GEMINI_MODEL` / `GEMINI_FALLBACK_MODEL`; Groq uses `GROQ_MODEL` for both, so dedupe leaves one step.
- `attemptOnce`: calls adapter; `!text.trim()` → `EMPTY_RESPONSE` retryable; JSON parse error → `INVALID_JSON` retryable; Zod parse failure → `SCHEMA_MISMATCH` retryable; errors map to `ProviderError` metadata or `NETWORK` retryable; timeout → `TIMEOUT` retryable.
- Retryable HTTP statuses: 408, 425, 429, 500, 502, 503, 504. Retryable Groq codes: `json_validate_failed`, `json_schema_validation_failed`. Gemini statuses with `null` or retryable status are retryable.
- `client.ts` loop: for each step, if provider abandoned skip; count attempt; race adapter vs timeout; on success return data + engine/provider/model/attempts/diagnostics. On failure record diagnostic, log metadata, abandon provider if non-retryable; append same-model step once if last plan step failed with a structured-output code and provider not yet structured-retried; compute next eligible step; wait backoff only if next provider equals current provider. After loop throw `LlmUnavailableError` with total attempts and diagnostics.
- `Retry-After` headers accepted as seconds or HTTP-date, capped at 15,000 ms. Backoff caps at 8,000 ms before jitter; jitter factor 0.7–1.3.
- Adapters:
  - Gemini: `@google/genai` `models.generateContent` with `temperature: 0.2`, `maxOutputTokens: 4096`, `responseMimeType: "application/json"`, `responseJsonSchema`, `abortSignal`.
  - Groq: `POST https://api.groq.com/openai/v1/chat/completions` with system+user messages, `temperature: 0.2`, `max_completion_tokens: 4096`, `response_format: { type: "json_schema", json_schema: { name: "briefready", strict: false, schema } }`, abort signal.
- `config.aiMode`: `rules` when not `aiConfigured`; otherwise the first configured provider in `[AI_PRIMARY_PROVIDER, AI_FALLBACK_PROVIDER]` order, falling back to `AI_PRIMARY_PROVIDER`. `aiConfigured` is true when `LLM_MODE === "gemini"` or (`LLM_MODE === "auto"` and at least one provider key is configured). Note: forcing `LLM_MODE=gemini` without any configured key reports AI mode but leaves the attempt plan empty, so AI calls fail (`LlmUnavailableError`), producing 503 on analyze/reply and template fallback on simulate.

## Security and privacy properties

- Secrets are read only by backend config; responses expose configured flags and model names only. Provider error messages are passed through `redactSecrets` (replaces configured key values with `[redacted]`), whitespace-collapsed and length-capped in logs.
- Request path logs contain no request text: analyze logs "Analysis unavailable" with diagnostics; reply logs "Reply read unavailable"; simulate logs "Simulation plans failed validation" or "Simulation unavailable" with attempts/diagnostics; client attempt failures log metadata only. No raw prompts or messages are logged.
- Body size cap 32 KB; Zod validation on all inputs and outputs; frontend re-validates responses.
- Helmet headers on API responses; rate limiting per instance in memory (not shared across serverless instances).
- No authentication or authorization; the API is designed to sit behind the frontend rewrite and should be protected from abuse in production through platform controls as well as `RATE_LIMIT_MAX`.
- No persistence or database on the backend; nothing survives a server restart.

## Verification and quality gates

- `npm test`: Vitest backend and frontend suites cover rules extraction, atomic facts, reconciliation, quote/hedge/negation validators, simulation validator, attempt plan/backoff, mocked provider fallback and retry, route contracts, storage migration, graph/health/mutations, simulator/baseline/drift, export/import, store flows.
- `npm run test:contract`: backend checks live rules-mode route keys against `contract/*.json`; frontend validates those fixtures with `apiSchemas.ts`.
- `npm run check:comments`: repository comment gate.
- `npm run test:e2e`: Playwright starts backend in rules mode and frontend against `http://127.0.0.1:8080`; with `CI=1` it starts fresh servers and retries failures twice.
- CI (`.github/workflows/ci.yml`): Node 24, npm ci for both apps, typecheck, test, build, Chromium install, E2E. It does not run lint, contract tests or the comment gate directly.
- Accessibility: Playwright specs run `@axe-core/playwright` and assert zero `serious` or `critical` violations on the homepage and at the end of the guided bakery journey. No Lighthouse audit has been run.

## Deployment shape

See [docs/deployment.md](deployment.md). In short: two Vercel projects (backend root `backend`, frontend root `frontend`), backend function entry `api/index.js` with max duration 120 s, frontend `BACKEND_URL` pointing at the backend deployment so the `/api` rewrite works. No deployment has been executed or verified from this repository.
