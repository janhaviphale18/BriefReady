import type { Status, SupportLevel, SupportSource } from "../types.js";
import { deterministicSupport } from "./support.js";

export const refinementKeys = new Set(["launch", "reviewDate", "promotionDate", "style"]);

export function supportFor(
  key: string,
  status: Status,
  value: string,
  quote: string,
): { support: SupportLevel; supportSource: SupportSource } {
  return deterministicSupport(key, status, value, quote);
}
