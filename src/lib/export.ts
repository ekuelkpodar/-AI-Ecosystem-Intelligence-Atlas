import { repo } from "./data/repository";
import { SCHEMA_VERSION } from "./schema";

const NS = "https://aeia.applied-insight.example/ontology/";

export async function exportJson() {
  const r = await repo();
  const all = r.entities({ limit: 200 });
  const entities = [...all.items];
  let cursor = all.next_cursor;
  while (cursor) { const p = r.entities({ limit: 200, cursor }); entities.push(...p.items); cursor = p.next_cursor; }
  return {
    schema_version: SCHEMA_VERSION,
    data_version: r.version().data,
    data_mode: "seed (editorial draft)",
    license_note: "AEIA editorial text: see docs/DATA_SOURCES.md. Third-party sources are linked, not republished.",
    taxonomy: { layers: r.layers(), domains: r.domains(), subdomains: r.subdomains() },
    entities,
    assertions: r.assertions(),
    sources: r.sources(),
  };
}

const csvCell = (v: unknown) => {
  const s = Array.isArray(v) ? v.join("|") : v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function exportCsv(kind: "entities" | "assertions" | "taxonomy"): Promise<string> {
  const d = await exportJson();
  if (kind === "entities") {
    const cols = ["id", "slug", "kind", "display_name", "aliases", "classifications", "headquarters_country", "review_status", "evidence_status", "source_ids"] as const;
    return [cols.join(","), ...d.entities.map((e) => cols.map((c) => csvCell(e[c])).join(","))].join("\n");
  }
  if (kind === "assertions") {
    const cols = ["assertion_id", "subject_id", "predicate", "object_id", "claim", "assertion_class", "evidence_status", "source_ids"] as const;
    return [cols.join(","), ...d.assertions.map((a) => cols.map((c) => csvCell(a[c])).join(","))].join("\n");
  }
  const rows = [["id", "type", "layer", "name"].join(",")];
  for (const l of d.taxonomy.layers) rows.push([l.id, "layer", l.id, csvCell(l.name)].join(","));
  for (const x of d.taxonomy.domains) rows.push([x.id, "domain", x.layer, csvCell(x.name)].join(","));
  for (const s of d.taxonomy.subdomains) rows.push([s.id, "subdomain", "", csvCell(s.name)].join(","));
  return rows.join("\n");
}

/** JSON-LD export with PROV-O provenance mapping (not validated against a reasoner). */
export async function exportJsonLd() {
  const d = await exportJson();
  return {
    "@context": {
      aeia: NS, prov: "http://www.w3.org/ns/prov#", skos: "http://www.w3.org/2004/02/skos/core#", schema: "https://schema.org/",
      name: "schema:name", altLabel: "skos:altLabel", broader: { "@id": "skos:broader", "@type": "@id" },
      wasDerivedFrom: { "@id": "prov:wasDerivedFrom", "@type": "@id" },
    },
    "@graph": [
      ...d.taxonomy.domains.map((x) => ({ "@id": `aeia:${x.id}`, "@type": "skos:Concept", name: x.name, broader: `aeia:${x.layer}` })),
      ...d.taxonomy.subdomains.map((s) => ({ "@id": `aeia:${s.id}`, "@type": "skos:Concept", name: s.name })),
      ...d.entities.map((e) => ({ "@id": `aeia:${e.id}`, "@type": `aeia:${e.kind}`, name: e.display_name, altLabel: e.aliases, "aeia:classifiedUnder": e.classifications.map((c) => ({ "@id": `aeia:${c}` })), wasDerivedFrom: e.source_ids.map((s) => `aeia:${s}`) })),
      ...d.assertions.map((a) => ({ "@id": `aeia:${a.assertion_id}`, "@type": ["rdf:Statement", "prov:Entity"], "rdf:subject": { "@id": `aeia:${a.subject_id}` }, "rdf:predicate": { "@id": `aeia:${a.predicate}` }, "rdf:object": { "@id": `aeia:${a.object_id}` }, "aeia:assertionClass": a.assertion_class, "aeia:evidenceStatus": a.evidence_status, wasDerivedFrom: a.source_ids.map((s) => `aeia:${s}`) })),
      ...d.sources.map((s) => ({ "@id": `aeia:${s.id}`, "@type": "prov:Entity", name: s.title, "schema:url": s.uri, "schema:publisher": s.publisher })),
    ],
  };
}
