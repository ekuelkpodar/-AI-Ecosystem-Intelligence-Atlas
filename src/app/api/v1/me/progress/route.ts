/** The signed-in user's saved progress. Returns 501 when accounts are not configured (guest mode only). */
import type { NextRequest } from "next/server";
import { fail, jsonBody, ok } from "@/lib/api";
import { requireUser } from "@/lib/accounts/guard";
import { getProgress, saveProgress } from "@/lib/accounts/store";
import { pool } from "@/lib/db/pool";
import { ProgressPut } from "@/lib/progress-schema";

export async function GET(req: NextRequest) {
  const g = await requireUser(req, { write: false });
  return g.res ?? ok({ account_id: g.user.id, ...(await getProgress(pool(), g.user.id)) }, { cache: "none" });
}

export async function PUT(req: NextRequest) {
  const g = await requireUser(req, { write: true });
  if (g.res) return g.res;
  const body = await jsonBody(req, 1_048_576);
  if (!body.ok) return body.res;
  const p = ProgressPut.safeParse(body.value);
  if (!p.success) return fail(422, "invalid_progress", "Progress failed validation", p.error.issues.slice(0, 20));
  // account_id never selects a user. It catches a browser tab still holding the data of someone who has signed out.
  if (p.data.account_id !== g.user.id) return fail(409, "account_changed", "You are signed in to a different account than this data was saved for.");
  const saved = await saveProgress(pool(), g.user.id, p.data.progress, p.data.mode === "merge" ? "merge" : p.data.base_revision);
  if (!saved) return fail(409, "revision_conflict", "Newer progress was saved from another device. Merge to combine both.");
  return ok({ account_id: g.user.id, ...saved }, { cache: "none" });
}
