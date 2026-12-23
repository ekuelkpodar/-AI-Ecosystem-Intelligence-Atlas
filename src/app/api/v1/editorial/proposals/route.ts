/**
 * Editorial proposals (editor only). Proposals are queued for human review and are NEVER auto-published:
 * publishing happens by merging reviewed seed files (see CLAUDE.md). Disabled unless AEIA_EDITOR_TOKEN is set.
 */
import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import { fail, jsonBody, ok, rateLimit } from "@/lib/api";
import { authorizeEditor } from "@/lib/editorial/auth";
import { auditRefusal, editorialStore } from "@/lib/editorial/store";
import { ProposalInput, type Proposal } from "@/lib/editorial/types";

export async function GET(req: NextRequest) {
  const limited = rateLimit(req, "editorial-read", 60);
  if (limited) return limited; // before the audit write, so refused callers cannot grow the log without bound
  const who = authorizeEditor(req, { write: false });
  if (!who) { await auditRefusal({ action: "list_proposals" }); return fail(403, "forbidden", "Editorial role required."); }
  const store = editorialStore();
  await store.audit({ action: "list_proposals", allowed: true, reviewer: who.reviewer ?? undefined });
  return ok({ proposals: await store.list() }, { cache: "none" });
}

export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "editorial", 20);
  if (limited) return limited;
  const who = authorizeEditor(req, { write: true });
  if (!who) { await auditRefusal({ action: "create_proposal" }); return fail(403, "forbidden", "Editorial role required."); }
  const body = await jsonBody(req, 32_768);
  if (!body.ok) return body.res;
  const p = ProposalInput.safeParse(body.value);
  if (!p.success) return fail(422, "invalid_proposal", "Proposal failed validation", p.error.issues);
  if (p.data.drafted_by_llm && !p.data.source_ids.length && !p.data.new_sources.length)
    return fail(422, "evidence_required", "LLM-drafted proposals must cite at least one source.");
  const rec: Proposal = { ...p.data, id: `prop-${crypto.randomUUID()}`, created_at: new Date().toISOString(), status: "pending_review", decision: null };
  const store = editorialStore();
  await store.add(rec);
  await store.audit({ action: "create_proposal", allowed: true, proposal_id: rec.id, reviewer: who.reviewer ?? undefined });
  return ok({ proposal: rec }, { status: 201, cache: "none" });
}
