# BriefReady progress

## Current state

Branch `product-unification` holds the unified BriefReady workspace described in [README.md](../README.md). The work is committed locally only; it has not been pushed, deployed or exercised against live AI provider credentials.

The product now has one seven-stage workspace at `/workspace` (Paste, Label, Graph, Simulate, Reply, Baseline, Drift), one browser-saved project library at `/projects`, permanent redirects from `/scope` and `/briefs`, and a rewritten homepage and documentation set. The previous separate brief workflow and its non-product landing sections were removed.

## What changed in this pass

### Product surface

- Unified navigation under `ScopeShell` with seven stages and a projects library.
- `/projects` supports create, open, rename (up to 120 characters) and delete against browser storage.
- `/scope`, `/scope/*`, `/briefs` and `/briefs/*` permanently redirect to `/workspace` or `/projects`.
- `/workspace` supports `?sample=<key>` to pre-fill a draft only when the draft is empty after hydration.
- Homepage rewritten around the product: hero, two calls to action, seven-stage strip, six feature cards and a guided example link.
- Old workspace components, duplicate store, separate brief library and landing feature sections were deleted.
- All visible extraction labels distinguish AI provider, rules engine, sample and template sources. The workspace displays the website-scope notice and draft-kept status.

### Domain, rules and API

- Decision catalogue remains 13 keys; atomic fact catalogue has 34 definitions split across `factDataBase.ts` and `factDataExtra.ts`.
- Rules extraction emits atomic facts, vague terms and fork cards; legacy requirements remain for contract compatibility.
- Reply reconciliation split into focused modules, emits atomic `scopeChanges` (addition, removal, modification, contradiction, deferral), re-checks facts, and handles exclusion conflicts.
- A separate `shop` fact is reconciled under `ordering` instead of collapsing all ordering topics together.
- Repeated normalised dates are suppressed; a moved date is a refinement with no conflict and no warnings.
- Manual exclusions are protected: frontend reply changes targeting manual exclusions are filtered, `applyProposal` returns `<title> was excluded by you. Reopen it in the graph before applying a client change.`, and exclusion conflicts remain visible as open items.
- Accepting a client change while on the Drift stage with existing baselines auto-freezes the next baseline, preserves earlier baselines and resets drift; the notice reports the new version.
- `POST /api/simulate` supports AI-generated plans validated by deterministic semantic rules, one validation-informed retry, and HTTP 200 template fallbacks on provider failure, semantic failure or rules mode. The browser computes the plan diff and counts.
- Provider orchestration is split into `attemptPlan.ts`, `attempt.ts`, `attemptTypes.ts`, `providerErrors.ts`, `providers.ts` and `client.ts`:
  - primary and fallback steps when both are configured and distinct, otherwise a single provider's primary/fallback model plan deduplicated by `provider:model`;
  - per-attempt timeout, retryable status/network/empty-response/JSON/schema handling and non-retryable provider abandonment;
  - bounded exponential backoff with jitter and capped `Retry-After`;
  - one extra structured-output retry for the last-step Groq codes `json_validate_failed` and `json_schema_validation_failed`;
  - at most three model attempts per `generateJson` call;
  - redacted provider error text and metadata-only failure diagnostics; request and reply text are not logged.
- `backend/.env.example` documents `RATE_LIMIT_MAX`; defaults remain 20 requests per 15-minute window on the three POST routes.

### Persistence and compatibility

- IndexedDB database `briefready` through Dexie stores projects in `projects` (`id, updatedAt`) and migration metadata in `meta` (`key`).
- Zustand persists workspace state under `briefready-scope-v1` using Dexie-backed storage.
- Legacy localStorage keys `briefready-workspace-v1`, `briefready-library-v1` and `briefready-display-name` are left intact; one-time migration converts legacy workspace/library data and stores a completion marker in `meta`.
- Project JSON export/import remains schema-validated. Markdown receipt export remains deterministic and includes approved, open, excluded, stated, proposed, inferred, template and drift sections.

### Documentation and tests

- Rewrote `README.md`, `docs/architecture.md`, `docs/benchmark.md`, `docs/ai-disclosure.md`, `docs/deployment.md`, `docs/progress.md` and `docs/submission.md` from current code and captured rules-mode output.
- Added/updated Vitest suites for atomic facts, route fixtures, reconciliation, exclusion conflicts, provider attempt policy, mocked provider fallthrough, simulation semantic retry/fallback, graph health, template graphs, store flows and legacy migration.
- Expanded Playwright E2E to four tests: homepage/redirects, projects CRUD, the guided bakery journey, and the pottery studio shop/date/export-import flow. Homepage and end-of-bakery-journey checks run axe for serious/critical violations.

## Decisions and invariants

