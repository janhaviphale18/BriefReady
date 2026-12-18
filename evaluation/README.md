# Fixture evaluation

This directory holds the two fixture journeys and their explicit expected outcomes:

- `bakery.json` — cake ordering, gallery/about pages and a March launch; the reply removes the gallery and refines the launch date.
- `pottery-studio.json` — class booking, content, a March launch, hosting and an undecided shop; the reply removes the shop and modifies booking wording.

Run `npm run eval:fixtures` locally with real provider credentials (`GEMINI_API_KEY` and/or `GROQ_API_KEY`) available to the backend environment or `backend/.env`. The script starts the built backend on a local port if no server is already running with `LLM_MODE=auto`, calls the real `/api/analyze`, `/api/verify`, `/api/reply` and `/api/simulate` routes, and prints a pass/fail table with provider and model.

Rules:

- Local only. The script refuses to run when `CI` is set and is not part of `npm run verify`.
- If no real provider is configured, every row is reported `SKIP` and the command exits non-zero. Rules-mode or mocked results are never reported as real-provider passes.
- The table never prints API keys or full request/reply text.
- The mocked Vitest suite and the rules-mode route tests are separate. They do not replace this evaluation.
