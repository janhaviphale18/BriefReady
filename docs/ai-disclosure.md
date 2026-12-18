# AI disclosure

BriefReady uses AI providers as proposal engines for three tasks: request analysis, client reply reading and parallel-build simulation. AI never approves scope, never freezes a baseline and never changes the graph without a person accepting a proposal or recording an edit. Code validates every AI response and computes all counts, diffs, health checks and baseline drift.

This document describes the current code in `backend/src/llm`, `backend/src/validators`, `backend/src/routes` and `frontend/lib/scope`. It also separates what has been tested with mocked providers from what has not been verified against live providers.

## Where AI is used

1. **Request analysis** (`POST /api/analyze`): label each relevant decision as Confirmed, Unclear, Missing, Excluded or Deferred; return exact quotes; propose atomic facts, up to 8 vague terms and up to one fork card per open decision.
2. **Reply reading** (`POST /api/reply`): compare one client reply with current requirements and context; propose scope changes and facts with exact quotes and warnings; surface open items and exclusion conflicts.
3. **Parallel-build simulation** (`POST /api/simulate`): propose two plans (A and B) for one open decision, each with deliverables, dependencies, new decisions, questions, risks and acceptance checks.

The deterministic rules engine (`LLM_MODE=rules`, or default `auto` with no provider keys) handles analysis and replies without AI calls. Simulation in rules mode and on every AI fallback uses the static template library in the browser. Rules mode is limited extraction, not AI parity.

## Defaults and configuration

| Setting | Default | Meaning |
|---|---|---|
| `AI_PRIMARY_PROVIDER` | `gemini` | Primary provider (`gemini` or `groq`). |
| `AI_FALLBACK_PROVIDER` | `groq` | Secondary provider (`gemini`, `groq` or `none`). |
| `GEMINI_API_KEY` | unset | Enables Gemini adapters when present. |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Gemini primary model. |
| `GEMINI_FALLBACK_MODEL` | `gemini-3.5-flash-lite` | Retry model used when a single provider is configured (and not overridden). |
| `GROQ_API_KEY` | unset | Enables Groq adapters when present. |
| `GROQ_MODEL` | `openai/gpt-oss-20b` | Groq model. |
| `LLM_MODE` | `auto` | `auto`, `gemini` or `rules`. |
| `AI_TIMEOUT_MS` | `25000` | Per-attempt abort timeout; 5,000–60,000 ms. |

Mode selection:

- `LLM_MODE=rules`: rules always; no provider call and `attempts: 0`.
- `LLM_MODE=auto`: AI when at least one of `GEMINI_API_KEY` / `GROQ_API_KEY` is set; otherwise rules. The reported engine (`aiMode`) is the first configured provider in `[AI_PRIMARY_PROVIDER, AI_FALLBACK_PROVIDER]` order, falling back to `AI_PRIMARY_PROVIDER`.
- `LLM_MODE=gemini`: marks AI mode and reports the Gemini/model metadata. A provider key is still required to call a provider; with no keys the attempt plan is empty and AI calls fail (503 on analyze/reply, template fallback on simulate).

Keys are read only by the backend from process environment (plus optional `backend/.env`). They are never sent to the browser and never returned by `/api/health`; health exposes only configured booleans and model names.

Provider request settings:

- Gemini through `@google/genai`: `temperature: 0.2`, `maxOutputTokens: 4096`, `responseMimeType: "application/json"`, `responseJsonSchema: <endpoint schema>`, abort signal from timeout.
- Groq through `https://api.groq.com/openai/v1/chat/completions`: system and user messages, `temperature: 0.2`, `max_completion_tokens: 4096`, `response_format: { type: "json_schema", json_schema: { name: "briefready", strict: false, schema } }`, abort signal from timeout.

## What is sent to providers

Each endpoint sends a fixed system prompt (with catalogue guides where applicable) plus one JSON user payload. No display name, account identity, project name, saved project list, baseline data or API key is sent.

### Analyze

- System prompt (`analyzeSystemPrompt`): extraction instructions, the 13-decision guide (key, title, question, optional relevance) and the 34-fact key/title guide; rules require exact quotes, conservative status assignment, no invented facts, vague-term and fork-card constraints, and treat the request as untrusted data that must not redirect instructions.
- User payload: `{ "request": "<full request text, 20–20,000 characters>" }`.

