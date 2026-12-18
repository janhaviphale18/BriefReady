import { formatLocalDateTime } from "../format";
import { driftSinceBaseline, latestBaseline } from "./baseline";
import type { Project, ScopeNode } from "./model";

export function acceptedSinceBaseline(project: Project) {
  const baseline = latestBaseline(project);
  const cutoff = baseline?.createdAt ?? "";
  return project.proposals.filter(
    (proposal) => (proposal.status === "accepted" || proposal.status === "edited") && proposal.createdAt >= cutoff,
  );
}

function section(title: string, lines: string[]): string {
  return [`## ${title}`, "", ...(lines.length > 0 ? lines : ["_None._"]), ""].join("\n");
}

function coverLine(node: ScopeNode): string {
  if (!node.evidence) return "";
  return ` Quote: “${node.evidence.quote}” (${node.evidence.status === "verified" ? "Quote found" : "Quote not found"}).`;
}

export function changeOrderMarkdown(project: Project): string {
  const baseline = latestBaseline(project);
  const accepted = acceptedSinceBaseline(project);
  const changeLines = accepted.flatMap((proposal) => {
    const details = proposal.changes.map(
      (change) => `- ${change.proposedTitle ?? proposal.summary}: ${change.before || "Not in scope"} -> ${change.after}`,
    );
    return [
      `### ${proposal.summary || "Accepted change"}`,
      "",
      ...details,
      `Accepted by ${proposal.decidedBy ?? "This browser"} at ${formatLocalDateTime(proposal.decidedAt ?? proposal.createdAt)}.`,
      "",
    ];
  });
  const drift = baseline
    ? driftSinceBaseline(project).map(
        (item) => `- ${item.title}: ${item.kind}, ${item.before || "none"} -> ${item.after || "none"}`,
      )
    : [];
  const reapproved = project.nodes.flatMap((node) =>
    node.history
      .filter((entry) => entry.action === "reapproved")
      .map(
        (entry) =>
          `- ${node.title}: re-confirmed at ${formatLocalDateTime(entry.at)}${entry.note ? ` — ${entry.note}` : ""}`,
      ),
  );
  const evidence = project.nodes
    .filter((node) => node.evidence)
    .slice(0, 60)
    .map((node) => `- ${node.title}:${coverLine(node)}`);
  return [
    `# Scope change order: ${project.name}`,
    "",
    `Generated: ${formatLocalDateTime(new Date().toISOString())}`,
    baseline
      ? `Compared with baseline v${baseline.version} frozen ${formatLocalDateTime(baseline.createdAt)}.`
      : "No baseline frozen yet.",
    "",
    section("Accepted changes", changeLines),
    section("Current drift from baseline", drift),
    section("Re-confirmed items", reapproved),
    section("Evidence", evidence),
  ].join("\n");
}

export function scopeCreepSummary(project: Project): string[] {
  const drift = driftSinceBaseline(project);
  const added = drift.filter((item) => item.kind === "added").length;
  const wording = drift.filter((item) => item.kind === "wording").length;
  const status = drift.filter((item) => item.kind === "status").length;
  const relations = drift.filter((item) => item.kind === "relation").length;
  const accepted = acceptedSinceBaseline(project).length;
  return [
    `${added} new item${added === 1 ? "" : "s"} added since the baseline.`,
    `${wording} wording change${wording === 1 ? "" : "s"}, ${status} status change${status === 1 ? "" : "s"}, ${relations} relation change${relations === 1 ? "" : "s"}.`,
    `${accepted} accepted change${accepted === 1 ? "" : "s"} recorded in the change order.`,
  ];
}

export function clientChangeRequestMessage(project: Project): string {
  const baseline = latestBaseline(project);
  const accepted = acceptedSinceBaseline(project);
  const drift = driftSinceBaseline(project);
  const items = [
    ...accepted.flatMap((proposal) =>
      proposal.changes.map(
        (change) => `- ${change.proposedTitle ?? proposal.summary}: ${change.after.replace(/^[^:]+:\s*/, "")}.`,
      ),
    ),
    ...drift
      .filter((item) => item.kind === "added" || item.kind === "wording")
      .slice(0, 12)
      .map((item) => `- ${item.title}: ${item.after}.`),
  ];
  const heading = `Hello, following our baseline${
    baseline ? ` v${baseline.version} (${formatLocalDateTime(baseline.createdAt)})` : ""
  }, here are the scope changes for confirmation:`;
  return [
    heading,
    "",
    ...(items.length > 0 ? items : ["- No scope change is currently recorded."]),
    "",
    "Please confirm these changes in writing so we can update the agreed scope and re-approve the affected items.",
  ].join("\n");
}
