/**
 * SEC EDGAR filings index. Terms (https://www.sec.gov/about/webmaster-frequently-asked-questions, read 2026-12-23):
 * public filing content is free to reuse; at most 10 requests/s; automated clients must declare a User-Agent with
 * contact details. Those come only from AEIA_SEC_USER_AGENT. Without it this connector refuses to run.
 * Only the index (form, date, link) is staged: no filing text, and no financial figures.
 */
import { assertAllowlisted, fetchWithRetry, stage, type Connector } from "./types";

const COMPANIES: Record<string, { name: RegExp; taxonomy: string[] }> = {
  "0001045810": { name: /nvidia/i, taxonomy: ["O09", "S17"] },
  "0000002488": { name: /advanced micro devices/i, taxonomy: ["O09", "S17"] },
  "0000723125": { name: /micron/i, taxonomy: ["O10", "S15"] },
  "0000006951": { name: /applied materials/i, taxonomy: ["O05"] },
  "0000707549": { name: /lam research/i, taxonomy: ["O05"] },
};
const FORMS = ["10-K", "10-Q", "20-F"];

export const secEdgarConnector: Connector = {
  meta: {
    id: "sec-edgar",
    name: "SEC EDGAR filings index",
    publisher: "U.S. Securities and Exchange Commission",
    endpoint: "https://data.sec.gov/submissions/",
    terms_url: "https://www.sec.gov/about/webmaster-frequently-asked-questions",
    license: "Public filing content, free to access and reuse (SEC)",
    auth: "contact_user_agent",
    rate_limit: "10 requests/s; User-Agent must name a contact",
    modules: ["I16"],
  },
  queries: Object.entries(COMPANIES).map(([query, c]) => ({ query, taxonomy: c.taxonomy })),
  pacingMs: 500,
  blockedReason() {
    const ua = process.env.AEIA_SEC_USER_AGENT?.trim();
    if (!ua) return "AEIA_SEC_USER_AGENT is not set. The SEC requires automated clients to declare contact details, e.g. \"Organisation name contact-address\".";
    return /\S+@\S+\.\S+/.test(ua) ? null : "AEIA_SEC_USER_AGENT must include a contact email address.";
  },
  async fetchRaw(query) {
    assertAllowlisted(this, query);
    const blocked = this.blockedReason!();
    if (blocked) throw new Error(blocked);
    return fetchWithRetry(`${this.meta.endpoint}CIK${query}.json`, { headers: { "User-Agent": process.env.AEIA_SEC_USER_AGENT!.trim() } });
  },
  parse(raw, query) {
    const d = raw as { name?: string; filings?: { recent?: Record<string, string[]> } };
    const r = d?.filings?.recent;
    if (!r?.accessionNumber) return { records: [], rejected: [{ reason: "payload has no recent filings", raw: null }] };
    if (!COMPANIES[query]?.name.test(d.name ?? "")) return { records: [], rejected: [{ reason: `CIK ${query} returned an unexpected registrant`, raw: d.name }] };
    const rows = r.accessionNumber.map((accession, i) => ({ accession, form: r.form?.[i], date: r.filingDate?.[i], period: r.reportDate?.[i], doc: r.primaryDocument?.[i] }));
    return stage(rows.filter((x) => FORMS.includes(x.form ?? "")).slice(0, 4).map((x) => ({ raw: x, candidate: {
      record_id: x.accession, title: `${d.name}: ${x.form}`, date: x.date ?? null, type: x.form, query,
      url: `https://www.sec.gov/Archives/edgar/data/${Number(query)}/${x.accession.replace(/-/g, "")}/${x.doc}`,
      facts: [x.period && `Reporting period ending: ${x.period}`].filter(Boolean),
    } })));
  },
};
