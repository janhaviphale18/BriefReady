import type { DecisionKey, VagueTerm } from "../types.js";
import { slug } from "./text.js";

const vaguePatterns: Array<{ phrase: RegExp; explanation: string; decisionKey?: DecisionKey }> = [
  { phrase: /\bsoon\b/i, explanation: "No date. “Soon” could mean next week or next quarter.", decisionKey: "launch" },
  { phrase: /\basap\b/i, explanation: "Urgency without a date. Ask for the exact launch day.", decisionKey: "launch" },
  { phrase: /\bmodern\b/i, explanation: "A look, not a decision. Ask for a reference site you both agree on.", decisionKey: "style" },
  { phrase: /\bsimple\b/i, explanation: "Could mean a clean layout or fewer pages. Ask which.", decisionKey: "style" },
  { phrase: /\bclean\b/i, explanation: "Visual taste with no concrete reference.", decisionKey: "style" },
  { phrase: /\bprofessional\b/i, explanation: "A standard, not a design direction. Ask what it should feel like.", decisionKey: "style" },
  { phrase: /\buser.friendly\b/i, explanation: "Hard to test without naming the user and the task.", decisionKey: "style" },
  { phrase: /\bcreative\b/i, explanation: "An open visual brief. Ask for two references you both like.", decisionKey: "style" },
  { phrase: /\bflexible\b/i, explanation: "Open to interpretation. Name which parts can move.", decisionKey: "finishLine" },
  { phrase: /\bmaybe\b/i, explanation: "Undecided. This cannot be counted as agreed." },
  { phrase: /\bmight\b/i, explanation: "Undecided. Ask the client to choose one outcome." },
  { phrase: /\blater\b/i, explanation: "A deferred decision. Say whether it is in this scope or not." },
  { phrase: /\ba few\b/i, explanation: "A quantity without a number. Ask for the exact count." },
  { phrase: /\bquick(ly)?\b/i, explanation: "A pace, not a date. Agree a real deadline.", decisionKey: "launch" },
];

export function detectVagueTerms(text: string): VagueTerm[] {
  const terms: VagueTerm[] = [];
  for (const pattern of vaguePatterns) {
    const match = text.match(pattern.phrase);
    if (!match?.[0]) continue;
    const key = pattern.phrase.source.replace(/\\b/g, "");
    if (terms.some((term) => term.phrase.toLowerCase() === match[0].toLowerCase())) continue;
    terms.push({
      id: `vague-${slug(key)}-${terms.length}`,
      phrase: match[0],
      explanation: pattern.explanation,
      ...(pattern.decisionKey ? { decisionKey: pattern.decisionKey } : {}),
    });
    if (terms.length >= 8) break;
  }
  return terms;
}
