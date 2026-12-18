import { claimScopes, claimStatuses, supportVerdicts } from "../types.js";

const stringField = { type: "string" };

const claimDraftJsonSchema = {
  type: "object",
  properties: {
    category: stringField,
    title: stringField,
    quote: stringField,
    status: { type: "string", enum: [...claimStatuses] },
    scope: { type: "string", enum: [...claimScopes] },
    value: stringField,
    normalised: stringField,
    relatesToDecision: stringField,
    reason: stringField,
  },
  required: ["category", "title", "quote", "status", "scope", "value", "reason"],
};

export const analysisJsonSchema = {
  type: "object",
  properties: {
    claims: { type: "array", items: claimDraftJsonSchema },
  },
  required: ["claims"],
};

export const verifyJsonSchema = {
  type: "object",
  properties: {
    results: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: stringField,
          support: { type: "string", enum: [...supportVerdicts] },
          uncovered: stringField,
          reason: stringField,
        },
        required: ["id", "support", "uncovered", "reason"],
      },
    },
  },
  required: ["results"],
};

export const replyJsonSchema = {
  type: "object",
  properties: {
    patches: {
      type: "array",
      items: {
        type: "object",
        properties: {
          target: stringField,
          category: stringField,
          title: stringField,
          value: stringField,
          quote: stringField,
          status: { type: "string", enum: [...claimStatuses] },
          scope: { type: "string", enum: [...claimScopes] },
          kindHint: stringField,
          reason: stringField,
        },
        required: ["target", "quote"],
      },
    },
    notice: stringField,
  },
  required: ["patches"],
};

const simulatedPlanJsonSchema = {
  type: "object",
  properties: {
    title: stringField,
    deliverables: {
      type: "array",
      minItems: 1,
      items: {
        type: "object",
        properties: { title: stringField, linksTo: stringField },
        required: ["title", "linksTo"],
      },
    },
    dependencies: { type: "array", items: stringField },
    newDecisions: { type: "array", items: stringField },
    questions: { type: "array", items: stringField },
    risks: { type: "array", items: stringField },
    acceptance: { type: "array", minItems: 1, items: stringField },
  },
  required: ["title", "deliverables", "dependencies", "newDecisions", "questions", "risks", "acceptance"],
};

export const simulateJsonSchema = {
  type: "object",
  properties: {
    planA: simulatedPlanJsonSchema,
    planB: simulatedPlanJsonSchema,
  },
  required: ["planA", "planB"],
};
