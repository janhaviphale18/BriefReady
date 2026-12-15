import { describe, expect, it } from "vitest";
import { buildProjectFromAnalysis, chooseVariantTag, evidenceCounts } from "@/lib/scope/build";
import { dependsOnCycle } from "@/lib/scope/graph";
import { nodeId } from "@/lib/scope/ids";
import { projectSchema } from "@/lib/scope/model";
import { baselineReady, stageReady } from "@/lib/scope/stages";
import { decisionTemplates } from "@/lib/scope/templates";
import { skeletonGraph } from "@/lib/scope/templateGraph";
import type { AnalysisResponse } from "@/lib/types";
import { demoRequest, demoRequirements } from "./fixtures";

function analysis(overrides: Partial<AnalysisResponse> = {}): AnalysisResponse {
  return {
    engine: "rules",
    provider: "rules",
    attempts: 0,
    saved: false,
    sample: false,
    requirements: demoRequirements(),
    vagueTerms: [
      {
        id: "vague-soon-0",
        phrase: "soon",
        explanation: "No date.",
        decisionKey: "launch",
      },
    ],
    forks: [],
    notice: "",
    analysedAt: "2026-12-15T10:00:00.000Z",
    ...overrides,
  };
}

describe("scope project construction", () => {
  it("turns a confirmed quote into verified client evidence without self-approving", () => {
    const project = buildProjectFromAnalysis(demoRequest, analysis(), "Asha", "2026-12-15T10:00:00.000Z");
    const content = project.nodes.find((node) => node.decisionKey === "content");
    expect(content?.status).toBe("stated");
    expect(content?.origin).toBe("client");
    expect(content?.evidence?.status).toBe("verified");
    expect(project.nodes.some((node) => node.status === "approved")).toBe(false);
  });

  it("keeps a missing decision open and marks it template-derived", () => {
    const project = buildProjectFromAnalysis(demoRequest, analysis(), "Asha");
    const payment = project.nodes.find((node) => node.decisionKey === "payment" && node.type === "decision");
    expect(payment?.status).toBe("open");
    expect(payment?.origin).toBe("template");
    expect(payment?.evidence).toBeNull();
  });

  it("links a vague phrase to the decision it blocks", () => {
    const project = buildProjectFromAnalysis(demoRequest, analysis(), "Asha");
    const question = project.nodes.find((node) => node.id === nodeId("question", "launch:soon"));
    expect(question?.type).toBe("question");
    expect(question?.evidence?.status).toBe("verified");
    const blocker = project.edges.find((edge) => edge.from === question?.id && edge.type === "blocks");
    expect(blocker?.to).toBe(nodeId("decision", "launch"));
  });

  it("records the sample flag and the template count in admissions", () => {
    const project = buildProjectFromAnalysis(demoRequest, analysis({ sample: true, engine: "rules" }), "Asha");
    expect(project.sampleKey).toBe("sample");
    expect(project.messages[0]?.sampleKey).toBe("sample");
    expect(project.admissions[0]?.detail).toContain("template-derived");
  });

  it("produces a valid project with a stable id for the same request", () => {
    const first = buildProjectFromAnalysis(demoRequest, analysis(), "Asha");
    const second = buildProjectFromAnalysis(demoRequest, analysis(), "Other");
    expect(projectSchema.safeParse(first).success).toBe(true);
    expect(first.id).toBe(second.id);
    expect(first.id).not.toBe(buildProjectFromAnalysis(`${demoRequest} Extra`, analysis(), "Asha").id);
  });

  it("counts verified and unverified evidence separately", () => {
    const project = buildProjectFromAnalysis(demoRequest, analysis(), "Asha");
    const counts = evidenceCounts(project);
    expect(counts.verified).toBeGreaterThan(0);
    expect(counts.unverified).toBe(0);
  });

  it("builds a template graph with no dependency loop", () => {
    const graph = skeletonGraph(
      decisionTemplates.map((template) => ({
        key: template.key,
        status: "open" as const,
        value: template.fallbackValue,
        evidence: null,
        origin: "template" as const,
        tag: "a" as const,
      })),
      "2026-12-15T10:00:00.000Z",
    );
    expect(dependsOnCycle(graph)).toBeNull();
  });
});

describe("variant choice and stage gating", () => {
  it("picks the richer variant for explicit wording", () => {
    expect(chooseVariantTag("Live availability with slot reservation")).toBe("b");
    expect(chooseVariantTag("Enquiry form with manual confirmation")).toBe("a");
  });

  it("blocks stages until the project supports them", () => {
    expect(stageReady(null, "graph").ok).toBe(false);
    expect(stageReady(null, "paste").ok).toBe(true);
    const project = buildProjectFromAnalysis(demoRequest, analysis(), "Asha");
    expect(stageReady(project, "graph").ok).toBe(true);
    expect(stageReady(project, "simulate").ok).toBe(true);
    expect(stageReady(project, "baseline").ok).toBe(true);
    expect(baselineReady(project).ok).toBe(false);
    expect(stageReady(project, "drift").ok).toBe(false);
  });
});
