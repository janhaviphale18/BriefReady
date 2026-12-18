# Progress and verification record

## Current state

Branch: `product-unification`. Local repository only; no live URL or Vercel deployment is claimed.

The root-cause remediation is implemented locally across backend, frontend, contracts, tests, evaluation fixtures and docs. Commits are made locally in logical batches; nothing has been pushed.

## Root-cause outcomes

| Item | Outcome | Main evidence |
|---|---|---|
| RC1 | AI mode model is sole extractor; rules extractor removed from AI analysis/reply branches; rules only in `LLM_MODE=rules` or explicitly labelled template/fallback; architecture test prevents rules imports in AI branches; limits documented. | `backend/src/routes/analyze.ts`, `reply.ts`, `backend/tests/architecture.test.ts`, `docs/ai-disclosure.md` |
| RC2 | Open claim schema with human titles, exact quotes/offsets, statuses, scopes, values and optional hints; unknown categories own nodes; raw-key/camelCase titles rejected; decision library suggestions are suggestion-only; exclusions/deferrals only cover named items; no `"pages"` default fallbacks. | `backend/src/types.ts`, `validators/claims.ts`, `frontend/lib/scope/schema.ts`, `suggestions.ts`, `counts.ts` |
| RC3 | Separate evidence levels: "Quote found", "Supports the claim (AI-checked)", "Confirmed by you", "Not checked"; one batched verifier call returns support/uncovered/reason; partly/no claims cannot be approved without explicit edit; guards retained and false "about us" hedge fixed. | `backend/src/routes/verify.ts`, `validators/claims.ts`, `frontend/lib/scope/evidence.ts`, `flows.ts`, guard tests |
| RC4 | Reply model receives node IDs and returns patches against existing IDs or `new`; server derives before values, validates reply quotes, dedupes targets and classifies patches in one shared classifier with nine kinds; reconfirmations/no-ops create no proposal; approved targets require explicit re-approve with history; repeated/rejected messages handled. | `backend/src/domain/replyMatch.ts`, `replyClassify.ts`, `routes/reply.ts`, `frontend/lib/scope/changes.ts`, `flows.ts` |
| RC5 | Simulation scenarios are stored hypotheses; choosing a plan creates a pending proposal and changes nothing before approval; template fallback labelled; excluded/decided items not simulatable; choosing a newer plan supersedes older pending hypotheses for that decision. | `frontend/lib/scope/scenarios.ts`, `planChoice.ts`, `SimulateStage.tsx`, `backend/src/routes/simulate.ts`, `validators/simulate.ts` |
| RC6 | Single `counts.ts` defines all sets/counts used by header, panels, receipt, export and tests; every count has tooltip/stage link; template suggestions counted separately and collapsed. | `frontend/lib/scope/counts.ts`, `CountChips.tsx`, `HealthPanel.tsx`, `receipt.ts` |
| RC7 | Dedicated `DriftStage` with own input/copy, stored client messages with dates/sources, pending risk preview, graph-traversal impact ripple, drift summary, version timeline/comparison, scope-creep summary, client-ready change request and change-order export. | `frontend/components/scope/DriftStage.tsx`, `DriftPanels.tsx`, `lib/scope/impact.ts`, `changeOrder.ts`, `baseline.ts` |
| RC8 | Approval never silently downgraded; reconfirmations never touch approval; modifying an approved item requires explicit "Accept and re-approve" and keeps prior history; baseline readiness preconditions/warnings; receipts use only client-backed/approved nodes with readable titles, local times and quotes, no IDs/engine/offsets; UTC storage with single local-time formatter. | `frontend/lib/scope/changes.ts`, `baseline.ts`, `receipt.ts`, `format.ts`, `BaselineLeft.tsx`, `BaselineStage.tsx` |
| RC9 | Canvas forces light colour mode with explicit solid backgrounds and text on node variants, controls, minimap, edges and legend; dagre layered layout with fit on load/filter/focus; dark/light emulated scheme Playwright contrast + axe tests. | `frontend/components/scope/GraphCanvas.tsx`, `globals.css`, `graphTheme.ts`, `tests/e2e/contrast.spec.ts` |
| RC10 | Fixture-specific regexes removed from production logic; golden evaluation fixtures moved to `evaluation/` and consumed by the local evaluation runner. | `evaluation/`, `scripts/eval-checks.mjs`, `scripts/eval-fixtures.mjs` |
| RC11 | Legacy `/scope` and `/briefs` redirects preserved; deleted test coverage replaced (including store persistence/migration tests); README and docs rewritten to current state without outdated phase wording. | `frontend/next.config.ts`, `frontend/tests/scope.store.test.ts`, `README.md`, `docs/` |

