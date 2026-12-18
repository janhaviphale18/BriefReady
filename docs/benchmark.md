# Benchmark and reference captures

This repository separates three kinds of evidence:

1. **Contract fixtures** in `contract/`: exact rules-mode/template response shapes checked by tests.
2. **Rules-mode Playwright journey** in `frontend/tests/e2e/`: browser behaviour against local dev servers running with `LLM_MODE=rules`.
3. **Real-provider fixture evaluation** via `npm run eval:fixtures`: local-only calls to real Gemini/Groq routes using `evaluation/bakery.json` and `evaluation/pottery-studio.json`.

Mocked-provider route tests in `backend/tests/aiRoutes.test.ts`, `backend/tests/aiSimulateRoutes.test.ts` and others verify retry, schema, validation and failure handling only; they are never reported as real-provider results.

## Contract fixtures

| File | Contract checked |
|---|---|
| `contract/analyze.rules.json` | Rules-mode `/api/analyze` response shape and claim data |
| `contract/reply.rules.json` | Rules-mode `/api/reply` response shape and patch classification |
| `contract/verify.rules.json` | Rules-mode `/api/verify` unchecked response shape |
| `contract/simulate.template.json` | Template-mode `/api/simulate` response shape |
| `contract/health.rules.json` | `/api/health` configuration shape in rules mode |

Backend contract tests compare live local route responses against these fixtures; frontend contract tests parse the fixtures through the frontend Zod schemas. Run with:

```bash
npm run test:contract
```

## Fixture journeys

### Bakery

Source request:

> We need a new website for our bakery. People should be able to order cakes online for collection. We also want a gallery and a page about us. The site should launch in March.

Client reply used by the evaluation and E2E journey:

> We don't need the gallery. Please launch on 20 March. We will send the cake photos ourselves.

Expected real-provider behavior in `evaluation/bakery.json`:

- Analyze gives claims for `ordering` (stated, quote includes "order" and "cakes"), `pages` (stated, quote includes "gallery") and `launch` (stated, quote includes "March"), each with exact offsets.
- Verify checks all three categories and does not return `no` for them.
- Reply returns a removal for `pages` (after status excluded) and a refinement for `launch` (after status stated, 20 March), with exact reply quotes.
- Simulate returns AI plans (`source: "ai"`) for the ordering decision with no prices/durations and distinct plan titles.

Rules-mode observed UI behavior (Playwright): 3 claim cards (Ordering flow, Pages, Launch date), all stated because "a page about us" is not treated as hedging, Launch date normalised "March", 23 collapsed template suggestions. With no open claim in rules mode, Simulate is gated with "There is no open claim to compare." and the Bakery reply creates 3 pending proposals directly (Pages exclusion, Launch date refinement to 20 March, Content supplier statement).

### Pottery studio

Source request:

> We run a pottery studio and need a website. We want people to book classes online and see our workshop timetable. We will send photos of the studio and our class descriptions. We are not sure whether we want a shop yet. Launch is planned for 15 March. We already own the domain potterybarn.co.uk and will host it ourselves.

The wording in this repository is inferred; the original fixture wording was not available for comparison.

Client reply used by the evaluation and E2E journey:

> We don't need the shop. Classes should let people book a place and pay online. Launch on 15 March. We already own the domain potterybarn.co.uk.

Expected real-provider behavior in `evaluation/pottery-studio.json`:

- Analyze gives claims for `booking` (stated, quote includes "book" and "classes"), `content` (stated, quote includes "photos"), `launch` (stated, quote includes "15" and "March"), `hosting` (stated, quote includes "domain" and "potterybarn") and `shop` (open, quote includes "shop").
- Verify checks all five categories and does not return `no` for them.
- Reply returns a removal for `shop` (after status excluded) and a modification for `booking` (after status stated), with no duplicate target proposals.
- Simulate returns AI plans (`source: "ai"`) for the shop decision with no prices/durations and distinct plan titles.

Rules-mode observed UI behavior (Playwright): 6 claim cards with a duplicate Hosting and domain pair, all 6 quotes found and 6 support labels "Not checked" (rules mode has no AI verifier), 22 collapsed template suggestions. Simulate shows labelled template plans for the open Online shop claim; proposing plan A creates one pending proposal and leaves the graph unchanged. Reading the Pottery reply while that plan is pending is blocked with "Decide the pending changes first."; rejecting the plan clears pending changes, and reading the reply creates 2 pending proposals (Online shop exclusion and Booking flow modification requiring explicit "Accept and re-approve" because Booking flow was already confirmed). Repeating the identical reply shows the duplicate-message notice and creates no proposals.

## Latest real-provider evaluation

Command: `npm run eval:fixtures` (local only, not CI, uses backend credentials; no keys or full fixture text printed).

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

The evaluation validates claims, quote offsets, exact reply quote spans, required patch categories/kinds, target deduplication, simulated source (`ai`), non-empty deliverables and absence of prices/durations. Earlier runs in the same session returned FAIL rows for a Gemini 503 on a simulate call and for a Groq verifier verdict / missed reply change. Those are recorded as real provider/model failures, which shows why the runner prints the provider and model on every row.

## Automated test record

Latest local verification:

- `npm run verify`: typecheck, lint, comment gate (150 files, no comments), backend 9 test files / 63 tests, frontend 14 test files / 110 tests, backend build and frontend production build passed.
- `npm run test:contract`: backend 1 file / 2 tests, frontend 1 file / 5 tests passed.
- `npm --prefix frontend run test:e2e`: 7 Playwright tests passed in rules mode, covering homepage/redirects, projects CRUD, keyboard-only flow, full Bakery and Pottery journeys, and emulated dark/light contrast plus axe serious/critical checks on every stage.

These automated results are local evidence only. They do not verify a Vercel deployment, Lighthouse performance/accessibility scores above what axe checks, or real-provider behaviour on every future run.
