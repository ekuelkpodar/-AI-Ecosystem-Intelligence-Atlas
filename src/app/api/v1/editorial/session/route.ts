/** Exchange the editor token for a session cookie (POST), or end the session (DELETE). */
import type { NextRequest } from "next/server";
import { z } from "zod";
import { fail, jsonBody, ok, rateLimit, sameOrigin } from "@/lib/api";
import { authorizeEditor, editorialEnabled, issueSession, SESSION_SECONDS, sessionCookie, tokenMatches } from "@/lib/editorial/auth";
import { auditRefusal, editorialStore } from "@/lib/editorial/store";

const SignIn = z.object({ token: z.string().min(1).max(512), reviewer: z.string().trim().min(2).max(80).regex(/^[^\p{C}]+$/u) });

export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "editorial-login", 10);
  if (limited) return limited;
  if (!editorialEnabled()) return fail(403, "editorial_disabled", "Editorial access is not configured on this server.");
  if (!sameOrigin(req)) return fail(403, "forbidden", "Cross-site sign-in refused.");
  const body = await jsonBody(req, 2048);
  if (!body.ok) return body.res;
  const p = SignIn.safeParse(body.value);
  if (!p.success) return fail(422, "invalid_sign_in", "Enter the editor token and your name.");
  if (!tokenMatches(p.data.token)) { await auditRefusal({ action: "sign_in" }); return fail(403, "forbidden", "That token is not valid."); }
  await editorialStore().audit({ action: "sign_in", allowed: true, reviewer: p.data.reviewer });
  const res = await ok({ reviewer: p.data.reviewer }, { cache: "none" });
  res.cookies.set(sessionCookie(req, issueSession(p.data.reviewer).value, SESSION_SECONDS));
  return res;
}

export async function DELETE(req: NextRequest) {
  if (!authorizeEditor(req, { write: true })) return fail(403, "forbidden", "No editor session.");
  const res = await ok({ signed_out: true }, { cache: "none" });
  res.cookies.set(sessionCookie(req, "", 0));
  return res;
}
