import { z } from "zod";
import { projectSchema, type Project } from "./model";

export const PROJECT_FILE_FORMAT = "briefready.project";
export const PROJECT_FILE_VERSION = 1;

export const projectFileSchema = z.object({
  format: z.literal(PROJECT_FILE_FORMAT),
  version: z.literal(PROJECT_FILE_VERSION),
  exportedAt: z.string().min(1),
  project: projectSchema,
});

export type ProjectFile = z.infer<typeof projectFileSchema>;

export function exportProject(project: Project, at = new Date().toISOString()): string {
  const file: ProjectFile = {
    format: PROJECT_FILE_FORMAT,
    version: PROJECT_FILE_VERSION,
    exportedAt: at,
    project,
  };
  return `${JSON.stringify(file, null, 2)}\n`;
}

export function exportFileName(project: Project): string {
  const base = project.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
  return `${base || "briefready-project"}.briefready.json`;
}

export function parseProjectFile(text: string): { project: Project | null; error: string | null } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { project: null, error: "That file is not valid JSON. Choose a BriefReady project file." };
  }
  const parsed = projectFileSchema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues.slice(0, 3).map((issue) => {
      const path = issue.path.join(".");
      return path ? `${path}: ${issue.message}` : issue.message;
    });
    return {
      project: null,
      error: issues.length > 0 ? `That file is not a BriefReady project. ${issues.join(" | ")}` : "That file is not a BriefReady project.",
    };
  }
  return { project: parsed.data.project, error: null };
}
