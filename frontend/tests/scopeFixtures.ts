import { buildProjectFromAnalysis } from "@/lib/scope/build";
import type { Project } from "@/lib/scope/model";
import type { AnalysisResponse } from "@/lib/types";
import { analysis, demoRequest, replyPatch, scopeAt } from "./fixtures";

export { scopeAt, replyPatch };

export function makeProject(overrides: Partial<AnalysisResponse> = {}, actor = "Asha"): Project {
  return buildProjectFromAnalysis(demoRequest, analysis(overrides), actor, scopeAt);
}
