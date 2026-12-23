/** Common adapter interface for public data connectors (spec §9). */
import { z } from "zod";

export const ConnectorMeta = z.object({
  id: z.string(),
  name: z.string(),
  publisher: z.string(),
  endpoint: z.string().url(),
  terms_url: z.string().url(),
  license: z.string(),
  auth: z.enum(["none", "api_key", "contact_user_agent"]),
  rate_limit: z.string(),
  modules: z.array(z.string()),
});
export type ConnectorMeta = z.infer<typeof ConnectorMeta>;

export const IngestionRun = z.object({
  run_id: z.string(),
  connector: z.string(),
  mode: z.enum(["live", "fixture"]),
  started_at: z.string(),
  finished_at: z.string(),
  status: z.enum(["success", "failed"]),
  records: z.number().int().nonnegative(),
  rejected: z.number().int().nonnegative(),
  message: z.string(),
});
export type IngestionRun = z.infer<typeof IngestionRun>;

/** Fields every staged record has, so one table can show any connector's records. */
export const StagedBase = z.object({
  record_id: z.string().min(1),
  title: z.string().min(1),
  url: z.string().url().startsWith("https://"),
  date: z.string().nullable(),
  type: z.string().nullable(),
  /** Short source-specific facts, e.g. "Venue: Nature". Rendered as plain text. */
  facts: z.array(z.string()),
  flags: z.array(z.string()).default([]), // e.g. "retracted"
  query: z.string(),
});
export type StagedBase = z.infer<typeof StagedBase>;
export const StagedRecord = StagedBase.extend({ taxonomy: z.array(z.string()) });
export type StagedRecord = z.infer<typeof StagedRecord>;

export const StagedFile = z.object({
  connector: ConnectorMeta,
  mode: z.enum(["live", "fixture"]),
  retrieved_at: z.string(),
  review_status: z.literal("unreviewed"),
  records: z.array(StagedRecord),
});
export type StagedFile = z.infer<typeof StagedFile>;

/** Raw payloads captured from a real run. `payloads[i]` answers `queries[i]`. */
export const FixtureFile = z.object({
  connector: z.string(),
  captured_at: z.string(),
  queries: z.array(z.string()),
  payloads: z.array(z.unknown()),
});

export interface Rejected { reason: string; raw: unknown }

export interface Connector {
  meta: ConnectorMeta;
  /** Fixed, editorially chosen queries. fetchRaw refuses anything else. */
  queries: { query: string; taxonomy: string[] }[];
  /** Minimum pause between requests, from the source's terms. */
  pacingMs: number;
  /** Reason this connector cannot run in the current environment, or null. */
  blockedReason?(): string | null;
  /** Retrieve one raw payload within the source's terms (timeouts, retries, backoff). */
  fetchRaw(query: string): Promise<unknown>;
  /** Parse a raw payload into validated staged records. Invalid records are returned separately, never silently dropped. */
  parse(raw: unknown, query: string): { records: StagedBase[]; rejected: Rejected[] };
}

export function assertAllowlisted(c: Pick<Connector, "queries">, query: string) {
  if (!c.queries.some((q) => q.query === query)) throw new Error("query not in allowlist");
}

/** Validate candidate records one by one. */
export function stage(candidates: { candidate: unknown; raw: unknown }[]): { records: StagedBase[]; rejected: Rejected[] } {
  const records: StagedBase[] = [], rejected: Rejected[] = [];
  for (const { candidate, raw } of candidates) {
    const p = StagedBase.safeParse(candidate);
    if (p.success) records.push(p.data);
    else rejected.push({ reason: p.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "), raw });
  }
  return { records, rejected };
}

/** Seconds a server asked us to wait: Retry-After (seconds or HTTP date), or the reset time in a RateLimit header. */
export function retryAfterMs(headers: Headers, now = Date.now()): number | null {
  const ra = headers.get("retry-after");
  if (ra) {
    if (/^\d+$/.test(ra.trim())) return Number(ra) * 1000;
    const at = Date.parse(ra);
    if (!Number.isNaN(at)) return Math.max(0, at - now);
  }
  const t = headers.get("ratelimit")?.match(/;\s*t=(\d+)/); // Hugging Face: "api";r=0;t=212
  return t ? Number(t[1]) * 1000 : null;
}

class HttpError extends Error { constructor(message: string, readonly retry: boolean, readonly waitMs: number | null = null) { super(message); } }

export interface FetchOptions {
  retries?: number; timeoutMs?: number; headers?: Record<string, string>;
  /** Longest server-requested wait we will sit through; beyond it the run fails with the reason. */
  maxWaitMs?: number;
  as?: "json" | "text";
}

export async function fetchWithRetry(url: string, opts: FetchOptions = {}): Promise<unknown> {
  const retries = opts.retries ?? 3;
  for (let attempt = 0; ; attempt++) {
    let wait = 500 * 2 ** attempt;
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(opts.timeoutMs ?? 20_000),
        headers: { "User-Agent": "AEIA-educational-atlas/0.1", ...opts.headers },
      });
      if (res.ok) return opts.as === "text" ? await res.text() : await res.json();
      const body = (await res.text()).slice(0, 200);
      throw new HttpError(`HTTP ${res.status}: ${body}`, res.status === 429 || res.status >= 500, retryAfterMs(res.headers));
    } catch (e) {
      if (e instanceof HttpError) {
        if (!e.retry) throw e;
        if (e.waitMs !== null) {
          if (e.waitMs > (opts.maxWaitMs ?? 60_000)) throw new Error(`${e.message} (server asked us to wait ${Math.ceil(e.waitMs / 1000)} s; not retrying)`);
          wait = Math.max(wait, e.waitMs);
        }
      }
      if (attempt >= retries) throw e;
    }
    await new Promise((r) => setTimeout(r, wait));
  }
}