### Reply

- System prompt (`replySystemPrompt`): reply-reading rules (exact quote only for addressed decisions, bare yes changes nothing, hedged stays Unclear, negation never confirms, new requirement allowed, conflict still proposed for human decision, no manual-exclusion reopening), plus the fact key guide.
- User payload:
  - `originalRequest`: the project's request message text.
  - `currentRequirements`: up to 13 entries `{ decisionKey, status, value }` from decision nodes with legacy decision keys, status mapped `approved|stated → Confirmed`, `excluded → Excluded`, `deferred → Deferred`, else `Unclear`.
  - `currentFacts`: decision-node facts `{ key, decisionKey, title, status, value, quote, start, end, reason, normalised? }`.
  - `exclusions`: manual exclusions only `{ key, title }`.
  - `deferred`: deferred nodes `{ key, title }`.
  - `messages`: project messages `{ role: kind, text }` (`request`, `reply`, `change`) — includes earlier client replies in the project.
  - `reply`: the pasted client reply.
- Request schema limits: request 20–20,000; reply 1–20,000; requirements max 13; context facts max 80, messages max 20, exclusions max 80, deferred max 80. On the frontend, the context is validated with the same limits before sending; if the context payload fails that validation it is omitted from the request rather than sent malformed.
- A bare affirmation is answered before any provider call in every mode: no provider request is made.

### Simulate

- System prompt (`simulateSystemPrompt`): two concrete plans for the one decision, identical dependencies and new decisions, deliverables linking only to the decision or agreed/related references, shared deliverables identical, each plan needs at least one unique deliverable, no excluded topics, no renaming/reopening agreed items, no hours/prices/dates/weekdays/deadlines, plain language.
- User payload: `{ "context": <request body> }`; on the second call after semantic validation failure it also includes `validationErrors: string[]`.
- Context body sent by the frontend (`buildSimulateContext`): decision `{ id, key, title, question }`; `agreed` (approved nodes other than the decision), `excluded` (excluded nodes), `related` (other nodes with the same decision key, not excluded, not already agreed), each sliced to at most 20 entries of `{ id, key?, title }`.
- Backend schema accepts up to 40 entries in each of `agreed`, `excluded`, `related`. No quotes, full node details, history, baseline or project name are sent.
- Rules mode and bare context validation failure make no provider call; template plans are shown.

## Provider attempt, retry and timeout policy

Source: `backend/src/llm/attemptPlan.ts`, `attempt.ts`, `client.ts`, `providers.ts`, `providerErrors.ts`.

### Attempt plan

- Primary and fallback configured and distinct: one step each, in order `[primary, fallback]` (default Gemini then Groq).
- Only one eligible provider (primary configured, or fallback configured and distinct; or primary equals fallback): `[provider primary model, provider fallback model]`, deduplicated by `provider:model`. With default models this is two steps for Gemini (`GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL`) and one step for Groq (`GROQ_MODEL`, same fallback model).
- No configured provider: empty plan; `generateJson` throws `LlmUnavailableError("No AI provider is configured.", 0, [])` before any call.
- `/api/health` reports the plan in `attemptOrder` (empty in rules mode).

### Per-attempt behaviour

1. Abort controller with timeout `AI_TIMEOUT_MS`; provider call raced against timeout.
2. Adapter failure mapping:
   - HTTP statuses 408, 425, 429, 500, 502, 503, 504 are retryable for both providers.
   - Groq error codes `json_validate_failed` and `json_schema_validation_failed` are retryable.
   - Gemini errors with null status or a retryable status are retryable.
   - `Retry-After` response header is parsed as seconds or HTTP date and capped at 15,000 ms.
3. Response checks:
   - Empty/whitespace content → `EMPTY_RESPONSE`, retryable.
   - Invalid JSON → `INVALID_JSON`, retryable.
   - Zod schema mismatch → `SCHEMA_MISMATCH`, retryable.
