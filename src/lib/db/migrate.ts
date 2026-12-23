import fs from "node:fs";
import path from "node:path";
import type { Pool } from "pg";

const LOCK = 727_001; // any fixed number; serializes concurrent migrators and importers

/** Applies db/migrations/*.sql in name order, each once, each in its own transaction. */
export async function migrate(pool: Pool, dir = path.resolve("db/migrations")): Promise<string[]> {
  const c = await pool.connect();
  const applied: string[] = [];
  try {
    await c.query("SELECT pg_advisory_lock($1)", [LOCK]);
    await c.query("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
    const done = new Set((await c.query<{ name: string }>("SELECT name FROM schema_migrations")).rows.map((r) => r.name));
    for (const name of fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
      if (done.has(name)) continue;
      try {
        await c.query("BEGIN");
        await c.query(fs.readFileSync(path.join(dir, name), "utf8"));
        await c.query("INSERT INTO schema_migrations (name) VALUES ($1)", [name]);
        await c.query("COMMIT");
      } catch (e) { await c.query("ROLLBACK"); throw new Error(`migration ${name} failed: ${(e as Error).message}`); }
      applied.push(name);
    }
    return applied;
  } finally {
    await c.query("SELECT pg_advisory_unlock($1)", [LOCK]).catch(() => {});
    c.release();
  }
}
