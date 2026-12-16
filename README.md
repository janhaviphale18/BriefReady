# BriefReady

**Try to break the brief before it breaks the project.**

BriefReady turns a vague client request into a scope receipt before the work starts. A freelancer pastes the client's message, and BriefReady separates what is confirmed from what is unclear and what is missing. It then shows two different builds the same words allow, reads the client's reply, and keeps agreed scope apart from open decisions.

A request like *"Add booking to our website soon"* can mean a simple enquiry form or a live slot-booking system. Both are valid readings of the words. BriefReady makes that gap visible while it is still free to change.

**Live demo:** Not deployed yet. **Repository:** `https://github.com/janhaviphale18/BriefReady`

AI proposes, code checks, the human decides. Nothing becomes agreed scope until a person approves it.

## Two surfaces, one repository

| Surface | Route | What it does |
|---|---|---|
| Workspace | `/workspace` | The Round 2 brief workflow: Paste, Label, Fork, Reply, Receipt. Editable Markdown brief and saved briefs. |
| Scope Reality Engine | `/scope` | The Round 3 workflow: Paste, Label, Graph, Simulate, Reply, Baseline, Drift. Evidence-backed project graph, parallel builds, frozen baselines and drift. |

Round 3 has its own store, so the Round 2 workspace keeps working unchanged. Both surfaces share the decision catalogue, the API client and IndexedDB storage.

## The three USPs

1. **Find the fork before it becomes work.** One open decision becomes two parallel builds with deliverables, dependencies, new decisions, questions, risks and acceptance tests. AI plans are checked against the agreed, excluded and related scope, and fall back to templates when they break a rule. The simulator invents no hours, prices or dates.
2. **A quote or it didn't happen.** AI proposes labels. Code checks that every quote exists in the source, rejects hedged or negated confirmation, and requires a named human approval for every change.
3. **Leave with a receipt, then watch it move.** Freeze baseline v1 with an approval record. Later client replies become proposed changes. Drift shows exactly what moved since the freeze.

## Scope stages

| Stage | What happens |
|---|---|
| Paste | Paste the request or a long email thread. Up to 20,000 characters. Three built-in samples, or one click for the judge tour demo project. Optional local approval name, default "This browser". |
| Label | Every decision shows its status, origin, evidence and quote. Approve, exclude or edit. Open wording cannot be approved until it is replaced with the agreed answer. |
| Graph | React Flow map of decisions, deliverables, acceptance tests and questions. Search, status filters, node list, focus, fit, minimap, evidence mode, node inspector, graph health and cycle detection. |
| Simulate | Pick one open decision and compare Plan A and Plan B. Gemini proposes two plans with deliverables, dependencies, new decisions, questions, risks and acceptance tests; Groq is the fallback. Code validates that the plans differ in one decision, keep agreed and excluded scope intact, link every deliverable, keep shared deliverables identical and never include hours, prices or dates. If AI is unavailable or a rule fails, the labelled template plans are shown. Counts and the diff are always computed in the browser. |
| Reply | Paste the client reply. Each proposal quotes the reply and waits for accept, reject, clarify, defer or edit. A change to agreed scope warns that the decision must be approved again. |
| Baseline | Freeze a version with a note, the local name and the time. Tabs: Receipt, Evidence, History, Export. A baseline is never edited; later work makes a new version. |
| Drift | Compare the live graph with the latest baseline. Status, wording, evidence, added, removed and relation changes are listed with counts. Each client message is classified as an addition, removal, modification, contradiction or deferral, with its exact quote, and can be accepted, rejected, clarified, deferred or edited. Accepting after a freeze creates the next baseline version and keeps the old one. |

## Status model

Round 2 uses four labels. Round 3 uses graph statuses.

| Round 2 | Round 3 | Meaning |
|---|---|---|
| Confirmed | `stated` | The client said it and the quote is verified. A person must still approve it. |
| Unclear | `open` | Mentioned, but open to more than one meaning. |
| Missing | `open` | Not mentioned, but needed to define the work. |
| Excluded | `excluded` | The client explicitly ruled it out. |

Approved, proposed, deferred and conflicted are extra graph states. An approval is recorded with a display name, a timestamp and a node history entry.

### Checks run in code, not by the model

- The response must match the Zod schema.
- A quote must appear in the source text, or the item stays open.
- Hedged statements stay open. Negated statements never become positive requirements.
- A bare "yes" or "sounds good" creates no requirement.
- An open decision cannot be approved until its wording is edited.
- Approving through a plain status setter is rejected; only the approval path records an actor and a time.
- Graph invariants check missing endpoints, dependency cycles, excluded producers, unsupported approvals and approved inferences.
- A client change never applies itself. Accept, reject, clarify, defer or edit is a recorded verdict.
- A reply cannot be read while another change is still pending.

These checks reduce errors. They do not prove an interpretation is correct. Human review remains part of the workflow.

