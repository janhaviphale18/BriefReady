# Submission summary

## Product

BriefReady turns an unclear client request into a controlled website scope project. It is built for freelance website work and runs as a browser workspace with a small stateless backend.

Core flow (seven stages in one workspace):

1. **Paste** the client request or choose a sample.
2. **Label** extracted claims: exact quotes, separate evidence levels ("Quote found", "Supports the claim", "Confirmed by you", "Not checked"), human titles, open categories, explicit approval, exclusions, deferrals and protected manual exclusions. Template suggestions stay separate and collapsed.
3. **Graph** the claims and relations on a forced-light layered canvas with search, filters, evidence mode, health panel, inspector and quote re-check.
4. **Simulate** two hypotheses for one open decision; choosing a plan creates only a pending proposal and never mutates nodes before approval.
5. **Reply** to the client by reconciling their message through one shared server classifier; actionable changes become proposals with real before/after values and quotes, reconfirmations create nothing, approved items require explicit re-approval, repeats are ignored.
6. **Baseline** explicitly confirm and freeze immutable snapshots with readiness warnings, a readable receipt, evidence ledger, history and JSON export/import.
7. **Drift** track post-baseline changes in a dedicated stage with stored client messages, impact ripple, version timeline, scope-creep summary, client-ready change request and change-order export.

## Design principles

- **AI proposes, code checks, the person decides.** Nothing becomes approved scope automatically and no baseline freezes automatically.
- **Evidence is layered and honest.** A quote existing in the source is separate from AI support and separate from user approval.
- **Secrets stay backend-only.** Gemini/Groq keys live in backend environment variables; the frontend calls `/api/*` through a rewrite.
- **No hidden fallback claims.** Rules mode and template simulation are clearly labelled; real-provider evaluation is local-only and reports provider/model per row.
- **Browser-local persistence.** IndexedDB `briefready` stores projects; Zustand persistence and legacy migration keys are preserved.
- **Strict engineering gates.** TypeScript strict, no `any`, no code comments, repository comment check, ESLint, Zod schemas, contract fixtures, property tests, Playwright journeys, axe checks and contrast tests.

## Verification summary

Latest local checks from this checkout:

- `npm run verify`: passed (typecheck, lint, comment gate over 150 source files, backend 9 files / 63 tests, frontend 14 files / 110 tests, both builds).
- `npm run test:contract`: passed (backend 2 tests, frontend 5 tests).
- `npm --prefix frontend run test:e2e`: 7 Playwright tests passed (homepage/redirects, projects CRUD, keyboard-only flow, full Bakery and Pottery journeys, dark/light emulated colour-scheme contrast and axe checks on every stage).
- `npm run eval:fixtures`: latest local real-provider run passed 8/8 rows (Gemini `gemini-3.5-flash-lite` and Groq `openai/gpt-oss-20b`); earlier runs surfaced real provider variability as FAIL rows. Full table is in [progress.md](progress.md) and [benchmark.md](benchmark.md).

## Unverified items

- No Vercel deployment, live URL or production provider call through Vercel has been executed from this workspace. Manual deployment steps are in [deployment.md](deployment.md).
- No Lighthouse audit has been run.
- Real-provider evaluation is local and model outputs can vary between runs.
- Original tracker Issue IDs and `MASTER_FIX_PROMPT.md` referenced by earlier requests are not available in this workspace; remediation traceability is by RC1-RC11 in [progress.md](progress.md).
- Pottery studio fixture wording is repository-inferred.

## Documentation

- [../README.md](../README.md)
- [architecture.md](architecture.md)
- [benchmark.md](benchmark.md)
- [ai-disclosure.md](ai-disclosure.md)
- [deployment.md](deployment.md)
- [progress.md](progress.md)
