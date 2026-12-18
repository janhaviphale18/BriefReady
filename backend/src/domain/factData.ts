import type { FactDefinition } from "./factValues.js";
import { factDefinitionsBase } from "./factDataBase.js";
import { factDefinitionsExtra } from "./factDataExtra.js";

export const factDefinitions: FactDefinition[] = [...factDefinitionsBase, ...factDefinitionsExtra];
