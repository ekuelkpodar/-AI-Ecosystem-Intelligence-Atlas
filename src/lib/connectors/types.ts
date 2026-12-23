/** Common adapter interface for public data connectors (spec §9). */
import { z } from "zod";

export const ConnectorMeta = z.object({
  id: z.string(),
  name: z.string(),
  publisher: z.string(),
  endpoint: z.string().url(),
  terms_url: z.string().url(),
  license: z.string(),
  auth: z.enum(["none", "api_key"]),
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

export interface Connector<Staged> {
  meta: ConnectorMeta;
  /** Retrieve raw payloads within the source's terms (timeouts, retries, backoff). */
  fetchRaw(query: string, signal?: AbortSignal): Promise<unknown>;
  /** Parse raw payload into validated staged records. Invalid records are returned separately, never silently dropped. */
  parse(raw: unknown): { records: Staged[]; rejected: { reason: string; raw: unknown }[] };
  fixturePath: string;
}

export async function fetchWithRetry(url: string, opts: { retries?: number; timeoutMs?: number; headers?: Record<string, string> } = {}): Promise<unknown> {
  const retries = opts.retries ?? 3;
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 10_000);
    try {
      const res = await fetch(url, { signal: ctrl.signal, headers: { "User-Agent": "AEIA-educational-atlas/0.1", ...opts.headers } });
      if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
      return await res.json();
    } catch (e) {
      lastErr = e;
      if (attempt < retries) await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
    } finally {
      clearTimeout(t);
    }
  }
  throw lastErr;
}
