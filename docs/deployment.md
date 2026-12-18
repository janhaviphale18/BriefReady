# Manual deployment to Vercel

BriefReady is shaped for two Vercel projects from one repository: an Express API and a Next.js app that proxies `/api/*` to it. **No Vercel account, build, deployment or live URL has been verified from this repository.** This document records the intended manual steps; treat every deployment detail as untested until you perform it.

## Prerequisites

- A GitHub repository containing this checkout.
- A Vercel account linked to that GitHub account.
- Node.js 24.x locally, matching the `engines` field in the root, backend and frontend manifests.
- Optional Gemini and/or Groq API keys. With no keys, or with `LLM_MODE=rules`, the app runs in deterministic rules mode.
- No `backend/.env` committed. It is ignored; confirm with `git ls-files backend/.env` (it must print nothing).

## 1. Pre-flight checks

Run from the repository root with Node 24:

```bash
npm ci --prefix backend
npm ci --prefix frontend
npm run verify
npm run test:contract
```

`npm run verify` runs `typecheck`, `lint`, `check:comments`, `test` and `build` in that order. To run the browser journey locally against fresh servers in rules mode:

```bash
CI=1 npm --prefix frontend run test:e2e
```

The Playwright config starts the backend on `http://localhost:8080` with `LLM_MODE=rules` and the frontend on `http://localhost:3000` with `BACKEND_URL=http://127.0.0.1:8080`. It does not exercise live AI providers.

Check `git status` before pushing. The unrelated lockfiles and `frontend/next-env.d.ts` are not part of a deployment change unless you intend to commit them.

## 2. Repository CI workflow

`.github/workflows/ci.yml` runs on pushes and pull requests:

1. Checks out the repository and sets up Node 24 with npm caching for both lockfiles.
2. Runs `npm ci --prefix backend` and `npm ci --prefix frontend`.
3. Runs `npm run typecheck`, `npm test` and `npm run build`.
4. Installs Chromium with `npx playwright install --with-deps chromium` in `frontend`.
5. Runs `npm run test:e2e`.

The workflow does not run `lint`, `test:contract` or `check:comments`, and it does not deploy. Those checks are in the root `verify` and `test:contract` scripts for local or separate CI use.

## 3. Backend Vercel project

1. In Vercel, choose **Add New → Project** and import the repository.
2. Set **Root Directory** to `backend`.
3. Set **Framework Preset** to **Other**.
4. Use the build command `npm run build` (already in `backend/vercel.json`) and Node.js 24.x under project settings.
5. Leave `backend/vercel.json` in place:
   - `functions.api/index.js.maxDuration` is `120` seconds.
   - `rewrites` sends `/(.*)` to `/api/index`.
   - `backend/api/index.js` imports `../dist/env.js` then `../dist/app.js` and default-exports the Express app, so `npm run build` (`tsc`) must produce `dist/` before deployment.
6. Add environment variables for Production (and Preview if you use it).

| Variable | Suggested Production value | Notes |
|---|---|---|
| `NODE_ENV` | `production` | Any non-`test` value keeps the rate limiter active. |
| `PORT` | unused on Vercel | Local default is `8080`. The serverless entry uses the platform request handler, not a long-lived listener. |
| `GEMINI_API_KEY` | your Gemini key, or unset | Backend-only secret. Leave unset for rules mode or Groq-only. |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Primary Gemini model. |
| `GEMINI_FALLBACK_MODEL` | `gemini-3.5-flash-lite` | Second Gemini retry model when a single provider is configured. |
| `GROQ_API_KEY` | your Groq key, or unset | Backend-only secret. Leave unset for rules mode or Gemini-only. |
| `GROQ_MODEL` | `openai/gpt-oss-20b` | Groq primary and single-provider retry model. |
| `AI_PRIMARY_PROVIDER` | `gemini` | `gemini` or `groq`. |
| `AI_FALLBACK_PROVIDER` | `groq` | `gemini`, `groq` or `none`. |
| `LLM_MODE` | `auto` | `auto`, `gemini` or `rules`. Use `rules` to force offline rules regardless of keys. |
| `AI_TIMEOUT_MS` | `15000` | Integer 5,000–60,000; per-provider attempt timeout. Example keeps retries inside the 120-second function limit. |
| `RATE_LIMIT_MAX` | `20` | Integer 1–200; max `/api/analyze`, `/api/reply`, `/api/simulate` requests per client per 15-minute window. |

7. Deploy and note the production backend origin, for example `https://<backend-project>.vercel.app` (placeholder only).
8. Open `https://<backend-project>.vercel.app/api/health`. Expect JSON with `ok: true` and the configured mode/provider/model metadata. It must not expose secret values.
9. If deployment protection intercepts API or browser requests, disable authentication protection for the production deployment in Vercel project settings.

Deployment-time model names and provider account access are not verified by this repository. A `/api/health` response reporting configured models does not prove a provider call will succeed.

## 4. Frontend Vercel project

1. In Vercel, choose **Add New → Project** and import the same repository again.
2. Set **Root Directory** to `frontend`.
3. Keep the **Next.js** framework preset and Node.js 24.x.
4. Add this environment variable for Production (and Preview if used), before deploying:

| Variable | Value | Notes |
|---|---|---|
| `BACKEND_URL` | `https://<backend-project>.vercel.app` | No trailing slash. Read by `frontend/next.config.ts`; `/api/:path*` rewrites to `${BACKEND_URL}/api/:path*`. Server-side only. |

