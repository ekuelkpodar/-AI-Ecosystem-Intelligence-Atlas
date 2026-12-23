/** Better Auth endpoints. Only the few that GitHub sign-in needs are reachable. */
import type { NextRequest } from "next/server";
import { fail, rateLimit } from "@/lib/api";
import { accountsEnabled, authServer } from "@/lib/accounts/auth";

const ALLOWED = new Set(["POST /api/auth/sign-in/social", "GET /api/auth/callback/github", "POST /api/auth/sign-out"]);

async function handle(req: NextRequest) {
  if (!accountsEnabled()) return fail(501, "auth_not_enabled", "Accounts are not enabled in this deployment.");
  if (!ALLOWED.has(`${req.method} ${req.nextUrl.pathname}`)) return fail(404, "not_found", "No such endpoint.");
  return rateLimit(req, "auth", 30) ?? authServer().handler(req);
}
export { handle as GET, handle as POST };
