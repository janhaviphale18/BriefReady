import { z } from "zod";

const environmentSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(8080),
  GEMINI_API_KEY: z.string().min(1).optional(),
  GEMINI_MODEL: z.string().min(1).default("gemini-3.8-flash"),
  GEMINI_FALLBACK_MODEL: z.string().min(1).default("gemini-3.5-flash-lite"),
  LLM_MODE: z.enum(["auto", "gemini", "rules"]).default("auto"),
  AI_TIMEOUT_MS: z.coerce.number().int().min(5000).max(60000).default(25000),
  RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(200).default(20),
});

const parsed = environmentSchema.safeParse(process.env);

if (!parsed.success) {
  const fields = parsed.error.issues.map((issue) => issue.path.join(".")).join(", ");
  throw new Error(`Invalid environment configuration: ${fields}`);
}

export const config = parsed.data;

export const aiConfigured =
  config.LLM_MODE === "gemini" || (config.LLM_MODE === "auto" && Boolean(config.GEMINI_API_KEY));

export const aiMode: "gemini" | "rules" = aiConfigured ? "gemini" : "rules";
