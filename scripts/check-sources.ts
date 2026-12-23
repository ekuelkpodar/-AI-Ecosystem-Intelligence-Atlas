/**
 * Link-check registered sources (HEAD, falling back to GET). Writes data/ingested/source-checks.json.
 * Reachability is NOT verification of a claim; it only tells editors whether a link resolves.
 */
import fs from "node:fs";
import { loadRawDataset } from "../src/lib/data/load";

const { sources } = loadRawDataset();
const results: Record<string, { status: number | null; ok: boolean; checked_at: string; error?: string }> = {};
const limit = 6;
let i = 0;
async function worker() {
  while (i < sources.length) {
    const s = sources[i++];
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 12_000);
    try {
      let res = await fetch(s.uri, { method: "HEAD", redirect: "follow", signal: ctrl.signal, headers: { "User-Agent": "AEIA-link-check/0.1" } });
      if (res.status === 405 || res.status === 403) res = await fetch(s.uri, { method: "GET", redirect: "follow", signal: ctrl.signal, headers: { "User-Agent": "AEIA-link-check/0.1" } });
      results[s.id] = { status: res.status, ok: res.ok, checked_at: new Date().toISOString() };
    } catch (e) {
      results[s.id] = { status: null, ok: false, checked_at: new Date().toISOString(), error: (e as Error).message.slice(0, 120) };
    } finally { clearTimeout(t); }
  }
}
await Promise.all(Array.from({ length: limit }, worker));
fs.mkdirSync("data/ingested", { recursive: true });
fs.writeFileSync("data/ingested/source-checks.json", JSON.stringify(results, null, 2) + "\n");
const bad = Object.entries(results).filter(([, r]) => !r.ok);
console.log(`checked ${sources.length} sources: ${sources.length - bad.length} reachable, ${bad.length} not reachable / blocked`);
for (const [id, r] of bad) console.log(`  ${id}: ${r.status ?? r.error}`);
