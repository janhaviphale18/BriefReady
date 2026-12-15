import { describe, expect, it } from "vitest";
import { exportFileName, exportProject, parseProjectFile } from "@/lib/scope/exportImport";
import { emptyProject } from "@/lib/scope/project";

describe("project file export and import", () => {
  it("round trips a project", () => {
    const project = emptyProject("Restaurant site", "2026-12-15T10:00:00.000Z");
    const text = exportProject(project, "2026-12-15T11:00:00.000Z");
    const parsed = parseProjectFile(text);
    expect(parsed.error).toBeNull();
    expect(parsed.project?.id).toBe(project.id);
    expect(parsed.project?.name).toBe("Restaurant site");
    expect(text.endsWith("\n")).toBe(true);
  });

  it("rejects invalid JSON with a clear message", () => {
    const parsed = parseProjectFile("not json");
    expect(parsed.project).toBeNull();
    expect(parsed.error).toContain("not valid JSON");
  });

  it("rejects a different file format and reports the failing path", () => {
    const parsed = parseProjectFile(
      JSON.stringify({ format: "something.else", version: 1, exportedAt: "now", project: {} }),
    );
    expect(parsed.project).toBeNull();
    expect(parsed.error).toContain("format");
  });

  it("rejects a project that fails the schema", () => {
    const project = { ...emptyProject("Broken"), nodes: [{ id: "x" }] };
    const parsed = parseProjectFile(
      JSON.stringify({ format: "briefready.project", version: 1, exportedAt: "now", project }),
    );
    expect(parsed.project).toBeNull();
    expect(parsed.error).toContain("BriefReady project");
  });

  it("builds a safe download file name", () => {
    expect(exportFileName({ ...emptyProject("Café & Bakery: Q1 / 2027!"), name: "Café & Bakery: Q1 / 2027!" })).toBe(
      "caf-bakery-q1-2027.briefready.json",
    );
    expect(exportFileName({ ...emptyProject("x"), name: "!!!" })).toBe("briefready-project.briefready.json");
  });
});
