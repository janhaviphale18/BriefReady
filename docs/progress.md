# BriefReady progress

## Current phase

Phase 8 complete. Round 3 is built, audited, remediated, documented, tested and ready to commit. Vercel deployment remains manual and unverified because no credentials were provided.

## Round 3 target

Scope Reality Engine: an evidence-backed project graph, a one-decision Parallel Build Simulator, and a post-baseline Scope Drift Radar, while the Round 2 brief workflow keeps working.

## Done

### Phase 0 - Analysis and decisions

- Read the repository, measured file sizes and confirmed the toolchain.
- Recorded the migration, storage, identity, evidence, file-size and deployment decisions.

### Phase 1 - Foundation

- Added ESLint flat configs for both apps and a repository comment gate (`scripts/check-comments.mjs`).
- Added root scripts: `lint`, `check:comments`, `fix:comments`, `test:contract`, `verify`.
- Pinned Node to 24.x in all three manifests.
- Added the domain layer in `frontend/lib/scope`:
  - Zod schemas and types for projects, messages, nodes, edges, baselines, changes, scenarios, plans and admissions.
  - Content-addressed IDs using FNV-1a 64.
  - Quote location with whitespace-normalised offsets, verified and unverified evidence.
  - Hedge, negation and bare-agreement guards.
  - Graph invariants and health counts, including dependency cycles, unsupported approvals, approved inferences and deliverable producers.
  - Pure graph mutations with approval history.
  - The 13-decision template library plus deterministic template graph expansion.
  - Project factory, project file export/import, and legacy Round 2 conversion.
- Added IndexedDB storage through Dexie (`projects`, `meta`) with a Zustand `StateStorage` adapter.
- Added a lazy, idempotent migration that copies the Round 2 workspace and library blobs into IndexedDB, converts saved briefs into projects, keeps statuses, recomputes evidence offsets and marks migrated quotes `unverified` with an approval record for every Confirmed decision.
- Wired the workspace and library stores to Dexie and recompute derived state after hydration.
- Changed `setRequest` so a changed request marks the workspace dirty instead of silently deleting the analysis; added a visible re-check warning.
- Stopped analysis from overwriting an open saved brief.
- Backend: the analyze response carries `saved: false` and an honest `sample` flag; health reports `extraction` and `capabilities`; Vercel environment no longer warns about a missing `.env`; function duration raised to 120 s; frontend fetch timeout raised to 110 s.
- Tests: graph invariants, template expansion, legacy conversion, export/import, storage migration, repository, quote property tests, contract fixtures.
- Verified: typecheck, lint, comment gate, tests, production build.

### Phase 2 - Scope DNA and stages

- Added the `/scope` route and shell with the seven-stage rail: Paste, Label, Graph, Simulate, Reply, Baseline, Drift.
- Paste stage checks a request through the existing `/api/analyze` route, keeps the local display name, and shows a "Sample request" label for the built-in sample.
- Extraction builds the project graph client-side from the response plus the template library: nodes, relations, verified or missing quotes and an audit entry.
- Label stage ranks decisions, records approval with the local display name and time, and writes node history.
- Graph stage draws the relation map, node inspector and health panel; every approval needs a verified quote or an explicit approval.
- Simulate, Reply, Baseline and Drift stages are in place: plan A/B diff, proposal decisions, baseline freeze, receipt, evidence re-check, history, project file transfer and drift diffs.
- Added a separate Round 3 store (`briefready-scope-v1`) with undo, project switching, import and export.
- Split the domain to respect the file cap: `constants.ts`, `schema.ts`, `graphHealth.ts`, `legacySchema.ts`, `flows.ts`, `storeTypes.ts`, `displayName.ts`.
- Verified: typecheck, lint, comment gate, tests and production build with `/scope` in the route list.

### Phase 3 - Simulator and reply

- Built `buildPlan`/`buildScenario` for one open decision with two parallel plans, each with deliverables, dependencies, technical decisions, questions, risks, constraints and acceptance tests.
- `applyVariant` replaces the decision node in place, records the chosen plan and proposes its deliverables without approving them.
- Added a diff summary in words. No hours, prices or dates are generated.
- Converted reply proposals into change records with target node IDs, impact summaries and pending verdicts.
- Accept, reject and defer are recorded with the display name and time. Accepting a change to an approved decision returns it to `stated`, warns on the card and needs approval again.
- Reading a reply is blocked while a proposal is pending.

### Phase 4 - Baseline, receipt and drift

