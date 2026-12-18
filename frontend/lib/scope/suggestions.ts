import { decisionTemplates } from "./templates";
import type { Project } from "./model";

export interface TemplateSuggestion {
  id: string;
  key: string;
  title: string;
  question: string;
}

export function templateSuggestions(project: Project): TemplateSuggestion[] {
  const covered = new Set(
    project.nodes
      .map((node) => node.decisionKey)
      .filter((key): key is string => Boolean(key)),
  );
  return decisionTemplates
    .filter((template) => !covered.has(template.key))
    .slice(0, 24)
    .map((template) => ({
      id: `suggestion_${template.key}`,
      key: template.key,
      title: template.title,
      question: template.question,
    }));
}
