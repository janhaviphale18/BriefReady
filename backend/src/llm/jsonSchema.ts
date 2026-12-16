import { blockTypes, decisionKeys, statuses } from "../types.js";

const stringField = { type: "string" };

const factSchema = {
  type: "object",
  properties: {
    key: stringField,
    decisionKey: stringField,
    status: { type: "string", enum: [...statuses] },
    value: stringField,
    quote: stringField,
    reason: stringField,
  },
  required: ["key", "status", "value", "quote", "reason"],
};

export const analysisJsonSchema = {
  type: "object",
  properties: {
    requirements: {
      type: "array",
      items: {
        type: "object",
        properties: {
          decisionKey: { type: "string", enum: [...decisionKeys] },
          status: { type: "string", enum: [...statuses] },
          value: stringField,
          quote: stringField,
          reason: stringField,
        },
        required: ["decisionKey", "status", "value", "quote", "reason"],
      },
    },
    vagueTerms: {
      type: "array",
      items: {
        type: "object",
        properties: {
          phrase: stringField,
          explanation: stringField,
          decisionKey: { type: "string", enum: [...decisionKeys] },
        },
        required: ["phrase", "explanation"],
      },
    },
    forks: {
      type: "array",
      items: {
        type: "object",
        properties: {
          decisionKey: { type: "string", enum: [...decisionKeys] },
          question: stringField,
          options: {
            type: "array",
            minItems: 2,
            items: {
              type: "object",
              properties: {
                id: { type: "string", enum: ["a", "b"] },
                title: stringField,
                summary: stringField,
                blocks: {
                  type: "array",
                  minItems: 2,
                  items: {
                    type: "object",
                    properties: {
                      type: { type: "string", enum: [...blockTypes] },
                      label: stringField,
                      items: { type: "array", items: stringField },
                    },
                    required: ["type", "label"],
                  },
                },
                workImpact: stringField,
              },
              required: ["id", "title", "summary", "blocks", "workImpact"],
            },
          },
        },
        required: ["decisionKey", "question", "options"],
      },
    },
    facts: { type: "array", items: factSchema },
  },
  required: ["requirements", "vagueTerms", "forks"],
};

export const replyJsonSchema = {
  type: "object",
  properties: {
    proposals: {
      type: "array",
      items: {
        type: "object",
        properties: {
          decisionKey: { type: "string", enum: [...decisionKeys] },
          status: { type: "string", enum: [...statuses] },
          value: stringField,
          quote: stringField,
          reason: stringField,
        },
        required: ["decisionKey", "status", "value", "quote", "reason"],
      },
    },
    facts: { type: "array", items: factSchema },
    notice: stringField,
  },
  required: ["proposals"],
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
