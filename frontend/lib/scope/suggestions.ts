import { decisionTemplateByKey } from "./templates";
import type { Project } from "./model";

export interface TemplateSuggestion {
  id: string;
  title: string;
  question: string;
  currentValue: string;
}

export function templateSuggestions(project: Project): TemplateSuggestion[] {
  return project.nodes
    .filter(
      (node) =>
        node.type === "decision" &&
        node.origin === "template" &&
        (node.status === "open" || node.status === "deferred"),
    )
    .map((node) => {
      const template = node.decisionKey ? decisionTemplateByKey.get(node.decisionKey) : undefined;
      return {
        id: node.id,
        title: node.title,
        question: template?.question ?? `What should “${node.title}” be?`,
        currentValue: node.detail,
      };
    })
    .slice(0, 24);
}
