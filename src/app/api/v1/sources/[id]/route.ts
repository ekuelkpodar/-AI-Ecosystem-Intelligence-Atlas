import type { NextRequest } from "next/server";
import { fail, ok } from "@/lib/api";
import { repo } from "@/lib/data/repository";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const r = await repo();
  const sid = decodeURIComponent(id);
  const s = r.source(sid.startsWith("src:") ? sid : `src:${sid}`);
  if (!s) return fail(404, "not_found", `Source ${id} not found`);
  const c = r.citationsOf(s.id);
  return ok({ source: s, cited_by: { entities: c.entities.map((e) => ({ id: e.id, slug: e.slug, display_name: e.display_name })), assertions: c.assertions } });
}