5. Deploy and note the frontend production origin.
6. Open `https://<frontend-project>.vercel.app/api/health`. The rewrite should return the same health JSON as the backend origin. If not, check `BACKEND_URL` and whether the backend deployment is ready.
7. Old routes are permanent redirects declared in `frontend/next.config.ts`:
   - `/scope` and `/scope/*` → `/workspace`
   - `/briefs` and `/briefs/*` → `/projects`

## 5. Private-window verification checklist

Use a fresh private/incognito window so no local browser state hides a failure.

- [ ] `https://<frontend-project>.vercel.app/api/health` returns `ok: true`.
- [ ] `/` loads, shows the hero "Turn unclear requests into clear, controlled projects.", the "Create a project" and "See how it works" links, the six feature cards and the seven-stage strip.
- [ ] The header has only **Workspace** and **Projects** navigation links.
- [ ] `/workspace` opens on the Paste stage with the seven-stage rail (Paste, Label, Graph, Simulate, Reply, Baseline, Drift).
- [ ] `/projects` shows the browser-saved project library (empty state or saved projects) with "Saved in this browser." context.
- [ ] `/scope` redirects to `/workspace`; `/briefs` redirects to `/projects`.
- [ ] On Paste, choose the Bakery guided example (or select the Bakery sample), set an approval name if desired, and click **Check the request**. In rules mode the notice must say it is a rules result, not an AI call; in AI mode it must show the actual engine returned by the API. A failure must keep the draft text.
- [ ] On Label, check decision statuses, origins and quotes. Approve a stated item and try approving an unanswered open item (it should be refused until edited).
- [ ] On Graph, confirm the graph renders, search and evidence mode work, and health issues are visible.
- [ ] On Simulate, choose an open decision, compare Plan A/B, and select a plan. The notice must state that its deliverables are proposed, not approved. The source label must say `From templates` or `From AI (provider, model)` as appropriate.
- [ ] On Reply, paste a client reply (for example a sentence moving the launch date), confirm changes are proposed with quotes and wait for a decision, accept one, and reject the rest. Accepting a manual exclusion should remain blocked.
- [ ] On Baseline, freeze v1 and confirm the receipt shows the approver, time and note. Check the Receipt, Evidence, History and Export tabs.
- [ ] On Drift, confirm drift compares against the latest baseline. Accept a client change while on Drift and confirm the next baseline is frozen, the previous version is kept and drift resets.
- [ ] Reload the page and confirm the project persists in this browser. Open `/projects` and confirm it is listed.
- [ ] Download the project JSON and a Markdown receipt; confirm the JSON parses and the receipt reads sensibly.
- [ ] Test a phone-width viewport and check that the stage rail, forms and buttons remain usable.
- [ ] Check browser dev tools for console errors and failed network requests.

## 6. Operational behaviour and limits

- **Stateless backend.** No database, accounts or server-side project storage. A serverless restart loses nothing because there is nothing server-side to lose.
- **Browser-only storage.** Projects live in IndexedDB database `briefready` (tables `projects`, `meta`); workspace state persists under Zustand key `briefready-scope-v1`; legacy localStorage keys are preserved for migration. Clearing site data removes projects unless exported.
- **Rate limiting is per process.** `express-rate-limit` uses an in-memory fixed 15-minute window. On serverless it is neither global across instances nor persistent across cold starts; `trust proxy` is `1`. The limiter is skipped only when `NODE_ENV === "test"`. Do not rely on it as the only abuse control for a public deployment.
- **Body and timeout bounds.** JSON request bodies are capped at 32 KB. The browser POST client times out at 110 seconds and health checks at 10 seconds. In Vercel, the function `maxDuration` is 120 seconds; `AI_TIMEOUT_MS` defaults locally to 25,000 ms and the table above uses 15,000 ms. At most three model calls are made per `generateJson` call; `/api/simulate` can make two `generateJson` calls when semantic validation triggers a second try.
- **Failures.** Analyze and reply return 503 `AI_UNAVAILABLE` when all eligible AI attempts fail; the browser keeps the draft. Simulate returns 200 with `source: "template"`, `plans: null` and a notice on rules mode, semantic failure or provider failure, so the template plans render. A 429 returns a readable message and keeps the draft.
- **No auth.** The API has no user authentication. Anyone who can reach the backend can call analyze, reply and simulate up to platform and rate-limit controls. Add access controls appropriate to your deployment if it is public.
- **Secrets.** Provider keys belong only in backend environment variables. Never expose them through `NEXT_PUBLIC_*` variables or commit `backend/.env`.
- **Logging.** Backend logs carry provider/model/attempt metadata, timings, boolean flags and redacted error messages; request, reply and project text are not logged. Provider error messages are passed through secret redaction.

## 7. Rollback

Vercel keeps earlier deployments.

1. Open the affected Vercel project → **Deployments**.
2. Choose a known-good deployment and promote it to Production (instant rollback).
3. If backend and frontend changed together, roll both back together so `/api` contracts match.
4. Re-open `/api/health` and the main workspace route.

There are no server-side database migrations to undo. Project data stays in each browser, and the export format carries `schemaVersion`; legacy localStorage blobs are left untouched by migration. If a future schema change is rolled back, export projects first in case older code cannot read newer project files.

## 8. Not verified

- No Vercel deployment, build, function invocation, function duration or protection setting has been exercised from this checkout. No URL is claimed.
- No live Gemini or Groq request has been verified with real credentials; provider tests and route tests use mocked adapters.
- No Lighthouse audit has been run. Playwright axe checks are limited to serious/critical scans on the homepage and the end of the guided bakery journey.
- The original prompt and literal Issue IDs from an earlier request are unavailable in this workspace, so implementation cannot be traced to those IDs.
- The pottery studio sample text in this repository is inferred; the original fixture wording is unavailable.
