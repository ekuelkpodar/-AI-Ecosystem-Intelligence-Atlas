import type { NextRequest } from "next/server";
import { fail, ok } from "@/lib/api";
import { repo } from "@/lib/data/repository";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const r = await repo();
  const e = r.entity(decodeURIComponent(id));
  if (!e) return fail(404, "not_found", `Entity ${id} not found`);
  const rel = r.relationsOf(e.id);
  const srcIds = new Set([...e.source_ids, ...rel.outbound.flatMap((a) => a.source_ids), ...rel.inbound.flatMap((a) => a.source_ids)]);
  return ok({ entity: e, relations: rel, sources: [...srcIds].map((s) => r.source(s)).filter(Boolean) });
}
