/**
 * Repository interface + offline fixture implementation.
 *
 * The UI and API depend only on `AtlasRepository`. The MVP implementation
 * (`FixtureRepository`) indexes version-controlled seed files in memory.
 * A PostgreSQL (source of truth) or Neo4j (derived graph projection) adapter
 * can implement the same interface without a UI rewrite. See docs/ARCHITECTURE.md.
 */
import { loadRawDataset, type RawDataset } from "./load";
import { buildSearchIndex, type SearchHit, type SearchIndex } from "../search";
import type {
  Assertion, CompareProfile, Domain, Entity, GlossaryTerm, IntelligenceModule, Layer, LearningPath,
  Lesson, QuizItem, Region, Source, Subdomain, SupplyChain, TimelineEvent,
} from "../schema";
import { SCHEMA_VERSION } from "../schema";

export interface EntityFilter {
  kind?: string;
  domain?: string; // O or S id
  region?: string; // ISO2 headquarters
  status?: string; // evidence_status
  q?: string;
  cursor?: string; // opaque offset cursor
  limit?: number;
}

export interface Page<T> { items: T[]; next_cursor: string | null; total: number }

export interface GraphNode { id: string; label: string; kind: string; layer: string | null; evidence_status: string; country?: string }
export interface GraphEdge extends Pick<Assertion, "assertion_id" | "predicate" | "claim" | "assertion_class" | "evidence_status" | "source_ids"> {
  source: string;
  target: string;
}
export interface Neighborhood { nodes: GraphNode[]; edges: GraphEdge[]; truncated: boolean; center: string | null }

export interface AtlasRepository {
  version(): { schema: string; data: string };
  layers(): Layer[];
  domains(): Domain[];
  subdomains(): Subdomain[];
  domain(id: string): Domain | undefined;
  subdomain(id: string): Subdomain | undefined;
  subdomainsOf(domainId: string): Subdomain[];
  domainsOf(subdomainId: string): Domain[];
  layerOf(domainId: string): Layer | undefined;
  modules(): IntelligenceModule[];
  entities(filter?: EntityFilter): Page<Entity>;
  entity(idOrSlug: string): Entity | undefined;
  entitiesFor(taxId: string): Entity[];
  relationsOf(entityId: string): { outbound: Assertion[]; inbound: Assertion[] };
  assertions(): Assertion[];
  neighborhood(entityId: string | null, depth: number, limit: number): Neighborhood;
  search(q: string, opts?: { type?: string; domain?: string; limit?: number }): SearchHit[];
  sources(): Source[];
  source(id: string): Source | undefined;
  citationsOf(sourceId: string): { entities: Entity[]; assertions: Assertion[] };
  lessons(): Lesson[];
  lesson(slug: string): Lesson | undefined;
  lessonsFor(taxId: string): Lesson[];
  paths(): LearningPath[];
  path(slug: string): LearningPath | undefined;
  quizzes(): QuizItem[];
  quiz(id: string): QuizItem | undefined;
  quizzesFor(lessonSlug: string): QuizItem[];
  glossary(): GlossaryTerm[];
  timeline(): TimelineEvent[];
  regions(): Region[];
  compare(): CompareProfile[];
  supplyChain(): SupplyChain;
  issues(): RawDataset["issues"];
}

const LAYER_ORDER = ["L1", "L2", "L3", "L4", "L5", "L6", "L7", "L8"];

class FixtureRepository implements AtlasRepository {
  private ds: RawDataset;
  private entityById = new Map<string, Entity>();
  private entityBySlug = new Map<string, Entity>();
  private out = new Map<string, Assertion[]>();
  private inn = new Map<string, Assertion[]>();
  private domainSubs = new Map<string, string[]>();
  private subDomains = new Map<string, string[]>();
  private index: SearchIndex;
  private dataVersion: string;

