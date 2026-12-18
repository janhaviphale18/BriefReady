# Deployment

BriefReady deploys as two Vercel projects from this repository:

1. **Backend project** (root directory `backend`): Express API exposed as one Vercel function through `backend/api/index.js`, with `backend/vercel.json` providing the build command, function duration (`maxDuration: 120`) and catch-all rewrite to `/api/index`.
2. **Frontend project** (root directory `frontend`): Next.js app. `frontend/next.config.ts` rewrites `/api/:path*` to `${BACKEND_URL}/api/:path*` and permanently redirects legacy `/scope*` and `/briefs*` routes.

No deployment has been executed from this checkout and no live URL is claimed. The steps below are the manual procedure to perform in Vercel.

## Prerequisites

- Vercel account and CLI or dashboard access (not required for local verification).
- A Git remote containing this repository; push the local branch first (the workspace instructions used here were to commit locally and not push, so pushing and deploying are separate manual steps).
- Gemini and/or Groq API keys.
- Node.js 24.x locally for verification before deploying.

## 1. Deploy the backend project

In Vercel, create a project from the repository with:

- **Root Directory**: `backend`
- **Framework Preset**: Other
- **Build Command**: `npm run build` (runs `tsc -p tsconfig.build.json`; `vercel.json` also declares it)
- **Install Command**: default `npm install` in `backend`
- **Output Directory**: leave default; `api/index.js` imports `../dist/env.js` and `../dist/app.js`
- **Node.js Version**: 24.x

Backend environment variables (Vercel Project Settings -> Environment Variables):

| Variable | Required | Notes |
|---|---|---|
| `GEMINI_API_KEY` | For Gemini | Keep secret; never prefix with `NEXT_PUBLIC_`. |
| `GROQ_API_KEY` | For Groq fallback | Keep secret. |
| `GEMINI_MODEL` | Optional | Default `gemini-3.5-flash-lite`. |
| `GEMINI_FALLBACK_MODEL` | Optional | Default `gemini-3.5-flash-lite`. |
| `GROQ_MODEL` | Optional | Default `openai/gpt-oss-20b`. |
| `AI_PRIMARY_PROVIDER` | Optional | Default `gemini`; `gemini` or `groq`. |
| `AI_FALLBACK_PROVIDER` | Optional | Default `groq`; `gemini`, `groq` or `none`. |
| `LLM_MODE` | Optional | Default `auto`; use `rules` only for an intentionally non-AI deployment. |
| `AI_TIMEOUT_MS` | Optional | Default `25000`; 5000-60000. |
| `RATE_LIMIT_MAX` | Optional | Default `20` requests per 15-minute window per client. |
| `PORT` | Not needed | Vercel supplies its own port; `PORT` is for local runs only. |

Do not commit `backend/.env`. `backend/src/env.ts` loads `backend/.env` locally when present; on Vercel the platform environment variables are used.

After deployment, note the backend HTTPS origin (for example `https://<backend-project>.vercel.app`) and verify:

```powershell
Invoke-RestMethod https://<backend-project>.vercel.app/api/health
```

Check `ok: true`, provider configured flags, `mode`, models and capabilities. The endpoint returns no secrets. If keys are missing, `mode` will be `rules` in `auto` mode and real AI calls will not be used.

## 2. Deploy the frontend project

Create a second Vercel project from the same repository with:

- **Root Directory**: `frontend`
- **Framework Preset**: Next.js
- **Build Command**: default (`next build`)
- **Install Command**: default `npm install` in `frontend`
- **Node.js Version**: 24.x

Frontend environment variable:

| Variable | Value | Notes |
|---|---|---|
| `BACKEND_URL` | `https://<backend-project>.vercel.app` | Server-side value read by `next.config.ts` at build/runtime config evaluation. No trailing slash. Do not add secrets. |

The frontend project must not receive `GEMINI_API_KEY` or `GROQ_API_KEY`. All provider calls happen through the rewritten `/api/*` path to the backend project.

Redeploy the frontend if `BACKEND_URL` changes because the rewrite target is read by `next.config.ts`.

## 3. Manual post-deploy checks

1. Open `/` and confirm the homepage loads with the six capability sections and links.
2. Open `/scope` and `/briefs`; confirm permanent redirects to `/workspace` and `/projects`.
3. Open `/workspace`, use a sample request, and confirm `Check the request` works. In AI mode the notice should not claim rules mode; in rules mode it should clearly say rules/template.
4. Check `/api/health` through the frontend origin (`https://<frontend-project>.vercel.app/api/health`) to verify the rewrite reaches the backend.
5. Run one small analyze/label flow and confirm evidence labels show "Quote found" and either support "(AI-checked)" or "Not checked" honestly.
6. Confirm the project library saves in browser IndexedDB and that export/import works.
7. Check a client reply flow and confirm proposals require explicit acceptance; an already confirmed item must show "Accept and re-approve".
8. Freeze a baseline, open Drift, add a change, accept it, freeze the next version, and download the change order.

These are manual smoke checks; they are not automated against Vercel from this checkout.

## Local-only evaluation is not deployment

`npm run eval:fixtures` evaluates the two fixture journeys against a local backend using real provider keys. It explicitly refuses to run in CI and is not part of `npm run verify`. It does not deploy, does not test Vercel functions, and does not validate any live URL.

## Unverified deployment items

- No Vercel project has been created or deployed from this workspace.
- Vercel function runtime behaviour (cold starts, 120 s max duration, rate-limit IP handling behind Vercel proxies) has not been observed live.
- `trust proxy` is set in `backend/src/app.ts` for Express rate limiting behind proxies, but live behaviour is unverified.
- No custom domain, HTTPS certificate or production environment variable configuration has been applied.
- No Lighthouse audit has been run.