- `freezeBaseline` snapshots messages, nodes and edges, increments the version, writes a parent version, approval record and audit entry.
- `diffSnapshots` reports status, wording, evidence, added, removed and relation changes.
- `driftSinceBaseline` always compares the live project with the latest baseline.
- Receipt Markdown is generated deterministically with agreed scope, open decisions, excluded scope, deliverables, acceptance tests, assumptions, evidence, approval and drift.
- The Receipt is a tab inside Baseline, alongside Evidence, History and Export.
- A frozen baseline stays reachable after later drift removes approvals.

### Phase 5 - Browser exercise and UX fixes

- Ran the rules-mode journey and a live Gemini journey in the browser.
- Fixed a template dependency cycle (`cancellation` now depends only on `payment`).
- Removed a duplicated period in the impact summary.
- Blocked approving a decision with no agreed answer, and blocked approving an unedited open decision.
- Replaced legacy status labels in reply cards with graph vocabulary (Stated, Open, Excluded).
- Fixed project-file downloads to use `application/json;charset=utf-8`.
- Raised low-contrast secondary text and locked rail text to `text-ink/70`.
- Fixed heading order with a hidden stage heading.
- Imported React Flow CSS where the canvas uses it.
- Made Undo always available and explain “There is no change to undo.” instead of silently disabling.
- Added a Round 3 section and `/scope` links to the landing page, and extracted it into `ScopeSection`.

### Phase 6 - Tests and accessibility

- Added Vitest coverage for build, simulate, changes, baseline, schema, guards, quote properties, storage, migration, export/import and the scope store.
- Added `frontend/tests/e2e/scope.spec.ts`: paste, label, approve a stated decision, graph, simulate, reply, accept, baseline, drift and an axe serious/critical check.
- Lighthouse: accessibility 1.0, best practices 1.0, SEO 1.0 with zero failures on `/`, `/workspace`, `/briefs` and every `/scope` stage.
- Fixed the remaining Round 2 contrast failures by raising small text to `text-ink/70`, large decorative numbers to `text-ink/50`, labels on ink to `text-white/70`, and changing button transitions from `transition` to `transition-colors` so frozen opacity animations cannot break contrast checks.

### Phase 7 - Documentation and final verification

- Rewrote `README.md` and `docs/architecture.md` for Round 3.
- Wrote `docs/benchmark.md` with exact rules-mode reference answers and the current 9-item drift list.
- Wrote `docs/deployment.md` with the manual two-project Vercel steps and a verification checklist.
- Rewrote `docs/submission.md` with features, real test totals, Lighthouse scores and unverified items.
- Full verification passed; see the record below.

### Phase 8 - Scope audit remediation

- Backend extraction now emits atomic facts as well as the legacy requirement summary: exact quotes and offsets, separate hosting and domain, contact and notifications, content admin versus updates and maintenance, date alternatives, page names and counts, and the offline-payment implication.
- Reply reading sends the full context (facts, messages, exclusions, deferred items) and returns `scopeChanges` plus `openItems` while preserving the legacy proposals.
- Only manual exclusions block a later reply. A client-stated exclusion can be reopened through a warned change, matching the required demo without weakening the manual-exclusion guard.
- Accepted changes choose the deliverable variant that matches the agreed outcome; excluded decisions create no deliverables.
- Frontend label stage separates template suggestions into the exact dismissible heading and records dismissals across navigation and reload.
- Receipt and exported Markdown share the same status sections: agreed, open, excluded, stated, client statements, approved and proposed deliverables, approved acceptance, inferred, template suggestions, evidence, approval history and drift.
- Graph stage adds search, status filters, a node list, focus and fit controls, readable labels and a minimap; health is split into structure and meaning.
- Rewrote the new `/scope` tests and added atomic-fact regressions. Fixed a reply payload that exceeded the legacy requirement limits.
- Full verification passed again, including both Playwright journeys.

### Phase 9 - Drift verdicts and judge-facing gaps