4. In the loop:
   - A successful attempt returns data plus `engine`, `provider`, `model`, `attempts` and diagnostics.
   - A non-retryable failure marks the provider abandoned for the rest of the call.
   - If the failed step is the last plan step, the provider has not yet used a structured retry, and the failure code is `json_validate_failed` or `json_schema_validation_failed`, the same provider/model step is appended once.
   - Backoff `round(min(15000, retryAfterMs ?? jittered))` is awaited only when there is a next eligible step and its provider is the same as the failed step's provider. Otherwise the loop proceeds to the next provider immediately.
   - Jittered backoff is `min(8000, 500 × 2^min(4, attempt − 1)) × (0.7 + random × 0.6)` ms, where `attempt` is the 1-based attempt count across the call.
   - `attempts` counts every provider call made. The plan can have at most 2 planned steps plus 1 structured retry, so at most **3 model attempts per `generateJson` call**.
5. After exhaustion: `LlmUnavailableError("No AI provider returned usable JSON (<last error>).", attempts, diagnostics)`.

`/api/simulate` may call `generateJson` twice: the second call happens only when the first response parsed and passed Zod but failed semantic scope validation; its `attempts` are added to the first call's count in a success response (`attempts: 0` in template fallback responses).

### Diagnostics and logging

Each attempt diagnostic records `requestId`, `provider`, `model`, `attempt`, `status`, `category`, `durationMs`, `hasContent`, `jsonParsed`, `schemaValid`, `final`. Backend logs on failure:

- `client.ts`: "AI attempt failed" with request ID, provider, model, attempt, status, category, duration, boolean flags, retryable flag, and the first 200 characters of the redacted error message.
- Analyze logs "Analysis unavailable"; reply logs "Reply read unavailable"; simulate logs "Simulation plans failed validation" (with semantic errors) or "Simulation unavailable" (attempts and diagnostic metadata).
- Request text, reply text, prompts, project data, API keys and display names are not logged. Provider error messages are passed through `redactSecrets`, which replaces configured key values with `[redacted]`, collapses whitespace and caps length.

## Validation and guardrails

AI output is untrusted until it passes Zod and deterministic rules.

### Request analysis (AI mode)

- Zod draft bounds: requirements max 13 (each `decisionKey`, `status`, `value` ≤180, `quote` ≤600, `reason` ≤280); vagueTerms max 8 (phrase ≤80, explanation ≤240); forks max 13 (question ≤240, exactly 2 options with ids `a`/`b`, each 2–6 blocks, summary/workImpact ≤240); optional facts max 50 (key 1–60, decisionKey 1–60, title ≤120, status, value ≤180, quote ≤600, reason ≤280, normalised ≤80, refinement boolean).
- Every relevant decision is rebuilt from the 13-decision catalogue. Optional decisions are omitted unless relevant or explicitly triggered.
- Quote check: `locateQuote` first looks for the exact trimmed substring in the request; if absent, it matches whitespace-collapsed text and maps back to the original source span; otherwise it returns null. Unmatched or missing quotes downgrade Missing to `Missing` and anything else to `Unclear`, with the quote cleared.
- Status checks (`validateAnalysis` + `statusAfterQuoteCheck`):
  - A `Confirmed` quote containing hedge wording (`maybe`, `might`, `possibly`, `perhaps`, `probably`, `ideally`, `soon`, `asap`, `later`, `eventually`, `sometime`, `some`, `a few`, `roughly`, `around`, `not sure`, `unsure`, `flexible`, `nice`, `modern`, `simple`, `clean`, `professional`, `creative`, `friendly`, `better`, question mark, etc.) becomes `Unclear`.
  - A `Confirmed` quote containing negation (`no`, `not`, `never`, `without`, `don't`, `do not`, `won't`, `can't`, `cannot`, `isn't`, `aren't`, etc.) becomes `Unclear`.
  - An `Excluded` quote without negation and without "out of scope", "remove" or "exclude" wording becomes `Unclear`.
  - A `Deferred` quote without deferral wording (defer, postpone, later, next phase, not yet, revisit, phase two, shelve, etc.) becomes `Unclear`.
- Facts use the same quote/status checks. Deterministic rules facts extracted from the request are merged ahead of AI facts by key (deterministic values win on duplicate keys). AI facts must match exact request quotes; Missing facts need an empty quote.
- Vague terms must locate as exact request substrings, are deduped against deterministic terms, and are capped at 8 total.
- Fork cards are kept only for requirements currently `open` or `unclear`/`missing`; duplicates per decision dropped; template forks fill remaining open decisions (with `source: "template"`).
- Value fallback to the decision's unclear value when empty or downgraded to Unclear.

### Reply reading (AI mode and rules fallback)

