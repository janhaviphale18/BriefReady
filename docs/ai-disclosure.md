# AI disclosure

## Where AI is used

BriefReady uses Google Gemini for two tasks:

1. **Request analysis.** Label the client's request as Confirmed, Unclear, Missing or Excluded and propose an exact supporting quote.
2. **Reply reading.** Compare the client's reply with the current decisions and propose changes with an exact quote, a reason and any warnings.

AI does not choose the final scope. It proposes. The freelancer approves, edits or rejects every proposal.

## Models

The backend defaults to:

- Primary: `gemini-3.8-flash`
- Fallback: `gemini-3.5-flash-lite`

Both names are configurable with `GEMINI_MODEL` and `GEMINI_FALLBACK_MODEL`. Model availability can differ by Google account, project and region. If a model is unavailable, the request fails into the labelled fallback path rather than pretending a result is fresh.

## What is sent

For analysis, the request text is sent to Google Gemini.

For reply reading, the original request, the client reply and a short summary of the current decisions (decision key, status and value) are sent.

The app does not send saved briefs, browser history, account data or files. There are no accounts.

The input carries this warning:

> Your text is sent to Google Gemini. Don't paste confidential or personal details.

## What is not sent

- No Gemini API key is sent to the browser.
- No request or reply text is written to application logs.
- No request or reply text is stored in a database.
- No analytics or advertising SDK is used.

Google's handling of API inputs is governed by Google's own API terms and data-processing terms for the Google Cloud project that owns the key. Review those terms before using the app with a client's text.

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

When Gemini is not configured, or when `LLM_MODE=rules` is set, the API uses a deterministic rules engine. The UI labels the result as rule-based, not AI.

The three built-in samples can return a saved rule-based result when Gemini is unavailable. That result is labelled as a saved sample, not a fresh AI call.

Rules mode is intentionally conservative. It is useful for local demos, tests and offline use. It does not understand arbitrary language as well as a model.

## Failure behaviour

- Each model attempt has a timeout, 25 seconds by default.
- The API makes up to three attempts: primary, then the fallback model twice. Temporary 503, 429, timeout and network failures wait briefly before retrying.
- If Gemini fails, the user's text is kept and the UI offers a retry or manual editing.
- If the request is one of the three samples, a saved rule-based result can be shown with an explicit label.
- No failure message claims that a failed AI call succeeded.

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
- The app has no server-side audit trail; the ledger and saved briefs live in the browser.
- The saved brief is lost if browser site data is cleared.

## Round 3 ideas, not built

These are not current features:

1. A private client reply page with freelancer approval before a reply changes the brief.
2. Change tracking against an agreed receipt.
3. Hindi, Marathi and Hinglish support with a tested evaluation set.

## Verification

Backend tests cover quote validation, hedge and negation rules, the required demo statuses, conflicts, bare affirmation, saved-sample labels and route contracts. Frontend tests cover deterministic ranking, checklist blockers, ledger entries, brief generation and the store's pending-proposal guard.
