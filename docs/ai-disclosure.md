# AI disclosure

BriefReady uses AI as a proposal engine, not an authority. Every AI result is checked by code and by the user before it becomes scope or an approved baseline.

## When AI is used

`backend/src/config.ts` decides the mode:

- `LLM_MODE=rules`: no provider call. Deterministic sentence-level rules extraction and template simulation are used and labelled as rules/template output.
- `LLM_MODE=auto`: AI is used only if `GEMINI_API_KEY` or `GROQ_API_KEY` is configured. With no key configured, the app runs in rules mode.
- `LLM_MODE=gemini`: AI is required even if unconfigured; calls fail honestly with 503 if no provider is available.

In AI modes, the model is the sole extractor for analysis and replies. Rules extraction results are never merged into AI results.

## Providers, models and attempts

- Primary provider: Gemini (`GEMINI_MODEL`, default `gemini-3.5-flash-lite`).
- Fallback provider: Groq (`GROQ_MODEL`, default `openai/gpt-oss-20b`).
- Primary/fallback order is configurable with `AI_PRIMARY_PROVIDER` and `AI_FALLBACK_PROVIDER` (`gemini`, `groq` or `none`).
- When both providers are configured and distinct, the attempt plan tries the primary then the fallback. If only one provider is configured, or both slots point to the same provider, the provider's primary and fallback models are attempted once each (deduplicated by provider and model).
- Each attempt has `AI_TIMEOUT_MS` timeout (default 25,000 ms, allowed 5,000-60,000 ms).
- Retryable failures include HTTP 408, 425, 429, 500, 502, 503, 504, network errors, timeouts, empty responses, invalid JSON and Zod schema mismatches. Non-retryable failures abandon that provider for the rest of the call.
- Backoff is bounded exponential with jitter, or `Retry-After` capped at 15,000 ms. Structured-output validation failures append one same-provider retry, so a call makes at most three model attempts.
- `/api/simulate` may call the model twice: a second call happens only after the first plans fail semantic validation, with validator errors appended to the prompt.

Provider keys stay in backend environment variables (`backend/.env` locally, Vercel project settings in deployment). The frontend never receives keys.

## What is sent to providers

| Route | Data sent in AI modes | Notes |
|---|---|---|
| `POST /api/analyze` | Request text | The model returns open claims with exact quotes; code validates every quote against the source and applies status guards. |
| `POST /api/verify` | Request text and the extracted claims (id, title, value, category, quote) | One batched call. The model returns support `yes`/`partly`/`no`, uncovered part and reason for each claim. |
| `POST /api/reply` | Original request, client reply, graph nodes (id, type, title, detail, status, category, quote) and recent prior messages | The model returns patches against node ids or `new`. The server validates quotes, derives real before values, deduplicates and classifies. |
| `POST /api/simulate` | Chosen decision (id/key/title/question), compact agreed/excluded/related references | The model returns two plan hypotheses. Code validates links, differences, excluded-topic avoidance and forbidden price/date/duration content. |

Rules mode sends none of this to any provider.

## What is never sent

- API keys are never sent to the browser or to the other provider.
- Project lists, baselines, receipts, change orders and stored messages that are not listed above are not sent.
- Full request/reply text is not logged by backend diagnostics.
- The evaluation script prints only fixture names, stage names, providers/models, pass/fail and short result summaries; it does not print keys or full fixture text.

## Validation and evidence levels

AI output is never trusted directly:

- **Quote guards.** Quotes are matched against the stored source message. Missing quotes are dropped in analysis or skipped in replies. Offsets are recomputed from the source.
- **Status guards.** Hedged, undecided, negated, partial-list and relative-deadline wording stays open; exclusions need negative wording; deferrals need later-phase wording. "About us" is not treated as a hedge; "about 5 pages" is.
- **Open categories.** Categories are normalised to lowercase slugs; unknown categories create their own nodes instead of being forced into a fixed list. Titles are humanised to avoid raw keys and camelCase.
- **Evidence levels are separate.** "Quote found" means the quote exists in the source. "Supports the claim (AI-checked)" means the verifier returned yes. "Confirmed by you" means the user explicitly approved the item. Unchecked support reads "Not checked". Partly/unsupported claims are downgraded or blocked from approval until explicitly edited.
- **Reply classification is server-side.** One shared classifier turns model patches into reconfirmation, refinement, modification, addition, removal, contradiction, deferral, clarification-needed or no-change. Reconfirmations/no-ops create no proposal. Reversed items are reported with the reversed item and prior status. Approved items require explicit "Accept and re-approve" and keep prior approval history.
- **Simulation validation.** Plans must share dependencies and new decisions, differ in deliverables, link only to the decision or known agreed/related references, avoid excluded or agreed topics, and avoid prices, durations, dates, weekdays or months. Invalid plans trigger one retry, then a labelled template fallback (HTTP 200).
- **Baselines are explicit.** Nothing auto-approves or auto-freezes. Baseline readiness warnings cover unresolved critical decisions, weak evidence, unverified quotes and unchanged snapshots.

## Failure behaviour

- `/api/analyze` AI failure: 503 `AI_UNAVAILABLE`, `keepText: true`.
- `/api/verify` AI failure: 503 `AI_UNAVAILABLE`; the frontend keeps claims and shows support as "Not checked".
- `/api/reply` AI failure: 503 `AI_UNAVAILABLE`, `keepText: true`.
- `/api/simulate` AI failure or invalid plans: HTTP 200 with `source: "template"` and a notice saying template plans are shown. Nothing is mutated.
- Rules mode `/api/verify` returns `checked: false` with "Not checked" reasons.

## Rules mode limitations

Rules mode is a deterministic offline fallback, not AI parity:

- It uses sentence splitting, keyword category rules, simple date normalisation and status guards.
- It can miss nuance, miss topics, produce duplicate categories (for example two hosting/domain claims in the pottery rules fixture) and does not understand context like a model.
- Every rules result is labelled as rules/template output in API responses, notices and UI labels.
- The frontend rules-mode Playwright journey is evidence for rules-mode behaviour only, not for real-provider behaviour.

## Diagnostics and logging

Backend logs include request IDs, provider, model, attempt number, HTTP status, error category, duration, boolean flags such as whether content/JSON/schema succeeded, and redacted error messages capped at 200 characters. Provider error text is redacted to remove secrets. Request text, reply text and project content are not logged.

## Local real-provider evaluation

`npm run eval:fixtures` is local-only, refuses to run when `CI` is set, and is not part of `npm run verify`. It starts or uses a backend with `LLM_MODE=auto` and real credentials, calls `/api/analyze`, `/api/verify`, `/api/reply` and `/api/simulate` for the Bakery and Pottery studio fixtures, and prints pass/fail per stage with provider and model. If no provider is configured it prints SKIP rows and exits non-zero; rules or mocked results are never reported as real-provider passes.

Latest local run (18 December 2026, from this checkout):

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

Earlier real-provider runs in this session exposed provider variability: one Gemini 503 (high demand) on simulate and one Groq verifier `no` verdict for the Pottery studio undecided shop claim, plus one Groq reply that omitted a second sentence's change. The runner reported those rows as FAIL with the provider/model shown. They are not hidden or converted to passes.

## Unverified items

- No live Vercel deployment, live URL or production provider call through Vercel has been executed from this checkout.
- No Lighthouse audit has been run.
- The original tracker Issue IDs and `MASTER_FIX_PROMPT.md` referenced by earlier requests are not present in this workspace, so traceability is by root-cause items RC1-RC11 and code/tests only.
- Real-provider outputs are inherently variable; the latest local pass table is evidence of one run, not a guarantee for every run.
