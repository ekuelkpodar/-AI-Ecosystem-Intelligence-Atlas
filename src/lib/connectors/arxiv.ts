/**
 * arXiv e-print metadata. Terms (https://info.arxiv.org/help/api/tou.html, read 2026-12-23): descriptive metadata
 * is CC0; at most one request every three seconds on a single connection. E-print files are not covered or fetched.
 */
import { XMLParser } from "fast-xml-parser";
import { assertAllowlisted, fetchWithRetry, stage, type Connector } from "./types";

const ENDPOINT = "https://export.arxiv.org/api/query";
const xml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@", parseTagValue: false, isArray: (n) => ["entry", "author"].includes(n) });
const clean = (s: unknown) => String(s ?? "").replace(/\s+/g, " ").trim();

export const arxivConnector: Connector = {
  meta: {
    id: "arxiv",
    name: "arXiv e-print metadata",
    publisher: "arXiv (Cornell University)",
    endpoint: ENDPOINT,
    terms_url: "https://info.arxiv.org/help/api/tou.html",
    license: "CC0 1.0 (descriptive metadata only; e-prints keep their own licences)",
    auth: "none",
    rate_limit: "One request every 3 seconds, single connection",
    modules: ["I12", "I19"],
  },
  queries: [
    { query: 'ti:"high bandwidth memory"', taxonomy: ["O10", "S15"] },
    { query: 'ti:"mixture of experts" AND cat:cs.LG', taxonomy: ["O22", "S39"] },
    { query: 'ti:"retrieval augmented generation"', taxonomy: ["O30", "S43"] },
    { query: 'ti:"data center" AND abs:cooling', taxonomy: ["O12", "S24"] },
  ],
  pacingMs: 3100,
  async fetchRaw(query) {
    assertAllowlisted(this, query);
    const p = new URLSearchParams({ search_query: query, start: "0", max_results: "8", sortBy: "submittedDate", sortOrder: "descending" });
    return fetchWithRetry(`${ENDPOINT}?${p}`, { as: "text", timeoutMs: 40_000 });
  },
  parse(raw, query) {
    let feed: { entry?: Record<string, unknown>[] } | undefined;
    try { feed = xml.parse(String(raw)).feed; } catch { /* reported below */ }
    if (!feed) return { records: [], rejected: [{ reason: "payload is not an Atom feed", raw }] };
    return stage((feed.entry ?? []).map((e) => {
      const authors = ((e.author as { name: string }[]) ?? []).map((a) => clean(a.name));
      const url = clean(e.id).replace(/^http:/, "https:");
      return { raw: e, candidate: {
        record_id: url.split("/abs/")[1] ?? "", title: clean(e.title), url, date: clean(e.published).slice(0, 10) || null, type: "preprint", query,
        facts: [authors.length && `Authors: ${authors.slice(0, 3).join(", ")}${authors.length > 3 ? ` and ${authors.length - 3} more` : ""}`, `Category: ${(e["arxiv:primary_category"] as Record<string, string>)?.["@term"] ?? "unknown"}`].filter(Boolean),
      } };
    }));
  },
};
