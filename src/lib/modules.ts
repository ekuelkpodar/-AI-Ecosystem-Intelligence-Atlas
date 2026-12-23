import { repo } from "./data/repository";

/** module -> domains/subdomains -> view -> connectors -> capabilities -> evidence coverage */
export function moduleCoverage() {
  const r = repo();
  return r.modules().map((m) => {
    const tax = new Set([...m.domains, ...m.subdomains]);
    const ents = r.entities({ limit: 200 }).total ? allEntities().filter((e) => e.classifications.some((c) => tax.has(c)) && m.entity_kinds.includes(e.kind)) : [];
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

function allEntities() {
  const r = repo();
  const out = [];
  let cursor: string | undefined;
  do {
    const p = r.entities({ limit: 200, cursor });
    out.push(...p.items);
    cursor = p.next_cursor ?? undefined;
  } while (cursor);
  return out;
}
