/** Approve or reject a proposal. Needs a signed-in session, because a decision must name its reviewer. */
import type { NextRequest } from "next/server";
import { fail, jsonBody, ok, rateLimit } from "@/lib/api";
import { authorizeEditor } from "@/lib/editorial/auth";
import { planChange, renderPatch } from "@/lib/editorial/change";
import { auditRefusal, editorialStore } from "@/lib/editorial/store";
import { DecisionInput, ProposalId } from "@/lib/editorial/types";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const limited = rateLimit(req, "editorial", 20);
  if (limited) return limited;
  const { id } = await params;
  const known = ProposalId.safeParse(id).success;
  const who = authorizeEditor(req, { write: true });
  if (who?.via !== "session") {
    await auditRefusal({ action: "decide_proposal", proposal_id: known ? id : undefined });
    return fail(403, "forbidden", "Sign in at /editorial to decide on proposals.");
  }
  const body = await jsonBody(req);
  if (!body.ok) return body.res;
  const d = DecisionInput.safeParse(body.value);
  if (!d.success) return fail(422, "invalid_decision", "A decision needs approved or rejected, and a reason of at least 5 characters.", d.error.issues);
  const store = editorialStore();
  const p = known ? await store.get(id) : null;
  if (!p) return fail(404, "not_found", "No such proposal.");
  if (p.decision) return fail(409, "already_decided", `Already ${p.decision.decision} by ${p.decision.reviewer}.`);

  const by = { reviewer: who.reviewer, reason: d.data.reason, decided_at: new Date().toISOString() };
  let patch: string | null = null;
  if (d.data.decision === "approved") {
    const change = planChange(p);
    if (change.errors.length) {
      await store.audit({ action: "approve_blocked", allowed: false, reviewer: who.reviewer, proposal_id: id, detail: change.errors[0] });
      return fail(422, "change_invalid", "This change would break the dataset, so it cannot be approved.", change.errors);
    }
    if (change.patchable) patch = renderPatch(p, change, by);
  }
  if (!(await store.decide(id, { decision: d.data.decision, ...by, patch }))) return fail(409, "already_decided", "Another reviewer has just decided this proposal.");
  return ok({ proposal: await store.get(id) }, { cache: "none" });
}
