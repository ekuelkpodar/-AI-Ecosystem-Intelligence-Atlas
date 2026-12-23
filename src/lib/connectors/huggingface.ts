/**
 * Hugging Face Hub model-listing metadata. Limits (https://huggingface.co/docs/hub/rate-limits, read 2026-12-23):
 * 500 anonymous API requests per 5 minutes per IP. Only listing facts are staged (id, task, licence tag, counts);
 * no model cards or files are copied, and each model keeps its own licence.
 */
import { assertAllowlisted, fetchWithRetry, stage, type Connector } from "./types";

const ENDPOINT = "https://huggingface.co/api/models";

export const huggingFaceConnector: Connector = {
  meta: {
    id: "huggingface-hub",
    name: "Hugging Face Hub model listings",
    publisher: "Hugging Face",
    endpoint: ENDPOINT,
    terms_url: "https://huggingface.co/terms-of-service",
    license: "No open licence for listing metadata; factual fields only, under the Hub terms. Models keep their own licences",
    auth: "none",
    rate_limit: "500 anonymous API requests per 5 minutes per IP",
    modules: ["I11", "I13"],
  },
  // Each query is a Hub task tag; results are the most-downloaded models for it at retrieval time.
  queries: [
    { query: "text-generation", taxonomy: ["O22", "S39"] },
    { query: "feature-extraction", taxonomy: ["O18", "S34"] },
    { query: "automatic-speech-recognition", taxonomy: ["O22"] },
    { query: "robotics", taxonomy: ["O31"] },
  ],
  pacingMs: 1000,
  async fetchRaw(query) {
    assertAllowlisted(this, query);
    return fetchWithRetry(`${ENDPOINT}?${new URLSearchParams({ pipeline_tag: query, sort: "downloads", direction: "-1", limit: "8" })}`);
  },
  parse(raw, query) {
    if (!Array.isArray(raw)) return { records: [], rejected: [{ reason: "payload is not an array", raw }] };
    return stage(raw.map((m: Record<string, unknown>) => {
      const licence = (Array.isArray(m.tags) ? (m.tags as string[]) : []).find((t) => t.startsWith("license:"))?.slice(8);
      return { raw: m, candidate: {
        record_id: m.id, title: m.id, url: `https://huggingface.co/${m.id}`, date: typeof m.createdAt === "string" ? m.createdAt.slice(0, 10) : null, type: m.pipeline_tag ?? null, query,
        facts: [`Licence tag: ${licence ?? "not stated"}`, m.library_name && `Library: ${m.library_name}`, typeof m.downloads === "number" && `Recent downloads: ${m.downloads.toLocaleString("en-US")}`].filter(Boolean),
      } };
    }));
  },
};
