import crypto from "node:crypto";
import type { Pool } from "pg";

/**
 * Create a signed-in user directly in a test database. Sign-in through GitHub itself is covered in
 * tests/db/accounts.test.ts with GitHub's three endpoints stubbed.
 */
export async function createSession(db: Pool, secret: string, name: string) {
  const id = `test-${crypto.randomUUID()}`, token = crypto.randomBytes(24).toString("base64url");
  await db.query('INSERT INTO auth_users ("id", "name", "email", "emailVerified") VALUES ($1, $2, $3, false)', [id, name, `${id}@users.invalid`]);
  await db.query('INSERT INTO auth_accounts ("id", "accountId", "providerId", "userId", "updatedAt") VALUES ($1, $2, $3, $4, now())', [`acc-${id}`, `gh-${id}`, "github", id]);
  await db.query(`INSERT INTO auth_sessions ("id", "token", "userId", "expiresAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '1 day', now())`, [`ses-${id}`, token, id]);
  const value = encodeURIComponent(`${token}.${crypto.createHmac("sha256", secret).update(token).digest("base64")}`);
  return { id, cookie: { name: "better-auth.session_token", value } };
}
