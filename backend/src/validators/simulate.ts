import type {
  SimulateRef,
  SimulateRequest,
  SimulationDraft,
  SimulationPlanDraft,
} from "../schemas/index.js";

export type SimulationCheck =
  | { ok: true; plans: SimulationDraft }
  | { ok: false; errors: string[] };

const pricePattern = /[£$€]\s*\d|\b\d[\d,.]*\s*(?:pounds?|dollars?|euros?|gbp|usd|eur)\b/i;
const durationPattern = /\b\d+(?:\.\d+)?\s*(?:hours?|hrs?|days?|weeks?|months?|years?)\b/i;
const monthPattern =
  /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b|\bmay\s+\d{1,2}\b/i;
const weekdayPattern = /\b(?:mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:rs?day)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b/i;
const datePattern = /\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b|\b(?:today|tomorrow|tonight|next week|next month|this week|this month)\b/i;

function norm(value: string): string {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

function refLabels(ref: SimulateRef): string[] {
  return [ref.title, ref.id, ref.key].filter((value): value is string => Boolean(value)).map(norm);
}

function refSet(refs: SimulateRef[]): Set<string> {
  return new Set(refs.flatMap(refLabels));
}

function sameSet(left: string[], right: string[]): boolean {
  const a = new Set(left.map(norm));
  const b = new Set(right.map(norm));
  if (a.size !== b.size) return false;
  for (const value of a) if (!b.has(value)) return false;
  return true;
}

function hasTimeOrPrice(value: string): boolean {
  return (
    pricePattern.test(value) ||
    durationPattern.test(value) ||
    monthPattern.test(value) ||
    weekdayPattern.test(value) ||
    datePattern.test(value)
  );
}

function planStrings(plan: SimulationPlanDraft): string[] {
  return [
    plan.title,
    ...plan.deliverables.flatMap((item) => [item.title, item.linksTo]),
    ...plan.dependencies,
    ...plan.newDecisions,
    ...plan.questions,
    ...plan.risks,
    ...plan.acceptance,
  ];
}

function mentions(value: string, needle: string): boolean {
  return needle.length >= 4 && norm(value).includes(needle);
}

export function validateSimulation(request: SimulateRequest, draft: SimulationDraft): SimulationCheck {
  const errors: string[] = [];
  const plans: Array<{ label: "A" | "B"; plan: SimulationPlanDraft }> = [
    { label: "A", plan: draft.planA },
    { label: "B", plan: draft.planB },
  ];
  const allowedLinks = new Set([
    norm(request.decision.id),
    ...(request.decision.key ? [norm(request.decision.key)] : []),
    norm(request.decision.title),
    ...refSet(request.agreed),
    ...refSet(request.related),
  ]);
  const excluded = request.excluded.map((ref) => ({ title: ref.title, label: norm(ref.title) }));
  const agreed = request.agreed.map((ref) => ({ title: ref.title, label: norm(ref.title) }));

  if (norm(draft.planA.title) === norm(draft.planB.title)) {
    errors.push("Plan A and plan B must name two different outcomes of the same decision.");
  }
  if (!sameSet(draft.planA.dependencies, draft.planB.dependencies)) {
    errors.push("Both plans must share the same dependencies; only the decision and its deliverables may differ.");
  }
  if (!sameSet(draft.planA.newDecisions, draft.planB.newDecisions)) {
    errors.push("Both plans must name the same new decisions.");
  }

  const titlesA = new Set(draft.planA.deliverables.map((item) => norm(item.title)));
  const titlesB = new Set(draft.planB.deliverables.map((item) => norm(item.title)));
  if (draft.planA.deliverables.every((item) => titlesB.has(norm(item.title)))) {
    errors.push("Plan B needs at least one deliverable that plan A does not have.");
  }
  if (draft.planB.deliverables.every((item) => titlesA.has(norm(item.title)))) {
    errors.push("Plan A needs at least one deliverable that plan B does not have.");
  }

  const linksA = new Map(draft.planA.deliverables.map((item) => [norm(item.title), norm(item.linksTo)]));
  for (const item of draft.planB.deliverables) {
    const twin = linksA.get(norm(item.title));
    if (twin !== undefined && twin !== norm(item.linksTo)) {
      errors.push(`Shared deliverable "${item.title}" must link to the same requirement in both plans.`);
    }
  }

  for (const { label, plan } of plans) {
    for (const text of planStrings(plan)) {
      if (hasTimeOrPrice(text)) {
        errors.push(`Plan ${label} must not include hours, prices or dates: "${text}".`);
        break;
      }
    }
    for (const item of plan.deliverables) {
      if (!allowedLinks.has(norm(item.linksTo))) {
        errors.push(
          `Plan ${label} deliverable "${item.title}" must link to the decision or a requirement title exactly.`,
        );
      }
    }
    for (const ref of excluded) {
      const hit =
        plan.deliverables.some((item) => mentions(item.title, ref.label) || mentions(item.linksTo, ref.label)) ||
        plan.newDecisions.some((text) => mentions(text, ref.label)) ||
        plan.questions.some((text) => mentions(text, ref.label));
      if (hit) errors.push(`Plan ${label} reintroduces excluded "${ref.title}".`);
    }
    for (const ref of agreed) {
      if (plan.deliverables.some((item) => norm(item.title) === ref.label)) {
        errors.push(`Plan ${label} re-proposes agreed "${ref.title}" as new work.`);
      }
      if (plan.deliverables.some((item) => norm(item.linksTo).includes(ref.label) && norm(item.linksTo) !== ref.label)) {
        errors.push(`Plan ${label} must link to agreed "${ref.title}" by its exact title.`);
      }
      if (
        plan.newDecisions.some((text) => mentions(text, ref.label)) ||
        plan.questions.some((text) => mentions(text, ref.label))
      ) {
        errors.push(`Plan ${label} treats agreed "${ref.title}" as unresolved.`);
      }
    }
  }

  const unique = [...new Set(errors)];
  if (unique.length > 0) return { ok: false, errors: unique.slice(0, 12) };
  return { ok: true, plans: draft };
}
