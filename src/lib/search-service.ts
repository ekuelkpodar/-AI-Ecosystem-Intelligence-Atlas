/** Hybrid search: lexical matches fused with vector matches when a provider and a database are configured. */
import type { Pool } from "pg";
import { repo, type AtlasRepository } from "./data/repository";
import { databaseEnabled, pool } from "./db/pool";
import { nearest } from "./embeddings/index-store";
import { embeddingProvider, type EmbeddingProvider } from "./embeddings/provider";
import type { SearchHit } from "./search";

export type SearchMode = "lexical" | "hybrid";
export interface ServiceHit extends SearchHit { matched_by: "words" | "meaning" | "both" }
export interface SearchResult { mode: SearchMode; /** Why this mode was used, in words for the page. */ note: string; results: ServiceHit[] }
export interface SearchOptions { type?: string; domain?: string; limit?: number; mode?: SearchMode }

const RRF_K = 60; // the usual constant for reciprocal rank fusion
const EXACT = 100; // lexical score of an exact name or alias match
const NOTES = {
  off: "Results match the words you typed. Search by meaning is not set up on this server.",
  asked: "Results match the words you typed.",
  empty: "Results match the words you typed. Search by meaning has no index yet.",
  failed: "Results match the words you typed. Search by meaning is temporarily unavailable.",
  hybrid: "Results combine matching words with similar meaning.",
};

export async function searchAtlas(q: string, opts: SearchOptions = {}): Promise<SearchResult> {
  const provider = embeddingProvider();
  return hybridSearch(await repo(), provider && databaseEnabled() ? { provider, db: pool() } : null, q, opts);
}

export async function hybridSearch(r: AtlasRepository, semantic: { provider: EmbeddingProvider; db: Pool } | null, q: string, opts: SearchOptions): Promise<SearchResult> {
  const limit = Math.min(Math.max(opts.limit ?? 20, 1), 100);
  const lexical = r.search(q, { ...opts, limit: 100 });
  const words = (note: string): SearchResult => ({ mode: "lexical", note, results: lexical.slice(0, limit).map((h) => ({ ...h, matched_by: "words" })) });
  if (opts.mode === "lexical" || !q.trim()) return words(NOTES.asked);
  if (!semantic) return words(NOTES.off);

  let near: SearchHit[];
  try {
    const [vector] = await semantic.provider.embed([q.slice(0, 200)], AbortSignal.timeout(3000));
    const rows = await nearest(semantic.db, semantic.provider.model, vector, { type: opts.type, limit: 50 });
    if (!rows.length) return words(NOTES.empty);
    const domain = opts.domain?.toUpperCase();
    near = rows.map((x) => r.searchHit(x.type, x.id)).filter((h): h is SearchHit => h !== undefined && (!domain || h.taxonomy.includes(domain))).slice(0, 20);
  } catch (e) {
    console.error("semantic search failed, using lexical results:", (e as Error).message);
    return words(NOTES.failed);
  }

  const key = (h: SearchHit) => `${h.type}|${h.id}`;
  const fused = new Map<string, ServiceHit>();
  lexical.forEach((h, i) => fused.set(key(h), { ...h, matched_by: "words", score: (h.score >= EXACT ? 1 : 0) + 1 / (RRF_K + i + 1) })); // an exact name always comes first
  near.forEach((h, i) => {
    const score = 1 / (RRF_K + i + 1), prev = fused.get(key(h));
    fused.set(key(h), prev ? { ...prev, matched_by: "both", score: prev.score + score } : { ...h, matched_by: "meaning", score });
  });
  return { mode: "hybrid", note: NOTES.hybrid, results: [...fused.values()].sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, limit) };
}
