# BriefReady product summary and verification record

## Product summary

BriefReady turns an unclear client request into a controlled freelance website project. A freelancer pastes the request, checks every decision and quote, explores a dependency graph, compares two parallel builds for one open decision, reconciles client replies before changing scope, freezes immutable baselines with a receipt, and tracks drift after a baseline.

The repository implements one workspace and one project library:

| Route | Purpose |
|---|---|
| `/` | Product homepage with hero, calls to action, seven-stage strip, six feature cards and guided example link. |
| `/workspace` | Single seven-stage project workspace: Paste, Label, Graph, Simulate, Reply, Baseline, Drift. Supports `?sample=<key>` pre-fill. |
| `/projects` | Browser-saved project library: create, open, rename (up to 120 characters) and delete. |

Permanent redirects map `/scope` and `/scope/*` to `/workspace`, and `/briefs` and `/briefs/*` to `/projects`. Header navigation contains only **Workspace** and **Projects**.

### Seven stages

| Stage | Implemented behaviour |
|---|---|
| Paste | Accepts 20–20,000 characters, four built-in sample requests, a guided bakery example and an approval name stored locally. Draft text is kept on API/proxy failure. |
| Label | Shows each decision with status, origin, evidence and quote. Approve, exclude, defer, reopen; open unanswered decisions cannot be approved until edited. Manual exclusions are tracked separately. |
| Graph | React Flow canvas with node inspector, health panel, search, status filters, evidence mode (verified quotes only), focus and graph relations. |
| Simulate | Sends the selected open decision plus compact agreed, excluded and related references. Displays AI or template plans with a code-computed diff; choosing a plan proposes deliverables without approving them. |
| Reply | Proposes atomic scope changes with before/after values and quotes. Accept, edit accept, reject, defer or request clarification; manual exclusions are not reopened by a client change. |
| Baseline | Freezes an immutable snapshot of messages, nodes and edges with version, parent, approval record and changelog. Receipt, Evidence, History and Export tabs. |
| Drift | Compares the live graph with the latest baseline. Accepting a client change while on Drift freezes the next baseline, keeps older versions and resets drift. |

The 13-decision catalogue and 34 atomic fact definitions live in the backend domain layer; the frontend holds the static decision template library (`frontend/lib/scope/templates.ts`, 603 lines) plus schemas, graph construction, store and flows. Every non-template source/test file stays under 250 lines (largest non-template file: `backend/tests/validators.test.ts`, 245 lines; largest non-template application file: `frontend/lib/scope/store.ts`, 244 lines).

## AI, rules and user control

AI is a proposal engine for three calls: request analysis, reply reading and parallel-build simulation. Gemini is the primary provider and Groq the fallback adapter. Rules mode (`LLM_MODE=rules`, or the default `auto` with no provider keys) is a deterministic offline fallback and is labelled as limited extraction, not AI parity. The frontend computes counts, diffs, graph health and baseline drift in code; simulation plans are semantically validated by backend code.

- **Contracts.** `POST /api/analyze` returns `requirements`, atomic `facts`, `vagueTerms`, forks, `sample`, `engine`, `provider`, `attempts` and a notice. `POST /api/reply` returns legacy `proposals` plus atomic `facts`, `scopeChanges`, `openItems` and a notice; a bare affirmation returns 200 with no changes and no provider call. `POST /api/simulate` returns either `source: "ai"` with validated plans or HTTP 200 `source: "template"` with `plans: null` and a notice. `GET /api/health` reports mode/capability/provider metadata without secrets.
- **Validation.** Quotes are located in source text: exact trimmed substring first, then whitespace-collapsed matching mapped back to the original span. Hedge/negation rules prevent weak or negated wording from confirming scope. Exclusions require negative/exclusion wording, deferrals require deferral wording, and conflicting client changes remain proposed with warnings until a person decides.
- **Reconciliation.** `scopeChanges` use addition, removal, modification, contradiction and deferral kinds. Repeated normalised dates are suppressed; a moved date is a refinement with no conflict. The separate `shop` fact is reconciled instead of collapsing all `ordering` topics. A change targeting a manual exclusion is filtered in the frontend and surfaces as an exclusion conflict; `applyProposal` returns `<title> was excluded by you. Reopen it in the graph before applying a client change.`
- **Provider policy.** Both providers configured and distinct: one planned step each. Single provider (or fallback same/none): primary model then fallback model deduplicated by `provider:model`. Each attempt has an abort timeout (`AI_TIMEOUT_MS`, default 25,000 ms). Retryable statuses/network/timeout/empty-response/invalid-JSON/schema failures use bounded exponential backoff with jitter and capped `Retry-After`; non-retryable failures abandon that provider. The last plan step gets one structured-output retry for Groq `json_validate_failed` / `json_schema_validation_failed`. `generateJson` makes at most three model attempts; `/api/simulate` can call it twice, adding a second call only after semantic validation errors.
- **Simulation validation.** Code rejects identical plan titles, differing dependencies or new decisions, no unique deliverable, conflicting links for shared deliverables, prices/durations/dates/weekdays/months, links outside the decision/agreed/related references, reintroduced excluded items and re-proposed agreed items. Template fallback labels and notices are separate for rules mode, semantic failure and provider failure.
- **Privacy and limits.** Backend is stateless with no database, accounts or server persistence. Provider keys are backend-only and never returned by health. Logs contain diagnostic metadata and redacted error text, never request/reply text. JSON body limit is 32 KB; browser POST timeout is 110 seconds; backend function `maxDuration` is 120 seconds; rate limiting is an in-memory 15-minute window of 20 requests on analyze/reply/simulate. Projects live in browser IndexedDB `briefready`; workspace persistence uses Zustand/Dexie under `briefready-scope-v1`; legacy localStorage blobs are preserved and migrated once.

