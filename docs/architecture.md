# Architecture

## Overview

BriefReady is a two-project web application:

- `frontend/`: Next.js 16 App Router UI, browser-only state and storage, graph canvas, stages, exports.
- `backend/`: stateless Express API deployed as a Vercel function, with Gemini/Groq adapters and a deterministic rules fallback.

The frontend calls relative `/api/*` paths. `frontend/next.config.ts` rewrites those requests to `${BACKEND_URL}/api/*`. The backend holds all provider secrets and does not persist projects; project state lives in the browser.

Per-user state flows through seven stages in one workspace: Paste, Label, Graph, Simulate, Reply, Baseline, Drift. AI proposes and code validates; the user decides every approval, proposal and baseline freeze.

## Open claim model

`backend/src/types.ts` defines the claim contract:

- `id`
- `category`: open lowercase slug, including `other`
- `title`: human-readable title; raw camelCase or key strings are rejected/humanised
- `quote`, `start`, `end`: exact source span
- `status`: `stated | open | excluded | deferred`
- `scope`: `first_version | later | unspecified`
- `value`: client wording
- optional `normalised`, `relatesToDecision`, `reason`
- `source`: `request | reply | manual`

Claims are not forced into a fixed fact catalogue. Unknown categories create their own graph nodes. Titles are humanised by `safeTitle` and categories are normalised to lowercase slugs capped at 60 characters.

### Status guards

`backend/src/validators/claims.ts` validates drafts against source text:

- Quote must exist in the source via `locateQuote`; missing quotes are dropped with a warning.
- Exact substring matching is preferred, then whitespace-collapsed matching that returns the original source span.
- Exclusion requires explicit negative wording.
- Deferral requires explicit later-phase wording.
- Stated claims with negation, hedging, undecided wording, partial-list wording or relative deadlines are downgraded to open with a warning.
- Contextual hedging treats phrases like "about 5 pages" as hedging, while "about us" in a page name is not hedging.
- Duplicate claim IDs are removed.
- `status: stated` with `scope: later` becomes deferred.

## Evidence and approval semantics

Frontend evidence state is split into two separate axes:

1. **Quote check**: `verified` ("Quote found"), `unverified` ("Quote not found") or `none` ("No quote").
2. **Support check**: `unchecked` ("Not checked"), `supported` ("Supports the claim (AI-checked)" or rules-checked), `unclear` ("Partly supports...") or `contradicted` ("Does not support...").

`frontend/lib/scope/evidence.ts`:

- `canApproveNode` blocks approval when status is excluded/deferred, support is unclear/contradicted, quote is unverified, an inferred node has not been explicitly edited, or a decision lacks an agreed answer/open wording without an explicit edit.
- `isCriticalDecision` marks open, conflicted, proposed or unkeyed stated decisions as needing attention at baseline time.
- `evidenceStatusOf`, `evidenceLevelLabel`, `supportLevelLabel` and `statusLevelLabel` keep the labels consistent across UI and receipt/export.

Analysis flow:

- AI modes: `/api/analyze` uses the provider as sole extractor; then the frontend calls `/api/verify` once with all claims. The verifier returns support `yes | partly | no`, uncovered part and reason. If verification is unavailable or unchecked, support stays "Not checked".
- Rules mode: deterministic fallback extraction; verification is not run and support shows "Not checked".
- Partly/unsupported claims are downgraded to open or flagged so they cannot be approved without an explicit edit.

## Reply reconciliation

The reply flow is split across backend modules:

- `backend/src/domain/replyMatch.ts`: resolves each patch's target to an existing node id or `new` and deduplicates patches by target.
- `backend/src/domain/replyClassify.ts`: one shared classifier produces nine kinds: `reconfirmation`, `refinement`, `modification`, `addition`, `removal`, `contradiction`, `deferral`, `clarification-needed`, `no-change`. It also drives re-approval warnings and support-approval rules.
- `backend/src/routes/reply.ts`: in AI mode calls the reply model with nodes carrying IDs and returns patches; in rules mode creates drafts using the rules fallback. In both cases the server validates quote spans against the reply, derives real `before` values from target nodes, dedupes and classifies. Repeated prior replies return no patches. If a prior matching change was rejected, the classification carries a warning.
- Rules extraction and reply drafts live in `backend/src/domain/rulesFallback.ts` and are never merged into AI branches (see `backend/tests/architecture.test.ts`).

Frontend handling in `frontend/lib/scope/flows.ts`:

