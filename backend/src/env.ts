import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";

try {
  const file = parseEnv(readFileSync(new URL("../.env", import.meta.url), "utf8"));
  for (const [key, value] of Object.entries(file)) {
    if (process.env[key] === undefined) process.env[key] = value;
  }
} catch (error) {
  if (!process.env.VERCEL) {
    const code = (error as NodeJS.ErrnoException).code ?? "UNKNOWN";
    console.warn(`Could not load backend/.env (${code}); using the process environment only.`);
  }
}
