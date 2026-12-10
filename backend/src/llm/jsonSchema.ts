import { blockTypes, decisionKeys, statuses } from "../types.js";

const stringField = { type: "string" };

export const analysisJsonSchema = {
  type: "object",
  properties: {
    requirements: {
      type: "array",
      maxItems: 13,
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
      maxItems: 8,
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
      maxItems: 13,
      items: {
        type: "object",
        properties: {
          decisionKey: { type: "string", enum: [...decisionKeys] },
          question: stringField,
          options: {
            type: "array",
            minItems: 2,
            maxItems: 2,
            items: {
              type: "object",
              properties: {
                id: { type: "string", enum: ["a", "b"] },
                title: stringField,
                summary: stringField,
                blocks: {
                  type: "array",
                  minItems: 2,
                  maxItems: 6,
                  items: {
                    type: "object",
                    properties: {
                      type: { type: "string", enum: [...blockTypes] },
                      label: stringField,
                      items: { type: "array", items: stringField, maxItems: 6 },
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
  },
  required: ["requirements", "vagueTerms", "forks"],
};

export const replyJsonSchema = {
  type: "object",
  properties: {
    proposals: {
      type: "array",
      maxItems: 8,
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
    notice: stringField,
  },
  required: ["proposals"],
};
