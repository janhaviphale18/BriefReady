import type { ZodType } from "zod";
import type { AiProvider } from "../types.js";

export interface GenerateOptions<T> {
  system: string;
  user: string;
  schema: ZodType<T>;
  jsonSchema: unknown;
}

export interface AttemptStep {
  provider: AiProvider;
  model: string;
}

export type AttemptOutcome<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      status: number | null;
      code: string;
      message: string;
      retryable: boolean;
      retryAfterMs: number | null;
      hasContent: boolean;
      jsonParsed: boolean;
    };
