import type { NextRequest } from "next/server";
import { fail, ok } from "@/lib/api";
import { repo } from "@/lib/data/repository";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const r = await repo();
  const d = r.domain(id);
  if (!d) return fail(404, "not_found", `Domain ${id} not found (valid: O01–O40)`);
  return ok({
    domain: d,
    layer: r.layerOf(d.id),
    subdomains: r.subdomainsOf(d.id),
    entities: r.entitiesFor(d.id).map((e) => ({ id: e.id, slug: e.slug, display_name: e.display_name, kind: e.kind })),
    lessons: r.lessonsFor(d.id).map((l) => ({ slug: l.slug, title: l.title })),
  }, { cache: "static" });
}