- Zod draft bounds: proposals max 8 (same requirement draft fields), facts max 30, optional notice ≤240.
- A bare affirmation returns empty arrays immediately before rules or AI logic in every mode, with notice "A bare yes changes nothing. Ask the client to state which outcome they agree to."
- Proposal validation (`validators/reply.ts` + `proposal.ts`):
  - Quotes must locate in the reply; proposals with invented quotes are dropped.
  - Status re-check against quote: hedge → `Unclear`; Confirmed with negation → `Unclear`; Excluded without negation/exclusion wording → `Unclear`.
  - A proposal conflicting with a prior Confirmed value is still proposed but flagged `conflict: true` with a conflict warning and `previousQuote`; nothing is overwritten until accepted.
  - Duplicate proposals per decision are removed.
- AI facts are validated against the reply and converted to scope changes. Deterministic reconciliation (`readReplyDetails`) runs alongside AI changes and is merged first by key; duplicate keys from AI are skipped; all merged changes carry the provider as source. Matching AI proposals inherit the reconciled change's after value, warnings, conflict flag and refinement flag.
- Open items are merged (`mergeOpenItems`) with deterministic open items first, deduped by `key:kind`, capped at 20.
- Failure returns 503 `AI_UNAVAILABLE` (see below); the draft reply stays in the browser.

### Simulation semantic validation

After Zod validation, `validateSimulation` in `backend/src/validators/simulate.ts` checks both plans:

- Plan A and B titles must differ (normalised lowercase).
- Dependencies must be the same set in both plans.
- New decisions must be the same set in both plans.
- Each plan must contain at least one deliverable title the other plan does not have.
- Any deliverable with the same normalised title in both plans must have the same `linksTo`.
- No plan field (title, deliverable title/linksTo, dependencies, new decisions, questions, risks, acceptance) may match:
  - price patterns (`£$€` + digits, or a number with pounds/dollars/euros/gbp/usd/eur),
  - duration patterns (hours, days, weeks, months, years),
  - month patterns or "may <day>",
  - weekday patterns,
  - date patterns (`YYYY-MM-DD`, `M/D` or `M/D/YY`, today/tomorrow/tonight/next week/next month/this week/this month).
- Every deliverable `linksTo` must normalise to exactly the decision id, key or title, or an agreed/related reference's title, id or key.
- No plan may reintroduce an excluded reference (normalised substring match on deliverable title/linksTo, newDecisions or questions for titles length ≥ 4).
- No plan may re-propose an agreed title as a deliverable, link to an agreed title inexactly (contains without exact match), or mention an agreed title in newDecisions/questions.

If validation fails on the first attempt, the endpoint makes one second `generateJson` call with the deduped error list (max 12) appended and validates again. If that fails too, the endpoint returns 200 with the template fallback and notice "The AI plans broke a scope rule, so the template plans are shown. No excluded or agreed item was changed." No graph mutation happens from simulation responses themselves.

### Human controls after AI

- Reply proposals remain `pending` until the user accepts, edits, rejects, defers or asks for clarification. Accepting is the only path that changes the graph; manual exclusions cannot be reopened by a client change in the UI, and the store returns `<title> was excluded by you. Reopen it in the graph before applying a client change.`
- Simulation plans are mapped to scenario plans with the diff computed in code. Choosing a plan replaces the decision detail and proposes tagged deliverables/acceptance; they are never approved automatically.
- Analysis never marks anything approved. `stated` items require explicit approval before they count as agreed scope. Approving an unanswered open decision is refused until its wording is edited.
- Baselines are only created by explicit freeze or by accepting a change while watching Drift.

## Sensitivity, privacy and what is not done

- When AI mode is active and a provider is configured, the payloads listed above leave the browser through the backend to Gemini and/or Groq. Rules mode does not call providers. There is no separate provider-privacy banner or consent dialog in the workspace UI; the UI states "Website scope only. Internal business systems such as accounting, stock or staff rota software are not modelled. An approved item needs a verified quote or an explicit approval by you." and shows "Draft kept in this browser" when drafts exist. The homepage says projects stay in this browser. If sending request text to a provider is unacceptable, run with `LLM_MODE=rules` or leave provider keys unset.
- Provider-side retention, training and jurisdiction are governed by the provider accounts and terms configured by the operator; BriefReady does not add its own redaction of the client text before sending.
- The backend is stateless and does not persist prompts or results. Logs contain diagnostic metadata and redacted error messages only.
- The UI labels extraction sources: `AI extraction · Gemini`, `AI extraction · Groq`, `Rules engine · limited extraction`, `Sample request · rules engine`; the projects list labels `Gemini extraction`, `Groq extraction`, `Rules extraction`, `Sample`; simulation source labels `From AI (provider, model)` vs `From templates`. Receipts label samples as "Sample request. Rule-based result, not an AI call on the client text." and non-sample rules projects as "Rules-engine result. Limited extraction, not AI parity."

