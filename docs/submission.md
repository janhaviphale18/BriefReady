# BriefReady submission

## Snapshot

BriefReady is a scope-receipt tool for freelance web work. A client's message becomes labelled decisions, an evidence-backed project graph, two parallel builds for one open decision, and a receipt that separates agreed scope from open decisions. After the receipt is frozen, later client replies are checked against it and reported as drift.

- Frontend: Next.js 16, React 19, TypeScript, Tailwind CSS 4, React Flow, Radix UI, Motion, Zustand.
- Backend: Express 5, Zod, `@google/genai`, helmet, rate limiting.
- Storage: IndexedDB through Dexie. No account and no database server.
- Language: English only.
- Surfaces: `/workspace` is the Round 2 brief workflow. `/scope` is the Round 3 Scope Reality Engine. The Round 2 workflow still works.

## The problem

A request is not a brief. “We need a booking page” can mean an enquiry form or a live availability engine. “Soon” is not a date. “Modern” is not a visual direction. The expensive mistakes happen after the build has already chosen an interpretation, and they are hardest to prove once the receipt is signed.

BriefReady makes the interpretation visible while it is still free to change, then keeps the agreed version under watch after it is frozen.

## Round 3: Scope Reality Engine

Seven stages on `/scope`:

| Stage | What it does |
|---|---|
| Paste | Paste the request or a long email thread. Optional local display name, default “This browser”. Three built-in samples. |
| Label | Every decision shows status, origin, evidence and quote. Approve, exclude or edit. An open decision cannot be approved until its wording is replaced with the agreed answer. |
| Graph | React Flow map of decisions, deliverables, acceptance tests, assumptions and questions. Node inspector, graph health, dependency cycles and unsupported-approval checks. |
| Simulate | Pick one open decision and compare Plan A and Plan B. Gemini proposes two plans with deliverables, dependencies, new decisions, questions, risks and acceptance tests; Groq is the fallback. Code validates that the plans differ in one decision, keep agreed and excluded scope intact, link every deliverable, keep shared deliverables identical and never include hours, prices or dates. A failed answer falls back to the labelled template plans. Counts and the diff are computed by code. |
| Reply | Paste the client reply. Each proposal quotes the reply and waits for accept, reject, clarify, defer or edit. A change to already-agreed scope warns that the decision must be approved again. |
| Baseline | Freeze a version with a note, the local name and the time. Tabs: Receipt, Evidence, History, Export. A frozen baseline is never edited; later work makes a new version. |
| Drift | Compare the live graph with the latest baseline. Status, wording, evidence, added, removed and relation changes are listed with counts. Each client change is classified as an addition, removal, modification, contradiction or deferral with its exact quote, and each can be accepted, rejected, clarified, deferred or edited. Accepting after a freeze creates the next version and keeps the old one. |

The Scope DNA is a project graph with messages, nodes, edges, baselines, change proposals, scenarios and an admission ledger. Each node carries a status, an origin, optional evidence with offsets and a bounded history. IDs are content-addressed with FNV-1a 64.

### Status model

| Round 2 | Round 3 | Meaning |
|---|---|---|
| Confirmed | `stated` | The client said it and the quote is verified. A person must still approve it. |
| Unclear | `open` | Mentioned, but open to more than one meaning. |
| Missing | `open` | Not mentioned, but needed to define the work. |
| Excluded | `excluded` | The client explicitly ruled it out. |

Approved, proposed, deferred and conflicted are extra graph states. Every approval records the local display name, a timestamp and a node history entry.

## The required demo

Request:

> I want a modern website for my restaurant. Customers should be able to book tables soon. We will provide the menu.

Reply:

> Customers must choose a time slot. We don't need online payment. Launch by 20 January. The design might be simple.

Accept booking, payment and launch, reject style, approve booking and launch, and freeze baseline v1. Then paste:

> We now want online payment too. Launch stays on 20 January.