- Every read message is stored with kind, text, received timestamp and sample key.
- Repeated normalized text creates no duplicate proposal.
- Only actionable patches create pending proposals: reconfirmations, no-change and clarification-only patches do not.
- Manual exclusions are protected: a client change that would reopen an item the user manually excluded is not silently applied.
- One shared open-item list records clarification and conflict items.
- `frontend/lib/scope/changes.ts` applies acceptance: real before/after detail and status are written, history is appended, and an existing approved target requires `reapprove: true`. Without it, acceptance returns an error telling the user to use "Accept and re-approve". With it, prior approval history is retained and a `reapproved` history entry is added. Accepted edited values mark the proposal `edited`.
- Proposals can also be rejected, deferred or marked clarification requested; none of those mutate nodes.

## Simulation and scenarios

`frontend/lib/scope/scenarios.ts`:

- Only decision nodes with status `open`, `proposed` or `conflicted` are simulatable.
- Context contains the decision, up to 20 agreed references, up to 20 excluded references and up to 20 related references with the same decision key.
- Two hypotheses (`planA`, `planB`) are stored as scenarios in `project.scenarios` and the current view in store state.
- Choosing a plan calls `choosePlanIntoProject` (`frontend/lib/scope/planChoice.ts`): creates a normal pending proposal, supersedes older pending plan proposals for the same decision, and changes no nodes until accepted.
- On acceptance, `applyProposal` adds plan deliverables and acceptance-test nodes and their `produces`, `requires_test` and `depends_on` edges; existing nodes are only changed by explicit proposal acceptance.

Backend `/api/simulate`:

- AI plans are validated by `backend/src/validators/simulate.ts`: shared dependencies and `newDecisions`, differing deliverables, links only to the decision or known agreed/related references, no excluded/reintroduced items, no prices/durations/dates/weekdays/months.
- On validation failure the route retries once with validator errors appended to the prompt.
- Rules mode, AI failure or second validation failure returns HTTP 200 with `source: "template"` and labelled template plans.
- Frontend displays the source label (AI provider/model, template fallback or local fallback) and never treats template output as real AI.

## Baseline, drift and change orders

`frontend/lib/scope/baseline.ts`:

- `snapshotOf` deep-clones messages, nodes and edges.
- `freezeBaseline` appends a new immutable baseline with version, cloned snapshot, creation time, approver, note, parent version and changelog derived by diffing the previous snapshot.
- `baselineReadiness` requires at least one approved node and returns warnings for unresolved critical decisions, weak evidence, unverified quotes and no changes since the last baseline.
- `driftSinceBaseline` and `diffSnapshots` classify changes as `added`, `removed`, `status`, `wording`, `evidence` or `relation`.
- Freezing is explicit; accepting a change in Drift does not auto-freeze a baseline.

`frontend/lib/scope/impact.ts` computes graph impact by traversing edges from changed root nodes, collecting affected nodes, deliverables, dependencies, open decisions, acceptance checks and questions.

`frontend/lib/scope/receipt.ts` builds the Markdown scope receipt using only validated client-backed or explicitly approved nodes, readable titles, local formatted times and quotes. It never prints raw node/edge/message/proposal IDs, generation engine names or character offsets.

`frontend/lib/scope/changeOrder.ts` builds the Drift export and client communication:

- accepted changes since the latest baseline
- current drift
- re-confirmed items from history
- evidence quotes
- client-ready change-request Markdown message
- scope-creep summary counts

Times are stored as ISO UTC strings and formatted once through `frontend/lib/format.ts` (`formatLocalDateTime` / `formatDate`) for display and exports.

## Shared counts

`frontend/lib/scope/counts.ts` is the single source of truth for scope sets and counts used by the header, stage panels, receipt, export and tests:

- `nodes`, `decisions`, `clientBacked`, `approved`, `exclusions`, `deferrals`, `openDecisions`, `stated`, `suggestions`
- each has a `countLabels` entry with label, hint tooltip and destination stage
- template suggestions are computed by `suggestions.ts` from decision templates not already covered by a node's `decisionKey`, capped at 24, and never create nodes, counts or receipt lines.

## Graph and theme

`frontend/components/scope/GraphCanvas.tsx` uses React Flow with `forceColorMode="light"` and dagre layered layout (`rankdir: LR`) by node type and dependency. `fitView` runs on load, filter/visibility changes and explicit focus. The app is intentionally light-only; under an emulated dark `prefers-color-scheme`, HTML/body/panels/canvas remain light with readable contrast. Node palettes and edge palettes live in `frontend/lib/scope/graphTheme.ts`; explicit solid backgrounds, text colours, minimap and control colours are set in unlayered `frontend/app/scope-flow.css` over React Flow's CSS. `frontend/app/print.css` holds print and reduced-motion rules outside the layered theme file.