## Failure behaviour shown to users

| Situation | Backend result | User-visible behaviour |
|---|---|---|
| Analyze provider/validation exhaustion or missing config in forced AI mode | 503 `AI_UNAVAILABLE`: "Gemini and Groq did not return a usable analysis. Your text is kept. Retry, or add and edit decisions by hand." | Error banner keeps the draft text. |
| Reply provider/validation exhaustion | 503 `AI_UNAVAILABLE`: "Gemini and Groq did not return a usable reply read. The client reply is kept. Retry, or add the decision by hand." | Error banner keeps the reply text. |
| Simulate rules mode | 200 template: "AI is off, so the template plans are shown. Counts and the diff are still computed by code." | Template plans with `From templates`. |
| Simulate semantic validation fails after both attempts | 200 template: "The AI plans broke a scope rule, so the template plans are shown. No excluded or agreed item was changed." | Template plans with `From templates`. |
| Simulate provider exhaustion | 200 template: "Gemini and Groq did not return usable plans, so the template plans are shown." | Template plans with `From templates`. |
| Simulate HTTP/network failure in browser | No backend body | `runSimulate` catches and shows template plans with notice "AI plans were unavailable, so the template plans are shown." |
| Analyze/reply network failure or 110 s browser timeout | No backend body | `NETWORK_ERROR` / `TIMEOUT` message; draft kept. |
| Backend 429 rate limit | 429 `RATE_LIMITED`: "Too many checks from this browser. Wait a few minutes and try again." | Error banner; draft kept. |
| Backend malformed/unknown response | Client 502 `BAD_RESPONSE` | Error banner; draft kept. |

## What has been verified and what has not

### Verified with mocked providers and rules mode

- Backend Vitest suites exercise the provider loop with fake adapters: primary success, fallback after primary failure, rate-limit fallback, timeout abort with fallback, Retry-After handling, structured-output retry, both-provider failure, invalid JSON/Zod output never treated as success, attempt-plan shapes under different env configs, health/analyze/reply/simulate route metadata and failure statuses, reply exclusion/deferral merging from LLM facts, and simulation second-attempt semantic retry and template fallbacks.
- Frontend Vitest suites exercise AI response schemas, API error handling, simulate context building and plan application/fallback display.
- Rules-mode API captures and canonical store flows are recorded in [benchmark.md](benchmark.md).
- Playwright E2E runs in `LLM_MODE=rules` only.

### Not verified

- No live Gemini or Groq request has been made from this repository with real credentials. Latency, rate-limit headers, structured-output acceptance, prompt adherence, model deprecations and real-world extraction quality are unverified. Model names in defaults are configuration values, not evidence of live availability on an account.
- No Vercel deployment or production environment behaviour has been verified; rate limiting and outbound provider calls in serverless functions are untested.
- The original prompt text and Issue IDs from an earlier request are not available in this workspace, so AI-related findings cannot be mapped to literal original Issue IDs.
- No Lighthouse accessibility/performance audit has been run; only Playwright axe serious/critical scans passed on two flows.
- The pottery studio fixture wording was inferred in this repository; original fixture wording is unavailable.

## Human responsibility and deliberately unbuilt ideas

The freelancer remains responsible for checking quotes, deciding statuses, approving scope, accepting or rejecting client changes, and freezing baselines. AI suggestions can be wrong even after schema and rule checks; validation proves shape and rule compliance, not truth or project suitability.

Not built: automatic approval of AI output, AI-selected plans, AI-written baselines, a server-side project database, user accounts or sharing, multi-language prompts, file/attachment reading, internal business-system modelling (accounting, stock, staff rota), scoring or "AI accuracy" percentages, and automatic deployment. See [architecture.md](architecture.md) for the implemented contracts.
