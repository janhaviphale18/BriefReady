# BriefReady

**Try to break the brief before it breaks the project.**

BriefReady turns a vague client request into a scope receipt before the work starts. A freelancer pastes the client's message, and BriefReady separates what is confirmed from what is unclear and what is missing. It then shows two different builds the same words allow, reads the client's reply, and produces an editable brief that keeps agreed scope apart from open decisions.

A request like *"Add booking to our website soon"* can mean a simple enquiry form or a live slot-booking system. Both are valid readings of the words. BriefReady makes that gap visible while there is still time to settle it.

**Live demo:** `https://briefready-frontend-seven.vercel.app/` · **Repository:** `https://github.com/janhaviphale18/BriefReady`

AI proposes, code checks, the human decides. Nothing becomes a confirmed requirement until the user approves it.

## Table of Contents

- [Features](#features)
- [The Three USPs](#the-three-usps)
- [How It Works](#how-it-works)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Try the Demo](#try-the-demo)
- [Environment Variables](#environment-variables)
- [Available Scripts](#available-scripts)
- [API Documentation](#api-documentation)
- [Deployment](#deployment)
- [Privacy and Security](#privacy-and-security)
- [Testing](#testing)
- [Evaluation Plan](#evaluation-plan)
- [Troubleshooting](#troubleshooting)
- [Known Limitations](#known-limitations)
- [Roadmap](#roadmap)
- [Team](#team)
- [AI Disclosure](#ai-disclosure)
- [License](#license)

## Features

- **Paste:** one client request, 20 to 4000 characters, with three built-in samples. The original text stays visible and unchanged on every step.
- **Label:** every item is marked Confirmed, Unclear, Missing or Excluded, with an exact quote from the request. Hovering an item highlights its quote in the original text.
- **Vague-word detection:** terms such as "soon", "modern" and "simple" are underlined with an explanation of the decision they leave open.
- **Loophole Test:** up to three cards, each showing two outcomes that differ in exactly one undecided thing, drawn as mini website previews.
- **Client questions:** up to five prioritised questions in plain language, ready to copy and send.
- **Reply review:** paste the client's answer and review each proposed change with its before and after, exact quote and warnings. Accept, edit or reject each one, and undo the last verdict.
- **Verdict Ledger:** a timeline of replies, proposals and decisions.
- **Scope Receipt:** settled and open decisions, which checklist items each open decision holds up, and a deliverables checklist with "done when" or "To be confirmed".
- **Editable brief:** the original request, confirmed requirements, unclear wording, missing decisions, checklist and client questions in one document. Edit it, copy it, or download it as Markdown.
- **My briefs:** saved briefs stay in the browser and can be reopened, renamed or deleted.
- **Honest fallbacks:** built-in samples have clearly labelled deterministic results. Other requests use live AI when configured. If both providers fail, BriefReady returns `AI_UNAVAILABLE` and preserves the original text.

## The Three USPs

1. **Single-decision Loophole Test.** Each card is tied to one open decision and cannot change a confirmed one. Instead of asking "what is missing?", it asks "which of these did you mean?", which a non-technical client can answer.
2. **Verdict Ledger.** Every change follows the chain reply → proposal → exact quote → user approval, with a before and after view. Entries are never silently altered.
3. **Scope Receipt with blockers.** Shows which checklist items each open decision holds up, so the freelancer sees what can be planned now and what is waiting.

## How It Works

**Flow:** Paste → Label → Fork → Reply → Receipt

| Status | Meaning |
|---|---|
| Confirmed | The client stated it and the quote exists in their text |
| Unclear | Mentioned, but open to more than one meaning |
| Missing | Not mentioned, but needed to define the work |
| Excluded | The client explicitly said it is not needed |

### Checks run in code after every AI response

- The response must match the expected schema (Zod).
- A quote must appear in the source text, otherwise the item cannot be Confirmed.
- Hedged statements ("maybe", "might", "later", "not sure") stay Unclear.
- Negated statements never become positive requirements.
- A bare "yes" or "sounds good" creates no requirement.
- Loophole cards are generated only for open decisions.
- A reply that conflicts with a confirmed item is flagged, never silently overwritten.

These checks reduce errors but do not prove an interpretation is correct. Human review remains part of the workflow.

### How client replies are handled

| Client reply | BriefReady behaviour |
|---|---|
| "No, we need five pages." | Records the rejection and proposes "five pages" |
| "Yes, that works." | Changes nothing and asks the client to state the requirement |
| "We also need payment integration." | Proposes a new requirement |
| "We don't need online payment." | Proposes Excluded |
| "Maybe payments later." | Stays open and adds a follow-up question |

Ranking, blockers, the ledger and the brief are deterministic code, not AI output.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, TypeScript |
| Styling | Tailwind CSS 4 |
| UI components | Radix UI, lucide-react, Motion |
| Client state | Zustand with browser persistence |
| Backend | Express 5, TypeScript |
| Validation | Zod |
| Backend security | helmet, express-rate-limit |
| AI (primary) | Google Gemini through `@google/genai` |
| AI (fallback) | Groq, OpenAI-compatible API over native `fetch` |
| Offline fallback | Labelled rule-based engine |
| Testing | Vitest, Playwright |
| Hosting | Vercel (two projects), GitHub |

There is no database and no login. Saved briefs live in the browser.

## Project Structure

```
BriefReady/
├── backend/
│   ├── src/
│   │   ├── routes/          analyze, reply, health
│   │   ├── llm/             provider clients, prompts, fallback order
│   │   ├── validators/      quote, hedge, negation and conflict checks
│   │   └── schemas/         Zod schemas
│   ├── tests/
│   ├── api/                 Vercel entry point
│   ├── vercel.json
│   └── package.json
├── frontend/
│   ├── app/                 landing page and workspace
│   ├── components/          paste, label, fork, reply, receipt, ledger
│   ├── lib/                 ranking, blockers, ledger, brief, store
│   ├── tests/
│   └── package.json
├── docs/
│   ├── submission.md
│   ├── architecture.md
│   └── ai-disclosure.md
├── package.json
└── README.md
```

## Getting Started

### Prerequisites

- Node.js 22 or newer and npm
- Git
- A Gemini API key (optional for local use, see below)

### 1. Clone and install

```bash
git clone https://github.com/janhaviphale18/BriefReady.git
cd BriefReady
npm install --prefix backend
npm install --prefix frontend
```

### 2. Configure the backend

Copy `backend/.env.example` to `backend/.env` (PowerShell: `Copy-Item backend/.env.example backend/.env`).

To enable Gemini:

1. Open <https://aistudio.google.com/apikey> and sign in.
2. Choose **Create API key** and select a Google Cloud project when asked.
3. Copy the key into `GEMINI_API_KEY` in `backend/.env`. Never paste it into source code or a commit.

Groq is optional. Create a key at <https://console.groq.com/keys> and set `GROQ_API_KEY` to enable automatic fallback when Gemini fails.

Without any key, `LLM_MODE=auto` uses the offline rules engine. Set `LLM_MODE=rules` to force it for a local demo.

### 3. Start both apps

```bash
npm run dev:backend
```

In a second terminal:

```bash
npm run dev:frontend
```

Open <http://localhost:3000>. The frontend proxies `/api/*` to `BACKEND_URL`, which defaults to `http://localhost:8080`. Check the backend at <http://localhost:8080/api/health>.

## Try the Demo

Paste this request:

> I want a modern website for my restaurant. Customers should be able to book tables soon. We will provide the menu.

You should see booking, visual style and launch date as **Unclear**, the menu supplier as **Confirmed**, and payment, pages and finish line as **Missing**.

Paste this client reply:

> Customers must choose a time slot. We don't need online payment. Launch by 20 January. The design might be simple.

Approve the booking, launch and payment proposals and reject the style proposal. The receipt then shows booking and launch date as Confirmed, online payment as Excluded and visual style as Unclear. Pages and finish line remain open and are shown as blockers. Replying "Yes, that works." afterwards changes nothing.

The three built-in samples use clearly labelled deterministic results. Other requests are analysed using Gemini with Groq fallback when configured. If no AI provider is configured, the labelled offline rules engine is used. If configured providers fail, BriefReady returns `AI_UNAVAILABLE` without substituting a sample.

## Environment Variables

### Backend (`backend/.env`)

| Variable | Default | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | empty | Enables Gemini. Never commit it |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Primary Gemini model |
| `GEMINI_FALLBACK_MODEL` | `gemini-3.5-flash-lite` | Gemini retry model |
| `GROQ_API_KEY` | empty | Optional secondary provider |
| `GROQ_MODEL` | `openai/gpt-oss-20b` | Groq model used for fallback |
| `AI_PRIMARY_PROVIDER` | `gemini` | First provider tried: `gemini` or `groq` |
| `AI_FALLBACK_PROVIDER` | `groq` | Second provider: `gemini`, `groq` or `none` |
| `LLM_MODE` | `auto` | `auto`, `gemini` or `rules` |
| `AI_TIMEOUT_MS` | `25000` | Timeout per model attempt, 5 to 60 seconds |
| `RATE_LIMIT_MAX` | `20` | Requests per 15 minutes per browser |
| `PORT` | `8080` | Local Express port |

### Frontend (`frontend/.env.local`)

| Variable | Default | Purpose |
|---|---|---|
| `BACKEND_URL` | `http://localhost:8080` | Target of the `/api/*` rewrite, no trailing slash |

Model access and free-tier limits can differ by account and region. Change the model variables if a model is unavailable.

## Available Scripts

Run from the repository root.

| Command | Description |
|---|---|
| `npm run dev:backend` | Start the Express API with `tsx watch` |
| `npm run dev:frontend` | Start Next.js in development |
| `npm run typecheck` | Type-check backend and frontend |
| `npm test` | Run backend and frontend Vitest suites |
| `npm run build` | Build the backend with `tsc` and the frontend with Next.js |
| `npm run test:e2e` | Run the Playwright demo journey |

The Playwright test starts both servers with `LLM_MODE=rules`, so it needs no API key.

## API Documentation

All routes are under `/api`. Requests are validated with Zod.

| Route | Purpose |
|---|---|
| `POST /api/analyze` | `{ request }` → labelled requirements, vague terms, Loophole cards and questions |
| `POST /api/reply` | `{ request, reply, requirements }` → proposals with exact quotes, warnings and follow-ups |
| `GET /api/health` | Provider mode, configured providers, model names and current time |

Responses include `engine`, `provider`, `model`, `attempts`, `saved` and `notice` fields so the interface can say which provider answered and whether a result is rule-based or a saved sample.

If every provider fails, the API returns `AI_UNAVAILABLE` and the user's text stays in the browser.

## Deployment

BriefReady deploys as two Vercel projects from one GitHub repository.

**Backend:** set the root directory to `backend` and the framework preset to **Other**. Add the backend environment variables, setting `AI_TIMEOUT_MS=15000` so three attempts fit inside the 60-second function limit. Check `https://<backend>.vercel.app/api/health` returns `ok: true`.

**Frontend:** set the root directory to `frontend` and keep the **Next.js** preset. Add `BACKEND_URL=https://<backend>.vercel.app` with no trailing slash.

The Next.js rewrite sends `/api/*` to the backend, so the browser needs no CORS setup.

Before sharing the link, turn off Vercel Authentication for the production deployment in each project's **Settings → Deployment Protection**, then open both URLs in a private window.

## Privacy and Security

- The request and reply are sent to Google Gemini, or to Groq when Gemini fails, only when the user presses a check button. The interface warns users not to paste confidential or personal details.
- Free-tier terms for AI providers can allow submitted content to be used to improve their products. Review the current terms before using real client data.
- The server does not log request text and does not store it. Saved briefs stay in the browser's local storage and are lost if site data is cleared.
- API keys are read only by the backend.
- Input size limits, rate limiting and `helmet` headers are enabled.
- Client text is treated as untrusted data in every prompt, and quotes must exist in the source.
- Every change to the scope requires the user's approval.

## Testing

```bash
npm run typecheck
npm test
npm run test:e2e
```

Vitest covers the domain logic and validators (quote checks, hedges, negation, bare agreement, conflicts, ranking, blockers and brief generation). One Playwright test runs the demo journey above.

## Evaluation Plan

These are proposed targets, not measured results.

| Metric | Target |
|---|---|
| Planted gaps detected | at least 80% |
| Unsupported or wrong confirmations | at most 2% |
| Questions rated relevant | at least 80% |
| Median time to an editable brief | under 60 seconds |

The plan is a benchmark of 24 website requests (16 for development, 8 held back) with human reference answers written first, plus an experiment comparing Loophole cards with plain questions. Raw counts will be reported with precision and recall, since the held-back set is small.

## Troubleshooting

- **The frontend shows a connection error:** check that `BACKEND_URL` has no trailing slash and that `/api/health` on the backend responds.
- **Results say "offline rules":** no AI key is set or `LLM_MODE=rules`. Add `GEMINI_API_KEY` and restart the backend.
- **`AI_UNAVAILABLE` appears:** both providers failed, often because of rate limits. Wait and retry, or switch the model variables.
- **A port is already in use:** the app uses 3000 for the frontend and 8080 for the backend. Stop the other program or change the port.
- **The deployed link asks for a Vercel login:** turn off deployment protection for the production deployment.
- **Saved briefs disappeared:** they live in the browser and are removed when site data is cleared.

## Known Limitations

- English only, and limited to website requests.
- The rules engine is deliberately conservative and is not a substitute for AI analysis.
- Detection accuracy has not yet been measured on a held-back benchmark.
- A real quote can still be misread, which is why human review stays in the workflow.
- Saved briefs are local to one browser.
- Free-tier limits and model availability are controlled by the providers and can change.
- The brief is a working document, not a contract or legal advice.

## Roadmap

Planned for the next round:

1. **Private client reply page:** the client answers the choices through a link, and every answer still needs the freelancer's approval.
2. **Change tracking:** compare later client messages with the agreed receipt and flag scope changes.
3. **Hindi, Marathi and Hinglish requests,** with quotes kept in the original language and accuracy tested.

Later: plain-language question rewriting, decision checklists for design and video projects, team workspaces and optional chat and email imports. Each step needs evidence of demand, accuracy in the new language or domain, and a privacy review.

Out of scope: legal contracts, e-signatures and general project management.

## Team

**Loophole Labs**, built by Janhavi Phale, Symbiosis Institute of Technology, Pune, for the TryHackingMe Hackathon.

## AI Disclosure

AI tools assisted with research, strategy, the project presentation and code generation. All AI output was reviewed by the author. See [docs/ai-disclosure.md](docs/ai-disclosure.md) for details.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE).

---

*BriefReady: challenge the brief before the work begins.*
