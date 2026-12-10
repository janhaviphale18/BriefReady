# BriefReady

BriefReady turns a vague client request into a scope receipt before the work starts. Paste the message, label every decision, see the two builds the same words allow, read the client reply, and leave with a receipt that separates agreed scope from open decisions.

No account. No database. Saved briefs stay in the browser.

## The required demo

Paste:

> I want a modern website for my restaurant. Customers should be able to book tables soon. We will provide the menu.

The check should show booking, style and date as Unclear, the menu supplier as Confirmed, and payment, pages and finish line as Missing.

Paste the reply:

> Customers must choose a time slot. We don't need online payment. Launch by 20 January. The design might be simple.

Approve booking, launch and payment; reject the style proposal. The receipt then shows booking and the date as Confirmed, payment as Excluded and style as Unclear. The style decision stays open in the receipt and checklist.

The three built-in samples have a saved, clearly labelled rule-based result. Other requests are checked live with Gemini, falling back to Groq if Gemini fails, or with the labelled offline rules engine when no AI provider is configured.

## Stack

- Frontend: Next.js 16, React 19, TypeScript, Tailwind CSS 4, Radix UI, lucide-react, Motion, Zustand with browser persistence.
- Backend: Express 5, Zod, helmet, express-rate-limit, `@google/genai`, Groq's OpenAI-compatible API over native `fetch`.
- Tests: Vitest for backend and frontend domain code, one Playwright end-to-end journey.
- Deployment: two Vercel projects (frontend and backend) from one GitHub repository.

## Run locally

Requirements: Node.js 22 or newer and npm.

```bash
npm install --prefix backend
npm install --prefix frontend
```

### Add AI provider keys

Gemini is the primary provider. Groq is optional and becomes the automatic fallback when Gemini fails.

1. Open <https://aistudio.google.com/apikey> in a browser.
2. Sign in with the Google account that should own the API usage.
3. Choose **Create API key** and select or create a Google Cloud project when prompted.
4. Copy the key. Do not paste it into chat, source code or a commit.
5. Create `backend/.env` from `backend/.env.example` and set:

```dotenv
GEMINI_API_KEY=your-key-here
GEMINI_MODEL=gemini-3.8-flash
GEMINI_FALLBACK_MODEL=gemini-3.5-flash-lite
GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-20b
AI_PRIMARY_PROVIDER=gemini
AI_FALLBACK_PROVIDER=groq
LLM_MODE=auto
PORT=8080
```

6. Optional: create a Groq key at <https://console.groq.com/keys>, set `GROQ_API_KEY`, and keep `GROQ_MODEL=openai/gpt-oss-20b`. The app starts and Gemini works without this key.
7. Start the backend and call `http://localhost:8080/api/health`. It reports `aiConfigured`, the selected providers, each provider's configured state and the active model names.

If no key is set, `LLM_MODE=auto` uses the offline rules engine. If Gemini fails while Groq is configured, the same request is sent to Groq and the response reports `provider: "groq"`. If both fail, the API returns `AI_UNAVAILABLE` and the user's text stays in the browser. Force the deterministic engine with `LLM_MODE=rules` for a local demo.

Model access and free-tier limits can differ by account and region. Change `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL` or `GROQ_MODEL` in `backend/.env`; the rest of the app does not need to change.

### Start both apps

Terminal 1:

```bash
npm run dev:backend
```

Terminal 2:

```bash
npm run dev:frontend
```

Open <http://localhost:3000>. The Next.js server proxies `/api/*` to `BACKEND_URL`, which defaults to `http://localhost:8080`.

## Environment variables

Backend (`backend/.env`):

| Variable | Default | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | empty | Enables Gemini. Never commit it. |
| `GEMINI_MODEL` | `gemini-3.8-flash` | Primary Gemini model. |
| `GEMINI_FALLBACK_MODEL` | `gemini-3.5-flash-lite` | Gemini-only retry model. |
| `GROQ_API_KEY` | empty | Optional secondary provider. Never commit it. |
| `GROQ_MODEL` | `openai/gpt-oss-20b` | Groq model used for fallback. |
| `AI_PRIMARY_PROVIDER` | `gemini` | First provider attempted: `gemini` or `groq`. |
| `AI_FALLBACK_PROVIDER` | `groq` | Second provider: `gemini`, `groq` or `none`. |
| `LLM_MODE` | `auto` | `auto`, `gemini` or `rules`. `gemini` forces the AI path for legacy setups. |
| `AI_TIMEOUT_MS` | `25000` | Timeout for each model attempt, 5–60 seconds. |
| `RATE_LIMIT_MAX` | `20` | Requests per 15 minutes per browser. |
| `PORT` | `8080` | Local Express port. |

Frontend (`frontend/.env.local`):

| Variable | Default | Purpose |
| --- | --- | --- |
| `BACKEND_URL` | `http://localhost:8080` | Target of the Next.js `/api/*` rewrite. No trailing slash. |

On Vercel, set `AI_TIMEOUT_MS=15000` for the backend so three attempts fit inside the 60-second function limit.

