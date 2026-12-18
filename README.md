# BriefReady

**Turn unclear requests into clear, controlled projects.**

BriefReady is a scope workspace for freelance website work. A freelancer pastes a client request, checks the extracted claims and their quotes, explores the decision graph, compares two parallel-build hypotheses for an open item, reconciles client replies, freezes an immutable baseline with a receipt, and tracks drift after that baseline.

AI proposes; code checks; the person decides. Nothing becomes agreed scope automatically, and a baseline is only frozen when the freelancer explicitly freezes it.

> Current status: local repository on branch `product-unification`. No live URL is claimed, and no Vercel deployment or Lighthouse audit has been performed from this checkout. Local real-provider fixture evaluation has been run successfully; see [Verification status](#verification-status).

## One workspace, three routes

| Route | Surface | What it does |
|---|---|---|
| `/` | Homepage | Explains the product, the seven stages and the core capabilities, and links to `/workspace` and `/projects`. |
| `/workspace` | Workspace | The single project workspace with seven stages: Paste, Label, Graph, Simulate, Reply, Baseline, Drift. `?sample=<key>` pre-fills a sample request. |
| `/projects` | Projects | Lists projects saved in this browser. Open, rename (up to 120 characters) or delete a project. |

Legacy routes redirect permanently in `frontend/next.config.ts`:

- `/scope` and `/scope/*` -> `/workspace`
- `/briefs` and `/briefs/*` -> `/projects`

The header navigation exposes only **Workspace** and **Projects**.

## Seven stages

| Stage | Purpose | Key behaviour |
|---|---|---|
| Paste | Keep the client request exactly as it arrived. | Accepts 20-20,000 characters, offers four built-in samples and stores the approval name locally. |
| Label | Check each extracted claim, its evidence and support. | Shows the overlapping AI claim set as claim cards with human titles, exact quotes, scope and status. Evidence levels are kept separate: **Quote found**, **Supports the claim (AI-checked)**, **Confirmed by you**. Unchecked support reads **Not checked**. Approve, edit, exclude, defer or reopen. Template suggestions are collapsed, counted separately and never create nodes, counts or receipt lines. |
| Graph | See dependencies, gaps and blockers. | Layered dagre layout on a forced-light React Flow canvas, search, status/origin filters, evidence mode (quote-found nodes only), graph health panel, node inspector, quote re-check and explicit edit. Exclusions and deferrals apply only to the item they name. |
| Simulate | Compare two hypotheses for one open or conflicted item. | Only open, proposed or conflicted decisions are simulatable; excluded and already decided items are never simulated. Real AI plans come from one validated call with a labelled template fallback. Choosing plan A or B creates one pending proposal and changes no node until that proposal is accepted; a newer plan supersedes older pending hypotheses for the same decision. |
| Reply | Reconcile a client reply before changing scope. | One shared classifier labels every patch as reconfirmation, refinement, modification, addition, removal, contradiction, deferral, clarification-needed or no-change. Reconfirmations and no-ops create no proposal. Actionable patches show real before/after values and exact quotes. Approved items require **Accept and re-approve**, which preserves prior approval history. Repeated replies are ignored; rejected wording is not silently re-proposed. |
| Baseline | Approve and freeze a version with a receipt. | Freezing requires at least one item explicitly confirmed by the user and warns about unresolved critical decisions, weak evidence, unverified quotes and no changes since the last baseline. Versions are immutable snapshots; later work creates a new version. The receipt includes only client-backed or approved nodes with readable titles, local times and quotes, never raw IDs, offsets or engine jargon. Tabs cover receipt, evidence ledger, history and JSON project export/import. |
| Drift | Track changes after a baseline. | A dedicated stage with its own change-request input and stored client messages (with local dates and sources), pending-risk preview, graph-traversal impact ripple, drift summary, version timeline and comparison, scope-creep summary, client-ready change-request message and change-order Markdown download. Accepting a change alters the live graph only; freezing the next version is explicit. |

## Guardrails

- **Quote evidence.** Every extracted or proposed quote is checked against the stored source message. Matching first looks for an exact substring, then allows whitespace-collapsed matching and returns exact source offsets. Missing quotes are dropped or marked unverified, never trusted.
- **Status guards.** Hedged or undecided wording stays open. Negated wording cannot confirm a stated requirement. Exclusions need explicit negative wording; deferrals need explicit later-phase wording. Relative deadlines and partial lists stay open. "About us" in a page name is not treated as hedging.
- **Separate evidence levels.** A quote can exist in the message without yet being checked by the verifier, and support from the verifier is not user approval. Only explicit user confirmation makes a node approved. Partly or unsupported claims are downgraded to open or blocked from approval until explicitly edited.
- **Open claim schema.** Claims have `id`, open `category` (including `other`), human-readable `title`, exact `quote` with `start`/`end`, `status` (`stated`, `open`, `excluded`, `deferred`), `scope` (`first_version`, `later`, `unspecified`), client-wording `value`, optional `normalised`, optional `relatesToDecision` and `reason`. Unknown categories create their own nodes; titles are never raw camelCase or key strings.
- **Reconciliation is server-classified.** The reply model receives the graph with node IDs and returns patches against an existing ID or `new`. The server derives the real prior value, checks quotes against the reply, deduplicates by node target and classifies every patch in one shared function used by production and tests. Deep wording meaning matters, not isolated keyword matching. Contradiction messages state the reversed item and prior status.
- **Nothing auto-applies.** Reply and plan proposals wait for a human decision. Accepting records the actor, timestamp and an admission entry. Rejecting or asking for clarification leaves the graph unchanged. Manual exclusions are protected from silent reopening. Approval is never silently downgraded; changes to an approved item require explicit re-approval.
- **Simulation is hypothesis-only and code-checked.** Two plans must share dependencies and new decisions, differ in deliverables, link only to the decision or known agreed/related references, avoid excluded or agreed topics, and avoid prices, durations, dates, weekdays and months. Invalid AI plans get one validator-informed retry, then a labelled template fallback is returned with HTTP 200.
- **Baselines are immutable.** Freezing appends a new baseline with a cloned snapshot, parent version and changelog; existing baselines are never edited. Drift is computed by diffing the live graph with the latest baseline, and graph impact is computed by graph traversal.
- **Simulations are hypotheses, not mutations.** Scenarios live in `project.scenarios`; choosing a plan produces a normal pending proposal and never edits nodes before approval.
- **One count source.** `frontend/lib/scope/counts.ts` defines all sets and counts used by the header, panels, receipt, export and tests. Every count chip has a tooltip and stage link. Template suggestions are counted separately and collapsed.
- **Persistence is browser-local.** No account and no server database. IndexedDB database `briefready` stores projects (`projects`) and persistence metadata (`meta`); Zustand persists workspace state under `briefready-scope-v1`. Legacy keys (`briefready-workspace-v1`, `briefready-library-v1`, `briefready-display-name`) migrate once and are left in place.

## AI providers and rules mode

The backend supports Gemini (primary) and Groq (fallback), plus a deterministic rules mode for offline use and tests. Keys are backend-only; the frontend never receives them.

Provider policy in `backend/src/llm`:

- **Mode selection.** `LLM_MODE=auto` uses AI only when at least one provider key is configured. `LLM_MODE=rules` forces deterministic extraction and template simulation with honest labels. `LLM_MODE=gemini` forces AI even without a key and fails honestly if no provider works.
- **Attempt plan.** When primary and fallback are both configured and distinct: one step for each (`gemini`, then `groq` by default). When only one provider is configured, or the configured fallback is the same provider or `none`: the primary model then the provider's fallback model, deduplicated by `provider:model`. If no provider is configured, AI calls fail with `LlmUnavailableError`.
- **Timeout.** Each attempt is aborted after `AI_TIMEOUT_MS` (default 25,000 ms; 5,000-60,000 allowed).
- **Retryable failures.** HTTP 408, 425, 429, 500, 502, 503, 504, network errors, timeouts, empty responses, invalid JSON and Zod schema mismatches are retryable. Backoff is bounded exponential with jitter, or `Retry-After` capped at 15,000 ms. A structured-output validation failure appends one same-provider retry, so the plan has at most three model attempts.
- **Route failure behaviour.** `/api/analyze`, `/api/verify` and `/api/reply` return 503 `AI_UNAVAILABLE` with `keepText: true` when AI fails in AI modes. `/api/simulate` returns 200 with labelled template plans when AI fails or plans fail validation.
- **Diagnostics.** Logs contain request IDs, provider, model, attempt number, status, category, duration, boolean flags and redacted error text capped at 200 characters. Request, reply and project text are not logged, and secrets are redacted.

Default models: Gemini `gemini-3.5-flash-lite` (`GEMINI_MODEL` and `GEMINI_FALLBACK_MODEL`) and Groq `openai/gpt-oss-20b` (`GROQ_MODEL`).

### AI extraction only in AI mode

In AI modes, the model is the sole extractor. Deterministic rules extraction is never merged into AI analysis or reply results. Rules extraction is used only when `LLM_MODE=rules` or as an explicitly labelled fallback for simulation/template UI; sample notices state when the limited rules fallback produced the result. A backend architecture test forbids rules-extractor imports in AI branches.

## Built-in samples

Frontend order is Bakery, Pottery studio, Restaurant, Photographer; backend sample lookup order differs. When `LLM_MODE=rules`, a request matching a sample is marked `sample: true` and receives an honest sample notice. In AI mode the model processes the text normally.

| Sample | Request text |
|---|---|
| Bakery | We need a new website for our bakery. People should be able to order cakes online for collection. We also want a gallery and a page about us. The site should launch in March. |
| Pottery studio | We run a pottery studio and need a website. We want people to book classes online and see our workshop timetable. We will send photos of the studio and our class descriptions. We are not sure whether we want a shop yet. Launch is planned for 15 March. We already own the domain potterybarn.co.uk and will host it ourselves. |
| Restaurant | I want a modern website for my restaurant. Customers should be able to book tables soon. We will provide the menu. |
| Photographer | I run a small photography studio and need a portfolio website. I want something creative that shows my weddings and portraits. I will send the photos. I need it live before the wedding season. |

The pottery studio wording in this repository is inferred because the original wording was not available for comparison.

## Stack

- Frontend: Next.js 16.5.1 (App Router), React 19.3.1, TypeScript 5.9.3, Tailwind CSS 4.3.5, Zustand 5.1.0, Dexie 4.4.7, Zod 4.6.7, `@xyflow/react` 13.1.0, `@dagrejs/dagre` 3.1.5, lucide-react 1.89.0, motion 15.0.2.
- Backend: Node.js 24.x, Express 5.3.0, Zod 4.6.7, `@google/genai` 3.9.0, helmet 9.0.0, express-rate-limit 8.7.5, TypeScript 5.9.3.
- Tests/tooling: Vitest 5.1.2, Playwright 1.65.2, `@axe-core/playwright` 4.14.1, ESLint 10.17.0 with typescript-eslint, and a repository comment gate.
- Language: English only. Website scope only; internal business systems such as accounting, stock or staff rota software are not modelled.

## Repository layout

```text
.
├── backend/
│   ├── api/index.js              Vercel function entry
│   ├── src/
│   │   ├── app.ts                Express app, helmet, JSON limit, rate limits, routes
│   │   ├── config.ts             Environment schema and mode/model selection
│   │   ├── env.ts                Loads backend/.env when present
│   │   ├── domain/               Rules fallback, quote location, reply classification/matching
│   │   ├── llm/                  Provider attempts, adapters, prompts, JSON schemas
│   │   ├── validators/           Claim guards/title checks and plan validation
│   │   ├── routes/               analyze, verify, reply, simulate, health
│   │   ├── middleware/           HTTP errors and error handler
│   │   └── tests/                Vitest suites, contract tests, architecture tests
│   ├── tests/                    Vitest suites and contracts
│   ├── vercel.json               Function duration and rewrites
│   └── .env.example
├── frontend/
│   ├── app/                      /, /workspace, /projects, globals.css
│   ├── components/               Site header, scope stages, drift panels, plan cards, UI primitives
│   ├── lib/
│   │   ├── api.ts, apiSchemas.ts API client with Zod response validation
│   │   ├── samples.ts            Four sample requests
│   │   ├── scope/                Schema, counts, evidence, graph/theme/search, changes, scenarios,
│   │   │                         baseline, impact, receipt, change order, store, storage
│   │   └── storage/              Dexie database, repository, legacy migration
│   ├── tests/                    Vitest suites, fixtures, Playwright E2E specs and helpers
│   ├── next.config.ts            Redirects and /api rewrite
│   └── .env.example
├── contract/                     Rules-mode and template contract fixtures
├── evaluation/                   Bakery and pottery real-provider fixture specs
├── docs/                         architecture, benchmark, ai-disclosure, deployment, progress, submission
├── scripts/                      Comment guard and local fixture evaluation runner
├── .github/workflows/ci.yml      CI verification workflow
└── package.json                  Root convenience scripts
```

## Setup

Prerequisites: Node.js 24.x and npm. The root package has no dependencies.

```bash
npm ci --prefix backend
npm ci --prefix frontend
```

Copy `backend/.env.example` to `backend/.env` and fill provider keys as needed. Copy `frontend/.env.example` to `frontend/.env.local` if the backend is not at `http://localhost:8080`.

### Backend environment

| Variable | Default | Allowed / notes |
|---|---|---|
| `NODE_ENV` | `development` | `development`, `test`, `production`. The rate limiter is skipped only in `test`. |
| `PORT` | `8080` | Positive integer. |
| `GEMINI_API_KEY` | unset | Gemini key; leave blank for rules mode or Groq-only. |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Gemini primary model. |
| `GEMINI_FALLBACK_MODEL` | `gemini-3.5-flash-lite` | Gemini-only retry model. |
| `GROQ_API_KEY` | unset | Groq key; leave blank for Gemini-only or rules mode. |
| `GROQ_MODEL` | `openai/gpt-oss-20b` | Groq model. |
| `AI_PRIMARY_PROVIDER` | `gemini` | `gemini` or `groq`. |
| `AI_FALLBACK_PROVIDER` | `groq` | `gemini`, `groq` or `none`. |
| `LLM_MODE` | `auto` | `auto`, `gemini` or `rules`. |
| `AI_TIMEOUT_MS` | `25000` | Integer 5000-60000; per-attempt timeout. |
| `RATE_LIMIT_MAX` | `20` | Integer 1-200; max per 15-minute window per client for analyze/verify/reply/simulate. |

### Frontend environment

| Variable | Default | Notes |
|---|---|---|
| `BACKEND_URL` | `http://localhost:8080` | Read by `next.config.ts`; `/api/:path*` rewrites to `${BACKEND_URL}/api/:path*`. Server-side only; never put secrets in client variables. |

## Run locally

```bash
npm run dev:backend
```

```bash
npm run dev:frontend
```

Open <http://localhost:3000>. To force deterministic rules mode without provider calls, set `LLM_MODE=rules` for the backend:

```powershell
$env:LLM_MODE="rules"
npm run dev:backend
```

```bash
LLM_MODE=rules npm run dev:backend
```

## Root scripts

| Script | Action |
|---|---|
| `dev:backend` / `dev:frontend` | Start the Express API (`tsx watch`) or Next.js dev server. |
| `build` | Build backend (`tsc`) then frontend (`next build`). |
| `typecheck` | Strict TypeScript check for backend then frontend. |
| `lint` | ESLint for backend then frontend. |
| `check:comments` | Fails if any comment is found in scanned source/test files (`frontend`, `backend`, `scripts`, `contract`; `.ts/.tsx/.js/.mjs/.cjs/.css`). |
| `fix:comments` | Same gate with `--fix`. |
| `test` | Vitest unit/route tests for backend then frontend. |
| `test:contract` | Contract fixture tests for backend then frontend. |
| `test:e2e` | Playwright E2E; starts backend in `LLM_MODE=rules` and frontend with `BACKEND_URL=http://127.0.0.1:8080`. |
| `eval:fixtures` | Local-only real-provider evaluation of the two fixtures; refuses to run in CI. |
| `verify` | `typecheck && lint && check:comments && test && build`. |

## API overview

All POST routes return JSON; errors use `{ "error": { "code", "message", "keepText", "issues"? } }`. Express accepts JSON bodies up to 256 KB; route schemas validate request sizes and field limits. Rate limiting applies to `/api/analyze`, `/api/verify`, `/api/reply` and `/api/simulate`; `/api/health` is not rate-limited.

| Endpoint | Purpose | Notes |
|---|---|---|
| `GET /api/health` | Liveness and configuration. | Reports mode, providers, configured flags, models and capabilities; exposes no secrets. |
| `POST /api/analyze` | Extract open claims with exact quotes. | Request `{ request: string }`, 20-20,000 characters. AI mode uses the model as sole extractor; failure returns 503 `AI_UNAVAILABLE`. Rules mode uses the labelled deterministic fallback. |
| `POST /api/verify` | Batch-check whether each quote supports its claim. | Request `{ request, claims[] }`. Returns per-claim `support` (`yes`/`partly`/`no`), `uncovered`, `reason` and `checked`. Rules mode/unavailable returns unchecked results; AI failure returns 503 `AI_UNAVAILABLE`. |
| `POST /api/reply` | Reconcile a client reply against stored nodes. | Request `{ request, reply, nodes[], messages[] }`. Returns server-validated patches with kinds and before/after values. Repeated prior replies return no patches. Failure returns 503 `AI_UNAVAILABLE`. |
| `POST /api/simulate` | Produce two plan hypotheses for one open decision. | Request `{ decision, agreed[], excluded[], related[] }`. Returns AI plans after code validation or labelled template plans with `source: "template"` and HTTP 200. |

Exact response shapes, status codes and notices are documented in [docs/architecture.md](docs/architecture.md). Contract captures live in `contract/`.

## Privacy and limits

- **Browser-only storage.** Projects live in IndexedDB `briefready`; workspace UI state uses Zustand persistence key `briefready-scope-v1`. Clearing site data or switching browsers loses local projects unless exported as JSON.
- **What leaves the browser.** In AI modes, `/api/analyze` sends request text, `/api/verify` sends the request and claims, `/api/reply` sends the original request, reply and graph context, and `/api/simulate` sends the decision and compact references. Rules mode makes no provider call.
- **Logging.** Backend logs contain metadata and redacted errors; request, reply and project text are not logged.
- **No accounts.** Projects are per browser profile.
- **Scope.** Built for English-language website requests. Internal business systems are not modelled.
- **Rules mode is limited.** It is deterministic sentence-level keyword extraction, not AI parity, and is always labelled as such.
- **Real-provider evaluation is local and variable.** Model outputs can vary or providers can be temporarily unavailable; failures are reported as real provider/model failures, never hidden as passes.

## Verification status

Latest complete local checks from this checkout (details in [docs/progress.md](docs/progress.md)):

- `npm run verify`: typecheck, lint, comment gate (150 source files, no comments), backend 9 files / 63 tests, frontend 14 files / 110 tests, and both builds passed.
- `npm run test:contract`: backend 1 file / 2 tests and frontend 1 file / 5 tests passed.
- `npm --prefix frontend run test:e2e`: 7 Playwright tests passed, covering homepage/redirects, projects CRUD, keyboard-only flow, full Bakery and Pottery journeys, and dark/light emulated colour-scheme contrast and axe checks on every stage.
- `npm run eval:fixtures`: latest local real-provider run passed 8/8 rows using Gemini and Groq; see the fixture table in [docs/progress.md](docs/progress.md). Earlier runs also exposed real provider variability (one Gemini 503 and one false verifier verdict), which the evaluation reports honestly as failures.

Not verified: any Vercel deployment or live URL, a Lighthouse audit, and original tracker Issue IDs or prompt text that are unavailable in this workspace. Vercel commands and environment setup are documented for manual execution in [docs/deployment.md](docs/deployment.md).

## Documentation

- [docs/architecture.md](docs/architecture.md) - current architecture, claim model, flows, API contracts, counts, storage and provider policy.
- [docs/benchmark.md](docs/benchmark.md) - rules-mode contract captures, fixture expectations and evaluation tables.
- [docs/ai-disclosure.md](docs/ai-disclosure.md) - what is sent to AI providers, validation, evidence levels, fallbacks, limits and unverified items.
- [docs/deployment.md](docs/deployment.md) - manual two-project Vercel deployment guide (not executed here).
- [docs/progress.md](docs/progress.md) - remediation status, test results, real-provider evaluation table, known gaps and unverified items.
- [docs/submission.md](docs/submission.md) - concise product summary and verification record.