Property coverage includes: no confirmed/approved state without evidence or explicit approval; reconfirmation never changes status; excluding an item never alters its category or unrelated items; baselines are immutable snapshots; plan hypotheses never mutate nodes before approval.

## Automated verification record

Latest local run from this checkout:

| Command | Result |
|---|---|
| `npm run typecheck` | Backend and frontend strict TypeScript passed. |
| `npm run lint` | Backend and frontend ESLint passed with no errors or warnings. |
| `npm run check:comments` | No comments found in 150 scanned source files. |
| `npm test` | Backend 9 files / 63 tests passed; frontend 14 files / 110 tests passed. |
| `npm run test:contract` | Backend 1 file / 2 tests passed; frontend 1 file / 5 tests passed. |
| `npm run build` | Backend `tsc` build and frontend Next.js production build passed. |
| `npm --prefix frontend run test:e2e` | 7 Playwright tests passed: homepage/redirects, projects CRUD, keyboard-only flow, full Bakery journey, full Pottery journey, dark-scheme contrast/axe, light-scheme contrast/axe. |
| `npm run verify` | Passed (typecheck, lint, comment gate, unit/route tests, both builds). |

Playwright E2E runs local dev servers in `LLM_MODE=rules`. It verifies rules-mode UI/journeys, contrast and accessibility, not real-provider output.

## Real-provider fixture evaluation

Command: `npm run eval:fixtures` (local only; refuses to run when `CI` is set; uses backend credentials; does not log keys or full fixture text).

Latest run from this checkout:

| Fixture | Stage | Provider / model | Result | Detail |
|---|---|---|---|---|
| Bakery | analyze | gemini / gemini-3.5-flash-lite | PASS | 3 claims checked |
| Bakery | verify | gemini / gemini-3.5-flash-lite | PASS | 3 quotes checked |
| Bakery | reply | groq / openai/gpt-oss-20b | PASS | 3 proposals checked |
| Bakery | simulate | groq / openai/gpt-oss-20b | PASS | ai plans checked |
| Pottery studio | analyze | gemini / gemini-3.5-flash-lite | PASS | 5 claims checked |
| Pottery studio | verify | gemini / gemini-3.5-flash-lite | PASS | 5 quotes checked |
| Pottery studio | reply | gemini / gemini-3.5-flash-lite | PASS | 2 proposals checked |
| Pottery studio | simulate | groq / openai/gpt-oss-20b | PASS | ai plans checked |

Earlier runs in this session returned real-provider FAIL rows: one Gemini 503 high-demand response produced template plans during simulate, one Groq verifier returned `no` for the undecided shop claim, and one reply read omitted a second change. The runner printed the provider/model and exact failure for each row. These are real provider/model variability, not mocked results; rules/mocked tests are kept separate.

During remediation a real Bakery analyze run also exposed a code guard bug: "about us" in a page quote matched the hedge word "about", downgrading a stated page claim to open. The guard now treats "about" as hedging only for quantities ("about 5 pages") and is covered by a unit test.

## Known limits and unverified items

- No live Vercel deployment, live URL, custom domain or production environment-variable setup has been verified from this workspace.
- No Lighthouse audit has been run.
- Real-provider evaluation is local and variable; latest pass does not guarantee identical output on a later call.
- Rules mode is limited sentence-level keyword extraction and is labelled as such, not AI parity.
- The original tracker Issue IDs and `MASTER_FIX_PROMPT.md` referenced by earlier requests are unavailable here; traceability uses RC1-RC11 and repository evidence.
- Pottery studio fixture wording is repository-inferred because the original wording was unavailable.
- Browser storage is local to a browser profile; clearing site data or switching browsers loses projects unless exported.
