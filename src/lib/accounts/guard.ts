import type { NextRequest } from "next/server";
import type { NextResponse } from "next/server";
import { fail, rateLimit, sameOrigin } from "../api";
import { accountsEnabled, currentUser, type AccountUser } from "./auth";

/** Shared checks for /api/v1/me/*: configured, not rate limited, same site for writes, signed in. */
export async function requireUser(req: NextRequest, opts: { write: boolean }): Promise<{ user: AccountUser; res?: undefined } | { res: NextResponse; user?: undefined }> {
  if (!accountsEnabled()) return { res: fail(501, "auth_not_enabled", "Account sync is not enabled in this deployment. Learning progress is kept locally in your browser (guest mode).") };
  const limited = rateLimit(req, "me", 120);
  if (limited) return { res: limited };
  if (opts.write && !sameOrigin(req)) return { res: fail(403, "forbidden", "Cross-site request refused.") };
  const user = await currentUser(req);
  return user ? { user } : { res: fail(401, "sign_in_required", "Sign in to use account sync.") };
}
