# BriefReady progress

## Current phase

Phase 1 complete. Phase 2 (Scope DNA extraction) next.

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

## Decisions

- Round 2 storage keys stay the same and the legacy blobs stay in local storage, so a migration failure never destroys data.
- A changed request is never destructive. Stale quotes are shown with a re-check warning.
- Migrated evidence is always `unverified`, even when the quote is found again. The warning stays until the user re-checks.
- Rules-mode sample results are labelled by the `sample` flag, not by a "saved" flag.
- `saved` is always false because the backend stores no project state.

## Known issues

- Vercel deployment is manual and unverified. No credentials were shared.
- The Round 3 stages (Graph, Simulate, Baseline, Drift) are not built yet.
- The template graph currently expands only decisions that exist in the graph; variant choice is deterministic by tag.

## Next

1. Add the `/api/scope` extraction route with a large input budget and a rules-mode limited extraction label.
2. Build the Paste, Label and Graph stages on top of the Scope DNA model.
3. Add the simulator, reply, baseline and drift stages.
4. Add Playwright coverage, axe checks, performance and accessibility polish.
5. Write the deployment checklist and benchmark reference answers in the final report.
