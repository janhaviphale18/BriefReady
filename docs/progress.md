# BriefReady progress

## Current phase

Phase 2 complete. Phase 3 (Simulator, reply, baseline and drift stages) next.

## Round 3 target

Scope Reality Engine: an evidence-backed project graph, a one-decision Parallel Build Simulator, and a post-baseline Scope Drift Radar, while the Round 2 brief workflow keeps working.

## Done

### Phase 0

- Read the whole repository, measured file sizes and confirmed the toolchain.
- Recorded the migration, storage, identity, evidence and deployment decisions.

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
- Backend: the analyze response now carries `saved: false` and an honest `sample` flag; sample notice reworded; health reports `extraction` and `capabilities`; Vercel environment no longer warns about a missing `.env`; function duration raised to 120 s; frontend fetch timeout raised to 110 s.
- Tests: graph invariants, template expansion, legacy conversion, export/import, storage migration, repository, quote property tests, contract fixtures.
- Verified: typecheck, lint, comment gate, frontend 83 tests, backend 63 tests, production build.

### Phase 2 - Scope DNA and stages

- Added the `/scope` route and shell with the seven-stage rail: Paste, Label, Graph, Simulate, Reply, Baseline, Drift.
- Paste stage checks a request through the existing `/api/analyze` route, keeps the local display name, and shows a "Sample request" label for the built-in sample.
- Extraction builds the project graph client-side from the response plus the template library: nodes, relations, verified or missing quotes and an audit entry.
- Label stage ranks decisions, records approval with the local display name and time, and writes node history.
- Graph stage draws the relation map, node inspector and health panel; every approval needs a verified quote or an explicit approval.
- Simulate, Reply, Baseline and Drift stages are in place: plan A/B diff, proposal decisions, baseline freeze, receipt, evidence re-check, history, project file transfer and drift diffs.
- Added a separate Round 3 store (`briefready-scope-v1`) with undo, project switching, import and export.
- Split the domain to respect the file cap: `constants.ts`, `schema.ts`, `graphHealth.ts`, `legacySchema.ts`, `flows.ts`, `storeTypes.ts`, `displayName.ts`.
- Tests: 115 frontend tests (graph, legacy, export/import, storage, property, contract, build, simulate, changes, baseline, store) and 63 backend tests.
- Verified: typecheck, lint, comment gate, tests and production build with `/scope` in the route list.

## Decisions

- Round 2 storage keys stay the same and the legacy blobs stay in local storage, so a migration failure never destroys data.
- A changed request is never destructive. Stale quotes are shown with a re-check warning.
- Migrated evidence is always `unverified`, even when the quote is found again. The warning stays until the user re-checks.
- Rules-mode sample results are labelled by the `sample` flag, not by a "saved" flag.
- `saved` is always false because the backend stores no project state.
- Round 3 lives on `/scope` with its own Zustand store so the Round 2 workspace keeps working unchanged.
- `templates.ts` may exceed the 250-line cap because it is static template data; every other scope file stays under it.
- Extraction never self-approves: Round 2 `Confirmed` maps to `stated`, and only a user approval moves a node to `approved`.

## Known issues

- Vercel deployment is manual and unverified. No credentials were shared.
- `/scope` has not yet been exercised in a real browser; Playwright and axe checks are still to come.
- Rules-mode extraction is limited by design and is labelled "Rules engine - limited extraction".
- The template graph expands only decisions that exist in the graph; variant choice is deterministic by tag.

## Next

1. Exercise `/scope` end-to-end in a browser and fix UX, error and accessibility gaps.
2. Add accessibility tests (axe) and browser coverage.
3. Write the deployment checklist and benchmark reference answers.
4. Run the final verification suite and write the final report.
