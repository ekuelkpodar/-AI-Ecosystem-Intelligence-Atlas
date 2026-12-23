/** Optional Postgres connection. Without DATABASE_URL nothing here is used and the app runs from seed files. */
import { Pool } from "pg";

export const databaseEnabled = () => Boolean(process.env.DATABASE_URL);

const g = globalThis as unknown as { __aeiaPool?: { url: string; pool: Pool } };

export function pool(): Pool {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  if (g.__aeiaPool?.url !== url) {
    const p = new Pool({ connectionString: url, max: 10, connectionTimeoutMillis: 5000, statement_timeout: 15_000 });
    p.on("error", (e) => console.error("postgres pool error:", e.message)); // an idle connection dropping must not crash the server
    g.__aeiaPool = { url, pool: p };
  }
  return g.__aeiaPool!.pool;
}
