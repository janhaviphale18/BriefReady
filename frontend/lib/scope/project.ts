import { localProjectId } from "./ids";
import { projectSchema, type Project } from "./model";

export function nowIso(): string {
  return new Date().toISOString();
}

export function projectNameFromRequest(text: string): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return "Untitled project";
  if (cleaned.length <= 60) return cleaned;
  const clipped = cleaned.slice(0, 57).trimEnd();
  return `${clipped}...`;
}

export function emptyProject(name: string, at = nowIso()): Project {
  const cleaned = name.replace(/\s+/g, " ").trim();
  return {
    schemaVersion: 1,
    id: localProjectId(),
    name: cleaned.length > 0 ? cleaned.slice(0, 120) : "Untitled project",
    createdAt: at,
    updatedAt: at,
    sampleKey: null,
    engine: null,
    messages: [],
    nodes: [],
    edges: [],
    baselines: [],
    proposals: [],
    scenarios: [],
    admissions: [],
    openItems: [],
  };
}

export function touchProject(project: Project, patch: Partial<Project>, at = nowIso()): Project {
  return { ...project, ...patch, updatedAt: at };
}

export function validateProject(value: unknown): { project: Project | null; error: string | null } {
  const parsed = projectSchema.safeParse(value);
  if (parsed.success) return { project: parsed.data, error: null };
  const first = parsed.error.issues[0];
  const path = first?.path.join(".") ?? "project";
  return {
    project: null,
    error: first ? `${path}: ${first.message}` : "The project could not be read.",
  };
}
