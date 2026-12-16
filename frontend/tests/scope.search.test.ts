import { describe, expect, it } from "vitest";
import { matchesFilter, searchNodes, verifiedEvidenceCount } from "@/lib/scope/search";
import { makeProject } from "./scopeFixtures";

describe("graph search and filters", () => {
  it("finds a node by title, detail or type", () => {
    const project = makeProject();
    const byTitle = searchNodes(project.nodes, "booking", "all", false);
    expect(byTitle.some((node) => node.title.toLowerCase().includes("booking"))).toBe(true);
    const byType = searchNodes(project.nodes, "acceptance", "all", false);
    expect(byType.length).toBeGreaterThan(0);
    expect(searchNodes(project.nodes, "zzz-no-match", "all", false)).toEqual([]);
  });

  it("filters by status and template origin", () => {
    const project = makeProject();
    expect(searchNodes(project.nodes, "", "approved", false).every((node) => node.status === "approved")).toBe(true);
    expect(searchNodes(project.nodes, "", "template", false).every((node) => node.origin === "template")).toBe(true);
    expect(matchesFilter({ status: "deferred", origin: "client" }, "open")).toBe(true);
    expect(matchesFilter({ status: "excluded", origin: "client" }, "excluded")).toBe(true);
  });

  it("evidence mode keeps only nodes with a verified quote", () => {
    const project = makeProject();
    const quoted = project.nodes.filter((node) => node.evidence?.status === "verified");
    expect(quoted.length).toBeGreaterThan(0);
    const visible = searchNodes(project.nodes, "", "all", true);
    expect(visible).toHaveLength(verifiedEvidenceCount(project.nodes));
    expect(visible.every((node) => node.evidence?.status === "verified")).toBe(true);
    expect(visible.length).toBeLessThan(project.nodes.length);
  });

  it("sorts results by title so the list is stable", () => {
    const project = makeProject();
    const titles = searchNodes(project.nodes, "", "all", false).map((node) => node.title);
    expect(titles).toEqual([...titles].sort((left, right) => left.localeCompare(right)));
  });
});
