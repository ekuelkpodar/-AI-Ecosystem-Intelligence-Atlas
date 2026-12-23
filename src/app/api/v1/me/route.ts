import type { NextRequest } from "next/server";
import { z } from "zod";
import { fail, jsonBody, ok } from "@/lib/api";
import { requireUser } from "@/lib/accounts/guard";
import { deleteAccount } from "@/lib/accounts/store";
import { pool } from "@/lib/db/pool";

export async function GET(req: NextRequest) {
  const g = await requireUser(req, { write: false });
  return g.res ?? ok({ user: g.user }, { cache: "none" });
}

/** Permanently delete the account and everything stored with it. */
export async function DELETE(req: NextRequest) {
  const g = await requireUser(req, { write: true });
  if (g.res) return g.res;
  const body = await jsonBody(req);
  if (!body.ok) return body.res;
  if (!z.object({ confirm: z.literal("delete my account") }).safeParse(body.value).success) return fail(422, "confirmation_required", 'Send {"confirm": "delete my account"} to confirm.');
  await deleteAccount(pool(), g.user.id);
  return ok({ deleted: true }, { cache: "none" });
}
