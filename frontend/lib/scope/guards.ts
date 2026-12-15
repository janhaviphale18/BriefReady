const hedgePattern =
  /\b(maybe|might|possibly|perhaps|probably|ideally|soon|asap|later|eventually|sometime|some|a few|roughly|around|about|not sure|unsure|flexible|nice|modern|simple|clean|professional|creative|friendly|better)\b|\?/i;

const negationPattern =
  /\b(no|not|never|without|don't|don’t|do not|doesn't|does not|won't|will not|can't|cannot|isn't|is not|aren't|are not|exclude|excluded|remove|removed)\b/i;

const agreementPattern =
  /^(yes|yeah|yep|ok|okay|sure|sounds good|agreed|fine|go ahead|do it|no|nope|not really|that works|perfect|great)[.!]?$/i;

export function hasHedge(value: string): boolean {
  return hedgePattern.test(value);
}

export function hasNegation(value: string): boolean {
  return negationPattern.test(value);
}

export function isBareAgreement(value: string): boolean {
  return agreementPattern.test(value.replace(/\s+/g, " ").trim());
}

export function isHedgedReply(value: string): boolean {
  return hasHedge(value) && !hasNegation(value);
}