## Verification record

Run on 18 December 2026 from this checkout on branch `product-unification`, Node 24, with no servers listening on ports 3000/8080 before the run.

### Local gates and tests

| Check | Result |
|---|---|
| `npm run typecheck` | Passed (backend and frontend). |
| `npm run lint` | Passed (backend and frontend). |
| `npm run check:comments` | "No comments found in 173 source file(s)." |
| Backend Vitest (`npm test`) | 17 files passed, 119 tests passed. |
| Frontend Vitest (`npm test`) | 17 files passed, 102 tests passed. |
| Backend contract tests | 1 file, 2 tests passed. |
| Frontend contract tests | 1 file, 2 tests passed. |
| Backend build (`tsc -p tsconfig.build.json`) | Passed. |
| Frontend production build (`next build`) | Passed (Next.js 16.5.1); routes `/`, `/projects`, `/workspace`, `/_not-found`. |
| Playwright (`CI=1`, fresh servers, `LLM_MODE=rules`) | 4 tests passed in 18.7s. |

The four Playwright tests covered:

1. Homepage product copy, feature cards, redirects from `/scope` and `/briefs`, and axe serious/critical check.
2. Projects library create/open, rename and delete.
3. Guided bakery example through all seven stages (including undo/redo, graph search/evidence mode, plan A selection, reply accept/reject, v1 baseline, drift reply, automatic v2 freeze and axe serious/critical check at the end).
4. Pottery studio shop reply, repeated 15 March launch date suppression, baseline freeze, and project JSON export/re-import.

### Rules-mode captures (not AI quality evidence)

[benchmark.md](benchmark.md) records reproducible rules-mode outputs captured from the running backend and frontend store, separate from provider tests:

- All four samples: Restaurant 12 requirements / 22 facts / 2 vague terms / 10 forks; Photographer 10 / 21 / 1 / 7; Bakery 11 / 22 / 0 / 8; Pottery studio 12 / 25 / 0 / 8.
- Canonical restaurant flow: analyse → 24 nodes / 2 edges / 1 admission; demo reply → 5 pending proposals / 12 open items; verdicts and approvals → 31 nodes / 10 edges; baseline v1; drift reply → 1 contradiction proposal with 12 open items; accept on Drift → auto-frozen baseline v2 (parent 1, 9-item changelog, 34 nodes / 14 edges, drift 0, Online payment remains `conflicted`).
- Reply cases: bakery April move, pottery shop proper-context modification versus raw no-context addition note, repeated 15 March suppression, moved 20 March refinement, bare affirmation, deferral and exclusion conflict.
- Exact receipt sections, notices, labels, health keys and contract fixtures are recorded in [architecture.md](architecture.md).

These are rules-engine reproducibility checks, not claims about real AI extraction or simulation quality.

### Mocked-provider tests (not live-provider evidence)

Backend suites with fake adapters and route tests cover primary success, fallback after primary failure, timeout and retryable failure handling, `Retry-After`, structured-output retry, provider exhaustion, non-retryable abandonment, invalid JSON/Zod output never becoming success, health metadata, analysis/reply route behavior, simulation semantic retry and template fallbacks. Frontend suites cover API response validation, error handling, simulate context building, AI plan mapping and template fallback display. No live Gemini or Groq call was made.

### Not verified

