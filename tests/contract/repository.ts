/** Behaviour every AtlasRepository source must share. Run against the seed files and against Postgres. */
import { beforeAll, describe, expect, it } from "vitest";
import { loadRawDataset } from "@/lib/data/load";
import type { AtlasRepository } from "@/lib/data/repository";

export function repositoryContract(name: string, make: () => Promise<AtlasRepository>) {
  describe(`AtlasRepository contract: ${name}`, () => {
    const seed = loadRawDataset();
    let r: AtlasRepository;
    beforeAll(async () => { r = await make(); });

    it("returns every collection complete, equal to the seed and in the same order", () => {
      expect(r.layers()).toEqual(seed.layers); expect(r.domains()).toEqual(seed.domains); expect(r.subdomains()).toEqual(seed.subdomains);
      for (const d of seed.domains) expect(r.subdomainsOf(d.id).map((s) => s.id).sort()).toEqual([...(seed.mappings.find((m) => m.domain === d.id)?.subdomains ?? [])].sort());
      expect(r.modules()).toEqual(seed.modules);
      expect(r.sources()).toEqual(seed.sources); expect(r.assertions()).toEqual(seed.assertions);
      expect(r.lessons()).toEqual(seed.lessons); expect(r.paths()).toEqual(seed.paths); expect(r.quizzes()).toEqual(seed.quizzes);
      expect(r.glossary()).toEqual([...seed.glossary].sort((a, b) => a.term.localeCompare(b.term))); expect(r.timeline()).toEqual(seed.timeline); expect(r.regions()).toEqual(seed.regions); expect(r.statistics()).toEqual(seed.statistics);
      expect(r.compare()).toEqual(seed.compare); expect(r.supplyChain()).toEqual(seed.supplyChain);
    });
    it("pages through all entities without gaps or repeats", () => {
      const ids: string[] = []; let cursor: string | undefined;
      do { const p = r.entities({ limit: 50, cursor }); ids.push(...p.items.map((e) => e.id)); cursor = p.next_cursor ?? undefined; } while (cursor);
      expect(new Set(ids).size).toBe(ids.length);
      expect([...ids].sort()).toEqual(seed.entities.map((e) => e.id).sort());
    });
    it("filters entities", () => {
      const p = r.entities({ kind: "Organization", domain: "O05" });
      expect(p.total).toBeGreaterThan(0);
      expect(p.items.every((e) => e.kind === "Organization" && e.classifications.includes("O05"))).toBe(true);
    });
    it("finds an entity by id and slug, and nothing for an unknown or hostile key", () => {
      expect(r.entity("org:asml")).toEqual(r.entity("asml"));
      for (const k of ["nope", "'; DROP TABLE entities; --", "__proto__"]) expect(r.entity(k)).toBeUndefined();
    });
    it("looks up related records", () => {
      expect(r.relationsOf("org:asml")).toEqual({ outbound: seed.assertions.filter((a) => a.subject_id === "org:asml"), inbound: seed.assertions.filter((a) => a.object_id === "org:asml") });
      expect(r.source(seed.sources[0].id)).toEqual(seed.sources[0]);
      expect(r.lesson(seed.lessons[0].slug)).toEqual(seed.lessons[0]);
      expect(r.quiz(seed.quizzes[0].id)).toEqual(seed.quizzes[0]);
    });
    it("bounds graph neighbourhoods", () => {
      const n = r.neighborhood("org:asml", 1, 10);
      expect(n.nodes.length).toBeLessThanOrEqual(10);
      expect(n.nodes.some((x) => x.id === "org:asml")).toBe(true);
      expect(r.neighborhood("org:nobody", 1, 10)).toMatchObject({ center: null, nodes: [], edges: [] });
    });
    it("searches, and resolves each hit by type and id", () => {
      const hits = r.search("HBM", { limit: 10 });
      expect(hits[0].title).toMatch(/HBM|High.Bandwidth/i);
      expect(r.searchHit(hits[0].type, hits[0].id)).toMatchObject({ title: hits[0].title, href: hits[0].href });
      expect(r.searchDocuments().length).toBeGreaterThan(seed.entities.length);
    });
    it("reports the same data version for the same content", async () => {
      expect(r.version()).toEqual((await make()).version());
    });
  });
}
