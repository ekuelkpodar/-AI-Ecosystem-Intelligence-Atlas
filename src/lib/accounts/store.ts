/** Per-user data in Postgres. Every query is keyed by the user id taken from the session. */
import type { Pool } from "pg";
import { EMPTY_PROGRESS, mergeProgress, type ProgressState } from "../progress";
import { ProgressSchema } from "../progress-schema";

export interface SavedProgress { progress: ProgressState; revision: number; updated_at: string | null }
type Row = { state: unknown; revision: number; updated_at: Date };
const toSaved = (r: Row | undefined): SavedProgress => (r
  ? { progress: ProgressSchema.parse(r.state), revision: r.revision, updated_at: r.updated_at.toISOString() }
  : { progress: EMPTY_PROGRESS, revision: 0, updated_at: null });

export async function getProgress(db: Pool, userId: string): Promise<SavedProgress> {
  return toSaved((await db.query<Row>("SELECT state, revision, updated_at FROM user_progress WHERE user_id = $1", [userId])).rows[0]);
}

/** Merge or replace under a lock, so concurrent saves cannot overwrite each other. Returns null if `base` is out of date. */
export async function saveProgress(db: Pool, userId: string, incoming: ProgressState, base: number | "merge"): Promise<SavedProgress | null> {
  const c = await db.connect();
  try {
    await c.query("BEGIN");
    await c.query('SELECT 1 FROM auth_users WHERE "id" = $1 FOR UPDATE', [userId]); // also serializes a user's first save
    const cur = toSaved((await c.query<Row>("SELECT state, revision, updated_at FROM user_progress WHERE user_id = $1", [userId])).rows[0]);
    if (base !== "merge" && base !== cur.revision) { await c.query("ROLLBACK"); return null; }
    const next = ProgressSchema.parse(base === "merge" ? mergeProgress(cur.progress, incoming) : incoming);
    const saved = await c.query<Row>(
      `INSERT INTO user_progress (user_id, revision, state) VALUES ($1, 1, $2)
       ON CONFLICT (user_id) DO UPDATE SET revision = user_progress.revision + 1, state = EXCLUDED.state, updated_at = now()
       RETURNING state, revision, updated_at`, [userId, JSON.stringify(next)]);
    await c.query("COMMIT");
    return toSaved(saved.rows[0]);
  } catch (e) { await c.query("ROLLBACK").catch(() => {}); throw e; } finally { c.release(); }
}

/** Everything held about a user, except session secrets. */
export async function exportAccount(db: Pool, userId: string) {
  const user = (await db.query('SELECT "id", "name", "createdAt" AS created_at FROM auth_users WHERE "id" = $1', [userId])).rows[0];
  const sign_in = (await db.query('SELECT "providerId" AS provider, "accountId" AS provider_account_id, "createdAt" AS linked_at FROM auth_accounts WHERE "userId" = $1', [userId])).rows;
  const sessions = (await db.query('SELECT "createdAt" AS created_at, "expiresAt" AS expires_at FROM auth_sessions WHERE "userId" = $1 ORDER BY "createdAt"', [userId])).rows;
  return { format: "aeia-account-export-1", exported_at: new Date().toISOString(), user, sign_in, sessions, saved: await getProgress(db, userId) };
}

/** Removes the user; sessions, sign-in links and progress go with it by cascade. */
export async function deleteAccount(db: Pool, userId: string): Promise<void> {
  await db.query('DELETE FROM auth_users WHERE "id" = $1', [userId]);
}
