/** Server-side view-model builders that keep heavy data off the client. */
import { repo, type AtlasRepository } from "./data/repository";

export interface ChainLayer {
  id: string; name: string; short: string; color: string; summary: string; why: string; analogy: string;
  connects: { layer: string; how: string }[];
  descriptions: { beginner: string; intermediate: string | null; advanced: string | null };
  domains: { id: string; name: string; summary: string; lesson: string | null; subdomains: { id: string; name: string }[]; entities: { slug: string; name: string }[] }[];
  path: string | null;
}

export async function chainLayers(): Promise<ChainLayer[]> {
  const r = await repo();
  return r.layers().map((l) => ({
    id: l.id, name: l.name, short: l.short, color: l.color, summary: l.summary, why: l.why_it_matters, analogy: l.analogy,
    connects: l.connects_to, descriptions: l.descriptions,
    path: r.paths().find((p) => p.layer === l.id)?.slug ?? null,
    domains: r.domains().filter((d) => d.layer === l.id).map((d) => ({
      id: d.id, name: d.name, summary: d.summary,
      lesson: r.lessons().find((x) => x.domain_id === d.id)?.slug ?? null,
      subdomains: r.subdomainsOf(d.id).map((s) => ({ id: s.id, name: s.name })),
      entities: r.entitiesFor(d.id).slice(0, 6).map((e) => ({ slug: e.slug, name: e.display_name })),
    })),
  }));
}

export function entityLayer(r: AtlasRepository, classifications: string[]): string | null {
  const d = classifications.find((c) => c.startsWith("O"));
  if (d) return r.domain(d)?.layer ?? null;
  const s = classifications.find((c) => c.startsWith("S"));
  return s ? r.domainsOf(s)[0]?.layer ?? null : null;
}