`frontend/components/scope/DriftStage.tsx` is a dedicated stage separate from Reply, with its own input, stored message history, pending risk preview and graph impact ripple. `DriftPanels.tsx` renders source/date metadata, drift summary, version timeline/comparison, scope-creep summary, change-request message and downloads.

## API contracts

All responses are JSON. Errors use:

```json
{ "error": { "code": "STRING", "message": "Readable message", "keepText": true, "issues": [] } }
```

`issues` is optional. Common status codes: 400 validation, 404 `NOT_FOUND`, 429 `RATE_LIMITED`, 503 `AI_UNAVAILABLE`.

### GET /api/health

Returns `ok`, mode/engine, provider configuration flags, `aiConfigured`, capabilities, saved sample count and configured model names. No secrets are returned.

### POST /api/analyze

Request: `{ "request": string }`, 20-20,000 characters.

AI mode response includes `engine`, `provider`, `model`, `attempts`, `claims`, `warnings`, `notice`, `analysedAt`. Rules mode returns `engine: "rules"`, `provider: "rules"`, `claims` and a labelled notice; matching sample requests set `sample: true`.

Failures in AI modes return 503 `AI_UNAVAILABLE` with `keepText: true`.

### POST /api/verify

Request: `{ "request": string, "claims": [{ "id", "title", "value", "category", "quote" }] }`.

Response: `{ results: [{ id, support: "yes"|"partly"|"no", uncovered, reason }], checked, engine?, provider?, model?, attempts?, notice }`.

Rules mode returns `checked: false` with "Not checked" reasons. AI failure returns 503 `AI_UNAVAILABLE`.

### POST /api/reply

Request: `{ "request", "reply", "nodes": [{ id, type?, title, detail, status, category?, quote? }], "messages": [{ role?, text }] }`.

Response includes patches with `id`, `targetNodeId`, `kind`, `category`, `title`, real `before`, proposed `after`, exact `quote`/`start`/`end`, `reason`, `warnings`, `conflict`, `refinement`, `previousQuote`, `rejectedPrior`, `source`, `createdAt`, plus response `engine`, `provider`, optional `model`, `attempts`, `saved: false`, `notice`, `readAt`.

Repeated replies return `patches: []` and an explanatory notice. AI failure returns 503 `AI_UNAVAILABLE`.

### POST /api/simulate

Request: `{ "decision": { id, key?, title, question? }, "agreed": [], "excluded": [], "related": [] }` with each reference `{ id?, key?, title }`.

Response includes `source: "ai" | "template"`, `engine`, `provider`, optional `model`, `attempts`, `plans: { planA, planB }`, `notice`, `simulatedAt`.

## Storage and persistence

`frontend/lib/storage/db.ts` defines IndexedDB database `briefready` with tables:

- `projects`: keyed by `id`, indexed by `updatedAt`, record `{ id, updatedAt, data: Project }`
- `meta`: keyed by `key`, record `{ key, value }`

`frontend/lib/scope/storePersist.ts` persists workspace state under Zustand key `briefready-scope-v1` through Dexie-backed storage. Legacy localStorage keys `briefready-workspace-v1`, `briefready-library-v1` and `briefready-display-name` are read for migration and left in place. Project schema is validated with Zod (`frontend/lib/scope/schema.ts`); exports use format marker `briefready.project` and can be re-imported.

## Provider policy

See [docs/ai-disclosure.md](docs/ai-disclosure.md) for data sharing, fallback details, logging and unverified items.

## Testing architecture

- Backend Vitest covers claim guards, reply classification/matching, rule fallback routes, AI routes with mocked providers (including structured retry and 503 paths), simulation validation, contract fixtures and an architecture test that forbids rules-extractor imports in AI branches.
- Frontend Vitest covers schema/counts, build, evidence/approval guards, flows, changes, scenarios, baseline immutability/drift, receipt, change order, graph search/health, property tests and store persistence/legacy migration.
- Contract tests validate `contract/*.json` against backend responses and frontend schema parsing.
- Playwright E2E runs with real local dev servers in `LLM_MODE=rules` and covers both fixture journeys, dark/light contrast, keyboard-only flow and axe serious/critical checks on every stage.
- `npm run eval:fixtures` runs the two fixture journeys against real providers locally; see `evaluation/`.
