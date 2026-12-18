import type { EdgeType, NodeStatus } from "./model";

export const nodePalette: Record<NodeStatus, { bg: string; border: string; text: string }> = {
  stated: { bg: "#e6f4ec", border: "#116b49", text: "#0b3d2b" },
  open: { bg: "#fff1db", border: "#8a5200", text: "#5a3500" },
  proposed: { bg: "#e9edff", border: "#2b45d4", text: "#1c2a85" },
  approved: { bg: "#d9f0e3", border: "#0f5c3e", text: "#093d29" },
  excluded: { bg: "#eceef3", border: "#5f6b80", text: "#333b4d" },
  deferred: { bg: "#f3efe4", border: "#7a5b1e", text: "#503b12" },
  conflicted: { bg: "#ffe4ea", border: "#a11d38", text: "#6e1024" },
};

export const edgePalette: Record<EdgeType, string> = {
  supported_by: "#116b49",
  depends_on: "#8a5200",
  blocks: "#b32543",
  conflicts_with: "#b32543",
  produces: "#2b45d4",
  requires_test: "#6d28d9",
  changes: "#7c3aed",
  requires_approval: "#5c3600",
};
