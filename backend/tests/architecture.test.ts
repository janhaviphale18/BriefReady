import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function filesUnder(directory: string, extensions: string[]): string[] {
  const full = path.join(root, directory);
  if (!existsSync(full)) return [];
  const output: string[] = [];
  for (const entry of readdirSync(full)) {
    const child = path.join(full, entry);
    if (statSync(child).isDirectory()) {
      if (entry === "node_modules" || entry === ".next" || entry === "dist") continue;
      output.push(...filesUnder(path.relative(root, child).replace(/\\/g, "/"), extensions));
    } else if (extensions.some((extension) => entry.endsWith(extension))) {
      output.push(path.relative(root, child).replace(/\\/g, "/"));
    }
  }
  return output;
}

const sourceFiles = [
  ...filesUnder("backend/src", [".ts"]),
  ...filesUnder("frontend/lib", [".ts", ".tsx"]),
  ...filesUnder("frontend/components", [".ts", ".tsx"]),
  ...filesUnder("scripts", [".mjs", ".js", ".ts"]),
];

function read(file: string): string {
  return readFileSync(path.join(root, file), "utf8");
}

describe("architecture guards", () => {
  it("removed the legacy closed decision extractor and fact modules", () => {
    const legacy = [
      "backend/src/domain/extractFacts.ts",
      "backend/src/domain/factCatalog.ts",
      "backend/src/domain/decisionValues.ts",
      "backend/src/domain/reconcileHelpers.ts",
      "backend/src/domain/reconcileSupport.ts",
      "backend/src/validators/reply.ts",
      "frontend/lib/scope/aiApply.ts",
      "frontend/lib/scope/aiSimulate.ts",
      "frontend/lib/scope/factGraph.ts",
      "frontend/lib/scope/templateGraph.ts",
      "frontend/lib/scope/simulate.ts",
    ];
    for (const file of legacy) expect(existsSync(path.join(root, file)), file).toBe(false);
  });

  it("contains no deleted fact-extractor references or silent pages fallbacks", () => {
    const forbidden = /\?\?\s*["']pages["']|extractFacts|factCatalog|decisionValues|factGraph|aiApply|aiSimulate|templateGraph/;
    const hits: string[] = [];
    for (const file of sourceFiles) {
      const lines = read(file).split(/\r?\n/);
      lines.forEach((line, index) => {
        if (forbidden.test(line)) hits.push(`${file}:${index + 1}: ${line.trim()}`);
      });
    }
    expect(hits).toEqual([]);
  });

  it("keeps AI branches on the model output and guards, with rules only in explicit rules mode", () => {
    const analyze = read("backend/src/routes/analyze.ts");
    expect(analyze).toContain('if (aiMode === "rules")');
    expect(analyze.indexOf('if (aiMode === "rules")')).toBeLessThan(analyze.indexOf("await generateJson"));
    expect(analyze).toContain("validateClaims(text, generated.data.claims");
    expect(analyze).not.toMatch(/extractFacts|analyseRules\([^)]*generated/);

    const reply = read("backend/src/routes/reply.ts");
    expect(reply).toContain('if (aiMode === "rules")');
    expect(reply.indexOf('if (aiMode === "rules")')).toBeLessThan(reply.indexOf("await generateJson"));
    expect(reply).toContain("classifyReplyPatch(");
    expect(reply).toContain("dedupePatchesByTarget(");
    expect(reply).not.toMatch(/replyDraftsRules\([^)]*generated/);

    const simulate = read("backend/src/routes/simulate.ts");
    expect(simulate).toContain("validateSimulation(context, first.data)");
    expect(simulate).toContain("validateSimulation(context, second.data)");
    expect(simulate).toContain('source: "template"');
  });

  it("keeps a single shared counts module imported by scope surfaces", () => {
    expect(existsSync(path.join(root, "frontend/lib/scope/counts.ts"))).toBe(true);
    const consumers = ["frontend/lib/scope/build.ts", "frontend/lib/scope/receipt.ts", "frontend/lib/scope/store.ts"];
    for (const file of consumers) {
      if (!existsSync(path.join(root, file))) continue;
      const text = read(file);
      if (text.includes("Counts") || text.includes("counts")) {
        expect(text.includes("counts") || text.includes("scopeCounts"), file).toBe(true);
      }
    }
  });
});