  constructor(ds: RawDataset) {
    this.ds = ds;
    ds.domains.sort((a, b) => a.id.localeCompare(b.id));
    ds.subdomains.sort((a, b) => a.id.localeCompare(b.id));
    ds.layers.sort((a, b) => LAYER_ORDER.indexOf(a.id) - LAYER_ORDER.indexOf(b.id));
    ds.entities.sort((a, b) => a.display_name.localeCompare(b.display_name));
    for (const e of ds.entities) {
      this.entityById.set(e.id, e);
      this.entityBySlug.set(e.slug, e);
    }
    for (const a of ds.assertions) {
      if (!this.entityById.has(a.subject_id) || !this.entityById.has(a.object_id)) continue; // never surface dangling edges
      (this.out.get(a.subject_id) ?? this.out.set(a.subject_id, []).get(a.subject_id)!).push(a);
      (this.inn.get(a.object_id) ?? this.inn.set(a.object_id, []).get(a.object_id)!).push(a);
    }
    for (const m of ds.mappings) {
      this.domainSubs.set(m.domain, m.subdomains);
      for (const s of m.subdomains) (this.subDomains.get(s) ?? this.subDomains.set(s, []).get(s)!).push(m.domain);
    }
    this.index = buildSearchIndex(ds);
    // Data version: content hash-ish signature from counts; real deployments stamp a release id.
    this.dataVersion = `seed-${ds.entities.length}e-${ds.assertions.length}a-${ds.lessons.length}l`;
  }

  version() { return { schema: SCHEMA_VERSION, data: this.dataVersion }; }
  layers() { return this.ds.layers; }
  domains() { return this.ds.domains; }
  subdomains() { return this.ds.subdomains; }
  domain(id: string) { return this.ds.domains.find((d) => d.id === id.toUpperCase()); }
  subdomain(id: string) { return this.ds.subdomains.find((s) => s.id === id.toUpperCase()); }
  subdomainsOf(domainId: string) {
    const ids = this.domainSubs.get(domainId) ?? [];
    return this.ds.subdomains.filter((s) => ids.includes(s.id));
  }
  domainsOf(subdomainId: string) {
    const ids = this.subDomains.get(subdomainId) ?? [];
    return this.ds.domains.filter((d) => ids.includes(d.id));
  }
  layerOf(domainId: string) {
    const d = this.domain(domainId);
    return d ? this.ds.layers.find((l) => l.id === d.layer) : undefined;
  }
  modules() { return this.ds.modules; }

  entities(f: EntityFilter = {}): Page<Entity> {
    let items = this.ds.entities;
    if (f.kind) items = items.filter((e) => e.kind === f.kind);
    if (f.domain) {
      const d = f.domain.toUpperCase();
      items = items.filter((e) => e.classifications.includes(d));
    }
    if (f.region) items = items.filter((e) => e.headquarters_country === f.region!.toUpperCase());
    if (f.status) items = items.filter((e) => e.evidence_status === f.status);
    if (f.q) {
      const ids = new Set(this.index.query(f.q, { limit: 500 }).filter((h) => h.type === "entity").map((h) => h.id));
      items = items.filter((e) => ids.has(e.id));
    }
    const limit = Math.min(Math.max(f.limit ?? 50, 1), 200);
    const offset = f.cursor ? Math.max(0, parseInt(Buffer.from(f.cursor, "base64url").toString(), 10) || 0) : 0;
    const slice = items.slice(offset, offset + limit);
    const next = offset + limit < items.length ? Buffer.from(String(offset + limit)).toString("base64url") : null;
    return { items: slice, next_cursor: next, total: items.length };
  }

  entity(idOrSlug: string) {
    return this.entityById.get(idOrSlug) ?? this.entityBySlug.get(idOrSlug);
  }
  entitiesFor(taxId: string) {
    const id = taxId.toUpperCase();
    return this.ds.entities.filter((e) => e.classifications.includes(id));
  }
  relationsOf(entityId: string) {
    return { outbound: this.out.get(entityId) ?? [], inbound: this.inn.get(entityId) ?? [] };
  }
  assertions() { return this.ds.assertions; }

  private node(e: Entity): GraphNode {
    const tax = e.classifications.find((c) => c.startsWith("O"));
    const layer = tax ? this.domain(tax)?.layer ?? null : this.domainsOf(e.classifications[0])[0]?.layer ?? null;
    return { id: e.id, label: e.display_name, kind: e.kind, layer, evidence_status: e.evidence_status, country: e.headquarters_country };
  }
  private edge(a: Assertion): GraphEdge {
    return {
      assertion_id: a.assertion_id, predicate: a.predicate, claim: a.claim, assertion_class: a.assertion_class,
      evidence_status: a.evidence_status, source_ids: a.source_ids, source: a.subject_id, target: a.object_id,
    };
  }

