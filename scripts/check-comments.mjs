import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const requireFromBackend = createRequire(new URL("../backend/package.json", import.meta.url));
const ts = requireFromBackend("typescript");
const fix = process.argv.includes("--fix");

const skipDirectories = new Set([
  "node_modules",
  ".next",
  "dist",
  "coverage",
  "playwright-report",
  "test-results",
  ".vercel",
  ".git",
]);

const sourceExtensions = new Set([".ts", ".tsx", ".js", ".mjs", ".cjs", ".css"]);
const roots = ["frontend", "backend", "scripts", "contract"];

function walk(directory, files) {
  let entries;
  try {
    entries = readdirSync(directory);
  } catch {
    return;
  }
  for (const entry of entries) {
    if (skipDirectories.has(entry)) continue;
    const full = join(directory, entry);
    const info = statSync(full);
    if (info.isDirectory()) {
      walk(full, files);
    } else if (sourceExtensions.has(extname(entry))) {
      if (entry === "next-env.d.ts") continue;
      files.push(full);
    }
  }
}

function scriptKindFor(file) {
  const extension = extname(file);
  if (extension === ".tsx") return ts.ScriptKind.TSX;
  if (extension === ".js" || extension === ".mjs" || extension === ".cjs") return ts.ScriptKind.JS;
  return ts.ScriptKind.TS;
}

function collectJavaScriptComments(file, text) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, scriptKindFor(file));
  const ranges = new Map();
  const add = (list) => {
    for (const range of list ?? []) {
      const value = text.slice(range.pos, range.end);
      if (value.startsWith("///")) continue;
      ranges.set(range.pos, { start: range.pos, end: range.end, value });
    }
  };
  add(ts.getLeadingCommentRanges(text, 0));
  const visit = (node) => {
    add(ts.getLeadingCommentRanges(text, node.pos));
    add(ts.getTrailingCommentRanges(text, node.end));
    ts.forEachChild(node, visit);
  };
  visit(source);
  return { source, ranges: [...ranges.values()] };
}

function collectCssComments(text) {
  const ranges = [];
  const pattern = /\/\*[\s\S]*?\*\//g;
  let match = pattern.exec(text);
  while (match) {
    ranges.push({ start: match.index, end: match.index + match[0].length, value: match[0] });
    match = pattern.exec(text);
  }
  return ranges;
}

const files = [];
for (const directory of roots) {
  walk(join(root, directory), files);
}

const findings = [];

for (const file of files) {
  const text = readFileSync(file, "utf8");
  const isCss = extname(file) === ".css";
  const { source, ranges } = isCss
    ? { source: null, ranges: collectCssComments(text) }
    : collectJavaScriptComments(file, text);
  if (ranges.length === 0) continue;

  for (const range of ranges) {
    const position = isCss
      ? { line: text.slice(0, range.start).split("\n").length - 1, character: 0 }
      : source.getLineAndCharacterOfPosition(range.start);
    findings.push({
      file: relative(root, file),
      line: position.line + 1,
      column: position.character + 1,
      text: range.value.split("\n")[0].slice(0, 120),
    });
  }

  if (fix) {
    let updated = text;
    for (const range of [...ranges].sort((left, right) => right.start - left.start)) {
      updated = updated.slice(0, range.start) + updated.slice(range.end);
    }
    updated = updated.replace(/\n{3,}/g, "\n\n").replace(/[ \t]+\n/g, "\n");
    writeFileSync(file, updated, "utf8");
  }
}

if (fix) {
  console.log(`Removed ${findings.length} comment(s) from ${files.length} scanned file(s).`);
  process.exit(0);
}

if (findings.length === 0) {
  console.log(`No comments found in ${files.length} source file(s).`);
  process.exit(0);
}

for (const finding of findings) {
  console.log(`${finding.file}:${finding.line}:${finding.column} ${finding.text}`);
}
console.error(`Found ${findings.length} comment(s). Run "npm run fix:comments" to remove them.`);
process.exit(1);
