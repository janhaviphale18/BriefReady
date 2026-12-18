function matchingClaim(claims, rule) {
  return claims.find(
    (claim) =>
      claim.category === rule.category &&
      rule.quoteIncludes.every((part) => claim.quote.toLowerCase().includes(part.toLowerCase())),
  );
}

export function checkAnalyze(fixture, data) {
  const errors = [];
  if (!Array.isArray(data?.claims)) return ["missing claims"];
  if (data.provider === "rules" || data.engine === "rules") errors.push("rules mode instead of a real provider");
  for (const claim of data.claims) {
    if (fixture.request.slice(claim.start, claim.end) !== claim.quote) errors.push("quote offsets do not match");
    if (/[a-z][A-Z]/.test(claim.title)) errors.push("camelCase title");
  }
  for (const rule of fixture.analyze.requiredCategories) {
    const claim = matchingClaim(data.claims, rule);
    if (!claim) {
      errors.push(`missing ${rule.category} claim`);
    } else if (rule.status && claim.status !== rule.status) {
      errors.push(`${rule.category} status ${claim.status}, expected ${rule.status}`);
    }
  }
  return [...new Set(errors)];
}

export function checkVerify(fixture, data, claims) {
  const errors = [];
  if (data?.checked !== true) errors.push("verifier did not return checked");
  if (data?.provider === "rules" || data?.engine === "rules") errors.push("rules mode instead of a real provider");
  if (!Array.isArray(data?.results) || data.results.length !== claims.length) errors.push("result count mismatch");
  for (const result of data?.results ?? []) {
    if (!["yes", "partly", "no"].includes(result.support)) errors.push("invalid support verdict");
  }
  for (const category of fixture.analyze.verifyCategories) {
    const claim = claims.find((item) => item.category === category);
    const result = data?.results?.find((item) => item.id === claim?.id);
    if (!result) errors.push(`missing verdict for ${category}`);
    else if (result.support === "no") errors.push(`${category} verdict was no`);
  }
  if (!(data?.results ?? []).some((result) => result.support === "yes")) errors.push("no claim was supported");
  return [...new Set(errors)];
}

export function checkReply(fixture, data) {
  const errors = [];
  if (data?.provider === "rules" || data?.engine === "rules") errors.push("rules mode instead of a real provider");
  if (!Array.isArray(data?.patches)) return ["missing patches"];
  for (const patch of data.patches) {
    if (fixture.reply.slice(patch.start, patch.end) !== patch.quote) errors.push("patch quote offsets do not match");
  }
  for (const expected of fixture.replyExpectations) {
    const hit = data.patches.find(
      (patch) =>
        patch.category === expected.category &&
        patch.kind === expected.kind &&
        (!expected.afterStatus || patch.after?.status === expected.afterStatus),
    );
    if (!hit) errors.push(`missing ${expected.category} ${expected.kind}`);
  }
  const targets = data.patches.map((patch) => patch.targetNodeId).filter(Boolean);
  if (new Set(targets).size !== targets.length) errors.push("duplicate target proposals");
  return [...new Set(errors)];
}

export function checkSimulate(fixture, data) {
  const errors = [];
  if (data?.source !== fixture.simulate.expectSource) errors.push(`got ${data?.source ?? "missing"} plans, expected AI plans`);
  if (data?.provider === "rules" || data?.engine === "rules") errors.push("rules mode instead of a real provider");
  for (const key of ["planA", "planB"]) {
    const plan = data?.plans?.[key];
    if (!plan?.title || !Array.isArray(plan.deliverables) || plan.deliverables.length === 0) errors.push(`incomplete ${key}`);
    if (JSON.stringify(plan ?? {}).match(/[£$€]\s*\d|\b\d+(?:\.\d+)?\s*(?:hours?|days?|weeks?|months?|years?)\b/i)) {
      errors.push(`${key} contains a price or duration`);
    }
  }
  if (data?.plans?.planA?.title && data.plans.planA.title === data.plans.planB?.title) errors.push("plan titles are identical");
  return [...new Set(errors)];
}

export function simulateContext(fixture, claims) {
  const byCategory = new Map(claims.map((claim) => [claim.category, claim]));
  const ref = (category) => {
    const claim = byCategory.get(category);
    return { id: claim?.id ?? `eval-${category}`, title: claim?.title ?? category.charAt(0).toUpperCase() + category.slice(1) };
  };
  const spec = fixture.simulate;
  return {
    decision: { id: `eval-${spec.decision.key}`, key: spec.decision.key, title: spec.decision.title, question: spec.decision.question },
    agreed: spec.agreedCategories.map(ref),
    excluded: spec.excludedCategories.map(ref),
    related: spec.relatedCategories.map(ref),
  };
}
