import { GoogleGenAI } from "@google/genai";
import { config } from "../config.js";
import type { AiProvider } from "../types.js";
import {
  ProviderError,
  geminiFailure,
  networkFailure,
  parseGroqError,
  redactSecrets,
  retryableGroqErrorCodes,
  retryableStatuses,
  retryAfterFromHeaders,
  safeMessage,
} from "./providerErrors.js";

export { ProviderError, redactSecrets };

export interface ProviderCall {
  model: string;
  system: string;
  user: string;
  jsonSchema: unknown;
  signal: AbortSignal;
}

export interface ProviderAdapter {
  name: AiProvider;
  configured: boolean;
  call(call: ProviderCall): Promise<string>;
}

const geminiClient = config.GEMINI_API_KEY ? new GoogleGenAI({ apiKey: config.GEMINI_API_KEY }) : null;

async function callGemini(call: ProviderCall): Promise<string> {
  if (!geminiClient) {
    throw new ProviderError("gemini", {
      status: null,
      code: "NOT_CONFIGURED",
      message: "Gemini is not configured.",
      retryable: false,
    });
  }
  try {
    const response = await geminiClient.models.generateContent({
      model: call.model,
      contents: call.user,
      config: {
        systemInstruction: call.system,
        temperature: 0.2,
        maxOutputTokens: 4096,
        responseMimeType: "application/json",
        responseJsonSchema: call.jsonSchema,
        abortSignal: call.signal,
      },
    });
    return response.text ?? "";
  } catch (error) {
    throw geminiFailure(error, call.signal.aborted);
  }
}

const groqEndpoint = "https://api.groq.com/openai/v1/chat/completions";

async function callGroq(call: ProviderCall): Promise<string> {
  if (!config.GROQ_API_KEY) {
    throw new ProviderError("groq", {
      status: null,
      code: "NOT_CONFIGURED",
      message: "Groq is not configured.",
      retryable: false,
    });
  }

  let response: Response;
  try {
    response = await fetch(groqEndpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${config.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: call.model,
        temperature: 0.2,
        max_completion_tokens: 4096,
        messages: [
          { role: "system", content: call.system },
          { role: "user", content: call.user },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "briefready_response",
            strict: false,
            schema: call.jsonSchema,
          },
        },
      }),
      signal: call.signal,
    });
  } catch (error) {
    throw networkFailure("groq", error, call.signal.aborted);
  }

  if (!response.ok) {
    const raw = await response.text().catch(() => "");
    const parsed = parseGroqError(raw);
    const code = parsed.code ?? `HTTP_${response.status}`;
    throw new ProviderError("groq", {
      status: response.status,
      code,
      message: safeMessage(parsed.message ?? raw),
      retryable: retryableStatuses.has(response.status) || retryableGroqErrorCodes.has(code),
      retryAfterMs: retryAfterFromHeaders(response.headers),
    });
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return "";
  }
  const choices = (payload as { choices?: unknown })?.choices;
  if (!Array.isArray(choices) || choices.length === 0) return "";
  const message = (choices[0] as { message?: unknown })?.message;
  const content = (message as { content?: unknown })?.content;
  return typeof content === "string" ? content : "";
}

export const providers: Record<AiProvider, ProviderAdapter> = {
  gemini: {
    name: "gemini",
    configured: Boolean(config.GEMINI_API_KEY),
    call: callGemini,
  },
  groq: {
    name: "groq",
    configured: Boolean(config.GROQ_API_KEY),
    call: callGroq,
  },
};
