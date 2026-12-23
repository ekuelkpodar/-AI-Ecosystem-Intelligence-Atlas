/**
 * OpenAlex works connector (Research Intelligence, I19).
 * OpenAlex data is CC0. Endpoint: https://api.openalex.org/works. Only an allowlisted
 * host is ever contacted; user input is never used to build URLs.
 */
import { z } from "zod";
import { fetchWithRetry, type Connector } from "./types";

export const OpenAlexWork = z.object({
  openalex_id: z.string().url(),
  title: z.string().min(1),
  publication_year: z.number().int().min(1900).max(2100).nullable(),
  publication_date: z.string().nullable(),
  type: z.string().nullable(), // article, preprint, review, ... (preprints are NOT peer reviewed)
  doi: z.string().nullable(),
  cited_by_count: z.number().int().nonnegative(),
  venue: z.string().nullable(),
  is_retracted: z.boolean().default(false),
  query: z.string(),
});
export type OpenAlexWork = z.infer<typeof OpenAlexWork>;

/** Fixed, editorially chosen queries — mapped to taxonomy concepts. */
export const OPENALEX_QUERIES: { query: string; taxonomy: string[] }[] = [
  { query: "transformer attention neural network", taxonomy: ["O22", "S39"] },
  { query: "extreme ultraviolet lithography", taxonomy: ["O05", "S06"] },
  { query: "high bandwidth memory", taxonomy: ["O10", "S15"] },
  { query: "data center power usage effectiveness", taxonomy: ["O12", "S24"] },
  { query: "retrieval augmented generation", taxonomy: ["O30", "S43"] },
];

const ENDPOINT = "https://api.openalex.org/works";

export const openAlexConnector: Connector<OpenAlexWork> = {
  meta: {
    id: "openalex",
    name: "OpenAlex works",
    publisher: "OurResearch (OpenAlex)",
    endpoint: ENDPOINT,
    terms_url: "https://openalex.org/",
    license: "CC0 1.0 (OpenAlex metadata)",
    auth: "none", // optional OPENALEX_API_KEY
    rate_limit: "Polite use; small fixed queries, ≤ 10 results each",
    modules: ["I19", "I12"],
  },
  fixturePath: "data/fixtures/openalex-works.json",
  async fetchRaw(query) {
    if (!OPENALEX_QUERIES.some((q) => q.query === query)) throw new Error("query not in allowlist");
    const url = `${ENDPOINT}?search=${encodeURIComponent(query)}&per-page=8&sort=cited_by_count:desc&select=id,display_name,publication_year,publication_date,type,doi,cited_by_count,primary_location,is_retracted`;
    const key = process.env.OPENALEX_API_KEY; // optional free key; anonymous search may be rate-limited
    const raw = (await fetchWithRetry(key ? `${url}&api_key=${encodeURIComponent(key)}` : url, { retries: 4 })) as { results?: unknown[] };
    return { query, results: raw.results ?? [] };
  },
  parse(raw) {
    const { query, results } = raw as { query: string; results: Record<string, unknown>[] };
    const records: OpenAlexWork[] = [];
    const rejected: { reason: string; raw: unknown }[] = [];
    for (const r of results ?? []) {
      const loc = r.primary_location as { source?: { display_name?: string } } | null;
      const parsed = OpenAlexWork.safeParse({
        openalex_id: r.id, title: r.display_name, publication_year: r.publication_year ?? null,
        publication_date: r.publication_date ?? null, type: r.type ?? null, doi: r.doi ?? null,
        cited_by_count: r.cited_by_count ?? 0, venue: loc?.source?.display_name ?? null,
        is_retracted: r.is_retracted ?? false, query,
      });
      if (parsed.success) records.push(parsed.data);
      else rejected.push({ reason: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "), raw: r });
    }
    return { records, rejected };
  },
};

export const CONNECTORS = { openalex: openAlexConnector } as const;
