import { buildProjectFromAnalysis } from "@/lib/scope/build";
import type { Project } from "@/lib/scope/model";
import type { AnalysisResponse } from "@/lib/types";
import { demoRequest, demoRequirements } from "./fixtures";

export const scopeAt = "2026-12-15T10:00:00.000Z";

export function analysis(overrides: Partial<AnalysisResponse> = {}): AnalysisResponse {
  return {
    engine: "rules",
    provider: "rules",
    attempts: 0,
    saved: false,
    sample: false,
    requirements: demoRequirements(),
    vagueTerms: [
      { id: "vague-soon-0", phrase: "soon", explanation: "No date.", decisionKey: "launch" },
    ],
    forks: [],
    notice: "",
    analysedAt: scopeAt,
    ...overrides,
  };
}

export function makeProject(overrides: Partial<AnalysisResponse> = {}, actor = "Asha"): Project {
  return buildProjectFromAnalysis(demoRequest, analysis(overrides), actor, scopeAt);
}
