/**
 * Editor authentication. API clients send the token as a bearer header; browsers exchange it once for a signed,
 * HttpOnly session cookie. The token itself never reaches a page, a URL or browser storage.
 * Changing AEIA_EDITOR_TOKEN ends every session, because the signing key is derived from it.
 */
import crypto from "node:crypto";
import type { NextRequest } from "next/server";

export const SESSION_COOKIE = "aeia_editor";
export const SESSION_SECONDS = 8 * 3600;
export interface EditorSession { reviewer: string; exp: number; nonce: string }

function token(): string | null {
  const t = process.env.AEIA_EDITOR_TOKEN;
  return t && t.length >= 16 ? t : null;
}
export const editorialEnabled = () => token() !== null;

const sha = (s: string) => crypto.createHash("sha256").update(s).digest();
const mac = (label: string, value: string) => crypto.createHmac("sha256", `${label}:${token()}`).update(value).digest("base64url");
const same = (a: string, b: string) => crypto.timingSafeEqual(sha(a), sha(b));

export function tokenMatches(given: string): boolean {
  const t = token();
  return t !== null && same(given, t);
}

export function issueSession(reviewer: string, now = Date.now()): { value: string; session: EditorSession } {
  const session = { reviewer, exp: now + SESSION_SECONDS * 1000, nonce: crypto.randomBytes(16).toString("base64url") };
  const body = Buffer.from(JSON.stringify(session)).toString("base64url");
  return { value: `${body}.${mac("session", body)}`, session };
}

export function readSession(value: string | undefined, now = Date.now()): EditorSession | null {
  if (!token() || !value) return null;
  const [body, sig] = value.split(".");
  if (!body || !sig || !same(sig, mac("session", body))) return null;
  const s = JSON.parse(Buffer.from(body, "base64url").toString()) as EditorSession;
  return s.exp > now ? s : null;
}

export const csrfToken = (s: EditorSession) => mac("csrf", s.nonce);

/** False for a request a browser says came from another site. Non-browser clients send neither header. */
export function sameOrigin(req: NextRequest): boolean {
  if (req.headers.get("sec-fetch-site") === "cross-site") return false;
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const hosts = [req.headers.get("x-forwarded-host"), req.headers.get("host"), req.nextUrl.host];
  try { return hosts.includes(new URL(origin).host); } catch { return false; }
}

export type Editor = { via: "bearer"; reviewer: null } | { via: "session"; reviewer: string };

/** `write` also requires proof that a cookie-authenticated request came from our own page. */
export function authorizeEditor(req: NextRequest, opts: { write: boolean }): Editor | null {
  const h = req.headers.get("authorization");
  if (h?.startsWith("Bearer ")) return tokenMatches(h.slice(7)) ? { via: "bearer", reviewer: null } : null;
  const s = readSession(req.cookies.get(SESSION_COOKIE)?.value);
  if (!s) return null;
  if (opts.write && !(sameOrigin(req) && same(req.headers.get("x-csrf-token") ?? "", csrfToken(s)))) return null;
  return { via: "session", reviewer: s.reviewer };
}

/** Browsers accept Secure cookies only over HTTPS, so plain-HTTP local development is the one exception. */
export function sessionCookie(req: NextRequest, value: string, maxAge: number) {
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(req.nextUrl.hostname);
  return { name: SESSION_COOKIE, value, httpOnly: true, sameSite: "strict" as const, secure: !local, path: "/", maxAge };
}
