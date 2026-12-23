import type { NextRequest } from "next/server";
import { fail, ok } from "@/lib/api";
import { repo } from "@/lib/data/repository";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const r = await repo();
  const s = r.subdomain(id);
  if (!s) return fail(404, "not_found", `Subdomain ${id} not found (valid: S01–S50)`);
  return ok({
    subdomain: s,
    domains: r.domainsOf(s.id).map((d) => ({ id: d.id, name: d.name, layer: d.layer })),
    entities: r.entitiesFor(s.id).map((e) => ({ id: e.id, slug: e.slug, display_name: e.display_name, kind: e.kind })),
    lessons: r.lessonsFor(s.id).map((l) => ({ slug: l.slug, title: l.title })),
  }, { cache: "static" });
}
