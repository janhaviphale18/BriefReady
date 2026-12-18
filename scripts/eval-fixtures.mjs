import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checkAnalyze, checkReply, checkSimulate, checkVerify, simulateContext } from "./eval-checks.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

if (process.env.CI) {
  console.error("eval:fixtures is local-only and must not run in CI.");
  process.exit(1);
}

const port = Number(process.env.EVAL_PORT || 8791);
const externalUrl = process.env.EVAL_BACKEND_URL || "";
const base = externalUrl || `http://127.0.0.1:${port}`;
const fixtures = ["bakery.json", "pottery-studio.json"].map((name) =>
  JSON.parse(readFileSync(path.join(root, "evaluation", name), "utf8")),
);
const rows = [];
let child = null;

function addRow(fixture, stage, provider, result, detail) {
  rows.push({ fixture, stage, provider, result, detail });
}

function providerLabel(data) {
  const provider = data?.provider ?? "unknown";
  return data?.model ? `${provider} / ${data.model}` : provider;
}

async function call(pathname, body) {
  const response = await fetch(`${base}${pathname}`, {
    method: body ? "POST" : "GET",
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(120000),
  });
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  return { status: response.status, data };
}

async function health() {
  try {
    const response = await call("/api/health");
    if (response.status === 200 && response.data?.ok) return response.data;
  } catch {
    return null;
  }
  return null;
}

async function ensureHealth() {
  if (externalUrl) {
    const existing = await health();
    if (existing) return existing;
    throw new Error("EVAL_BACKEND_URL is not reachable.");
  }
  const running = await health();
  if (running) return running;
  const backend = path.join(root, "backend");
  const built = spawnSync(
    process.execPath,
    [path.join(backend, "node_modules", "typescript", "bin", "tsc"), "-p", "tsconfig.build.json"],
    { cwd: backend, stdio: "ignore" },
  );
  if (built.status !== 0) throw new Error("Backend build failed. Run npm run build first.");
  const dist = path.join(backend, "dist", "server.js");
  if (!existsSync(dist)) throw new Error("Backend build did not produce dist/server.js.");
  child = spawn(process.execPath, [dist], {
    cwd: root,
    env: { ...process.env, PORT: String(port), NODE_ENV: "production", LLM_MODE: "auto" },
    stdio: "ignore",
  });
  const deadline = Date.now() + 25000;
  while (Date.now() < deadline) {
    const ready = await health();
    if (ready) return ready;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("Backend did not become ready for evaluation.");
}

function report(name, stage, data, errors, passDetail) {
  addRow(name, stage, providerLabel(data), errors.length ? "FAIL" : "PASS", errors.length ? errors.join("; ") : passDetail);
}

async function evaluateFixture(fixture) {
  const name = fixture.name;
  let claims = null;
  try {
    const response = await call("/api/analyze", { request: fixture.request });
    if (response.status !== 200) {
      addRow(name, "analyze", providerLabel(response.data), "FAIL", `HTTP ${response.status}`);
    } else {
      const errors = checkAnalyze(fixture, response.data);
      report(name, "analyze", response.data, errors, `${response.data.claims.length} claims checked`);
      claims = response.data.claims;
    }
  } catch {
    addRow(name, "analyze", "unknown", "FAIL", "request failed");
  }
  if (!claims?.length) return;
  try {
    const payload = claims.map((claim) => ({
      id: claim.id,
      title: claim.title,
      value: claim.value || claim.title,
      category: claim.category,
      quote: claim.quote,
    }));
    const response = await call("/api/verify", { request: fixture.request, claims: payload });
    if (response.status !== 200) addRow(name, "verify", providerLabel(response.data), "FAIL", `HTTP ${response.status}`);
    else report(name, "verify", response.data, checkVerify(fixture, response.data, claims), `${claims.length} quotes checked`);
  } catch {
    addRow(name, "verify", "unknown", "FAIL", "request failed");
  }
  try {
    const nodes = claims.map((claim) => ({
      id: claim.id,
      type: "decision",
      title: claim.title,
      detail: claim.value || claim.title,
      status: claim.status,
      category: claim.category,
      quote: claim.quote,
    }));
    const response = await call("/api/reply", { request: fixture.request, reply: fixture.reply, nodes, messages: [] });
    if (response.status !== 200) addRow(name, "reply", providerLabel(response.data), "FAIL", `HTTP ${response.status}`);
    else report(name, "reply", response.data, checkReply(fixture, response.data), `${response.data.patches.length} proposals checked`);
  } catch {
    addRow(name, "reply", "unknown", "FAIL", "request failed");
  }
  try {
    const response = await call("/api/simulate", simulateContext(fixture, claims));
    if (response.status !== 200) addRow(name, "simulate", providerLabel(response.data), "FAIL", `HTTP ${response.status}`);
    else report(name, "simulate", response.data, checkSimulate(fixture, response.data), `${response.data.source} plans checked`);
  } catch {
    addRow(name, "simulate", "unknown", "FAIL", "request failed");
  }
}

function printTable() {
  const headers = ["Fixture", "Stage", "Provider / model", "Result", "Detail"];
  const matrix = rows.map((row) => [row.fixture, row.stage, row.provider, row.result, row.detail]);
  const widths = headers.map((header, index) => Math.max(header.length, ...matrix.map((line) => String(line[index]).length)));
  const render = (values) => widths.map((width, index) => String(values[index]).padEnd(width)).join("  ");
  console.log(render(headers));
  console.log(widths.map((width) => "-".repeat(width)).join("  "));
  for (const line of matrix) console.log(render(line));
}

try {
  const status = await ensureHealth();
  if (!status.aiConfigured || status.mode === "rules") {
    for (const fixture of fixtures) {
      addRow(fixture.name, "all", "unavailable", "SKIP", "No real provider configured");
    }
    printTable();
    console.log("\nReal-provider evaluation unavailable: set GEMINI_API_KEY or GROQ_API_KEY for the backend.");
    console.log("No mocked or rules-mode result is reported as a real-provider pass.");
    process.exitCode = 2;
  } else {
    for (const fixture of fixtures) await evaluateFixture(fixture);
    printTable();
    const failed = rows.some((row) => row.result === "FAIL");
    if (failed) console.log("\nSome real-provider checks failed. Treat these as real provider/model failures.");
    process.exitCode = failed ? 1 : 0;
  }
} catch (error) {
  console.error(`Evaluation could not run: ${error instanceof Error ? error.message : "unknown error"}`);
  process.exitCode = 1;
} finally {
  if (child) child.kill();
}
