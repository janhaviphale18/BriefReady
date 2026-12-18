import { formatLocalDateTime } from "../format";
import { scopeCounts } from "./counts";
import { supportLevelLabel } from "./evidence";
import { driftSinceBaseline } from "./baseline";
import type { Baseline, Project, ScopeNode } from "./model";

function section(title: string, lines: string[]): string {
  return [`## ${title}`, "", ...(lines.length > 0 ? lines : ["_None._"]), ""].join("\n");
}

function statusText(status: ScopeNode["status"]): string {
  if (status === "approved") return "Confirmed by you";
  if (status === "stated") return "Stated by the client, not approved yet";
  if (status === "open") return "Open";
  if (status === "proposed") return "Proposed";
  if (status === "excluded") return "Excluded";
  if (status === "deferred") return "Deferred";
  return "In conflict";
}

function quoteLine(node: ScopeNode): string {
  if (!node.evidence) return "  No quote attached.";
  const status = node.evidence.status === "verified" ? "Quote found" : "Quote not found";
  return `  Quote (${status}): “${node.evidence.quote}”`;
}

function decisionLines(project: Project, statuses: ScopeNode["status"][]): string[] {
  return project.nodes
    .filter((node) => node.type === "decision" && statuses.includes(node.status))
    .slice(0, 80)
    .flatMap((node) => {
      const normalised = node.normalised ? ` (normalised: ${node.normalised})` : "";
      const support =
        node.support && node.support !== "unchecked" ? ` · ${supportLevelLabel(node.support, node.supportSource)}` : "";
      return [
        `- **${node.title}**: ${node.detail || "No detail."} — ${statusText(node.status)}${normalised}${support}`,
        quoteLine(node),
      ];
    });
}

function typedLines(project: Project, type: ScopeNode["type"], statuses: ScopeNode["status"][]): string[] {
  return project.nodes
    .filter((node) => node.type === type && statuses.includes(node.status) && node.origin !== "template")
    .slice(0, 60)
    .map(
      (node, index) =>
        `${index + 1}. ${node.title} — ${statusText(node.status)}${node.origin === "inferred" ? " (inferred)" : ""}`,
    );
}

function approvalLines(project: Project): string[] {
  const lines: string[] = [];
  for (const node of project.nodes) {
    for (const entry of node.history) {
      if (entry.action !== "approved" && entry.action !== "reapproved") continue;
      const verb = entry.action === "reapproved" ? "Re-confirmed" : "Confirmed";
      lines.push(
        `- ${node.title}: ${verb} at ${formatLocalDateTime(entry.at)}${entry.note ? ` — ${entry.note}` : ""}`,
      );
    }
  }
  return lines.slice(-60);
}

export function receiptMarkdown(project: Project, baseline: Baseline | null): string {
  const counts = scopeCounts(project);
  const extraction =
    project.engine === "rules" || project.sampleKey
      ? "Rules-based extraction (limited). This is not an AI reading of the full text."
      : project.engine
        ? "AI extraction, with every approval made explicitly by you."
        : "No extraction engine recorded.";
  const evidence = project.nodes
    .filter((node) => node.evidence)
    .slice(0, 80)
    .map(
      (node) =>
        `- ${node.title}: “${node.evidence?.quote ?? ""}” — ${
          node.evidence?.status === "verified" ? "Quote found" : "Quote not found"
        }`,
    );
  const drift = baseline
    ? driftSinceBaseline(project).map((item) => `- ${item.title}: ${item.before || "none"} to ${item.after || "none"}`)
    : [];
  const baselineLines = baseline
    ? [
        `- Version ${baseline.version} frozen at ${formatLocalDateTime(baseline.createdAt)} by ${baseline.approval.approvedBy}.`,
        ...(baseline.approval.note ? [`- Note: ${baseline.approval.note}`] : []),
      ]
    : ["- No baseline frozen yet."];
  const inferred = project.nodes
    .filter((node) => node.origin === "inferred" && node.status !== "approved")
    .slice(0, 60)
    .map((node) => `- ${node.title} — ${statusText(node.status)}`);
  const summary = [
    `- ${counts.totalNodes} nodes: ${counts.decisions} claims, ${counts.approved} confirmed by you, ${counts.openDecisions} open, ${counts.exclusions} excluded, ${counts.deferrals} deferred.`,
    `- ${counts.clientBacked} client-backed with a quote found in the source message.`,
    `- ${counts.suggestions} template suggestion${counts.suggestions === 1 ? "" : "s"} kept outside the graph, counts and receipt scope.`,
  ];
  return [
    `# Scope receipt: ${project.name}`,
    "",
    extraction,
    `Last updated: ${formatLocalDateTime(project.updatedAt)}`,
    "",
    section("Summary", summary),
    section("Agreed scope (confirmed by you)", decisionLines(project, ["approved"])),
    section("Open decisions", decisionLines(project, ["open", "proposed", "conflicted"])),
    section("Excluded", decisionLines(project, ["excluded"])),
    section("Deferred to later", decisionLines(project, ["deferred"])),
    section("Stated by the client, not approved yet", decisionLines(project, ["stated"])),
    section("Deliverables confirmed by you", typedLines(project, "deliverable", ["approved"])),
    section("Deliverables still proposed", typedLines(project, "deliverable", ["proposed", "open", "deferred"])),
    section("Acceptance tests confirmed by you", typedLines(project, "acceptance", ["approved"])),
    section("Inferred items awaiting approval", inferred),
    section("Evidence ledger (quotes)", evidence),
    section("Baseline", baselineLines),
    section("Approval history", approvalLines(project)),
    section("Drift since baseline", drift),
  ].join("\n");
}
