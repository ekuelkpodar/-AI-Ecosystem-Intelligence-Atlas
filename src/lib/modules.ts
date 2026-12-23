import { repo } from "./data/repository";
import { allEntities } from "./directory";

/** module -> domains/subdomains -> view -> connectors -> capabilities -> evidence coverage */
export async function moduleCoverage() {
  const r = await repo();
  const all = await allEntities();
  return r.modules().map((m) => {
    const tax = new Set([...m.domains, ...m.subdomains]);
    const ents = all.filter((e) => e.classifications.some((c) => tax.has(c)) && m.entity_kinds.includes(e.kind));
    const sourced = ents.filter((e) => e.source_ids.length > 0).length;
    const byStatus: Record<string, number> = {};
    for (const e of ents) byStatus[e.evidence_status] = (byStatus[e.evidence_status] ?? 0) + 1;
    return {
      ...m,
      coverage: { entities: ents.length, with_sources: sourced, by_evidence_status: byStatus },
      entity_ids: ents.map((e) => e.id),
    };
  });
}
