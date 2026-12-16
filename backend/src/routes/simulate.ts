import { Router } from "express";
import { aiMode } from "../config.js";
import { generateJson, LlmUnavailableError, type GenerateResult } from "../llm/client.js";
import { simulateJsonSchema } from "../llm/jsonSchema.js";
import { simulateSystemPrompt, simulateUserPrompt } from "../llm/prompts.js";
import { HttpError } from "../middleware/errors.js";
import {
  simulationDraftSchema,
  simulateRequestSchema,
  type SimulateRequest,
  type SimulationDraft,
} from "../schemas/index.js";
import { validateSimulation } from "../validators/simulate.js";

export const simulateRouter = Router();

function templateResponse(notice: string) {
  return {
    source: "template" as const,
    engine: "rules" as const,
    provider: "rules" as const,
    attempts: 0,
    plans: null,
    notice,
    simulatedAt: new Date().toISOString(),
  };
}

function aiResponse(generated: GenerateResult<SimulationDraft>, attempts: number, plans: SimulationDraft) {
  return {
    source: "ai" as const,
    engine: generated.engine,
    provider: generated.provider,
    model: generated.model,
    attempts,
    plans,
    notice: "Plans were generated from this scope and checked by code. Counts and the diff are computed here.",
    simulatedAt: new Date().toISOString(),
  };
}

async function generate(request: SimulateRequest, validationErrors: string[] = []) {
  return generateJson({
    system: simulateSystemPrompt,
    user: simulateUserPrompt(request, validationErrors),
    schema: simulationDraftSchema,
    jsonSchema: simulateJsonSchema,
  });
}

simulateRouter.post("/", async (request, response) => {
  const parsed = simulateRequestSchema.safeParse(request.body);
  if (!parsed.success) {
    throw new HttpError(400, "VALIDATION_ERROR", "Check the simulation context and try again.", {
      keepText: true,
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  const context = parsed.data;
  if (aiMode === "rules") {
    response.json(
      templateResponse("AI is off, so the template plans are shown. Counts and the diff are still computed by code."),
    );
    return;
  }

  try {
    const first = await generate(context);
    const firstCheck = validateSimulation(context, first.data);
    if (firstCheck.ok) {
      response.json(aiResponse(first, first.attempts, firstCheck.plans));
      return;
    }

    const second = await generate(context, firstCheck.errors);
    const secondCheck = validateSimulation(context, second.data);
    if (secondCheck.ok) {
      response.json(aiResponse(second, first.attempts + second.attempts, secondCheck.plans));
      return;
    }

    console.warn("Simulation plans failed validation", {
      attempts: first.attempts + second.attempts,
      errors: secondCheck.errors,
    });
    response.json(
      templateResponse(
        "The AI plans broke a scope rule, so the template plans are shown. No excluded or agreed item was changed.",
      ),
    );
  } catch (error) {
    console.warn("Simulation unavailable", {
      name: error instanceof Error ? error.name : "unknown",
      attempts: error instanceof LlmUnavailableError ? error.attempts : 0,
      diagnostics:
        error instanceof LlmUnavailableError
          ? error.diagnostics.map((item) => ({
              provider: item.provider,
              model: item.model,
              attempt: item.attempt,
              status: item.status,
              category: item.category,
              schemaValid: item.schemaValid,
            }))
          : [],
    });
    response.json(
      templateResponse("Gemini and Groq did not return usable plans, so the template plans are shown."),
    );
  }
});
