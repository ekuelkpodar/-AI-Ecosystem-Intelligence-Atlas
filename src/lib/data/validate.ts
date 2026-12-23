/**
 * Referential-integrity and ontology checks over a loaded dataset.
 * Pure function: used by scripts/validate-data.ts (CI) and unit tests.
 */
import { PREDICATE_CONSTRAINTS, type EntityKind } from "../schema";
import type { RawDataset } from "./load";

export interface ValidationReport {
  errors: string[];
  warnings: string[];
  counts: Record<string, number>;
}

const pad = (n: number) => String(n).padStart(2, "0");
export const EXPECTED_DOMAINS = Array.from({ length: 40 }, (_, i) => `O${pad(i + 1)}`);
export const EXPECTED_SUBDOMAINS = Array.from({ length: 50 }, (_, i) => `S${pad(i + 1)}`);
export const EXPECTED_MODULES = Array.from({ length: 20 }, (_, i) => `I${pad(i + 1)}`);

function dupes(ids: string[]): string[] {
  const seen = new Set<string>();
  const d = new Set<string>();
  for (const id of ids) (seen.has(id) ? d : seen).add(id);
  return [...d];
}

export function validateDataset(ds: RawDataset): ValidationReport {
  const errors: string[] = ds.issues.map((i) => `${i.file}${i.index !== undefined ? `[${i.index}]` : ""}: ${i.message}`);
  const warnings: string[] = [];
  const err = (m: string) => errors.push(m);

  // --- taxonomy completeness & uniqueness
  const check = (label: string, ids: string[], expected: string[]) => {
    for (const d of dupes(ids)) err(`${label}: duplicate id ${d}`);
    for (const e of expected) if (!ids.includes(e)) err(`${label}: missing id ${e}`);
    for (const i of ids) if (!expected.includes(i)) err(`${label}: unexpected id ${i}`);
  };
  check("layers", ds.layers.map((l) => l.id), ["L1", "L2", "L3", "L4", "L5", "L6", "L7", "L8"]);
  check("domains", ds.domains.map((d) => d.id), EXPECTED_DOMAINS);
  check("subdomains", ds.subdomains.map((s) => s.id), EXPECTED_SUBDOMAINS);
  check("modules", ds.modules.map((m) => m.id), EXPECTED_MODULES);

  const domainIds = new Set(ds.domains.map((d) => d.id));
  const subIds = new Set(ds.subdomains.map((s) => s.id));
  const taxIds = new Set([...domainIds, ...subIds]);

  // --- crosswalk
  check("mappings", ds.mappings.map((m) => m.domain), EXPECTED_DOMAINS);
  const mappedSubs = new Set<string>();
  for (const m of ds.mappings) for (const s of m.subdomains) {
    if (!subIds.has(s)) err(`mappings: ${m.domain} -> dangling subdomain ${s}`);
    mappedSubs.add(s);
  }
  for (const s of subIds) if (!mappedSubs.has(s)) err(`mappings: subdomain ${s} is not mapped to any domain`);

  for (const mod of ds.modules) {
    for (const d of mod.domains) if (!domainIds.has(d)) err(`module ${mod.id}: dangling domain ${d}`);
    for (const s of mod.subdomains) if (!subIds.has(s)) err(`module ${mod.id}: dangling subdomain ${s}`);
  }

  // --- sources
  for (const d of dupes(ds.sources.map((s) => s.id))) err(`sources: duplicate id ${d}`);
  const sourceIds = new Set(ds.sources.map((s) => s.id));
  const usedSources = new Set<string>();
  const checkSources = (where: string, ids: string[]) => {
    for (const s of ids) {
      usedSources.add(s);
      if (!sourceIds.has(s)) err(`${where}: dangling source ${s}`);
    }
  };

  // --- entities
  for (const d of dupes(ds.entities.map((e) => e.id))) err(`entities: duplicate id ${d}`);
  for (const d of dupes(ds.entities.map((e) => e.slug))) err(`entities: duplicate slug ${d}`);
  const aliasOwners = new Map<string, string>();
  for (const e of ds.entities) {
    for (const name of [e.display_name, ...e.aliases]) {
      const k = name.toLowerCase();
      const prev = aliasOwners.get(k);
      if (prev && prev !== e.id) warnings.push(`alias collision: "${name}" used by ${prev} and ${e.id}`);
      else aliasOwners.set(k, e.id);
    }
  }
  const entityById = new Map(ds.entities.map((e) => [e.id, e]));
  const classified = new Set<string>();
  for (const e of ds.entities) {
    for (const c of e.classifications) {
      if (!taxIds.has(c)) err(`entity ${e.id}: dangling classification ${c}`);
      classified.add(c);
    }
    checkSources(`entity ${e.id}`, e.source_ids);
    for (const m of e.metrics) checkSources(`entity ${e.id} metric`, m.source_ids);
    if (e.kind !== "Organization" && e.kind !== "ResearchInstitution" && e.headquarters_country)
      err(`entity ${e.id}: headquarters_country only applies to organizations`);
    if (["verified", "corroborated", "single_source"].includes(e.evidence_status) && e.source_ids.length === 0)
      err(`entity ${e.id}: evidence_status ${e.evidence_status} requires at least one source`);
  }
  for (const t of taxIds) if (!classified.has(t)) warnings.push(`taxonomy ${t} has no classified entities yet`);

  // --- assertions
  for (const d of dupes(ds.assertions.map((a) => a.assertion_id))) err(`assertions: duplicate id ${d}`);
  for (const a of ds.assertions) {
    const s = entityById.get(a.subject_id);
    const o = entityById.get(a.object_id);
    if (!s) err(`assertion ${a.assertion_id}: dangling subject ${a.subject_id}`);
    if (!o) err(`assertion ${a.assertion_id}: dangling object ${a.object_id}`);
    if (a.subject_id === a.object_id) err(`assertion ${a.assertion_id}: self-loop`);
    checkSources(`assertion ${a.assertion_id}`, a.source_ids);
    const c = PREDICATE_CONSTRAINTS[a.predicate];
    if (c && s && o) {
      if (!c.subject.includes(s.kind as EntityKind)) err(`assertion ${a.assertion_id}: ${a.predicate} subject kind ${s.kind} not allowed`);
      if (!c.object.includes(o.kind as EntityKind)) err(`assertion ${a.assertion_id}: ${a.predicate} object kind ${o.kind} not allowed`);
      if (c.requiresSource && a.source_ids.length === 0 && a.assertion_class === "observed")
        err(`assertion ${a.assertion_id}: observed ${a.predicate} requires a source`);
    }
    if (["verified", "corroborated", "single_source"].includes(a.evidence_status) && a.source_ids.length === 0)
      err(`assertion ${a.assertion_id}: evidence_status ${a.evidence_status} requires a source`);
    if (a.assertion_class === "scenario" && a.evidence_status !== "synthetic")
      err(`assertion ${a.assertion_id}: scenario assertions must be evidence_status synthetic`);
  }
  // duplicate triples
  const triples = ds.assertions.map((a) => `${a.subject_id}|${a.predicate}|${a.object_id}`);
  for (const d of dupes(triples)) warnings.push(`duplicate triple ${d}`);

  // --- learning
  for (const d of dupes(ds.lessons.map((l) => l.slug))) err(`lessons: duplicate slug ${d}`);
  const lessonSlugs = new Set(ds.lessons.map((l) => l.slug));
  const glossarySlugs = new Set(ds.glossary.map((g) => g.slug));
  for (const d of dupes(ds.glossary.map((g) => g.slug))) err(`glossary: duplicate slug ${d}`);
  const lessonDomains = new Set<string>();
  const lessonSubs = new Set<string>();
  for (const l of ds.lessons) {
    if (!domainIds.has(l.domain_id)) err(`lesson ${l.slug}: dangling domain ${l.domain_id}`);
    lessonDomains.add(l.domain_id);
    for (const s of l.subdomain_ids) { if (!subIds.has(s)) err(`lesson ${l.slug}: dangling subdomain ${s}`); lessonSubs.add(s); }
    for (const p of l.prerequisites) if (!lessonSlugs.has(p)) err(`lesson ${l.slug}: dangling prerequisite ${p}`);
    for (const g of l.glossary_terms) if (!glossarySlugs.has(g)) err(`lesson ${l.slug}: dangling glossary term ${g}`);
    for (const e of l.related_entity_ids) if (!entityById.has(e)) err(`lesson ${l.slug}: dangling entity ${e}`);
    checkSources(`lesson ${l.slug}`, l.source_ids);
  }
  for (const d of EXPECTED_DOMAINS) if (!lessonDomains.has(d)) err(`learning: domain ${d} has no lesson`);
  for (const s of EXPECTED_SUBDOMAINS) if (!lessonSubs.has(s)) err(`learning: subdomain ${s} not connected to any lesson`);
  for (const p of ds.paths) for (const s of p.lesson_slugs) if (!lessonSlugs.has(s)) err(`path ${p.slug}: dangling lesson ${s}`);
  for (const d of dupes(ds.paths.map((p) => p.slug))) err(`paths: duplicate slug ${d}`);
  const layerPaths = new Set(ds.paths.filter((p) => p.layer).map((p) => p.layer));
  for (const l of ["L1", "L2", "L3", "L4", "L5", "L6", "L7", "L8"]) if (!layerPaths.has(l as never)) err(`learning: no path for layer ${l}`);
  const journeys = new Set(ds.paths.map((p) => p.journey).filter(Boolean));
  for (const j of ["A", "B", "C", "D", "E", "F", "G", "H"]) if (!journeys.has(j)) err(`learning: missing guided journey ${j}`);

  for (const d of dupes(ds.quizzes.map((q) => q.id))) err(`quizzes: duplicate id ${d}`);
  const quizDomains = new Set<string>();
  for (const q of ds.quizzes) {
    quizDomains.add(q.domain_id);
    if (!lessonSlugs.has(q.lesson_slug)) err(`quiz ${q.id}: dangling lesson ${q.lesson_slug}`);
    if (q.type === "mcq" && !q.options.some((o) => o.id === q.answer)) err(`quiz ${q.id}: answer not among options`);
    if (q.type === "order") {
      const ids = q.items.map((i) => i.id).sort().join();
      if ([...q.answer].sort().join() !== ids) err(`quiz ${q.id}: order answer must be a permutation of items`);
    }
    if (q.type === "match") {
      const L = new Set(q.left.map((x) => x.id));
      const R = new Set(q.right.map((x) => x.id));
      for (const [l, r] of Object.entries(q.answer)) if (!L.has(l) || !R.has(r)) err(`quiz ${q.id}: bad match pair ${l}->${r}`);
      if (Object.keys(q.answer).length !== L.size) err(`quiz ${q.id}: every left item needs an answer`);
    }
  }
  for (const d of EXPECTED_DOMAINS) if (!quizDomains.has(d)) err(`learning: domain ${d} has no practice question`);
  for (const g of ds.glossary) for (const r of g.related) if (!taxIds.has(r)) err(`glossary ${g.slug}: dangling ref ${r}`);

  // --- atlas datasets
  for (const d of dupes(ds.timeline.map((t) => t.id))) err(`timeline: duplicate id ${d}`);
  for (const t of ds.timeline) {
    for (const e of t.entity_ids) if (!entityById.has(e)) err(`timeline ${t.id}: dangling entity ${e}`);
    checkSources(`timeline ${t.id}`, t.source_ids);
    if (t.status === "accomplished" && t.source_ids.length === 0) warnings.push(`timeline ${t.id}: accomplished event without source`);
  }
  for (const d of dupes(ds.regions.map((r) => r.iso2))) err(`regions: duplicate ${d}`);
  for (const r of ds.regions) for (const role of r.roles) {
    for (const e of role.example_entity_ids) if (!entityById.has(e)) err(`region ${r.iso2}: dangling entity ${e}`);
    checkSources(`region ${r.iso2}`, role.source_ids);
  }
  for (const d of dupes(ds.statistics.map((s) => s.id))) err(`statistics: duplicate ${d}`);
  const iso = new Set(ds.regions.map((r) => r.iso2));
  for (const s of ds.statistics) {
    checkSources(s.id, [s.source_id]);
    for (const d of dupes(s.values.map((v) => v.name))) err(`${s.id}: duplicate country ${d}`);
    for (const v of s.values) {
      if (v.iso2 && !iso.has(v.iso2)) err(`${s.id}: ${v.iso2} is not an atlas country`);
      if ((v.value === null) !== (v.status === "withheld" || v.status === "not_available")) err(`${s.id}: ${v.name} has status ${v.status} but value ${v.value}`);
    }
  }
  for (const c of ds.compare) {
    if (c.entity_id && !entityById.has(c.entity_id)) err(`compare ${c.id}: dangling entity ${c.entity_id}`);
    checkSources(`compare ${c.id}`, c.source_ids);
  }
  const sc = ds.supplyChain;
  const stageIds = new Set(sc.stages.map((s) => s.id));
  for (const s of sc.stages) {
    for (const d of s.domains) if (!domainIds.has(d)) err(`supply stage ${s.id}: dangling domain ${d}`);
    for (const e of s.example_entity_ids) if (!entityById.has(e)) err(`supply stage ${s.id}: dangling entity ${e}`);
  }
  for (const e of sc.edges) {
    if (!stageIds.has(e.from)) err(`supply edge: dangling from ${e.from}`);
    if (!stageIds.has(e.to)) err(`supply edge: dangling to ${e.to}`);
  }
  for (const c of sc.categories) for (const s of [...c.stages, ...c.upstream, ...c.downstream]) if (!stageIds.has(s)) err(`supply category ${c.id}: dangling stage ${s}`);

  for (const s of ds.sources) if (!usedSources.has(s.id)) warnings.push(`source ${s.id} is registered but unused`);

  return {
    errors,
    warnings,
    counts: {
      layers: ds.layers.length,
      domains: ds.domains.length,
      subdomains: ds.subdomains.length,
      modules: ds.modules.length,
      entities: ds.entities.length,
      assertions: ds.assertions.length,
      sources: ds.sources.length,
      lessons: ds.lessons.length,
      paths: ds.paths.length,
      quizzes: ds.quizzes.length,
      glossary: ds.glossary.length,
      timeline: ds.timeline.length,
      regions: ds.regions.length,
      statistics: ds.statistics.length,
      compare: ds.compare.length,
      supply_stages: ds.supplyChain.stages.length,
    },
  };
}
