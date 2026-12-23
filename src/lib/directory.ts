import { repo, type AtlasRepository } from "./data/repository";
import { entityLayer } from "./view-models";
import type { Entity } from "./schema";
import type { BrowseItem } from "@/components/directory/entity-browser";

export async function allEntities(): Promise<Entity[]> {
  const r = await repo();
  const out: Entity[] = [];
  let cursor: string | undefined;
  do { const p = r.entities({ limit: 200, cursor }); out.push(...p.items); cursor = p.next_cursor ?? undefined; } while (cursor);
  return out;
}

export const ORG_GROUPS: { name: string; domains: string[] }[] = [
  { name: "Materials, wafers & chemicals", domains: ["O01", "O02"] },
  { name: "Semiconductor equipment", domains: ["O05"] },
  { name: "Chip design, EDA & IP", domains: ["O06"] },
  { name: "Foundries, packaging & test", domains: ["O07", "O08"] },
  { name: "Memory & storage", domains: ["O10"] },
  { name: "Processors & accelerators", domains: ["O09"] },
  { name: "Networking", domains: ["O11"] },
  { name: "Cloud & data center operators", domains: ["O12", "O13"] },
  { name: "AI model developers & labs", domains: ["O23", "O26", "O21", "O22"] },
  { name: "Standards, government & research bodies", domains: ["O36", "O37", "O28", "O03", "O16", "O38", "O39"] },
];

export function orgGroup(e: Entity): string {
  // Order matters: choose the first group whose domains the entity is classified under, by group priority.
  for (const g of ORG_GROUPS) if (g.domains.some((d) => e.classifications.includes(d))) return g.name;
  return "Other organizations";
}

export function toBrowse(r: AtlasRepository, e: Entity, group?: string): BrowseItem {
  return { id: e.id, slug: e.slug, name: e.display_name, kind: e.kind, aliases: e.aliases, summary: e.descriptions.beginner, classifications: e.classifications, layer: entityLayer(r, e.classifications), evidence: e.evidence_status, group, country: e.headquarters_country };
}