- AI proposes; code checks; the freelancer decides. No extraction or reply result becomes approved scope automatically; approve/exclude/defer/reopen are explicit actions with actor, time and history where applicable.
- A baseline is immutable. Freezing snapshots messages, nodes and edges, appends a version with parent, approval record and changelog, and never edits an existing baseline.
- A plain status update cannot set `approved`; approval goes through the approval mutation, and an unanswered open decision cannot be approved until edited.
- A bare affirmation is answered without a provider call and produces no scope change.
- If both AI providers fail on analyze or reply, the API returns 503 `AI_UNAVAILABLE`; it does not silently substitute rules or sample output. Simulate is the deliberate exception: it falls back to labelled template plans with HTTP 200.
- Rules mode is deterministic and offline but is limited pattern extraction, not AI parity; sample matches receive explicit sample wording.
- `frontend/lib/scope/templates.ts` is static template data (603 lines) and is exempt from the 250-line file target. Every other source/test file stays under 250 lines (largest non-template file is currently 245 lines).
- A repository comment gate excludes `frontend/next-env.d.ts` and build directories and requires zero comments in scanned source/config/test files.
- Provider keys remain backend-only. `/api/health` exposes configuration metadata and model names, never secrets.
- Projects never leave the browser except through explicit API calls (request/analysis in AI mode), JSON export or receipt download. No server database or account exists.

## Source hygiene

- `npm run check:comments`: "No comments found in 173 source file(s)."
- Line scan of scanned source/test files including E2E specs (excluding build directories and `next-env.d.ts`): `frontend/lib/scope/templates.ts` 603 lines (static data); largest non-template file `backend/tests/validators.test.ts` 245 lines; largest non-template application file `frontend/lib/scope/store.ts` 244 lines.
- No temporary benchmark scripts/tests remain in the repository.

## Verification record

Fresh local run on 18 December 2026 from this checkout on branch `product-unification`, Node 24, no development servers listening on ports 3000/8080 before the run:

| Command | Result |
|---|---|
| `npm run typecheck` | Passed for backend and frontend. |
| `npm run lint` | Passed for backend and frontend. |
| `npm run check:comments` | "No comments found in 173 source file(s)." |
| `npm test` (backend) | 17 test files passed, 119 tests passed (2.77s). |
| `npm test` (frontend) | 17 test files passed, 102 tests passed (1.67s). |
| `npm run build` (backend) | `tsc -p tsconfig.build.json` passed. |
| `npm run build` (frontend) | Next.js 16.5.1 production build passed; routes `/`, `/projects`, `/workspace`, `/_not-found`. |
| `npm run test:contract` (backend) | 1 file, 2 tests passed against `contract/analyze.rules.json` / `health.rules.json` shapes. |
| `npm run test:contract` (frontend) | 1 file, 2 tests passed validating the same fixtures with frontend schemas. |
| `CI=1 npm --prefix frontend run test:e2e` | 4 Playwright tests passed in 18.7s against fresh servers with backend `LLM_MODE=rules`. |

E2E coverage in that run:

1. `demo.spec.ts` — homepage product copy, feature cards, `/scope` → `/workspace` redirect, `/briefs` → `/projects` redirect, and axe serious/critical check.
2. `demo.spec.ts` — projects library create/open, rename and delete.
3. `scope.spec.ts` — guided bakery example through all seven stages, including undo/redo, Graph search/evidence mode, plan selection, reply accept/reject, baseline v1, drift reply, auto-frozen baseline v2 and axe serious/critical check at the journey end.
4. `scope.spec.ts` — pottery studio shop reply, repeated 15 March launch date suppressed, baseline and project JSON export/re-import.

Rules-mode reference outputs captured from the running backend and store are recorded in [benchmark.md](benchmark.md); AI payloads, attempt policy and validation rules are recorded in [ai-disclosure.md](ai-disclosure.md).

## Known gaps and unverified items

- **No live AI provider calls verified.** Gemini and Groq behaviour (latency, real rate-limit headers, model availability, structured-output acceptance, prompt adherence, extraction quality) is unverified without credentials. Provider tests use mocked adapters; E2E and benchmark captures use rules mode.
- **No deployment verified.** No Vercel project, build, function duration or live URL has been exercised. Follow [deployment.md](deployment.md) manually and record real results.
- **No Lighthouse audit.** Only Playwright axe serious/critical checks on the homepage and end of the bakery journey were run. Manual screen-reader testing was not performed.
- **Original prompt and Issue IDs unavailable.** The earlier request text and literal Issue IDs are not present in this workspace. Regression coverage exists by feature/defect area, but it cannot honestly be mapped to literal Issue IDs or checked against original issue wording.
- **Pottery studio wording inferred.** The pottery studio sample text in the repository, including its 15 March and domain/hosting wording, was inferred because the original fixture wording was not supplied.
- **Rules mode is limited.** Pattern extraction can misclassify overlapping topics; it is labelled as limited extraction and sample results are not AI calls.
- **Rate limiting is in-memory.** On Vercel/serverless it is per instance and not a global protection; `trust proxy` is 1. The limiter is skipped only under `NODE_ENV=test`.
- **Browser-local data only.** No sync, accounts or sharing. Clearing site data removes projects unless exported.
- **Legacy migration has no live upgrade data.** It is covered by repository tests, not by real prior-browser storage outside fixtures.

## Next steps

1. Deploy both Vercel projects manually and record real URLs and health responses.
2. Run the private-window checklist in [deployment.md](deployment.md), including one real provider configuration if credentials are available, and record the observed labels/notices separately from rules mode.
3. If live provider credentials become available, capture response quality and failure behaviour without logging client text; do not extrapolate from mocked tests.
4. If the original prompt/Issue ID mapping is supplied later, build an explicit traceability table against the existing tests and disclose any unmapped IDs.
