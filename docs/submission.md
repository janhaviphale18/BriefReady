# BriefReady submission

## Snapshot

BriefReady is a scope-receipt tool for freelance web work. It turns a client's message into labelled decisions, shows the two builds the same words allow, reads the client's reply, and produces a receipt that separates agreed scope from open decisions.

- Frontend: Next.js 16, React 19, TypeScript, Tailwind CSS 4, Radix UI, Motion, Zustand.
- Backend: Express 5, Zod, `@google/genai`, helmet, rate limiting.
- Storage: browser local storage only. No account and no database.
- Language: English only.

## The problem

A request is not a brief. “We need a booking page” can mean an enquiry form or a live availability engine. “Soon” is not a date. “Modern” is not a visual direction. The expensive mistakes happen after the build has already chosen an interpretation.

BriefReady makes the interpretation visible while it is still free to change.

## The required demo

Request:

> I want a modern website for my restaurant. Customers should be able to book tables soon. We will provide the menu.

Expected analysis:

| Decision | Status | Evidence |
| --- | --- | --- |
| Booking flow | Unclear | “book tables soon” |
| Visual style | Unclear | “modern website” |
| Launch date | Unclear | “soon” |
| Content supplier | Confirmed | “We will provide the menu.” |
| Online payment | Missing | not mentioned |
| Pages | Missing | not mentioned |
| Finish line | Missing | not mentioned |

Reply:

> Customers must choose a time slot. We don't need online payment. Launch by 20 January. The design might be simple.

Approve booking, launch and payment. Reject the style proposal. The receipt then contains:

| Decision | Status |
| --- | --- |
| Booking flow | Confirmed |
| Launch date | Confirmed |
| Online payment | Excluded |
| Visual style | Unclear |

Pasting “Yes, that works.” produces no proposals and a notice that a bare yes changes nothing.

## The three USPs

1. **Find the fork before it becomes work.** The Fork step shows two plausible builds from the same words, with a lightweight preview and a work-impact note.
2. **A quote or it didn't happen.** AI proposes labels. Code checks that every quote exists in the source, rejects hedged or negated confirmation, and requires human approval for every change.
3. **Leave with a receipt.** The final screen is a receipt with agreed scope, open decisions, blocked checklist items, an audit ledger and an editable Markdown brief.

## What is built

- Paste with a 20–4000 character limit, character counter, privacy warning and three samples.
- Label with Confirmed, Unclear, Missing and Excluded states, exact quote display, request highlighting, vague-word explanations, add/edit/delete, and manual quote validation.
- Fork with up to three undecided decisions, two option previews, work impact, ranked client questions, a copyable client message and a WhatsApp link.
- Reply with round history, five test replies plus the required demo reply, proposal cards showing before/after, exact quote, reason, warnings, conflicts, prior rejections and follow-ups, plus approve/edit/reject and undo.
- Receipt with settled/open/excluded sections, blocker groups, checklist with done-when or blocked-by text, verdict ledger, original request, editable Markdown, copy, download, print/save-as-PDF and save.
- Landing page with an animated fork example, three USPs, five steps and the restaurant example.
- My briefs page with local save, open, rename and delete.
- Responsive layout from 360 px, desktop request pinned left with the current step right, reduced-motion support, focus states, status text and icons, loading skeletons and empty/error states.
- Honest engine labels: Gemini, Groq, rule-based, or a saved sample result. The UI never presents a rules result as AI and reports the provider that actually answered.

## Failure handling

- Each provider attempt has a 25-second timeout by default.
- The API makes at most three attempts: Gemini once, then Groq twice when both are configured. Temporary 408/425/429/500/502/503/504 responses, timeouts and network failures retry with bounded backoff, jitter and `Retry-After` support.
- The frontend keeps the request or reply text when a call fails and lets the user retry or edit decisions by hand.
- If both providers fail, the API returns `AI_UNAVAILABLE`. It does not substitute a sample, rules result, mock or cached response.
- In explicit `LLM_MODE=rules`, the three samples can return a clearly labelled saved rule-based result.
- Rate limiting returns a readable message and keeps the user's text.
- The receipt stays available immediately after analysis.

## Design and accessibility

- Tokens: ink `#14213d`, mist `#e9edf7`, cobalt `#2b45d4`, confirmed `#116b49`, unclear `#8a5200`, missing `#b32543`.
- Bricolage Grotesque headings and Instrument Sans body through `next/font`.
- Status is always text plus icon and colour, never colour alone.
- Dialog focus management comes from Radix; buttons, inputs and cards have visible focus rings.
- Reduced motion is respected by CSS and by the Motion example.
- The receipt has dedicated print styles and a torn-paper edge that is removed in print.
- Copy avoids invented accuracy claims, fake testimonials and fake client data.

## Verification

Run from the repository root:

```bash
npm run typecheck
npm test
npm run build
npm run test:e2e
```

At the time of writing:

- Backend Vitest: 56 tests passing.
- Frontend Vitest: 47 tests passing.
- Playwright: 1 end-to-end journey passing.
- Typecheck: backend and frontend passing.
- Production build: backend `tsc` and frontend `next build` passing.

Live Gemini requests were verified against the configured model. A live Groq success test requires a `GROQ_API_KEY`; until that key is present, Groq fallback is covered by mocked provider and route tests, not a real Groq call.

The Playwright journey covers the restaurant sample, analysis, the receipt being available before the reply, reading the demo reply, approving booking/launch/payment, rejecting style, checking the receipt, saving the brief and finding it on My briefs.

## Deployment status

This build environment had no GitHub CLI, no Vercel CLI and no authenticated deployment credentials. No live URL or repository URL is claimed here.

The complete manual path is in the root [README](../README.md): create the GitHub repository, push this checkout, deploy `backend` as one Vercel project, deploy `frontend` as a second Vercel project with `BACKEND_URL`, disable deployment protection and verify both URLs in an incognito window.

## Deliberately cut

The following were not built, in the agreed cut order:

- The WhatsApp link is present because it was cheap and does not block the core flow.
- Motion is used only for the landing fork example.
- No public brief-sharing link was added.
- No payment, analytics, email or database integration was added.

## Round 3 ideas, not built

These are documented only and are not represented as working features:

1. A private client reply page with freelancer approval before anything enters the brief.
2. Change tracking against an agreed receipt, with a diff between the last accepted scope and a new request.
3. Hindi, Marathi and Hinglish support with tested extraction accuracy and language-specific evaluation.
