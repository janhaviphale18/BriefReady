import { chooseVariantTag } from "./build";
import type { NodeStatus, Project, ScopeNode } from "./model";
import { decisionTemplateByKey, type DecisionTemplate } from "./templates";
import { expandDecision } from "./templateGraph";

function tokens(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => (word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word));
}

function overlap(words: string[], value: string): number {
  const target = new Set(tokens(value));
  return words.filter((word) => target.has(word)).length;
}

function tagForValue(template: DecisionTemplate, value: string): "a" | "b" {
  const words = tokens(value);
  const scoreA = overlap(words, template.variantA.value);
  const scoreB = overlap(words, template.variantB.value);
  if (scoreA === scoreB) return chooseVariantTag(value);
  return scoreB > scoreA ? "b" : "a";
}

export function refreshDecisionChildren(
  project: Project,
  decision: ScopeNode,
  afterValue: string,
  status: NodeStatus,
  at: string,
): { nodes: ScopeNode[]; edges: Project["edges"] } {
  if (!decision.decisionKey) return { nodes: project.nodes, edges: project.edges };
  const template = decisionTemplateByKey.get(decision.decisionKey);
  if (!template) return { nodes: project.nodes, edges: project.edges };
  const removableIds = new Set(
    project.nodes
      .filter(
        (node) =>
          node.decisionKey === decision.decisionKey &&
          (node.type === "deliverable" || node.type === "acceptance") &&
          node.origin === "template" &&
          (node.status === "proposed" || node.status === "open"),
      )
      .map((node) => node.id),
  );
  const keptNodes = project.nodes.filter((node) => !removableIds.has(node.id));
  const keptEdges = project.edges.filter((edge) => !removableIds.has(edge.from) && !removableIds.has(edge.to));
  if (status === "excluded") return { nodes: keptNodes, edges: keptEdges };
  const tag = tagForValue(template, afterValue);
  const expanded = expandDecision(
    {
      key: template.key,
      status: "proposed",
      value: afterValue,
      evidence: decision.evidence,
      origin: "freelancer",
      tag,
    },
    at,
  );
  const nodes = [...keptNodes];
  for (const node of expanded.nodes) {
    if (node.id === decision.id) continue;
    if (!nodes.some((item) => item.id === node.id)) nodes.push(node);
  }
  const edges = [...keptEdges];
  for (const edge of expanded.edges) {
    if (!edges.some((item) => item.id === edge.id)) edges.push(edge);
  }
  return { nodes, edges };
}
