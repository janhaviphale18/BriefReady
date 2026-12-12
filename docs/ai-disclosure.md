# AI disclosure

## Where AI is used

BriefReady uses Google Gemini as its primary AI provider and Groq as an automatic secondary provider for two tasks:

1. **Request analysis.** Label the client's request as Confirmed, Unclear, Missing or Excluded and propose an exact supporting quote.
2. **Reply reading.** Compare the client's reply with the current decisions and propose changes with an exact quote, a reason and any warnings.

AI does not choose the final scope. It proposes. The freelancer approves, edits or rejects every proposal.

## Models and provider flow

The backend defaults to:

- Primary provider: Gemini
- Gemini model: `gemini-3.5-flash-lite` by default; configurable through `GEMINI_MODEL`. Gemini-only retry model is configurable through `GEMINI_FALLBACK_MODEL`.
- Secondary provider: Groq
- Groq model: `openai/gpt-oss-20b`

Provider selection is configurable with `AI_PRIMARY_PROVIDER`, `AI_FALLBACK_PROVIDER`, `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL` and `GROQ_MODEL`. At most three calls are made: the primary provider once, then the fallback provider twice. If Gemini fails, the same request is sent to Groq. Model availability and free-tier limits can differ by account and region and are controlled by the external providers.

Groq is optional. If `GROQ_API_KEY` is absent, Gemini-only mode keeps working. If Gemini is not configured and Groq is, Groq is used. If neither provider is configured, `LLM_MODE=auto` uses the labelled rules engine. `LLM_MODE=gemini` forces the AI path for legacy setups and returns an honest error when no provider is configured.

## What is sent

For analysis, the request text is sent to Google Gemini, and to Groq only if Gemini fails.

For reply reading, the original request, the client reply and a short summary of the current decisions (decision key, status and value) are sent to the active provider.

The app does not send saved briefs, browser history, account data or files. There are no accounts.

The input carries this warning:

> Your text is sent to Google Gemini or Groq only when you press check. Don't paste confidential or personal details.

## What is not sent

- No Gemini or Groq API key is sent to the browser.
- No request or reply text is written to application logs.
- No request or reply text is stored in a database.
- No analytics or advertising SDK is used.

Google's handling of API inputs is governed by Google's API terms and data-processing terms for the Google Cloud project that owns the key. Groq's handling is governed by Groq's API terms. Review those terms before using the app with a client's text.

## Guardrails after generation

The model's JSON is parsed and validated with Zod. It then passes deterministic checks:

- Every quote must appear in the source text.
- Quotes are located with whitespace-tolerant matching.
- A Confirmed label cannot rely on hedged wording such as “soon”, “maybe”, “modern” or “simple”.
- A Confirmed label cannot rely on negated wording.
- Fork cards must use known decision keys and two valid options.
- Unknown or malformed output is discarded.
- Conflicts with a settled decision are flagged and require an explicit human confirmation.
- A proposal that returns after an earlier rejection is flagged.
- A bare “yes” produces no proposals.

These checks catch fabricated quotes and unsupported confirmation. They do not prove that the model understood the client's intent. A quote can be real and still be interpreted badly. That is why the human verdict is mandatory.

## Rules mode

When no AI provider is configured, or when `LLM_MODE=rules` is set, the API uses a deterministic rules engine. The UI labels the result as rule-based, not AI.

In explicit rules mode, the three built-in samples can return a saved rule-based result. That result is labelled as a saved sample, not a fresh AI call.

Normal AI requests never fall back to rules, samples, mocks or cached results. If both Gemini and Groq fail, the API returns `AI_UNAVAILABLE`, keeps the user's text and offers a retry or manual editing.

Rules mode is intentionally conservative. It is useful for local demos, tests and offline use. It does not understand arbitrary language as well as a model.

## Failure behaviour

- Each model attempt has a timeout, 25 seconds by default.
- The API makes at most three attempts: the primary provider once, then the fallback provider twice.
- Temporary 408/425/429/500/502/503/504 responses, timeouts and network failures are retried with exponential backoff, jitter and `Retry-After` support. Permanent authentication, configuration and schema failures are not retried indefinitely.
- Invalid JSON and failed Zod validation are recorded as failures and never presented as a successful analysis.
- Both providers receive the same prompts and expected JSON structure. The complete structure is enforced by the existing Zod schema after parsing.
- If both providers fail, the user's text is kept and the UI offers a retry or manual editing.
- No failure message claims that a failed AI call succeeded, and no sample is substituted for a normal AI request.

## Human responsibility

BriefReady produces a scope receipt, not a contract and not legal advice. The freelancer remains responsible for:

- Checking the original request and reply.
- Confirming every open decision with the client in writing.
- Deciding what is in scope, out of scope or still open.
- Reviewing the final brief before sending it.

## Known limitations

- English only.
- The receipt cannot know facts the client never wrote.
- The checklist is a general web-project checklist, not a substitute for professional judgement.
- Quote checks verify presence, not meaning.
- Model output can vary between runs even at low temperature.
- Free-tier rate limits and model availability are external constraints controlled by Google and Groq and can change without notice.
- A provider may reject the structured-output schema; that attempt is recorded and the fallback policy applies. Zod remains the final validation gate.
- The app has no server-side audit trail; the ledger and saved briefs live in the browser.
- The saved brief is lost if browser site data is cleared.

## Round 3 ideas, not built

These are not current features:

1. A private client reply page with freelancer approval before a reply changes the brief.
2. Change tracking against an agreed receipt.
3. Hindi, Marathi and Hinglish support with a tested evaluation set.

## Verification

Backend tests cover quote validation, hedge and negation rules, the required demo statuses, conflicts, bare affirmation, saved-sample labels, route contracts, provider success and fallback, invalid JSON, Zod rejection, timeouts, rate limiting, missing configuration, provider metadata and the no-mock failure path. Frontend tests cover deterministic ranking, checklist blockers, ledger entries, provider labels, API schemas, brief generation and the store's pending-proposal guard. Mocked provider tests do not prove a live external API call.