  /** Bounded BFS. depth ≤ 3, limit ≤ 150 nodes. With no center, returns the curated overview subgraph. */
  neighborhood(entityId: string | null, depth: number, limit: number): Neighborhood {
    const maxNodes = Math.min(Math.max(limit, 1), 150);
    const maxDepth = Math.min(Math.max(depth, 1), 3);
    const nodes = new Map<string, GraphNode>();
    const edges = new Map<string, GraphEdge>();
    let truncated = false;

    let frontier: string[];
    if (entityId) {
      const e = this.entity(entityId);
      if (!e) return { nodes: [], edges: [], truncated: false, center: null };
      frontier = [e.id];
      nodes.set(e.id, this.node(e));
    } else {
      // Curated overview: highest-degree entities, spread across layers.
      const degree = (id: string) => (this.out.get(id)?.length ?? 0) + (this.inn.get(id)?.length ?? 0);
      const byLayer = new Map<string, Entity[]>();
      for (const e of this.ds.entities) {
        const l = this.node(e).layer ?? "L?";
        (byLayer.get(l) ?? byLayer.set(l, []).get(l)!).push(e);
      }
      const perLayer = Math.max(3, Math.floor(Math.min(maxNodes, 60) / 8));
      for (const list of byLayer.values()) {
        list.sort((a, b) => degree(b.id) - degree(a.id));
        for (const e of list.slice(0, perLayer)) nodes.set(e.id, this.node(e));
      }
      for (const id of nodes.keys())
        for (const a of this.out.get(id) ?? []) if (nodes.has(a.object_id)) edges.set(a.assertion_id, this.edge(a));
      return { nodes: [...nodes.values()], edges: [...edges.values()], truncated: true, center: null };
    }

    for (let d = 0; d < maxDepth && frontier.length; d++) {
      const next: string[] = [];
      for (const id of frontier) {
        const rels = [...(this.out.get(id) ?? []), ...(this.inn.get(id) ?? [])];
        for (const a of rels) {
          const other = a.subject_id === id ? a.object_id : a.subject_id;
          if (!nodes.has(other)) {
            if (nodes.size >= maxNodes) { truncated = true; continue; }
            nodes.set(other, this.node(this.entityById.get(other)!));
            next.push(other);
          }
          edges.set(a.assertion_id, this.edge(a));
        }
      }
      frontier = next;
    }
    return { nodes: [...nodes.values()], edges: [...edges.values()].filter((e) => nodes.has(e.source) && nodes.has(e.target)), truncated, center: entityId ? this.entity(entityId)!.id : null };
  }

  search(q: string, opts: { type?: string; domain?: string; limit?: number } = {}) {
    return this.index.query(q, opts);
  }
  sources() { return this.ds.sources; }
  source(id: string) { return this.ds.sources.find((s) => s.id === id); }
  citationsOf(sourceId: string) {
    return {
      entities: this.ds.entities.filter((e) => e.source_ids.includes(sourceId)),
      assertions: this.ds.assertions.filter((a) => a.source_ids.includes(sourceId)),
    };
  }
  lessons() { return this.ds.lessons; }
  lesson(slug: string) { return this.ds.lessons.find((l) => l.slug === slug); }
  lessonsFor(taxId: string) {
    const id = taxId.toUpperCase();
    return this.ds.lessons.filter((l) => l.domain_id === id || l.subdomain_ids.includes(id));
  }
  paths() { return this.ds.paths; }
  path(slug: string) { return this.ds.paths.find((p) => p.slug === slug); }
  quizzes() { return this.ds.quizzes; }
  quiz(id: string) { return this.ds.quizzes.find((q) => q.id === id); }
  quizzesFor(lessonSlug: string) { return this.ds.quizzes.filter((q) => q.lesson_slug === lessonSlug); }
  glossary() { return [...this.ds.glossary].sort((a, b) => a.term.localeCompare(b.term)); }
  timeline() { return [...this.ds.timeline].sort((a, b) => a.date.localeCompare(b.date)); }
  regions() { return this.ds.regions; }
  compare() { return this.ds.compare; }
  supplyChain() { return this.ds.supplyChain; }
  issues() { return this.ds.issues; }
}

let singleton: AtlasRepository | null = null;
let builtAt = 0;

/** Process-wide cached repository. Seed data is immutable at runtime (rebuilt every 5 s in dev for live editing). */
export function repo(): AtlasRepository {
  const stale = process.env.NODE_ENV === "development" && Date.now() - builtAt > 5000;
  if (!singleton || stale) {
    singleton = new FixtureRepository(loadRawDataset());
    builtAt = Date.now();
  }
  return singleton;
}

/** For tests: build a repository from an explicit dataset. */
export function createRepository(ds: RawDataset): AtlasRepository {
  return new FixtureRepository(ds);
}
