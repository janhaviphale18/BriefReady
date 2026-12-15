import { factDefinitions } from "./factData.js";

export type { FactDefinition } from "./factValues.js";
export { datePattern, pagesValue } from "./factValues.js";
export { factDefinitions } from "./factData.js";

export const factByKey = new Map(factDefinitions.map((definition) => [definition.key, definition]));

export function legacyGroupKey(key: string): string | null {
  const definition = factByKey.get(key);
  return definition ? definition.decisionKey : null;
}
