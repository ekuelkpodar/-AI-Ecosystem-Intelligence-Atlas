import crypto from "node:crypto";
import type { Pool } from "pg";
import type { SearchDocument, SearchType } from "../search";
import type { EmbeddingProvider } from "./provider";

const MAX_CHARS = 2000; // small embedding models read only a few hundred tokens
const hash = (s: string) => crypto.createHash("sha256").update(s).digest("hex");
const literal = (v: number[]) => `[${v.join(",")}]`; // pgvector's text form, passed as a bound parameter

/** Embed new or changed records and drop vectors for records that are gone. Safe to run again. */
export async function syncEmbeddings(db: Pool, provider: EmbeddingProvider, documents: SearchDocument[], batch = 32) {
  const wanted = documents.map((d) => { const text = d.text.slice(0, MAX_CHARS); return { ...d, text, hash: hash(text) }; });
  const have = new Map((await db.query<{ type: string; id: string; content_hash: string }>("SELECT type, id, content_hash FROM search_embeddings WHERE model = $1", [provider.model])).rows.map((r) => [`${r.type}|${r.id}`, r.content_hash]));
  const todo = wanted.filter((d) => have.get(`${d.type}|${d.id}`) !== d.hash);
  for (let i = 0; i < todo.length; i += batch) {
    const part = todo.slice(i, i + batch);
    const vectors = await provider.embed(part.map((d) => d.text));
    await db.query(
      `INSERT INTO search_embeddings (model, type, id, content_hash, embedding)
       SELECT $1, u.type, u.id, u.hash, u.embedding::vector FROM unnest($2::text[], $3::text[], $4::text[], $5::text[]) AS u(type, id, hash, embedding)
       ON CONFLICT (model, type, id) DO UPDATE SET content_hash = EXCLUDED.content_hash, embedding = EXCLUDED.embedding`,
      [provider.model, part.map((d) => d.type), part.map((d) => d.id), part.map((d) => d.hash), vectors.map(literal)]);
  }
  const removed = await db.query(
    "DELETE FROM search_embeddings e WHERE e.model = $1 AND NOT EXISTS (SELECT 1 FROM unnest($2::text[], $3::text[]) AS u(type, id) WHERE u.type = e.type AND u.id = e.id)",
    [provider.model, wanted.map((d) => d.type), wanted.map((d) => d.id)]);
  return { embedded: todo.length, unchanged: wanted.length - todo.length, removed: removed.rowCount ?? 0 };
}

/** Nearest records by cosine distance, closest first. */
export async function nearest(db: Pool, model: string, vector: number[], opts: { type?: string; limit: number }) {
  const r = await db.query<{ type: SearchType; id: string }>(
    "SELECT type, id FROM search_embeddings WHERE model = $1 AND ($3::text IS NULL OR type = $3) ORDER BY embedding <=> $2::vector, type, id LIMIT $4",
    [model, literal(vector), opts.type ?? null, opts.limit]);
  return r.rows;
}
