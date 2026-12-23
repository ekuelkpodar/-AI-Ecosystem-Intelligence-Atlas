/** Shared API helpers: stable error model, caching, input limits, simple rate limiting. */
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { repo } from "./data/repository";

export interface ApiError { error: { code: string; message: string; details?: unknown } }

export async function ok<T>(data: T, init: { cache?: "static" | "short" | "none"; status?: number } = {}) {
  const cache = init.cache ?? "short";
  const headers: Record<string, string> = {
    "Cache-Control": cache === "static" ? "public, max-age=300, stale-while-revalidate=3600" : cache === "short" ? "public, max-age=30" : "no-store",
    "X-AEIA-Data-Version": (await repo()).version().data,
    "X-AEIA-Data-Mode": "seed",
  };
  return NextResponse.json(data, { status: init.status ?? 200, headers });
}

export function fail(status: number, code: string, message: string, details?: unknown) {
  return NextResponse.json({ error: { code, message, details } } satisfies ApiError, { status, headers: { "Cache-Control": "no-store" } });
}

/** Read a bounded query parameter. */
export function param(req: NextRequest, name: string, max = 200): string | undefined {
  const v = req.nextUrl.searchParams.get(name);
  if (v === null || v === "") return undefined;
  return v.slice(0, max);
}

export function intParam(req: NextRequest, name: string, def: number, min: number, max: number): number | null {
  const v = req.nextUrl.searchParams.get(name);
  if (v === null || v === "") return def;
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) return null;
  return n;
}

/** Read a JSON body with a hard size cap. */
export async function jsonBody(req: NextRequest, maxBytes = 16_384): Promise<{ ok: true; value: unknown } | { ok: false; res: NextResponse }> {
  const len = Number(req.headers.get("content-length") ?? "0");
  if (len > maxBytes) return { ok: false, res: fail(413, "payload_too_large", `Body exceeds ${maxBytes} bytes`) };
  const text = await req.text();
  if (text.length > maxBytes) return { ok: false, res: fail(413, "payload_too_large", `Body exceeds ${maxBytes} bytes`) };
  try {
    return { ok: true, value: JSON.parse(text || "{}") };
  } catch {
    return { ok: false, res: fail(400, "invalid_json", "Request body is not valid JSON") };
  }
}

// Fixed-window in-memory rate limiter (per instance). Production: use a shared store at the edge.
const buckets = new Map<string, { count: number; reset: number }>();
const MAX_BUCKETS = 10_000;

/**
 * Client address for rate limiting. Each trusted proxy appends the peer it saw to X-Forwarded-For, so only
 * the last AEIA_TRUSTED_PROXY_HOPS entries can be believed; anything further left is caller-supplied.
 * A server exposed directly (no proxy) cannot stop a caller forging this header: see docs/SECURITY_AND_PRIVACY.md.
 */
export function clientAddress(req: NextRequest): string {
  const hops = Math.max(1, Number.parseInt(process.env.AEIA_TRUSTED_PROXY_HOPS ?? "1", 10) || 1);
  const chain = (req.headers.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return chain.at(-Math.min(hops, chain.length || 1)) ?? "local";
}

export function rateLimit(req: NextRequest, key: string, limit = 60, windowMs = 60_000): NextResponse | null {
  const k = `${key}:${clientAddress(req)}`;
  const now = Date.now();
  const b = buckets.get(k);
  if (!b || b.reset < now) {
    if (buckets.size >= MAX_BUCKETS) {
      for (const [id, v] of buckets) if (v.reset < now) buckets.delete(id);
      // Still full: evict oldest entries only, so one noisy caller cannot reset everybody's window.
      for (const id of buckets.keys()) { if (buckets.size < MAX_BUCKETS) break; buckets.delete(id); }
    }
    buckets.set(k, { count: 1, reset: now + windowMs });
    return null;
  }
  b.count++;
  if (b.count > limit) return fail(429, "rate_limited", "Too many requests; slow down.");
  return null;
}

/** False for a request a browser says came from another site. Non-browser clients send neither header. */
export function sameOrigin(req: NextRequest): boolean {
  if (req.headers.get("sec-fetch-site") === "cross-site") return false;
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const hosts = [req.headers.get("x-forwarded-host"), req.headers.get("host"), req.nextUrl.host];
  try { return hosts.includes(new URL(origin).host); } catch { return false; }
}