## Try the demo

### Round 3, deterministic rules mode

Start the backend with `LLM_MODE=rules`, open `/scope`, and paste:

> I want a modern website for my restaurant. Customers should be able to book tables soon. We will provide the menu.

You should see booking, visual style and launch date as open, the menu supplier as stated, and payment, pages and finish line as missing. Paste the client reply:

> Customers must choose a time slot. We don't need online payment. Launch by 20 January. The design might be simple.

The engine proposes four changes. Accept booking, payment and launch, reject style, approve booking and launch, and freeze baseline v1. Exact reference answers, quotes and the 9-item drift check are in [docs/benchmark.md](docs/benchmark.md).

### Round 2, same request

Paste the same request in `/workspace` and follow the five steps. The receipt shows agreed scope, open decisions, blockers and an editable Markdown brief.

The three built-in samples use clearly labelled deterministic results. Other requests use Gemini with Groq fallback when configured. If no provider is configured, the labelled rules engine answers. If configured providers fail, the API returns `AI_UNAVAILABLE` and keeps the text.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Graph | React Flow (`@xyflow/react`) with Dagre layout |
| UI | Radix UI, lucide-react, Motion |
| Client state | Zustand with a Dexie-backed persistence adapter |
| Storage | IndexedDB (`briefready` database, `projects` and `meta` tables) |
| Backend | Express 5, TypeScript |
| Validation | Zod |
| Backend security | helmet, express-rate-limit |
| AI (primary) | Google Gemini through `@google/genai` |
| AI (fallback) | Groq, OpenAI-compatible API over native `fetch` |
| Offline fallback | Labelled rule-based engine |
| Testing | Vitest, Playwright, axe-core |
| Hosting | Vercel (two projects), GitHub |

There is no account, database server, payment or chat integration. Projects stay in this browser.

## Repository layout

```text
BriefReady/
  backend/
    api/                 Vercel entry point
    src/routes/          health, analyze, reply
    src/domain/          decision catalogue, rules engine, samples
    src/llm/             providers, prompts, JSON schema
    src/validators/      quote, hedge, negation and conflict checks
    tests/
    vercel.json
  frontend/
    app/                 landing, workspace, scope, briefs
    components/scope/    seven stages, graph, receipt, drift
    lib/scope/           schema, graph, build, simulate, baseline, store
    lib/storage/         Dexie database, repository, migration
    tests/               Vitest and Playwright
  docs/
    architecture.md
    benchmark.md
    deployment.md
    progress.md
    submission.md
    ai-disclosure.md
  scripts/check-comments.mjs
  package.json
  README.md
```

## Getting started

### Prerequisites

- Node.js 24.x and npm
- Git
- A Gemini API key (optional)

### 1. Install

```bash
git clone https://github.com/janhaviphale18/BriefReady.git
cd BriefReady
npm install --prefix backend
npm install --prefix frontend
```

### 2. Configure the backend

Copy `backend/.env.example` to `backend/.env` (PowerShell: `Copy-Item backend/.env.example backend/.env`).

To enable Gemini, create a key at <https://aistudio.google.com/apikey> and set `GEMINI_API_KEY`. Groq is optional; create a key at <https://console.groq.com/keys> and set `GROQ_API_KEY`.

Without a key, `LLM_MODE=auto` uses the offline rules engine. Use `LLM_MODE=rules` for a deterministic local demo.

### 3. Start both apps

```bash
npm run dev:backend
```

In a second terminal:

```bash
npm run dev:frontend
```

Open <http://localhost:3000>. The frontend proxies `/api/*` to `BACKEND_URL`, which defaults to `http://localhost:8080`. Check <http://localhost:8080/api/health>.

## Environment variables

### Backend (`backend/.env`)

| Variable | Default | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | empty | Enables Gemini. Never commit it. |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Primary Gemini model |
| `GEMINI_FALLBACK_MODEL` | `gemini-3.5-flash-lite` | Gemini retry model |
| `GROQ_API_KEY` | empty | Optional secondary provider |
| `GROQ_MODEL` | `openai/gpt-oss-20b` | Groq fallback model |
| `AI_PRIMARY_PROVIDER` | `gemini` | First provider tried |
| `AI_FALLBACK_PROVIDER` | `groq` | Second provider, or `none` |
| `LLM_MODE` | `auto` | `auto`, `gemini` or `rules` |
| `AI_TIMEOUT_MS` | `25000` | Timeout per model attempt |
| `RATE_LIMIT_MAX` | `20` | Requests per 15 minutes per browser |
| `PORT` | `8080` | Local Express port |

### Frontend (`frontend/.env.local`)

| Variable | Default | Purpose |
|---|---|---|
| `BACKEND_URL` | `http://localhost:8080` | Target of the `/api/*` rewrite, no trailing slash |

Model access and free-tier limits can differ by account and region. Change the model variables if a model is unavailable.

