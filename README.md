# BriefReady

**Turn unclear requests into clear, controlled projects.**

BriefReady is a scope workspace for freelance website work. A freelancer pastes a client request, checks every decision and quote, explores the decision graph, compares two parallel builds for one open decision, reconciles client replies, freezes an immutable baseline with a receipt, and tracks drift after that baseline.

AI proposes; code checks; the person decides. Nothing becomes agreed scope automatically, and a baseline is only frozen when the freelancer chooses to freeze it.

> Current status: local repository on branch `product-unification`. No live URL is claimed. No real Gemini or Groq call and no Vercel deployment has been verified from this checkout. See [Verification status](#verification-status).

## One workspace, three routes

| Route | Surface | What it does |
|---|---|---|
| `/` | Homepage | Explains the product, the seven stages and the six core capabilities, and links to `/workspace` and `/projects`. |
| `/workspace` | Workspace | The single project workspace with seven stages: Paste, Label, Graph, Simulate, Reply, Baseline, Drift. `?sample=<key>` pre-fills a sample draft. |
| `/projects` | Projects | Lists projects saved in this browser. Create, open, rename (up to 120 characters) or delete a project. |

Legacy routes redirect permanently in `frontend/next.config.ts`:

- `/scope` and `/scope/*` → `/workspace`
- `/briefs` and `/briefs/*` → `/projects`

The header navigation contains only **Workspace** and **Projects**.

## Seven stages

| Stage | Purpose | Key behaviour |
|---|---|---|
| Paste | Keep the client request exactly as it arrived. | Accepts 20–20,000 characters, offers four built-in samples, a guided bakery example, and an approval name stored locally. |
| Label | Check each decision, its evidence and its origin. | Approve, exclude, defer, reopen or edit. Dismiss template suggestions. Manual exclusions are marked and protected. |
| Graph | See dependencies, gaps and blockers. | Search, status/origin filters, evidence mode (only verified quotes), graph health issues, node inspector, evidence re-check. |
| Simulate | Compare two parallel builds for one open decision. | Context is compact: the decision plus agreed, excluded and related references. AI plans are validated by code; template plans are the fallback. Choosing a plan proposes deliverables and never approves them. |
| Reply | Reconcile a client reply before changing scope. | Shows proposed changes with before/after values and exact quotes. Accept, edit, reject, defer or ask for clarification. Manual exclusions are not reopened. |
| Baseline | Approve and freeze a version with a receipt. | Snapshots messages, nodes and edges with the approver name, time and note. Baselines are immutable. Receipt exports as Markdown; project exports/imports as JSON. |
| Drift | Track every change after the baseline. | Compares the live graph with the latest baseline. Accepting a client change while on Drift freezes the next baseline automatically and reports the new version. |

## Built-in samples

The frontend and backend contain the same four request texts. Display order differs: the frontend lists Bakery, Pottery studio, Restaurant, Photographer; the backend lists Restaurant, Photographer, Bakery, Pottery studio. When a request exactly matches a sample, the rules-mode response sets `sample: true`.

| Sample | Request text |
|---|---|
| Bakery | We need a new website for our bakery. People should be able to order cakes online for collection. We also want a gallery and a page about us. The site should launch in March. |
| Pottery studio | We run a pottery studio and need a website. We want people to book classes online and see our workshop timetable. We will send photos of the studio and our class descriptions. We are not sure whether we want a shop yet. Launch is planned for 15 March. We already own the domain potterybarn.co.uk and will host it ourselves. |
| Restaurant | I want a modern website for my restaurant. Customers should be able to book tables soon. We will provide the menu. |
| Photographer | I run a small photography studio and need a portfolio website. I want something creative that shows my weddings and portraits. I will send the photos. I need it live before the wedding season. |

The pottery studio text in this repository is inferred wording; the original workshop fixture wording was not supplied, so it cannot be confirmed against an external source.

## Guardrails

- **Quote evidence.** Every quoted requirement, fact or proposal must point to text in the source message. Matching first looks for the exact substring, then allows whitespace-collapsed matching and returns the original source span. Unmatched quotes are rejected or downgraded, never trusted.
- **Hedge and negation checks.** Hedged wording such as "soon", "modern", "maybe" or "simple" cannot be Confirmed. A negated statement cannot confirm a requirement. Exclusions need negative or explicit exclusion wording; deferrals need deferral wording.
- **Atomic facts.** Analysis returns separate facts for genuinely separate topics (for example booking vs booking method, ordering vs shop, hosting vs domain, content supply vs written content). The catalogue has 34 fact definitions; unknown keys are allowed by the fact schema up to 60 characters.
- **Reconciliation.** Reply changes are emitted as `scopeChanges` with `kind` (`addition`, `removal`, `modification`, `contradiction`, `deferral`). A repeated confirmed value or the same normalised date is suppressed. A moved date is a `refinement` with `conflict: false` and no warnings. A shop reply reconciles against the `shop` fact, not all of `ordering`.
- **Manual exclusions stay excluded.** A client change that would reopen an item the freelancer manually excluded is filtered on the frontend and reported as an exclusion conflict/open item rather than applied. `applyProposal` returns: `<title> was excluded by you. Reopen it in the graph before applying a client change.`
- **Nothing auto-applies.** Reply proposals wait for a human verdict. Accepting records the decision with the actor and time. Accepting an edited value marks the proposal `edited`. Clarification requests and deferrals leave the graph unchanged.
- **Simulation is code-checked.** Two plans must share dependencies and new decisions, differ in deliverables, link only to the decision or known agreed/related references, avoid excluded topics, avoid re-proposing agreed items, and avoid prices, durations, dates, weekdays and months. Failures trigger one validator-informed retry; if both AI attempts fail validation or are unavailable, the response is a 200 template fallback.
- **Baselines are immutable.** Freezing appends a new baseline with a snapshot, parent version and changelog; existing baselines are never edited. The receipt only counts approved decisions and approved deliverables as agreed scope; stated, inferred and template items are labelled separately.
- **Persistence is browser-local.** No account and no server database. Projects and draft state live in IndexedDB; clearing browser storage deletes them unless exported.

## AI providers and rules mode

The backend supports Gemini (primary) and Groq (fallback), plus a deterministic rules mode for offline use and tests. All keys are backend-only; the frontend never receives them.

Provider policy in `backend/src/llm`:

- **Attempt plan.** When primary and fallback are both configured and distinct: one step for each (`gemini`, then `groq` by default). When only one provider is configured, or the configured fallback is the same provider or `none`: the primary model then the provider's fallback model, deduplicated by `provider:model`. Neither configured: no attempts, and AI calls fail with `LlmUnavailableError`.
- **Timeout.** Each attempt is aborted after `AI_TIMEOUT_MS` (default 25,000 ms; 5,000–60,000 allowed).
- **Retryable failures.** HTTP statuses 408, 425, 429, 500, 502, 503, 504, network errors, timeouts, empty responses, invalid JSON, and Zod schema mismatches are retryable in the attempt outcome. Non-retryable failures abandon that provider for the remainder of the call.
- **Backoff.** Exponential backoff `min(8000, 500 × 2^min(4, attempt − 1))` ms with 0.7–1.3 jitter, or `Retry-After` capped at 15,000 ms. The loop waits only when the next eligible step uses the same provider as the failed attempt.
- **Structured-output retry.** If the last plan step fails with `json_validate_failed` or `json_schema_validation_failed` (Groq structured-output codes), the same provider/model is appended once for a retry.
- **Bounded attempts.** The plan has at most two steps plus one structured retry, so `generateJson` makes at most three model attempts. `/api/simulate` can call `generateJson` twice — a second call only after semantic validation errors — and adds the attempt counts in its response.
- **Diagnostics.** Failures log a request ID, provider, model, attempt number, status, category, duration, boolean flags and a redacted message capped at 200 characters. Request and reply text are not logged. Secret values are redacted from provider error text.

Default models: Gemini `gemini-3.5-flash-lite` (`GEMINI_MODEL` and `GEMINI_FALLBACK_MODEL`) and Groq `openai/gpt-oss-20b` (`GROQ_MODEL`). AI behaviour is covered by mocked-provider unit/route tests only; no live provider call has been verified. See [docs/ai-disclosure.md](docs/ai-disclosure.md).

## Stack

- Frontend: Next.js 16.5.1 (App Router), React 19.3.1, TypeScript 5.9.3, Tailwind CSS 4.3.5, Zustand 5.1.0, Dexie 4.4.7, Zod 4.6.7, React Flow 13.1.0 (`@xyflow/react`), `@dagrejs/dagre` 3.1.5, lucide-react 1.89.0, motion 15.0.2.
- Backend: Node.js 24.x, Express 5.3.0, Zod 4.6.7, `@google/genai` 3.9.0, helmet 9.0.0, express-rate-limit 8.7.5, TypeScript 5.9.3.
- Tests/tooling: Vitest 5.1.2, Playwright 1.65.2, `@axe-core/playwright` 4.14.1, ESLint 10.17.0 with typescript-eslint, a repository comment gate.
- Language: English only. Website scope only; internal business systems such as accounting, stock or staff rota software are not modelled.

## Repository layout

```text
.
├─ backend/
│  ├─ api/index.js              Vercel function entry (imports built app)
│  ├─ src/
│  │  ├─ app.ts                 Express app, helmet, JSON limit, rate limit, routes
│  │  ├─ config.ts              Environment schema and mode/model selection
│  │  ├─ env.ts                 Loads backend/.env when present
│  │  ├─ domain/                Rules engine, decisions, atomic facts, forks, reply reconciliation
│  │  ├─ llm/                   Attempt plan, attempt parsing, provider adapters, prompts, JSON schema
│  │  ├─ validators/            Quote/hedge/negation checks and simulation rules
│  │  ├─ routes/                analyze, reply, simulate, health
│  │  └─ middleware/            HTTP errors and error handler
│  ├─ tests/                    Vitest suites and contract tests
│  ├─ vercel.json               Function config and rewrites
│  └─ .env.example
├─ frontend/
│  ├─ app/                      /, /workspace, /projects
│  ├─ components/               Site header, scope stages, project dialogs, UI primitives
│  ├─ lib/
│  │  ├─ api.ts, apiSchemas.ts  API client (Zod response validation)
│  │  ├─ samples.ts             Four sample requests
│  │  ├─ scope/                 Types, schemas, graph build/mutations, flows, simulator, baseline, drift, store
│  │  └─ storage/               Dexie database, project repository, legacy migration
│  ├─ tests/                    Vitest suites, fixtures, Playwright E2E specs
│  ├─ next.config.ts            Redirects and /api rewrite
│  └─ .env.example
├─ contract/                    Shared API contract fixtures: analyze.rules.json, health.rules.json
├─ docs/                        architecture, benchmark, ai-disclosure, deployment, progress, submission
├─ scripts/check-comments.mjs   Comment gate
├─ .github/workflows/ci.yml     CI verification workflow
└─ package.json                 Root convenience scripts
```

## Setup

Prerequisites: Node.js 24.x (all three manifests declare `24.x`) and npm. The root package has no dependencies; install each app.

```bash
npm ci --prefix backend
npm ci --prefix frontend
```

Copy `backend/.env.example` to `backend/.env` and fill keys as needed. Copy `frontend/.env.example` to `frontend/.env.local` if the backend is not on `http://localhost:8080`.

### Backend environment

| Variable | Default | Allowed / notes |
|---|---|---|
| `NODE_ENV` | `development` | `development`, `test`, `production`. The rate limiter is skipped only in `test`. |
| `PORT` | `8080` | Positive integer. |
| `GEMINI_API_KEY` | unset | Gemini key; leave blank for rules mode or Groq-only. |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Gemini primary model. |
| `GEMINI_FALLBACK_MODEL` | `gemini-3.5-flash-lite` | Gemini-only retry model (used when a single provider is configured). |
| `GROQ_API_KEY` | unset | Groq key; leave blank for Gemini-only or rules mode. |
| `GROQ_MODEL` | `openai/gpt-oss-20b` | Groq model. |
| `AI_PRIMARY_PROVIDER` | `gemini` | `gemini` or `groq`. |
| `AI_FALLBACK_PROVIDER` | `groq` | `gemini`, `groq` or `none`. |
| `LLM_MODE` | `auto` | `auto`, `gemini` or `rules`. `auto` uses AI only when at least one provider key is set. |
| `AI_TIMEOUT_MS` | `25000` | Integer 5000–60000; per-attempt abort timeout. |
| `RATE_LIMIT_MAX` | `20` | Integer 1–200; max `/api/analyze`, `/api/reply`, `/api/simulate` requests per 15-minute window per client. |

### Frontend environment

| Variable | Default | Notes |
|---|---|---|
| `BACKEND_URL` | `http://localhost:8080` | Read by `next.config.ts`; `/api/:path*` is rewritten to `${BACKEND_URL}/api/:path*`. Server-side only; do not expose secrets through client variables. |

## Run locally

```bash
npm run dev:backend
```

```bash
npm run dev:frontend
```

Open <http://localhost:3000>. To force the deterministic rules engine without any provider call, set `LLM_MODE=rules` for the backend, for example:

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
| `check:comments` | Fails if any comment is found in scanned source/test files (`frontend`, `backend`, `scripts`, `contract`; `.ts/.tsx/.js/.mjs/.cjs/.css`; skips `next-env.d.ts` and build dirs). |
| `fix:comments` | Same gate with `--fix`. |
| `test` | Vitest unit/route tests for backend then frontend. |
| `test:contract` | Contract fixture tests for backend then frontend. |
| `test:e2e` | Playwright E2E; starts backend with `LLM_MODE=rules` and frontend with `BACKEND_URL=http://127.0.0.1:8080`. |
| `verify` | `typecheck && lint && check:comments && test && build`. |

## API overview

All three POST routes return JSON; errors use `{ "error": { "code", "message", "keepText", "issues"? } }`. Request bodies are limited to 32 KB by Express; analyze/reply validate length in Zod as well.

| Endpoint | Purpose | Notes |
|---|---|---|
| `GET /api/health` | Liveness and configuration. | Not rate-limited. Exposes mode, providers and models, no secrets. |
| `POST /api/analyze` | Extract labelled requirements, atomic facts, vague terms and fork cards. | Request `{ request: string }`, 20–20,000 characters trimmed. Rules or AI. |
| `POST /api/reply` | Reconcile a client reply against current requirements and context. | Request `{ request, reply, requirements[], context? }`. Bare affirmation returns 200 with no changes. AI failure returns 503 `AI_UNAVAILABLE`. |
| `POST /api/simulate` | Generate two plans for one open decision; validate semantics. | Request `{ decision, agreed[], excluded[], related[] }`. Rules mode and AI failures return 200 with `source: "template"`, `plans: null`. |

Exact response shapes, status codes and notices are documented in [docs/architecture.md](docs/architecture.md). Captured rules-mode values are in [docs/benchmark.md](docs/benchmark.md).

## Privacy and limits

- **Browser-only storage.** Projects are stored in IndexedDB database `briefready` (tables `projects`, `meta`). Workspace UI state is persisted through Zustand under `briefready-scope-v1` using Dexie-backed storage. Legacy localStorage keys `briefready-workspace-v1`, `briefready-library-v1` and `briefready-display-name` are preserved; migration converts old data once and leaves the legacy values in place.
- **What leaves the browser.** When AI mode is active, `/api/analyze` sends the request text to the selected provider; `/api/reply` sends the original request, the reply, current requirements and context; `/api/simulate` sends the chosen decision and compact references. Rules mode makes no provider call. See [docs/ai-disclosure.md](docs/ai-disclosure.md).
- **Logging.** Backend logs contain metadata (provider, model, status, category, timings, boolean flags, request IDs) and redacted error messages; request, reply and project text are not logged.
- **No accounts.** Saved projects are per browser profile. Clearing site data or switching browsers loses them unless exported as a JSON project file.
- **Scope of the tool.** Built for English-language website requests. Internal business systems are not modelled. The UI notice states: "Website scope only. Internal business systems such as accounting, stock or staff rota software are not modelled. An approved item needs a verified quote or an explicit approval by you."
- **Rules mode is limited.** It is deterministic and offline, not AI parity. Sample requests receive honest sample notices and receipts.
- **No claim of live provider validation.** Both providers are exercised through mocked adapters in tests only.

## Verification status

Last full local run from this checkout (results are recorded again in [docs/progress.md](docs/progress.md) and [docs/submission.md](docs/submission.md)):

- `npm test`: backend 17 test files / 119 tests passed; frontend 17 test files / 102 tests passed.
- `npm run test:contract`: backend 1 file / 2 tests passed; frontend 1 file / 2 tests passed.
- `npm run typecheck`, `npm run lint`, `npm run check:comments`, `npm run build`: passed.
- `CI=1 npm --prefix frontend run test:e2e`: 4 Playwright tests passed against fresh dev servers in rules mode (homepage/redirects, projects CRUD, guided bakery journey, pottery studio reply/date/export-import). Axe serious/critical checks passed in the homepage and end-of-journey checks.

Not verified: live Gemini or Groq calls, Vercel deployment or any live URL, a Lighthouse audit, and the original Issue IDs or prompt text referenced by an earlier request (unavailable to this workspace). Results are separated into rules-mode captures, mocked-provider tests and unverified live conditions in the docs.

## Documentation

- [docs/architecture.md](docs/architecture.md) — current architecture, domain model, flows, API contracts and provider policy.
- [docs/benchmark.md](docs/benchmark.md) — exact rules-mode reference outputs for the four samples and canonical flows.
- [docs/ai-disclosure.md](docs/ai-disclosure.md) — what is sent to AI providers, validation, fallbacks, limits and unverified items.
- [docs/deployment.md](docs/deployment.md) — manual two-project Vercel deployment guide (not executed here).
- [docs/progress.md](docs/progress.md) — current state, decisions, verification record, known gaps and unverified items.
- [docs/submission.md](docs/submission.md) — product summary and verification record.
