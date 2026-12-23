import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Pool } from "pg";
import { loadRawDataset } from "@/lib/data/load";
import { createRepository, repo } from "@/lib/data/repository";
import { importDataset, loadDatasetFromPostgres } from "@/lib/db/dataset";
import { migrate } from "@/lib/db/migrate";
import { pool as appPool } from "@/lib/db/pool";
import { PostgresEditorialStore } from "@/lib/editorial/store";
import { nearest, syncEmbeddings } from "@/lib/embeddings/index-store";
import type { EmbeddingProvider } from "@/lib/embeddings/provider";
import { hybridSearch } from "@/lib/search-service";
import type { SearchDocument } from "@/lib/search";
import { editorialStoreContract } from "../contract/editorial-store";
import { repositoryContract } from "../contract/repository";
import { freshDatabase } from "../setup/fresh-db";

let db: Pool;
const seed = loadRawDataset();
beforeAll(async () => { db = await freshDatabase(); await importDataset(db, seed); });
afterAll(async () => { await db.end(); });

repositoryContract("Postgres", async () => { const { ds, hash } = await loadDatasetFromPostgres(db); expect(ds.issues).toEqual([]); return createRepository(ds, hash); });
editorialStoreContract("Postgres", () => new PostgresEditorialStore(db));

describe("migrations and import", () => {
  it("are idempotent", async () => {
    expect(await migrate(db)).toEqual([]);
    const at = async () => (await db.query("SELECT imported_at FROM dataset")).rows[0].imported_at;
    const before = await at();
    expect((await importDataset(db, seed)).changed).toBe(false);
    expect(await at()).toEqual(before);
  });
  it("gives the database copy the same version as the seed files", async () => {
    const { ds, hash } = await loadDatasetFromPostgres(db);
    expect(createRepository(ds, hash).version()).toEqual(createRepository(seed).version());
  });
  it("applies edits and removals, then restores exactly", async () => {
    const edited = { ...seed, sources: seed.sources.map((x, i) => (i ? x : { ...x, title: "Synthetic title '; --" })), timeline: seed.timeline.slice(1) };
    expect((await importDataset(db, edited)).changed).toBe(true);
    const { ds } = await loadDatasetFromPostgres(db);
    expect(ds.sources[0].title).toBe("Synthetic title '; --");
    expect(ds.timeline).toEqual(seed.timeline.slice(1));
    await importDataset(db, seed);
    expect({ ...(await loadDatasetFromPostgres(db)).ds, issues: [] }).toEqual({ ...seed, issues: [] });
  });
  it("refuses an invalid dataset and leaves the stored one alone", async () => {
    const bad = { ...seed, entities: [{ ...seed.entities[0], source_ids: ["src:missing"] }, ...seed.entities.slice(1)] };
    await expect(importDataset(db, bad)).rejects.toThrow(/invalid dataset/);
    expect((await loadDatasetFromPostgres(db)).ds.entities).toEqual(seed.entities);
  });
  it("handles two importers at once", async () => {
    await db.query("DELETE FROM dataset");
    const r = await Promise.all([importDataset(db, seed), importDataset(db, seed)]);
    expect(r.filter((x) => x.changed)).toHaveLength(1);
  });
});

describe("repo() with DATABASE_URL", () => {
  it("reads Postgres, picks up a new import, and keeps the last snapshot through an outage", async () => {
    vi.stubEnv("DATABASE_URL", process.env.TEST_DATABASE_URL!);
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      const first = await repo();
      expect(await repo()).toBe(first);
      await importDataset(db, { ...seed, sources: seed.sources.map((s, i) => (i ? s : { ...s, title: "Synthetic new title" })) });
      vi.setSystemTime(Date.now() + 20_000);
      const second = await repo();
      expect(second.sources()[0].title).toBe("Synthetic new title");
      const log = vi.spyOn(console, "error").mockImplementation(() => {});
      await appPool().end();
      vi.setSystemTime(Date.now() + 40_000);
      expect(await repo()).toBe(second);
      expect(log).toHaveBeenCalled();
      log.mockRestore();
    } finally { vi.useRealTimers(); vi.unstubAllEnvs(); await importDataset(db, seed); }
  });
});

/**
 * Hand-made vectors on three topics. They prove the plumbing (storage, ranking, fusion, fallback) and say
 * nothing about search quality, which depends on a real model.
 */
const TOPICS = [/memory|hbm|dram/i, /lithograph|euv|asml/i, /power|energy|grid/i];
class StubProvider implements EmbeddingProvider {
  calls = 0;
  constructor(readonly model = "test-stub", private fails = false) {}
  async embed(texts: string[]) { if (this.fails) throw new Error("synthetic outage"); this.calls += texts.length; return texts.map((t) => [...TOPICS.map((r) => (r.test(t) ? 1 : 0)), 0.1]); }
}

describe("semantic index and hybrid search", () => {
  const r = createRepository(seed), provider = new StubProvider();
  const docs = r.searchDocuments();
  it("embeds everything once, then only what changed, and drops what is gone", async () => {
    expect(await syncEmbeddings(db, provider, docs)).toEqual({ embedded: docs.length, unchanged: 0, removed: 0 });
    expect(await syncEmbeddings(db, provider, docs)).toEqual({ embedded: 0, unchanged: docs.length, removed: 0 });
    const edited: SearchDocument[] = docs.slice(1).map((d, i) => (i ? d : { ...d, text: "changed" }));
    expect(await syncEmbeddings(db, provider, edited)).toEqual({ embedded: 1, unchanged: docs.length - 2, removed: 1 });
    await syncEmbeddings(db, provider, docs);
  });
  it("returns the nearest records, filtered by type and model", async () => {
    const near = await nearest(db, "test-stub", [1, 0, 0, 0.1], { type: "entity", limit: 5 });
    expect(near).toHaveLength(5);
    expect(near.every((n) => n.type === "entity")).toBe(true);
    expect(await nearest(db, "another-model", [1, 0, 0, 0.1], { limit: 5 })).toEqual([]);
  });
  it("adds meaning-only matches and says which kind each result is", async () => {
    const res = await hybridSearch(r, { provider, db }, "HBM", { limit: 50 });
    expect(res.mode).toBe("hybrid");
    expect(res.results[0].matched_by).not.toBe("meaning"); // an exact name stays first
    expect(res.results.some((h) => h.matched_by === "meaning")).toBe(true);
    const o05 = await hybridSearch(r, { provider, db }, "lithography", { domain: "O05", limit: 50 });
    expect(o05.results.every((h) => h.taxonomy.includes("O05"))).toBe(true);
  });
  it("falls back to lexical, and says so, with no provider, no index or a failing provider", async () => {
    const lexical = r.search("HBM", { limit: 20 }).map((h) => h.id);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    for (const [semantic, note] of [[null, /not set up/], [{ provider: new StubProvider("unindexed"), db }, /no index yet/], [{ provider: new StubProvider("test-stub", true), db }, /temporarily unavailable/]] as const) {
      const res = await hybridSearch(r, semantic, "HBM", {});
      expect(res.mode).toBe("lexical");
      expect(res.note).toMatch(note);
      expect(res.results.map((h) => h.id)).toEqual(lexical);
    }
    log.mockRestore();
  });
});
