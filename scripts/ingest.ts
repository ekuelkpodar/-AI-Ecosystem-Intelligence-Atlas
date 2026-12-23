/**
 * Run a connector: `npm run ingest -- openalex` (live) or `npm run ingest -- openalex --fixture`.
 * Stages validated records in data/ingested/, appends a run record (success or failure) to data/ingested/runs.json.
 * Ingested records are shown as "ingested, unreviewed" — never promoted to catalog facts automatically.
 */
import fs from "node:fs";
import path from "node:path";
import { CONNECTORS, OPENALEX_QUERIES } from "../src/lib/connectors/openalex";
import type { IngestionRun } from "../src/lib/connectors/types";

const [name = "openalex", ...flags] = process.argv.slice(2);
const fixture = flags.includes("--fixture");
const saveFixture = flags.includes("--save-fixture"); // capture real raw payloads as the offline fixture
const connector = CONNECTORS[name as keyof typeof CONNECTORS];
if (!connector) { console.error(`Unknown connector ${name}. Available: ${Object.keys(CONNECTORS).join(", ")}`); process.exit(2); }

const runsFile = path.join("data/ingested/runs.json");
const started = new Date().toISOString();
const runs: IngestionRun[] = fs.existsSync(runsFile) ? JSON.parse(fs.readFileSync(runsFile, "utf8")) : [];

async function main() {
  const all: unknown[] = [];
  let rejected = 0;
  if (fixture) {
    const raw = JSON.parse(fs.readFileSync(connector.fixturePath, "utf8")) as unknown[];
    // saved in OPENALEX_QUERIES order by --save-fixture, so index i maps to the same taxonomy tags
    raw.forEach((payload, i) => { const p = connector.parse(payload); all.push(...p.records.map((r) => ({ ...r, taxonomy: OPENALEX_QUERIES[i]?.taxonomy ?? [] }))); rejected += p.rejected.length; });
  } else {
    const rawPayloads: unknown[] = [];
    for (const q of OPENALEX_QUERIES) {
      const raw = await connector.fetchRaw(q.query);
      rawPayloads.push(raw);
      const p = connector.parse(raw);
      all.push(...p.records.map((r) => ({ ...r, taxonomy: q.taxonomy })));
      rejected += p.rejected.length;
      await new Promise((r) => setTimeout(r, 300)); // polite pacing
    }
    if (saveFixture) {
      fs.mkdirSync("data/fixtures", { recursive: true });
      fs.writeFileSync(connector.fixturePath, JSON.stringify(rawPayloads, null, 2) + "\n");
      console.log(`saved raw payloads to ${connector.fixturePath} (captured ${started})`);
    }
  }
  if (fixture) {
    // attach taxonomy for fixture records using the same allowlist
    for (const r of all as { query: string; taxonomy?: string[] }[]) r.taxonomy = OPENALEX_QUERIES.find((q) => q.query === r.query)?.taxonomy ?? [];
  }
  const out = { connector: connector.meta, mode: fixture ? "fixture" : "live", retrieved_at: started, review_status: "unreviewed", records: all };
  fs.mkdirSync("data/ingested", { recursive: true });
  fs.writeFileSync("data/ingested/openalex-works.json", JSON.stringify(out, null, 2) + "\n");
  runs.push({ run_id: `run-${Date.now()}`, connector: connector.meta.id, mode: fixture ? "fixture" : "live", started_at: started, finished_at: new Date().toISOString(), status: "success", records: all.length, rejected, message: fixture ? "Deterministic local fixture (not live data)." : `Queried ${OPENALEX_QUERIES.length} allowlisted searches.` });
  fs.writeFileSync(runsFile, JSON.stringify(runs.slice(-50), null, 2) + "\n");
  console.log(`✓ ${connector.meta.id} ${fixture ? "fixture" : "live"}: ${all.length} records staged, ${rejected} rejected`);
}

main().catch((e) => {
  runs.push({ run_id: `run-${Date.now()}`, connector: connector.meta.id, mode: fixture ? "fixture" : "live", started_at: started, finished_at: new Date().toISOString(), status: "failed", records: 0, rejected: 0, message: String((e as Error).message).slice(0, 300) });
  fs.mkdirSync("data/ingested", { recursive: true });
  fs.writeFileSync(runsFile, JSON.stringify(runs.slice(-50), null, 2) + "\n");
  console.error(`✗ ingestion failed: ${(e as Error).message}. ` + (fixture ? "No captured fixture exists yet: run a successful live ingest with --save-fixture first (fixtures are never hand-written)." : "Retry later, set OPENALEX_API_KEY, or use --fixture once a real capture exists."));
  process.exit(1);
});
