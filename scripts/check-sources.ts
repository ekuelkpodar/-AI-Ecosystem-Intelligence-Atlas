/**
 * Link-check registered sources. Writes data/ingested/source-checks.json, and a Markdown report with --report=<file>.
 * Exits 0 even when links fail: a changed website should not break the build. --strict exits 1 on broken links.
 * Reachability is NOT verification of a claim; it only tells editors whether a link resolves.
 */
import fs from "node:fs";
import { loadRawDataset } from "../src/lib/data/load";
import { classifyError, classifyStatus, OUTCOME_LABEL, summarize, type LinkCheck, type LinkOutcome } from "../src/lib/source-checks";

const args = process.argv.slice(2);
const only = args.find((a) => a.startsWith("--only="))?.slice(7).split(",");
const report = args.find((a) => a.startsWith("--report="))?.slice(9);
const OUT = "data/ingested/source-checks.json";
const CONCURRENCY = 16;
const TIMEOUT = 15_000;
const HEADERS = { "User-Agent": "AEIA-link-check/0.2 (educational link checker)", Accept: "text/html,application/pdf,*/*;q=0.8" };

async function probe(uri: string, method: "HEAD" | "GET"): Promise<LinkCheck> {
  const checked_at = new Date().toISOString();
  try {
    const res = await fetch(uri, { method, redirect: "follow", signal: AbortSignal.timeout(TIMEOUT), headers: HEADERS });
    await res.body?.cancel();
    return { outcome: classifyStatus(res.status), status: res.status, uri, checked_at, ...(res.url && res.url !== uri ? { final_uri: res.url } : {}) };
  } catch (e) {
    const err = e as Error & { cause?: { code?: string } };
    return { outcome: classifyError(err.cause?.code), status: null, uri, checked_at, error: (err.cause?.code ?? err.name ?? err.message).slice(0, 120) };
  }
}

async function check(uri: string) {
  const head = await probe(uri, "HEAD");
  return head.outcome === "reachable" ? head : probe(uri, "GET"); // many servers mishandle HEAD
}

async function main() {
  const all = loadRawDataset().sources;
  const sources = only ? all.filter((s) => only.includes(s.id)) : all;
  const previous = only && fs.existsSync(OUT) ? (JSON.parse(fs.readFileSync(OUT, "utf8")) as Record<string, LinkCheck>) : {};
  const queue = [...sources];
  const results = new Map<string, LinkCheck>();
  const busy = new Set<string>(); // one request at a time per host
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    while (queue.length) {
      const i = queue.findIndex((s) => !busy.has(new URL(s.uri).host));
      if (i < 0) { await new Promise((r) => setTimeout(r, 50)); continue; }
      const [s] = queue.splice(i, 1);
      const host = new URL(s.uri).host;
      busy.add(host);
      results.set(s.id, await check(s.uri));
      busy.delete(host);
    }
  }));
  const merged = { ...previous, ...Object.fromEntries(results) };
  const ordered = Object.fromEntries(all.filter((s) => merged[s.id]).map((s) => [s.id, merged[s.id]]));
  fs.mkdirSync("data/ingested", { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(ordered, null, 2) + "\n");

  const n = summarize(ordered);
  const line = `Checked ${Object.keys(ordered).length} sources: ${n.reachable} reachable, ${n.blocked} blocked automated checks, ${n.dead} broken, ${n.inconclusive} inconclusive.`;
  const rows = (o: LinkOutcome) => all.filter((s) => ordered[s.id]?.outcome === o).map((s) => ({ s, c: ordered[s.id] }));
  console.log(line);
  for (const o of ["dead", "inconclusive", "blocked"] as const) for (const { s, c } of rows(o)) console.log(`  ${OUTCOME_LABEL[o]}: ${s.id} ${c.status ?? c.error} ${s.uri}`);
  if (report) {
    const md = [`# Source link check`, "", line, "", "A reachable link is not evidence that a claim is true. Blocked means the site refused an automated client; open it in a browser before changing anything.", ""];
    for (const o of ["dead", "inconclusive", "blocked"] as const) {
      const r = rows(o);
      if (r.length) md.push(`## ${OUTCOME_LABEL[o]} (${r.length})`, "", "| Source | Result | Address |", "|---|---|---|", ...r.map(({ s, c }) => `| \`${s.id}\` | ${c.status ?? c.error} | ${s.uri} |`), "");
    }
    fs.writeFileSync(report, md.join("\n") + "\n");
  }
  if (args.includes("--strict") && n.dead) process.exit(1);
}
main().catch((e) => { console.error(e); process.exit(2); });
