import { NextResponse, type NextRequest } from "next/server";
import { requireUser } from "@/lib/accounts/guard";
import { exportAccount } from "@/lib/accounts/store";
import { pool } from "@/lib/db/pool";

export async function GET(req: NextRequest) {
  const g = await requireUser(req, { write: false });
  if (g.res) return g.res;
  return NextResponse.json(await exportAccount(pool(), g.user.id), { headers: { "Content-Disposition": "attachment; filename=aeia-account.json", "Cache-Control": "no-store" } });
}
