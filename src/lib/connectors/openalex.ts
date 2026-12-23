/**
 * OpenAlex works connector (Research Intelligence, I19). Metadata is CC0.
 * Limits (https://help.openalex.org/api/authentication/, read 2026-12-23): without a key, a budget of
 * $0.10/day per network and 10 requests/s; a free key raises it to $1/day. A search costs $0.001.
 */
import { assertAllowlisted, fetchWithRetry, stage, type Connector } from "./types";

const ENDPOINT = "https://api.openalex.org/works";
const FIELDS = "id,display_name,publication_year,publication_date,type,doi,cited_by_count,primary_location,is_retracted";

export const openAlexConnector: Connector = {
  meta: {
    id: "openalex",
    name: "OpenAlex works",
    publisher: "OurResearch (OpenAlex)",
    endpoint: ENDPOINT,
    terms_url: "https://help.openalex.org/api/authentication/",
    license: "CC0 1.0 (OpenAlex metadata)",
    auth: "none", // optional OPENALEX_API_KEY
    rate_limit: "Keyless: $0.10/day per network, 10 requests/s; free key: $1/day. $0.001 per search",
    modules: ["I19", "I12"],
  },
  queries: [
    { query: "transformer attention neural network", taxonomy: ["O22", "S39"] },
    { query: "extreme ultraviolet lithography", taxonomy: ["O05", "S06"] },
    { query: "high bandwidth memory", taxonomy: ["O10", "S15"] },
    { query: "data center power usage effectiveness", taxonomy: ["O12", "S24"] },
    { query: "retrieval augmented generation", taxonomy: ["O30", "S43"] },
  ],
  pacingMs: 1000,
  async fetchRaw(query) {
    assertAllowlisted(this, query);
    const key = process.env.OPENALEX_API_KEY;
    // Default order is relevance. Sorting by citations instead surfaces famous but unrelated full-text matches.
    return fetchWithRetry(`${ENDPOINT}?search=${encodeURIComponent(query)}&per_page=8&select=${FIELDS}`, {
      headers: key ? { Authorization: `Bearer ${key}` } : {}, // header, so the key never appears in a URL or error
    });
  },
  parse(raw, query) {
    const results = (raw as { results?: Record<string, unknown>[] })?.results;
    if (!Array.isArray(results)) return { records: [], rejected: [{ reason: "payload has no results array", raw }] };
    return stage(results.map((r) => {
      const venue = (r.primary_location as { source?: { display_name?: string } } | null)?.source?.display_name;
      return { raw: r, candidate: {
        record_id: r.id, title: r.display_name, url: r.id, date: r.publication_date ?? null, type: r.type ?? null, query,
        facts: [venue && `Venue: ${venue}`, r.doi && `DOI: ${String(r.doi).replace("https://doi.org/", "")}`, `Cited by: ${Number(r.cited_by_count ?? 0)}`].filter(Boolean),
        flags: r.is_retracted ? ["retracted"] : [],
      } };
    }));
  },
};