## Scripts

Run from the repository root.

| Command | Description |
|---|---|
| `npm run dev:backend` | Start the Express API with `tsx watch` |
| `npm run dev:frontend` | Start Next.js in development |
| `npm run typecheck` | Type-check backend and frontend |
| `npm run lint` | ESLint for backend and frontend |
| `npm run check:comments` | Fail on code comments |
| `npm test` | Backend and frontend Vitest suites |
| `npm run test:contract` | Contract fixtures only |
| `npm run build` | Build backend with `tsc` and frontend with Next.js |
| `npm run test:e2e` | Playwright journeys for Round 2 and Round 3 |
| `npm run verify` | Typecheck, lint, comment gate, tests and build |

Playwright starts both servers with `LLM_MODE=rules`, so it needs no API key. Set `CI=1` to force fresh servers.

## API

| Route | Purpose |
|---|---|
| `POST /api/analyze` | `{ request }` returns labelled requirements, vague terms, fork cards and a notice |
| `POST /api/reply` | `{ request, reply, requirements }` returns proposals with quotes, warnings and follow-ups |
| `POST /api/simulate` | `{ decision, agreed, excluded, related }` returns two validated AI plans, or `source: "template"` with `plans: null` for the browser's template fallback |
| `GET /api/health` | Mode, provider configuration, extraction capability and saved sample count |

Responses include `engine`, `provider`, `model`, `attempts`, `saved`, `sample` and `notice` so the interface can say which provider answered and whether a result is rule-based or a sample. Simulation responses add `source` and `plans`; successful plans are labelled `From AI (provider, model)` and fallback plans `From templates`.

If every provider fails on analysis or reply, the API returns `AI_UNAVAILABLE` and the user's text stays in the browser. Simulation is different: it returns a successful response with `source: "template"` and `plans: null`, so the simulator can show its labelled template plans instead of blocking the journey.

## Testing

```bash
npm run typecheck
npm run lint
npm run check:comments
npm test
npm run build
```

Run the browser journeys with fresh rules-mode servers:

```powershell
$env:CI="1"
npm --prefix frontend run test:e2e
```

Coverage includes quote verification, hedge and negation guards, graph invariants and cycles, template expansion, plan diffs and source labels, AI plan mapping, schema and semantic validation, provider fallback, validation-error retry, template fallback, applying AI plans, graph search and evidence mode, change kinds including deferral, clarify and edit verdicts, next-version freeze, undo and redo, approval guards, baseline freeze and drift, export/import, legacy migration, storage, API contracts, Round 2 workflows, the full Round 3 journey, the judge-tour demo and an axe serious/critical check.

## Privacy and security

- The request, reply and compact simulation context are sent to Gemini, or to Groq when Gemini fails, only when the user presses a check, read or simulate action.
- The server does not log request text and does not store it. Projects live in the browser's IndexedDB and are lost if site data is cleared.
- API keys are read only by the backend.
- Input size limits, request size limits, rate limiting and `helmet` headers are enabled.
- Client text is treated as untrusted data in every prompt. Quotes must exist in the source.
- Every scope change requires a named approval with a timestamp.
- Uploaded project files are validated with Zod before they replace anything.

## Known limitations

- English only. Scope analysis covers website work, not internal business systems such as accounting, stock or staff rota software.
- The rules engine is conservative and is not an AI substitute. The UI labels it "Rules engine · limited extraction".
- Detection accuracy has not been measured on a held-back labelled benchmark. No precision or recall number is claimed.
- Saved projects are local to one browser. There is no sync or team workspace.
- A real quote can still be misread, which is why human review stays in the workflow.
- Vercel deployment is documented but not executed from this repository. See [docs/deployment.md](docs/deployment.md).
- No currency, price or date estimate is generated. Nothing is prefilled with an amount or currency.

## Documentation

| Document | Contents |
|---|---|
| [docs/architecture.md](docs/architecture.md) | Data model, storage, migration, flows, invariants and failure strategy |
| [docs/benchmark.md](docs/benchmark.md) | Exact reference answers for the required demo and drift check |
| [docs/deployment.md](docs/deployment.md) | Manual two-project Vercel steps and verification checklist |
| [docs/progress.md](docs/progress.md) | Phase tracking, decisions and known issues |
| [docs/submission.md](docs/submission.md) | Submission summary and verification record |
| [docs/ai-disclosure.md](docs/ai-disclosure.md) | How AI tools were used |

## Team

**Loophole Labs**, built by Janhavi Phale, Symbiosis Institute of Technology, Pune, for the TryHackingMe Hackathon.

## AI disclosure

AI tools assisted with research, strategy, presentation and code generation. All AI output was reviewed by the author. See [docs/ai-disclosure.md](docs/ai-disclosure.md).

## License

MIT. See [LICENSE](LICENSE).

---

*BriefReady: challenge the brief before the work begins.*
