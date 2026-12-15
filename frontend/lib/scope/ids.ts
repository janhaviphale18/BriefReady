const FNV_OFFSET = 0xcbf29ce484222325n;
const FNV_PRIME = 0x100000001b3n;
const FNV_MASK = 0xffffffffffffffffn;

export function hash64(value: string): string {
  let hash = FNV_OFFSET;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= BigInt(value.charCodeAt(index));
    hash = (hash * FNV_PRIME) & FNV_MASK;
  }
  return hash.toString(16).padStart(16, "0");
}

export function normalizeKey(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function nodeId(type: string, key: string): string {
  return `node_${type}_${hash64(`${type}\u0000${normalizeKey(key)}`)}`;
}

export function edgeId(type: string, from: string, to: string): string {
  return `edge_${type}_${hash64(`${type}\u0000${from}\u0000${to}`)}`;
}

export function messageId(kind: string, text: string, occurrence = 0): string {
  return `msg_${kind}_${hash64(`${kind}\u0000${normalizeKey(text)}\u0000${occurrence}`)}`;
}

export function baselineId(projectId: string, version: number): string {
  return `baseline_${hash64(projectId)}_v${version}`;
}

export function changeProposalId(sourceMessageId: string, index: number): string {
  return `change_${hash64(sourceMessageId)}_${index}`;
}

export function scenarioId(decisionId: string, valueA: string, valueB: string): string {
  return `scenario_${hash64(`${decisionId}\u0000${normalizeKey(valueA)}\u0000${normalizeKey(valueB)}`)}`;
}

export function admissionId(kind: string, at: string, title: string): string {
  return `admission_${hash64(`${kind}\u0000${at}\u0000${normalizeKey(title)}`)}`;
}

export function localProjectId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `project_${crypto.randomUUID()}`;
  }
  return `project_${hash64(`${Date.now()}\u0000${Math.random()}`)}`;
}
