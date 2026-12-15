import { z } from "zod";

export const legacyStatusSchema = z.enum(["Confirmed", "Unclear", "Missing", "Excluded"]);

export const legacyRequirementSchema = z.object({
  id: z.string(),
  decisionKey: z.string(),
  title: z.string(),
  value: z.string(),
  status: legacyStatusSchema,
  quote: z.string(),
  source: z.string(),
  reason: z.string(),
});

export const legacyLedgerSchema = z.object({
  id: z.string(),
  kind: z.enum(["analysis", "reply", "proposal", "verdict", "edit"]),
  at: z.string(),
  title: z.string(),
  detail: z.string(),
  quote: z.string().optional(),
  verdict: z.string().optional(),
});

export const legacyReplyRoundSchema = z.object({
  id: z.string(),
  text: z.string(),
  at: z.string(),
  engine: z.string(),
  notice: z.string(),
});

export const legacyBriefSnapshotSchema = z.object({
  request: z.string(),
  requirements: z.array(legacyRequirementSchema),
  vagueTerms: z.array(z.object({ id: z.string(), phrase: z.string(), explanation: z.string() })).optional(),
  forks: z.array(z.unknown()).optional(),
  questions: z.array(z.unknown()).optional(),
  replyRounds: z.array(legacyReplyRoundSchema).optional(),
  proposals: z.array(z.unknown()).optional(),
  ledger: z.array(legacyLedgerSchema).optional(),
  briefDraft: z.string().optional(),
  briefEdited: z.boolean().optional(),
  analysisEngine: z.enum(["gemini", "groq", "rules"]).nullable().optional(),
  analysisNotice: z.string().optional(),
  analysisSaved: z.boolean().optional(),
  step: z.number().optional(),
});

export const legacySavedBriefSchema = z.object({
  id: z.string(),
  name: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  data: legacyBriefSnapshotSchema,
});

export const legacyLibraryFileSchema = z.object({
  state: z.object({ briefs: z.array(legacySavedBriefSchema) }),
  version: z.number(),
});

export const legacyWorkspaceFileSchema = z.object({
  state: z.object({
    request: z.string(),
    requirements: z.array(legacyRequirementSchema),
    ledger: z.array(legacyLedgerSchema).optional(),
    replyRounds: z.array(legacyReplyRoundSchema).optional(),
    analysisEngine: z.enum(["gemini", "groq", "rules"]).nullable().optional(),
    currentBriefName: z.string().optional(),
  }),
  version: z.number(),
});

export type LegacyStatus = z.infer<typeof legacyStatusSchema>;
export type LegacySavedBrief = z.infer<typeof legacySavedBriefSchema>;
export type LegacyLibraryFile = z.infer<typeof legacyLibraryFileSchema>;
export type LegacyWorkspaceFile = z.infer<typeof legacyWorkspaceFileSchema>;
export type LegacyRequirement = z.infer<typeof legacyRequirementSchema>;
export type LegacyLedgerEntry = z.infer<typeof legacyLedgerSchema>;
export type LegacyReplyRound = z.infer<typeof legacyReplyRoundSchema>;

export function parseLegacyLibrary(raw: string): LegacyLibraryFile | null {
  try {
    const parsed = legacyLibraryFileSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function parseLegacyWorkspace(raw: string): LegacyWorkspaceFile | null {
  try {
    const parsed = legacyWorkspaceFileSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
