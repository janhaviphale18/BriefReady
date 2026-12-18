import { describe, expect, it } from "vitest";
import { buildProjectFromAnalysis, evidenceCounts, replicationSummary } from "@/lib/scope/build";
import { scopeCounts, scopeSets } from "@/lib/scope/counts";
import { nodeId } from "@/lib/scope/ids";
import { projectSchema } from "@/lib/scope/model";
import { baselineReady, stageReady } from "@/lib/scope/stages";
import type { AnalysisResponse } from "@/lib/types";
import { analysis, claim, demoRequest } from "./fixtures";
import { makeProject } from "./scopeFixtures";

describe("scope project construction from claims", () => {
  it("turns an open claim with a found quote into verified client evidence without self-approving", () => {
    const project = makeProject();
    const content = project.nodes.find((node) => node.id === nodeId("decision", "content"));
    expect(content?.status).toBe("stated");
    expect(content?.origin).toBe("client");
    expect(content?.evidence?.status).toBe("verified");
    expect(content?.support).toBe("unchecked");
    expect(project.nodes.some((node) => node.status === "approved")).toBe(false);
  });

  it("keeps unknown claim categories as their own nodes with open vocabulary", () => {
    const custom = analysis({
      claims: [
        claim({
          id: "loyalty",
          category: "loyalty-program",
          title: "Loyalty points",
          quote: "We want loyalty points for regulars.",
          value: "Points for regulars",
          status: "open",
        }),
        claim({
          id: "misc",
          category: "other",
          title: "Newsletter",
          quote: "A newsletter would be nice.",
          value: "Newsletter interest",
          status: "open",
        }),
      ],
    });
    const request = `${demoRequest} We want loyalty points for regulars. A newsletter would be nice.`;
    const project = buildProjectFromAnalysis(request, custom, "Asha", custom.analysedAt);
    const loyalty = project.nodes.find((node) => node.id === nodeId("decision", "loyalty"));
    expect(loyalty?.decisionKey).toBe("loyalty-program");
    expect(loyalty?.title).toBe("Loyalty points");
    const misc = project.nodes.find((node) => node.id === nodeId("decision", "misc"));
    expect(misc?.decisionKey).toBeNull();
    expect(misc?.title).toBe("Newsletter");
  });

  it("marks a claim whose quote cannot be found as inferred with no evidence", () => {
    const custom = analysis({
      claims: [
        claim({
          id: "seo",
          category: "seo",
          title: "SEO setup",
          quote: "This sentence is not in the request.",
          value: "SEO setup",
        }),
      ],
    });
    const project = buildProjectFromAnalysis(demoRequest, custom, "Asha", custom.analysedAt);
    const seo = project.nodes[0];
    expect(seo?.evidence).toBeNull();
    expect(seo?.origin).toBe("inferred");
    expect(seo?.status).toBe("stated");
  });

  it("maps excluded and deferred claims to their own statuses without touching siblings", () => {
    const project = makeProject();
    const payment = project.nodes.find((node) => node.id === nodeId("decision", "payment"));
    const content = project.nodes.find((node) => node.id === nodeId("decision", "content"));
    expect(payment?.status).toBe("excluded");
    expect(payment?.decisionKey).toBe("payment");
    expect(content?.status).toBe("stated");
    const counts = scopeCounts(project);
    expect(counts.exclusions).toBe(1);
    expect(counts.deferrals).toBe(0);
    expect(counts.clientBacked).toBe(5);
  });

  it("records the sample flag in the message and admission", () => {
    const project = makeProject({ sample: true });
    expect(project.sampleKey).toBe("sample");
    expect(project.messages[0]?.sampleKey).toBe("sample");
    expect(project.admissions[0]?.title).toContain("Sample");
  });

  it("produces a valid project with a stable id for the same request", () => {
    const first = makeProject();
    const second = makeProject({}, "Other");
    expect(projectSchema.safeParse(first).success).toBe(true);
    expect(first.id).toBe(second.id);
    expect(first.id).not.toBe(buildProjectFromAnalysis(`${demoRequest} Extra`, analysis(), "Asha").id);
    expect(first.id).not.toBe(second.id + "x");
  });

  it("counts verified and unverified evidence separately", () => {
    const project = makeProject();
    const counts = evidenceCounts(project);
    expect(counts.verified).toBe(project.nodes.length);
    expect(counts.unverified).toBe(0);
  });

  it("derives every count from one shared set definition", () => {
    const project = makeProject();
    const counts = scopeCounts(project);
    const sets = scopeSets(project);
    expect(counts.totalNodes).toBe(sets.nodes.length);
    expect(counts.openDecisions).toBe(sets.openDecisions.length);
    expect(counts.stated).toBe(sets.stated.length);
    expect(counts.suggestions).toBeGreaterThanOrEqual(0);
    expect(replicationSummary(project)).toContain("5 client-backed");
  });

  it("does not accept a stale legacy analysis shape as claims", () => {
    const legacy = { ...analysis(), claims: undefined } as unknown as AnalysisResponse;
    expect(() => buildProjectFromAnalysis(demoRequest, legacy, "Asha")).toThrow();
  });
});

describe("stage gating", () => {
  it("blocks stages until the project supports them", () => {
    expect(stageReady(null, "graph").ok).toBe(false);
    expect(stageReady(null, "paste").ok).toBe(true);
    const project = makeProject();
    expect(stageReady(project, "graph").ok).toBe(true);
    expect(stageReady(project, "simulate").ok).toBe(true);
    expect(stageReady(project, "baseline").ok).toBe(true);
    expect(baselineReady(project).ok).toBe(false);
    expect(stageReady(project, "drift").ok).toBe(false);
  });
});
