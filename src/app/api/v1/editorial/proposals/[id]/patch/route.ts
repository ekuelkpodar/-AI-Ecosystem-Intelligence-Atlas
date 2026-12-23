import type { NextRequest } from "next/server";
import { fail, rateLimit } from "@/lib/api";
import { authorizeEditor } from "@/lib/editorial/auth";
import { auditRefusal, editorialStore } from "@/lib/editorial/store";
import { ProposalId } from "@/lib/editorial/types";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const limited = rateLimit(req, "editorial-read", 60);
  if (limited) return limited;
  if (!authorizeEditor(req, { write: false })) { await auditRefusal({ action: "download_patch" }); return fail(403, "forbidden", "Editorial role required."); }
  const { id } = await params;
  const p = ProposalId.safeParse(id).success ? await editorialStore().get(id) : null;
  if (!p?.decision?.patch) return fail(404, "not_found", "There is no approved patch for this proposal.");
  return new Response(p.decision.patch, { headers: { "Content-Type": "text/plain; charset=utf-8", "Content-Disposition": `attachment; filename="${id}.patch"`, "Cache-Control": "no-store" } });
}
