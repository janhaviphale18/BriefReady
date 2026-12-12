import { z } from "zod";
import type { AiProvider, Engine } from "./types.js";

const providerName = z.enum(["gemini", "groq"]);

const environmentSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(8080),
  GEMINI_API_KEY: z.string().min(1).optional(),
  GEMINI_MODEL: z.string().min(1).default("gemini-3.5-flash-lite"),
  GEMINI_FALLBACK_MODEL: z.string().min(1).default("gemini-3.5-flash-lite"),
  GROQ_API_KEY: z.string().min(1).optional(),
  GROQ_MODEL: z.string().min(1).default("openai/gpt-oss-20b"),
  AI_PRIMARY_PROVIDER: providerName.default("gemini"),
  AI_FALLBACK_PROVIDER: z.union([providerName, z.literal("none")]).default("groq"),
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

export const geminiConfigured = Boolean(config.GEMINI_API_KEY);
export const groqConfigured = Boolean(config.GROQ_API_KEY);

export const providerConfigured: Record<AiProvider, boolean> = {
  gemini: geminiConfigured,
  groq: groqConfigured,
};

/** AI is enabled in auto mode when at least one key exists. `gemini` mode is a legacy force switch. */
export const aiConfigured =
  config.LLM_MODE === "gemini" ||
  (config.LLM_MODE === "auto" && (geminiConfigured || groqConfigured));

function firstConfiguredProvider(): AiProvider | null {
  const plan: Array<AiProvider | "none"> = [config.AI_PRIMARY_PROVIDER, config.AI_FALLBACK_PROVIDER];
  for (const provider of plan) {
    if (provider !== "none" && providerConfigured[provider]) return provider;
  }
  return null;
}

export const aiMode: Engine = aiConfigured
  ? (firstConfiguredProvider() ?? config.AI_PRIMARY_PROVIDER)
  : "rules";

export function modelFor(provider: AiProvider): string {
  return provider === "gemini" ? config.GEMINI_MODEL : config.GROQ_MODEL;
}

export function fallbackModelFor(provider: AiProvider): string {
  return provider === "gemini" ? config.GEMINI_FALLBACK_MODEL : config.GROQ_MODEL;
}

export const activePrimaryModel = modelFor(config.AI_PRIMARY_PROVIDER);

export const activeFallbackModel =
  config.AI_FALLBACK_PROVIDER === "none"
    ? null
    : modelFor(config.AI_FALLBACK_PROVIDER);