## Commands

From the repository root:

| Command | What it does |
| --- | --- |
| `npm run typecheck` | Type-checks backend and frontend. |
| `npm test` | Runs backend and frontend Vitest suites. |
| `npm run build` | Builds the backend with `tsc` and the frontend with Next.js. |
| `npm run test:e2e` | Runs the Playwright demo journey. |
| `npm run dev:backend` | Starts the Express API with `tsx watch`. |
| `npm run dev:frontend` | Starts Next.js in development. |

The Playwright test starts both servers itself with `LLM_MODE=rules`, so it does not need a Gemini key.

## API

| Route | Purpose |
| --- | --- |
| `POST /api/analyze` | `{ request }` → labelled requirements, vague terms and fork cards. |
| `POST /api/reply` | `{ request, reply, requirements }` → proposals with exact quotes, warnings and follow-ups. |
| `GET /api/health` | Provider mode, configured providers, model names, saved sample count and current time. |

Requests are validated with Zod. Responses carry `engine`, `provider`, `model`, `attempts`, `saved` and `notice` fields so the UI can label the provider that actually answered, rule-based results and saved samples honestly.

## Deploy to GitHub and Vercel

### 1. Create the GitHub repository

1. Sign in at <https://github.com>.
2. Choose **New repository**, name it `briefready`, and keep it private or public.
3. Do not add another README, `.gitignore` or licence; this repository already has them.
4. In this checkout, run:

```bash
git remote add origin https://github.com/YOUR-USERNAME/briefready.git
git branch -M main
git push -u origin main
```

`YOUR-USERNAME` is the only value to replace. GitHub will ask for a credential or a personal access token if Git is not already signed in.

### 2. Deploy the backend project

1. In Vercel choose **Add New → Project** and import the GitHub repository.
2. Set **Root Directory** to `backend`.
3. Set **Framework Preset** to **Other**. Leave the build command as the repository default; the backend `vercel.json` runs `npm run build` and exposes `api/index.js`.
4. Add these Environment Variables for Production, Preview and Development:

```text
GEMINI_API_KEY=your-key-here
GEMINI_MODEL=gemini-3.8-flash
GEMINI_FALLBACK_MODEL=gemini-3.5-flash-lite
GROQ_API_KEY=your-groq-key-here
GROQ_MODEL=openai/gpt-oss-20b
AI_PRIMARY_PROVIDER=gemini
AI_FALLBACK_PROVIDER=groq
LLM_MODE=auto
AI_TIMEOUT_MS=15000
RATE_LIMIT_MAX=20
```

5. Deploy, then open `https://YOUR-BACKEND.vercel.app/api/health`. It should return `ok: true`.

The backend `vercel.json` allows up to 60 seconds for the function. The rewrite sends every path to the Express app.

### 3. Deploy the frontend project

1. Import the same repository into a second Vercel project.
2. Set **Root Directory** to `frontend`.
3. Keep the framework preset as **Next.js**.
4. Add `BACKEND_URL=https://YOUR-BACKEND.vercel.app` for Production, Preview and Development.
5. Deploy, then open `https://YOUR-FRONTEND.vercel.app`.

The Next.js rewrite sends `/api/analyze`, `/api/reply` and `/api/health` to the backend, so the browser never needs a separate CORS setup.

### 4. Turn off deployment protection and verify

1. In each Vercel project open **Settings → Deployment Protection**.
2. Set Vercel Authentication to **Disabled** for the Production deployment. Keep it on for previews if you prefer.
3. Open the frontend URL in a private/incognito window. Confirm the landing page loads without a Vercel login.
4. Run the restaurant demo end to end and confirm the receipt appears.
5. Open the backend health URL in the same incognito window.

If the frontend shows a connection error, check that `BACKEND_URL` has no trailing slash and that the backend deployment is healthy.

## Privacy and AI

Requests and replies are sent to Google Gemini, or to Groq when Gemini fails, only when the user presses **Check the request** or **Read the reply**. The app does not log request text, does not store it on the server, and keeps saved briefs in the browser's local storage. The input carries the warning: “Your text is sent to Google Gemini or Groq only when you press check. Don't paste confidential or personal details.”

AI proposes labels and proposals. Code checks that every quote appears in the source text and rejects hedged or negated confirmation. The freelancer approves, edits or rejects every change.

See [docs/ai-disclosure.md](docs/ai-disclosure.md) for the full disclosure.

## Limitations

- The app is English-only.
- The rules engine is deterministic and deliberately conservative; it is not an AI substitute.
- The brief is not a contract or legal advice.
- Saved briefs are local to one browser and are lost if site data is cleared.
- Free-tier rate limits and model availability are controlled by Google and Groq and can change. If a provider is rate-limited or unavailable, the fallback or the honest `AI_UNAVAILABLE` error is used.
- Deployment was not performed from the build environment because no Vercel or GitHub credentials were available. The manual steps above are the complete path.

## Documentation

- [Submission notes](docs/submission.md)
- [Architecture](docs/architecture.md)
- [AI disclosure](docs/ai-disclosure.md)
