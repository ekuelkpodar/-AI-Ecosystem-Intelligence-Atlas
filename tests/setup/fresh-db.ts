import { Pool } from "pg";
import { migrate } from "@/lib/db/migrate";

/** An empty, fully migrated database. */
export async function freshDatabase(): Promise<Pool> {
  const pool = new Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 8 });
  await pool.query("DROP SCHEMA public CASCADE");
  await pool.query("CREATE SCHEMA public");
  await migrate(pool);
  return pool;
}
