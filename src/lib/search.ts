/**
 * Small lexical search index over taxonomy, entities (with aliases), lessons and glossary.
 * No external service. Scores: exact name/alias > prefix > token match in name > body text.
 */
import type { RawDataset } from "./data/load";

export type SearchType = "layer" | "domain" | "subdomain" | "entity" | "lesson" | "glossary";
export interface SearchHit {
  type: SearchType;
  id: string;
  title: string;
  subtitle: string;
  href: string;
  snippet: string;
  /** Alias or name that matched, if different from the title. */
  matched_alias?: string;
  taxonomy: string[];
  score: number;
}

interface Doc {
  type: SearchType;
  id: string;
  title: string;
  subtitle: string;
  href: string;
  names: string[]; // name + aliases (lowercased)
  rawNames: string[];
  body: string; // lowercased
  rawBody: string;
  taxonomy: string[];
}

export interface SearchIndex {
  query(q: string, opts?: { type?: string; domain?: string; limit?: number }): SearchHit[];
  documents(): SearchDocument[];
  hit(type: SearchType, id: string): SearchHit | undefined;
  size: number;
}

export interface SearchDocument { type: SearchType; id: string; text: string }

export const normalize = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9+#./\s-]/g, " ").replace(/\s+/g, " ").trim();

function snippet(raw: string, terms: string[]): string {
  const lower = raw.toLowerCase();
  let at = -1;
  for (const t of terms) { at = lower.indexOf(t); if (at >= 0) break; }
  const start = Math.max(0, at - 60);
  const s = raw.slice(start, start + 180).trim();
  return (start > 0 ? "…" : "") + s + (start + 180 < raw.length ? "…" : "");
}

export function buildSearchIndex(ds: Pick<RawDataset, "layers" | "domains" | "subdomains" | "entities" | "lessons" | "glossary" | "mappings">): SearchIndex {
  const docs: Doc[] = [];
  const add = (d: Omit<Doc, "names" | "body"> ) => docs.push({ ...d, names: d.rawNames.map(normalize), body: normalize(d.rawBody) });
  for (const l of ds.layers)
    add({ type: "layer", id: l.id, title: `${l.id} ${l.name}`, subtitle: "Macro-layer", href: `/atlas?layer=${l.id}`, rawNames: [l.name, l.short, l.id], rawBody: `${l.summary} ${l.descriptions.beginner}`, taxonomy: [l.id] });
  for (const d of ds.domains)
    add({ type: "domain", id: d.id, title: `${d.id} · ${d.name}`, subtitle: `Domain · ${d.layer}`, href: `/domains/${d.id}`, rawNames: [d.name, d.id, ...d.key_concepts], rawBody: `${d.scope} ${d.summary} ${d.descriptions.beginner} ${d.descriptions.intermediate ?? ""}`, taxonomy: [d.id] });
  for (const s of ds.subdomains) {
    const doms = ds.mappings.filter((m) => m.subdomains.includes(s.id)).map((m) => m.domain);
    add({ type: "subdomain", id: s.id, title: `${s.id} · ${s.name}`, subtitle: "Operational subdomain", href: `/subdomains/${s.id}`, rawNames: [s.name, s.id, ...s.children], rawBody: `${s.summary} ${s.descriptions.beginner}`, taxonomy: [s.id, ...doms] });
  }
  for (const e of ds.entities)
    add({ type: "entity", id: e.id, title: e.display_name, subtitle: e.kind.replace(/([a-z])([A-Z])/g, "$1 $2"), href: `/entities/${e.slug}`, rawNames: [e.display_name, ...e.aliases], rawBody: `${e.descriptions.beginner} ${e.why_it_matters} ${(e.product_categories ?? []).join(" ")}`, taxonomy: e.classifications });
  for (const l of ds.lessons)
    add({ type: "lesson", id: l.slug, title: l.title, subtitle: `Lesson · ${l.domain_id}`, href: `/learn/lesson/${l.slug}`, rawNames: [l.title], rawBody: `${l.hook} ${l.explanation.join(" ")}`, taxonomy: [l.domain_id, ...l.subdomain_ids] });
  for (const g of ds.glossary)
    add({ type: "glossary", id: g.slug, title: g.term, subtitle: "Glossary", href: `/learn/glossary#${g.slug}`, rawNames: [g.term, ...g.aliases], rawBody: g.definition, taxonomy: g.related });

  const TYPE_BOOST: Record<SearchType, number> = { entity: 6, domain: 5, subdomain: 4, layer: 3, glossary: 3, lesson: 2 };

  return {
    size: docs.length,
    documents: () => docs.map((d) => ({ type: d.type, id: d.id, text: `${[...new Set(d.rawNames)].join(", ")}. ${d.rawBody}` })),
    hit(type, id) {
      const d = docs.find((x) => x.type === type && x.id === id);
      return d && { type: d.type, id: d.id, title: d.title, subtitle: d.subtitle, href: d.href, snippet: snippet(d.rawBody, []), taxonomy: d.taxonomy, score: 0 };
    },
    query(q, opts = {}) {
      const nq = normalize(q).slice(0, 200);
      if (!nq) return [];
      const terms = nq.split(" ").filter(Boolean).slice(0, 12);
      const limit = Math.min(Math.max(opts.limit ?? 20, 1), 100);
      const domain = opts.domain?.toUpperCase();
      const hits: SearchHit[] = [];
      for (const d of docs) {
        if (opts.type && d.type !== opts.type) continue;
        if (domain && !d.taxonomy.includes(domain)) continue;
        let score = 0;
        let matched: string | undefined;
        d.names.forEach((n, i) => {
          let s = 0;
          if (n === nq) s = 100;
          else if (n.startsWith(nq)) s = 60;
          else if (n.split(/[\s/-]+/).includes(nq)) s = 50;
          else if (terms.every((t) => n.includes(t))) s = 30;
          if (s > score) { score = s; matched = d.rawNames[i]; }
        });
        if (terms.every((t) => d.body.includes(t))) score += 10 + Math.min(10, terms.length * 2);
        else if (score === 0) {
          const k = terms.filter((t) => t.length > 2 && d.body.includes(t)).length;
          if (k && k >= Math.ceil(terms.length / 2)) score = 4 * k;
        }
        if (!score) continue;
        score += TYPE_BOOST[d.type];
        hits.push({
          type: d.type, id: d.id, title: d.title, subtitle: d.subtitle, href: d.href,
          snippet: snippet(d.rawBody, terms), taxonomy: d.taxonomy, score,
          matched_alias: matched && matched !== d.title && !d.title.endsWith(matched) ? matched : undefined,
        });
      }
      return hits.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, limit);
    },
  };
}
