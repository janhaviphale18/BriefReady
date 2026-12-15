# Manual deployment

BriefReady deploys as two Vercel projects from one GitHub repository. Nothing in this document has been executed against a Vercel account. No URL is claimed. Follow the steps and record the real URLs yourself.

## Before you start

- A GitHub account and an empty repository for this checkout.
- A Vercel account connected to that GitHub account.
- Node.js 24 locally.
- A Gemini API key if you want live AI. The app still runs in rules mode without one.

## 1. Push the repository

From the repository root:

```powershell
git status
git add -A
git commit -m "chore: prepare BriefReady for deployment"
git remote add origin https://github.com/<your-account>/<your-repo>.git
git push -u origin main
```

Do not commit `backend/.env`. It is ignored. Check `git status` and `git ls-files backend/.env` before pushing; the second command must return nothing.

## 2. Deploy the backend

1. In Vercel, choose **Add New → Project** and import the repository.
2. Set **Root Directory** to `backend`.
3. Set **Framework Preset** to **Other**.
4. Leave the build command as `npm run build`. The repository `backend/vercel.json` sets the function duration to 120 seconds and rewrites every path to `api/index`.
5. Under **Settings → General → Node.js Version**, choose **24.x**.
6. Add these environment variables for Production (and Preview if you use it):

| Name | Value |
|---|---|
| `GEMINI_API_KEY` | your key |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` |
| `GEMINI_FALLBACK_MODEL` | `gemini-3.5-flash-lite` |
| `GROQ_API_KEY` | optional key |
| `GROQ_MODEL` | `openai/gpt-oss-20b` |
| `AI_PRIMARY_PROVIDER` | `gemini` |
| `AI_FALLBACK_PROVIDER` | `groq` or `none` |
| `LLM_MODE` | `auto` |
| `AI_TIMEOUT_MS` | `15000` |
| `RATE_LIMIT_MAX` | `20` |

7. Deploy. Copy the production URL, for example `https://briefready-api.vercel.app`.
8. Open `https://<backend-url>/api/health`. It must return `ok: true` and the expected `mode`, `extraction` and provider fields.
9. If Vercel asks for a login when you open that URL, turn off **Settings → Deployment Protection → Vercel Authentication** for the production deployment.

Keep `AI_TIMEOUT_MS=15000` so the three-attempt cap fits inside the 120-second function limit.

## 3. Deploy the frontend

1. In Vercel, choose **Add New → Project** and import the same repository again.
2. Set **Root Directory** to `frontend`.
3. Keep the **Next.js** framework preset.
4. Under **Settings → General → Node.js Version**, choose **24.x**.
5. Add this environment variable for Production (and Preview if you use it):

| Name | Value |
|---|---|
| `BACKEND_URL` | `https://<backend-url>` with no trailing slash |

6. Deploy. Copy the frontend production URL.
7. Turn off **Deployment Protection → Vercel Authentication** for the frontend production deployment as well.
8. Open `https://<frontend-url>/api/health`. The Next.js rewrite must return the same JSON as the backend URL. If it does not, `BACKEND_URL` is wrong or the backend deployment is still building.

## 4. Verify in a private window

Use an incognito or private window so no local state hides a failure.

- [ ] `/api/health` on the frontend returns `ok: true`.
- [ ] The landing page loads and the main navigation shows Workspace, Scope and My briefs.
- [ ] `/scope` shows the Paste stage and the seven-stage rail.
- [ ] Paste the restaurant sample, check it, and confirm the result says either "AI extraction · Gemini" or "Sample request · rules engine" or "Rules engine · limited extraction". It must not claim AI when rules mode answered.
- [ ] Approve Content supplier.
- [ ] Open Graph and confirm the graph renders with nodes and relations.
- [ ] Open Simulate and choose a plan. Confirm the notice says deliverables are proposed, not approved.
- [ ] Read the demo reply from [benchmark.md](benchmark.md), accept one change, and confirm "Change accepted."
- [ ] Freeze baseline v1 and confirm the Receipt tab shows the approval name and time.
- [ ] Open Drift and confirm the drift summary loads.
- [ ] Reload the page and confirm the project is still open.
- [ ] Open Projects and confirm the project is listed.
- [ ] Download the project file and confirm it parses as JSON.
- [ ] Run the same quick pass on `/workspace` to confirm Round 2 still works.
- [ ] Use a phone-width window and confirm the stage rail and buttons remain usable.
- [ ] Check the browser console for errors and failed requests.

## 5. Limits to expect

- Saved projects live in the browser's IndexedDB. Clearing site data removes them. Two different browsers do not share projects.
- The backend is stateless. There is no account, database, payment or chat integration.
- The free Vercel and AI provider tiers can change. Rate limits return a readable error and keep the user's text.
- If both AI providers fail, the API returns `AI_UNAVAILABLE`. It does not substitute a rules result or a sample.
- Migration from Round 2 runs once per browser. Migrated quotes stay `unverified` until re-checked.

## 6. Rollback

1. In Vercel, open the project → **Deployments**.
2. Find the last known-good deployment and choose **Promote to Production**.
3. Repeat for the other project if both changed.
4. Re-open `/api/health` and the two verification URLs.

## 7. What is not verified

- No deployment was performed by the build environment. No live URL exists in this repository.
- Vercel's current UI labels, free-tier limits and model availability can differ from this document.
- The backend function duration and the 15-second per-attempt timeout are configured but not measured on Vercel.