- Reply reconciliation now returns an explicit change kind: addition, removal, modification, contradiction or deferral, with the exact quote and offsets. Deferrals stay open instead of being settled.
- Drift proposals offer accept, reject, clarify, defer and edit. An edited acceptance records the changed value and marks the proposal edited.
- Accepting a change while watching drift freezes the next immutable baseline and keeps the earlier version.
- Each simulator plan states whether it came from AI or the template library. AI plans are labelled with the provider and model, and the simulator falls back to templates when a plan breaks a rule.
- Added `POST /api/simulate`. Gemini is primary and Groq the fallback. Each of the two plans has deliverables with a required `linksTo`, dependencies, new decisions, questions, risks and acceptance tests.
- Code rejects plans that name the same outcome, change dependencies or new decisions, add no unique deliverable, reintroduce an excluded feature, rename or reopen an agreed node, link a deliverable to an unknown item, link a shared deliverable differently, or include hours, prices or dates.
- A failed semantic check is retried once with the validation errors in the prompt. A second failure, or both providers failing, returns `source: "template"` with `plans: null`, so the simulator shows its labelled template plans instead of an error.
- A chosen AI plan replaces the decision detail, proposes its deliverables and acceptance tests tagged to that plan, records the scenario and writes an admission. It never approves anything, and re-simulating removes the earlier plan's nodes.
- Added a one-click judge-tour demo project, a redo stack beside undo, and an evidence mode that shows only nodes with a verified quote. Search and filter logic moved into a tested helper.

## Verification record

From real output on 16 December 2026:

- `npm run typecheck`: backend and frontend passing.
- `npm run lint`: backend and frontend passing.
- `npm run check:comments`: “No comments found in 171 source file(s).”
- Backend Vitest: 14 files, 100 tests passing.
- Frontend Vitest: 23 files, 147 tests passing.
- `npm run test:contract`: backend and frontend contract tests passing.
- `npm run build`: backend `tsc` and frontend `next build` passing, `/scope` present.
- Playwright: 3 tests passing in 22.4 s, including the axe serious/critical check and a direct drift paste.
- Lighthouse scores from 15 December 2026 (accessibility 1.0, best practices 1.0, SEO 1.0 on `/`, `/workspace`, `/briefs` and all seven `/scope` stages) were not re-run after the remediation.
- Live simulation calls to Gemini or Groq were not exercised in this environment. Plan mapping, provider failover, the validation-error retry and the template fallback are covered by mocked tests.

## Decisions

- Round 2 storage keys stay the same and the legacy blobs stay in local storage, so a migration failure never destroys data.
- A changed request is never destructive. Stale quotes are shown with a re-check warning.
- Migrated evidence is always `unverified`, even when the quote is found again. The warning stays until the user re-checks.
- Rules-mode sample results are labelled by the `sample` flag, not by a "saved" flag.
- `saved` is always false because the backend stores no project state.
- Round 3 lives on `/scope` with its own Zustand store so the Round 2 workspace keeps working unchanged.
- `templates.ts` may exceed the 250-line cap because it is static template data; every new Round 3 logic file stays under it.
- Extraction never self-approves: Round 2 `Confirmed` maps to `stated`, and only a user approval moves a node to `approved`.
- The rules-mode sample is a live rules computation, not a saved result: `sample: true`, `saved: false`.
- Approving a decision requires a recorded answer; an open decision also requires an edited history entry.
- A baseline can be viewed whenever a project exists; only freezing requires an approval.
- Reply cards use graph vocabulary, and a change to agreed scope must be re-approved.
- Project export uses a JSON MIME type; Markdown import is not accepted as a project file.
- Undo is always clickable and explains when there is nothing to undo.
- The landing page Round 3 section is a component so the page file does not grow further.
- Extraction keeps atomic facts as the source of truth while the legacy 12-row requirement summary is retained for Round 2 compatibility.
- Only manual exclusions are protected from later replies. Client exclusions may be reopened through an explicit, warned change.
- Template suggestions are never counted as client scope and can be dismissed per project.
- Accepted changes choose the template variant that matches the agreed outcome, so an online-payment decision does not create offline-payment deliverables.

## Known issues

- Vercel deployment is manual and unverified. No credentials were shared, so no URL is claimed.
- AI extraction accuracy is not measured on a held-back labelled set. No precision or recall number is claimed.
- Rules mode is keyword-based and can misfire (for example “launch moves to 15 March” also proposes an Updates change). It is labelled as limited extraction.
- Scope analysis covers website work only. Internal business systems are explicitly not modelled.
- Projects are local to one browser. There is no sync, account or team workspace.
- Groq fallback is covered by mocked provider and route tests, not a live key in this environment.
- Automated axe checks pass, but manual screen-reader testing was not performed.
- `frontend/next-env.d.ts` is regenerated by `next dev` with dev-only type paths; the committed version follows the installed Next.js output.

## Next

1. Follow `docs/deployment.md` to deploy both Vercel projects and record the real URLs.
2. Run the checklist in a private window against the deployed URLs.
3. Optionally score extraction on a small labelled set before making any accuracy claim.

