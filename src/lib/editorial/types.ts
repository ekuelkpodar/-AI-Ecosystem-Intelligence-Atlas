import { z } from "zod";
import { EntityIdStr, Source, SourceIdStr } from "../schema";

export const PROPOSAL_KINDS = ["new_entity", "edit_entity", "new_assertion", "edit_assertion", "source_link", "merge_suggestion", "conflict_report"] as const;

export const ProposalInput = z.object({
  kind: z.enum(PROPOSAL_KINDS),
  /** Entity or assertion id. Required for every kind except new_*. */
  target_id: EntityIdStr.optional(),
  summary: z.string().min(10).max(2000),
  /** new_*: the whole record. edit_*: only the fields to replace; {} proposes marking the record reviewed as it stands. */
  patch: z.record(z.string(), z.unknown()).optional(),
  source_ids: z.array(SourceIdStr).max(20).default([]),
  /** Sources to register along with the change. */
  new_sources: z.array(Source).max(5).default([]),
  drafted_by_llm: z.boolean().default(false),
}).superRefine((p, ctx) => {
  if (p.kind.startsWith("new_")) { if (!p.patch) ctx.addIssue({ code: "custom", path: ["patch"], message: "a new record needs a patch holding the whole record" }); }
  else if (!p.target_id) ctx.addIssue({ code: "custom", path: ["target_id"], message: `${p.kind} needs a target_id` });
});
export type ProposalInput = z.infer<typeof ProposalInput>;

export type ProposalStatus = "pending_review" | "approved" | "rejected";

export interface Decision {
  decision: "approved" | "rejected";
  /** Name the reviewer gave at sign-in. All editors share one token, so this is self-declared. */
  reviewer: string;
  reason: string;
  decided_at: string;
  /** Unified diff for a human to apply and merge. null for rejections and for kinds that need a manual edit. */
  patch: string | null;
}

export type Proposal = ProposalInput & { id: string; created_at: string; status: ProposalStatus; decision: Decision | null };

export const DecisionInput = z.object({ decision: z.enum(["approved", "rejected"]), reason: z.string().trim().min(5).max(2000) });
export const ProposalId = z.string().regex(/^prop-[0-9a-f-]{36}$/);