- **Live Gemini or Groq calls.** No real provider credentials were available. Latency, rate-limit headers, model availability, structured-output acceptance, prompt adherence and extraction/simulation quality on live models are unverified. Default model names are configuration values, not evidence of account availability.
- **Vercel deployment.** No Vercel account, build, function execution, timeout, protection setting or live URL was exercised. [deployment.md](deployment.md) contains the unexecuted manual procedure.
- **Lighthouse.** No Lighthouse audit was run. Playwright axe checks assert zero serious/critical violations only on the homepage and at the end of the guided bakery journey. Manual screen-reader testing was not done.
- **Real browser data outside fixtures.** Migration and persistence are covered by Vitest storage/repository/migration tests and E2E, not by a real prior-browser profile.
- **Original prompt and literal Issue IDs.** The earlier request text and Issue IDs are unavailable in this workspace. No Issue ID is invented here, and no traceability claim against literal IDs is made.

## Area-by-area status matrix

| Area | Status | Evidence | Limits / gaps |
|---|---|---|---|
| Unified seven-stage UI and routes | Implemented | E2E homepage/redirects, bakery journey; build routes | No live deployment. |
| Projects library CRUD | Implemented | E2E create/open/rename/delete; storage tests | Browser-local only; no sync/accounts. |
| Request extraction and evidence checks | Implemented | Rules captures; unit/route tests; mocked AI tests; E2E | Live AI unverified; rules mode limited; pottery sample inferred. |
| Label, graph construction, health and mutations | Implemented | Vitest graph/build/health/mutation/search/templateGraph tests; E2E | Graph is website scope only. |
| Simulate and semantic validation | Implemented | Validator/route/frontend tests; rules-mode E2E plan selection | Live AI unverified; template fallback is deliberate. |
| Reply reconciliation and verdicts | Implemented | Reconciliation/proposal/route/store tests; rules captures; E2E | Live AI unverified. |
| Manual exclusion guard | Implemented | Unit tests (`applyProposal`, exclusion conflict, reply filtering) and rules captures | — |
| Immutable baselines, receipt and JSON export/import | Implemented | Baseline/receipt/export tests; E2E export/import and auto-v2 | No legal or client-signature claim. |
| Drift tracking and auto-freeze | Implemented | Baseline/store tests; E2E drift accept auto-v2 | Drift is a tool view, not client approval. |
| Legacy storage migration | Implemented | Vitest migration/legacy/idempotence tests | No real external legacy profile tested. |
| Provider policy, fallback and diagnostics | Implemented in code; mocked verification only | Attempt-plan/provider/route suites | Live providers unverified; rate limit in-memory per instance. |
| Privacy and backend secret handling | Implemented | Health/route tests, redaction helpers, code review | No production deployment or platform-level auth controls tested. |
| Documentation rewrite | Completed | `README.md` and six `docs/` files reviewed against code and captured outputs | Original Issue IDs/prompt unavailable; unverified items disclosed. |
| Deployment | Not executed | Manual guide only | No Vercel build or URL verified. |
| Accessibility audit | Partial | Axe serious/critical on two flow points | No Lighthouse, manual screen-reader or full-route audit. |
| Original Issue ID traceability | Not possible | — | Original prompt/Issue IDs unavailable; cannot verify literal mapping. |

## Deliberately not built

- No accounts, team workspaces, server database, sync or public share links.
- No payments, chat/email integrations or file/attachment reading.
- No internal business-system modelling such as accounting, stock or staff rota; the UI states website scope only.
- No automatic approval of extraction, reply proposals or chosen simulation plans; no AI-written baselines.
- No claims of AI accuracy percentages, rules/AI parity, legal enforceability, live deployment status, Lighthouse results or live provider validation.
- No hidden fixture shortcuts in production logic: any 20–20,000 character request goes through the backend engine; samples are static data duplicated intentionally in frontend and backend with different display order.

## Documentation

| Document | Contents |
|---|---|
| [README.md](../README.md) | Product overview, routes, setup, environment tables, scripts, API summary, verification status. |
| [architecture.md](architecture.md) | Current architecture, domain model, catalogues, flows, contracts, provider policy, security and tests. |
| [benchmark.md](benchmark.md) | Exact rules-mode reference outputs for samples and canonical flows. |
| [ai-disclosure.md](ai-disclosure.md) | AI usage, payloads, retry policy, validation, privacy, failure table and unverified areas. |
| [deployment.md](deployment.md) | Manual two-project Vercel steps, checklist, limits and rollback (not executed). |
| [progress.md](progress.md) | Current state, decisions, source hygiene, verification record and known gaps. |
| [submission.md](submission.md) | This product summary and verification record. |