Accept only the online payment proposal and open Drift. The panel reports 9 changes against baseline v1: status and wording for Online payment, three added payment nodes and four new relations.

Exact rules-mode values, quotes, proposal order and the full drift list are in [benchmark.md](benchmark.md).

## What is built

- Two working surfaces, `/workspace` and `/scope`, with shared decision catalogue, API client and IndexedDB storage.
- Atomic extraction: every fact is one decision with its own key, value, status, quote and offsets. Hosting and domain, contact and notifications, and content admin and updates stay separate instead of being merged into one row.
- Full-context reply reconciliation: the request, current facts, exclusions, deferred items and earlier messages are sent with the reply. Changes keep the before quote, mark conflicts and never silently overwrite agreed or excluded scope.
- A manual-exclusion guard: excluding a decision yourself survives later replies and simulator runs. A client exclusion can still be reopened through an explicit, warned change.
- Dismissible template suggestions under the exact heading "Suggested questions — not yet requested by client"; they are never counted as client scope.
- An evidence-backed graph built in the browser from the API response plus the static decision library, with search, status filters, evidence mode, a node list, focus/fit controls, and undo and redo.
- A one-decision Parallel Build Simulator that asks Gemini, with Groq fallback, for two plans with deliverables, dependencies, new decisions, questions, risks and acceptance tests. Code rejects plans that reopen agreed or excluded scope, miss a link, disagree on a shared deliverable, differ outside one decision, or include hours, prices or dates. One retry carries the validation error back to the provider; otherwise the labelled template plans are shown. Counts and the diff are computed in code.
- Immutable baselines with a parent version, approval record, changelog and audit entry.
- A receipt generated deterministically from the live graph plus the latest baseline.
- A Scope Drift Radar that always compares against the latest baseline, never a client clock, classifies every change and offers accept, reject, clarify, defer and edit. Accepting after a freeze writes the next immutable version.
- A one-click judge-tour demo project so the full journey can be reviewed without pasting text.
- Round 2 migration: saved briefs become projects, statuses are kept, offsets are recomputed and migrated quotes stay visibly `unverified` until re-checked.
- Honest labels at every layer: AI provider, rules engine, sample request, template-derived nodes and unverified evidence.
- A notice when a request is outside website scope (for example an internal payroll system) stating that internal business systems are not modelled.
- Responsive layouts, reduced-motion support, visible focus states, text plus icon status labels, loading skeletons and empty/error states.
- Accessibility: Lighthouse accessibility 1.0 on `/`, `/workspace`, `/briefs` and every `/scope` stage.

## Guard rails enforced in code

- The response must match the Zod schema.
- A quote must appear in the source text, or the item stays open.
- Hedged statements stay open. Negated statements never become positive requirements.
- A fact that is missing stays out of the normal simulator selector and appears only as a suggestion.
- A manual exclusion is never reopened by a later reply; the reply is reported as an exclusion conflict instead.
- A client-stated exclusion can be reopened only through an explicit change with a conflict warning.
- A bare “yes” or “sounds good” creates no proposal and explains what to ask for instead.
- An open decision cannot be approved until its wording is edited.
- Approval must go through the approval path; a plain status setter rejects `approved`.
- Dependency cycles, missing endpoints, excluded producers, unsupported approvals and approved inferences are reported by graph health.
- A reply cannot be read while another change is still pending.
- An AI plan must differ in exactly one decision, keep agreed and excluded scope intact, link every deliverable, keep shared deliverables identical and avoid hours, prices and dates. A failure is retried once, then replaced by the labelled template plans.
- A project import is schema-validated before it can replace the open project.
- A save failure is shown, never silent.

## Failure handling

