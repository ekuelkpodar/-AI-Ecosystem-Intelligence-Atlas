/**
 * Turn two official public-domain files into country statistics. Pure parsing, so it can be tested;
 * scripts/update-statistics.ts does the downloading.
 */
import type { Region, Statistic } from "./schema";

type Value = Statistic["values"][number];

/** Minimal RFC 4180 reader: quoted fields, doubled quotes, CRLF. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [[]];
  let field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') field += c; else if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === ",") { rows.at(-1)!.push(field); field = ""; }
    else if (c === "\n") { rows.at(-1)!.push(field); field = ""; rows.push([]); }
    else if (c !== "\r") field += c;
  }
  rows.at(-1)!.push(field);
  const [head, ...body] = rows.filter((r) => r.length > 1);
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.replace(/^\uFEFF/, ""), r[i] ?? ""])));
}

/** USGS writes "—" for zero, "W" for withheld and "NA" for not available. Anything else unexpected is an error, never a guess. */
export function usgsValue(raw: string): Pick<Value, "value" | "status"> {
  const s = raw.trim();
  if (s === "—") return { value: 0, status: "reported" };
  if (s === "W") return { value: null, status: "withheld" };
  if (s === "NA") return { value: null, status: "not_available" };
  if (!/^\d{1,3}(,\d{3})*(\.\d+)?$|^\d+(\.\d+)?$/.test(s)) throw new Error(`unexpected USGS value "${raw}"`);
  return { value: Number(s.replaceAll(",", "")), status: "reported" };
}

/** Names USGS uses for countries the atlas calls something else. */
const USGS_NAMES: Record<string, string> = { "Korea, Republic of": "South Korea" };

export function usgsValues(rows: Record<string, string>[], q: { commodity: string; detail: string; unit: string; year: string }, regions: Region[]): Value[] {
  const hits = rows.filter((r) => r.Section.startsWith("World") && r.Commodity === q.commodity && r.Statistics === "Production" && r.Statistics_detail === q.detail && r.Year === q.year);
  if (!hits.length) throw new Error(`no USGS rows for ${q.commodity} / ${q.detail} / ${q.year}`);
  return hits.map((r) => {
    if (r.Unit !== q.unit) throw new Error(`${q.commodity}: expected ${q.unit}, found ${r.Unit}`);
    const name = USGS_NAMES[r.Country] ?? r.Country;
    const v = usgsValue(r.Value);
    const estimated = /\bEstimated\b/.test(r.Notes);
    const note = r.Notes.split(" -- ").map((n) => n.trim()).filter((n) => n && n !== "Estimated." && n !== "Reported.").join(" ");
    return { iso2: regions.find((x) => x.name === name)?.iso2 ?? null, name, ...v, ...(estimated && v.value !== null ? { status: "estimated" as const } : {}), ...(note ? { note } : {}) };
  }).sort(byName);
}

const ISO3: Record<string, string> = { US: "USA", TW: "TWN", KR: "KOR", JP: "JPN", NL: "NLD", DE: "DEU", CN: "CHN", GB: "GBR", FR: "FRA", IL: "ISR", IN: "IND", SG: "SGP", MY: "MYS", CA: "CAN", CL: "CHL", AU: "AUS", IE: "IRL", BE: "BEL" };

/** `text` is EIA's bulk file: one JSON series per line, with ids like INTL.2-12-USA-BKWH.A. */
export function eiaValues(text: string, q: { series: string; unitCode: string; unit: string; year: string }, regions: Region[]): Value[] {
  return regions.map((r) => {
    const id = `INTL.${q.series}-${ISO3[r.iso2]}-${q.unitCode}.A`;
    const start = text.indexOf(`{"series_id":"${id}"`);
    if (start < 0) throw new Error(`EIA series ${id} not found`);
    const end = text.indexOf("\n", start);
    const s = JSON.parse(text.slice(start, end < 0 ? undefined : end)) as { units: string; data: [string, number | string | null][] };
    if (s.units !== q.unit) throw new Error(`${id}: expected ${q.unit}, found ${s.units}`);
    const v = s.data.find(([y]) => y === q.year)?.[1];
    return { iso2: r.iso2, name: r.name, ...(typeof v === "number" ? { value: v, status: "reported" as const } : { value: null, status: "not_available" as const }) };
  }).sort(byName);
}

// Alphabetical on purpose: these tables describe, they do not rank countries.
const byName = (a: Value, b: Value) => Number(a.name === "Other countries") - Number(b.name === "Other countries") || a.name.localeCompare(b.name, "en");
