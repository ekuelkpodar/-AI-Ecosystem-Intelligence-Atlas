/** Import the seed dataset into Postgres, and read it back as one consistent snapshot. */
import crypto from "node:crypto";
import type { Pool, PoolClient } from "pg";
import { z } from "zod";
import type { LoadIssue, RawDataset } from "../data/load";
import { validateDataset } from "../data/validate";
import {
  Assertion, CompareProfile, Domain, Entity, GlossaryTerm, IntelligenceModule, Layer, LearningPath,
  Lesson, Mapping, QuizItem, Region, Source, Statistic, Subdomain, SupplyChain, TimelineEvent,
} from "../schema";

/** Collections kept in the `documents` table, with the key that identifies a record. */
const DOCUMENTS = {
  layers: [Layer, "id"], domains: [Domain, "id"], subdomains: [Subdomain, "id"], mappings: [Mapping, "domain"], modules: [IntelligenceModule, "id"],
  lessons: [Lesson, "slug"], paths: [LearningPath, "slug"], quizzes: [QuizItem, "id"], glossary: [GlossaryTerm, "slug"],
  timeline: [TimelineEvent, "id"], regions: [Region, "iso2"], statistics: [Statistic, "id"], compare: [CompareProfile, "id"],
} as const satisfies Partial<Record<keyof RawDataset, readonly [z.ZodType, string]>>;
type DocName = keyof typeof DOCUMENTS;

export function datasetHash(ds: RawDataset): string {
  return crypto.createHash("sha256").update(JSON.stringify({ ...ds, issues: undefined })).digest("hex");
}

/** Replace the stored dataset with `ds`. Running it again with the same data changes nothing. */
export async function importDataset(pool: Pool, ds: RawDataset): Promise<{ changed: boolean; hash: string }> {
  const { errors } = validateDataset(ds);
  if (errors.length) throw new Error(`refusing to import an invalid dataset: ${errors.slice(0, 5).join("; ")}`);
  const hash = datasetHash(ds);
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query("SELECT pg_advisory_xact_lock(727002)");
    const prev = (await c.query<{ content_hash: string }>("SELECT content_hash FROM dataset")).rows[0]?.content_hash;
    if (prev === hash) { await c.query("ROLLBACK"); return { changed: false, hash }; }

    await upsert(c, "sources", ["id"], ds.sources.map((s) => ({ id: s.id, doc: s })));
    // Drop rows that are gone first, so a slug freed by a removed entity can be reused.
    await c.query("DELETE FROM assertions WHERE NOT (id = ANY($1::text[]))", [ds.assertions.map((a) => a.assertion_id)]);
    await c.query("DELETE FROM entities WHERE NOT (id = ANY($1::text[]))", [ds.entities.map((e) => e.id)]);
    await c.query("DELETE FROM sources WHERE NOT (id = ANY($1::text[]))", [ds.sources.map((s) => s.id)]);
    await upsert(c, "entities", ["id"], ds.entities.map((e) => ({ id: e.id, slug: e.slug, kind: e.kind, evidence_status: e.evidence_status, doc: e })));
    await upsert(c, "assertions", ["id"], ds.assertions.map((a) => ({ id: a.assertion_id, subject_id: a.subject_id, predicate: a.predicate, object_id: a.object_id, evidence_status: a.evidence_status, doc: a })));
    await c.query("DELETE FROM documents");
    for (const name of Object.keys(DOCUMENTS) as DocName[]) {
      const key = DOCUMENTS[name][1];
      await upsert(c, "documents", ["collection", "id"], (ds[name] as Record<string, unknown>[]).map((d) => ({ collection: name, id: String(d[key]), doc: d })));
    }
    await upsert(c, "documents", ["collection", "id"], [{ collection: "supplyChain", id: "supplyChain", doc: ds.supplyChain }]);
    await c.query("INSERT INTO dataset (content_hash) VALUES ($1) ON CONFLICT (singleton) DO UPDATE SET content_hash = EXCLUDED.content_hash, imported_at = now()", [hash]);
    await c.query("COMMIT");
    return { changed: true, hash };
  } catch (e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); }
}

type Table = "sources" | "entities" | "assertions" | "documents";
/** Table and column names come from the literals above; every value is a bound parameter. */
async function upsert(c: PoolClient, table: Table, keys: string[], rows: ({ doc: unknown } & Record<string, unknown>)[]) {
  if (!rows.length) return;
  const cols = [...Object.keys(rows[0]).filter((k) => k !== "doc"), "position", "doc"];
  const types = cols.map((k) => (k === "position" ? "integer[]" : "text[]"));
  const values = cols.map((k) => rows.map((r, i) => (k === "position" ? i : k === "doc" ? JSON.stringify(r.doc) : r[k])));
  await c.query(
    `INSERT INTO ${table} (${cols.join(", ")})
     SELECT ${cols.map((k) => (k === "doc" ? "u.doc::json" : `u.${k}`)).join(", ")} FROM unnest(${types.map((t, i) => `$${i + 1}::${t}`).join(", ")}) AS u(${cols.join(", ")})
     ON CONFLICT (${keys.join(", ")}) DO UPDATE SET ${cols.filter((k) => !keys.includes(k)).map((k) => `${k} = EXCLUDED.${k}`).join(", ")}`,
    values,
  );
}

export async function storedHash(pool: Pool): Promise<string | null> {
  return (await pool.query<{ content_hash: string }>("SELECT content_hash FROM dataset")).rows[0]?.content_hash ?? null;
}

export async function loadDatasetFromPostgres(pool: Pool): Promise<{ ds: RawDataset; hash: string }> {
  const c = await pool.connect();
  try {
    await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"); // all tables as of one moment
    const hash = (await c.query<{ content_hash: string }>("SELECT content_hash FROM dataset")).rows[0]?.content_hash;
    if (!hash) throw new Error("The database holds no dataset. Run `npm run db:setup`.");
    const issues: LoadIssue[] = [];
    const parse = <T>(schema: z.ZodType<T>, label: string, rows: { id: string; doc: unknown }[]): T[] => rows.flatMap((r) => {
      const p = schema.safeParse(r.doc);
      if (p.success) return [p.data];
      issues.push({ file: `postgres:${label}`, message: `${r.id}: ${p.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}` });
      return [];
    });
    type Row = { id: string; doc: unknown };
    const sources = parse(Source, "sources", (await c.query<Row>("SELECT id, doc FROM sources ORDER BY position")).rows);
    const entities = parse(Entity, "entities", (await c.query<Row>("SELECT id, doc FROM entities ORDER BY position")).rows);
    const assertions = parse(Assertion, "assertions", (await c.query<Row>("SELECT id, doc FROM assertions ORDER BY position")).rows);
    const docs = (await c.query<Row & { collection: string }>("SELECT collection, id, doc FROM documents ORDER BY collection, position")).rows;
    await c.query("COMMIT");
    const of = (name: string) => docs.filter((d) => d.collection === name);
    const collections = Object.fromEntries((Object.keys(DOCUMENTS) as DocName[]).map((n) => [n, parse(DOCUMENTS[n][0] as z.ZodType, n, of(n))]));
    const supplyChain = parse(SupplyChain, "supplyChain", of("supplyChain"))[0] ?? { stages: [], edges: [], categories: [] };
    return { hash, ds: { ...collections, sources, entities, assertions, supplyChain, issues } as RawDataset };
  } catch (e) { await c.query("ROLLBACK").catch(() => {}); throw e; } finally { c.release(); }
}