- Each provider attempt has a 25-second local timeout; the Vercel recipe uses 15 seconds.
- At most three model calls. Temporary responses, timeouts and network failures retry with bounded backoff and `Retry-After` support. Permanent failures move to the next provider.
- Invalid JSON or a Zod failure is a failed attempt, never a success.
- A failed analysis keeps the request text. A failed reply keeps the reply text.
- If both providers fail, analysis and reply return `AI_UNAVAILABLE` and do not substitute a sample or a rules result.
- Simulation does not block the journey. If both providers fail or the second answer still breaks a scope rule, `/api/simulate` returns `source: "template"` with the template plans instead of a 503.
- Rules mode is a deterministic fallback and is always labelled “Rules engine · limited extraction” or “Sample request · rules engine”.
- The frontend API client has a 110-second overall timeout, inside the 120-second Vercel function limit.

## Verification

Run from the repository root:

```bash
npm run typecheck
npm run lint
npm run check:comments
npm test
npm run build
CI=1 npm --prefix frontend run test:e2e
```

At the time of writing, from real output on 16 December 2026:

- Backend Vitest: 14 files, 100 tests passing.
- Frontend Vitest: 23 files, 147 tests passing.
- Playwright: 3 journeys passing in 22.4 s (`demo.spec.ts`, `scope.spec.ts`), including the axe serious/critical check and a direct drift paste.
- Typecheck: backend and frontend passing.
- ESLint: backend and frontend passing.
- Comment gate: “No comments found in 171 source file(s).”
- Production build: backend `tsc` and frontend `next build` passing, with `/scope` in the route list.
- Lighthouse scores of accessibility 1.0, best practices 1.0 and SEO 1.0 were recorded on 15 December 2026 on `/`, `/workspace`, `/briefs` and every `/scope` stage. They were not re-run after the Round 3 remediation; the Playwright axe serious/critical check does pass on the changed scope journey.

The Playwright Round 3 journey covers paste, label, approve a stated decision, undo and redo, graph search, evidence mode, simulate, read the demo reply, accept one change, reject the rest, freeze a baseline, open drift, paste a new client message directly in drift, check the exact quote and impact chip, and run an axe serious/critical check. A second scope test covers the judge-tour demo project. The Round 2 journey covers the restaurant sample through the saved brief.

Live Gemini calls were exercised in a browser against the configured model for request analysis. Live simulation calls were not exercised. A rules-mode backend was used for the deterministic benchmark answers and the Playwright journeys. Contract and provider tests use mocks; they do not prove a live external call.

## Not verified

- **No deployment was performed.** No Vercel credentials were available. No live URL is claimed. The exact manual steps are in [deployment.md](deployment.md).
- AI extraction accuracy has not been measured on a held-back labelled set. No precision or recall number is claimed. Rules-mode outputs are a reproducibility check, not an accuracy claim.
- Live Groq fallback was not exercised with a real key in this build environment; it is covered by mocked provider and route tests.
- Live `/api/simulate` calls to Gemini or Groq were not exercised. Plan mapping, provider failover, the validation-error retry and template fallback are covered by mocked backend and frontend tests.
- Vercel function duration and timeout behaviour were not measured on Vercel.
- Real client data was not used. Samples and the restaurant request are fictional.
- Screen-reader testing beyond axe automated checks was not performed.

## Deliberately not built

- No accounts, database server, payments, chat/email integrations or team workspaces.
- No public share link.
- No currency, price or date estimate. Nothing is prefilled with an amount or currency.
- No claim that rules mode matches AI extraction.
- No claim that a frozen baseline is legally binding or that drift is a client approval.

## Documentation

| Document | Contents |
|---|---|
| [README](../README.md) | Overview, setup, scripts, API and limits |
| [architecture.md](architecture.md) | Data model, storage, migration, flows, invariants and failure strategy |
| [benchmark.md](benchmark.md) | Exact rules-mode reference answers and the drift check |
| [deployment.md](deployment.md) | Manual two-project Vercel steps and verification checklist |
| [progress.md](progress.md) | Phase tracking, decisions and known issues |
| [ai-disclosure.md](ai-disclosure.md) | How AI tools were used |

