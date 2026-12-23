/** Runs any registered connector and records the outcome. Used by scripts/ingest.ts and by tests. */
import fs from "node:fs";
import path from "node:path";
import { FixtureFile, StagedFile, type Connector, type IngestionRun, type StagedRecord } from "./types";

export const fixturePath = (id: string) => `data/fixtures/${id}.json`;
export const stagedPath = (id: string) => `data/ingested/staged/${id}.json`;
const RUNS = "data/ingested/runs.json";
const KEEP_RUNS = 200;

function write(root: string, rel: string, value: unknown) {
  const f = path.join(root, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(value, null, 2) + "\n");
}
const read = (root: string, rel: string): unknown => JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));

export function parseAll(c: Connector, payloads: { query: string; raw: unknown }[]) {
  const records = new Map<string, StagedRecord>();
  let rejected = 0;
  for (const { query, raw } of payloads) {
    const q = c.queries.find((x) => x.query === query);
    if (!q) { rejected++; continue; }
    const p = c.parse(raw, query);
    rejected += p.rejected.length;
    // A record found by several queries is kept once, with the union of their taxonomy tags.
    for (const r of p.records) records.set(r.record_id, { ...r, taxonomy: [...new Set([...(records.get(r.record_id)?.taxonomy ?? []), ...q.taxonomy])] });
  }
  return { records: [...records.values()], rejected };
}

export async function runConnector(c: Connector, o: { mode: "live" | "fixture"; saveFixture?: boolean; root?: string; pacingMs?: number }): Promise<IngestionRun> {
  const root = o.root ?? ".";
  const started = new Date();
  const finish = (r: Pick<IngestionRun, "status" | "records" | "rejected" | "message">): IngestionRun => {
    const run = { run_id: `run-${started.getTime()}`, connector: c.meta.id, mode: o.mode, started_at: started.toISOString(), finished_at: new Date().toISOString(), ...r };
    const prev = fs.existsSync(path.join(root, RUNS)) ? (read(root, RUNS) as IngestionRun[]) : [];
    write(root, RUNS, [...prev, run].slice(-KEEP_RUNS));
    return run;
  };
  try {
    let payloads: { query: string; raw: unknown }[] = [];
    let retrieved_at = started.toISOString();
    if (o.mode === "fixture") {
      if (!fs.existsSync(path.join(root, fixturePath(c.meta.id)))) throw new Error("No captured fixture exists. Run a live ingest with --save-fixture first; fixtures are never hand-written.");
      const f = FixtureFile.parse(read(root, fixturePath(c.meta.id)));
      payloads = f.queries.map((query, i) => ({ query, raw: f.payloads[i] }));
      retrieved_at = f.captured_at; // the data is as old as its capture, not as this run
    } else {
      for (const [i, { query }] of c.queries.entries()) {
        if (i) await new Promise((r) => setTimeout(r, o.pacingMs ?? c.pacingMs));
        payloads.push({ query, raw: await c.fetchRaw(query) });
      }
    }
    const { records, rejected } = parseAll(c, payloads);
    if (!records.length) throw new Error(`No valid records (${rejected} rejected).`);
    if (o.mode === "live" && o.saveFixture)
      write(root, fixturePath(c.meta.id), FixtureFile.parse({ connector: c.meta.id, captured_at: retrieved_at, queries: payloads.map((p) => p.query), payloads: payloads.map((p) => p.raw) }));
    // A fixture replay never replaces records from a real retrieval.
    const existing = fs.existsSync(path.join(root, stagedPath(c.meta.id))) ? StagedFile.safeParse(read(root, stagedPath(c.meta.id))) : null;
    const keepLive = o.mode === "fixture" && existing?.success && existing.data.mode === "live";
    if (!keepLive) write(root, stagedPath(c.meta.id), StagedFile.parse({ connector: c.meta, mode: o.mode, retrieved_at, review_status: "unreviewed", records }));
    return finish({ status: "success", records: records.length, rejected, message: o.mode === "live" ? `Ran ${c.queries.length} allowlisted queries.` : `Replayed payloads captured ${retrieved_at.slice(0, 10)} (not live data).${keepLive ? " Live staged records kept." : ""}` });
  } catch (e) {
    return finish({ status: "failed", records: 0, rejected: 0, message: String((e as Error).message).replace(/\s+/g, " ").slice(0, 300) });
  }
}
