/**
 * Run a connector: `npm run ingest -- <id>` (live), `--save-fixture` to keep the raw payloads, `--fixture` to replay them.
 * Stages validated records in data/ingested/staged/ and appends the outcome (success or failure) to data/ingested/runs.json.
 * Ingested records are shown as "ingested, unreviewed" and are never promoted to catalog facts automatically.
 */
import { CONNECTORS } from "../src/lib/connectors";
import { runConnector } from "../src/lib/connectors/run";

const [name, ...flags] = process.argv.slice(2);
const connector = CONNECTORS[name];
if (!connector) { console.error(`Usage: npm run ingest -- <${Object.keys(CONNECTORS).join("|")}> [--fixture | --save-fixture]`); process.exit(2); }

const mode = flags.includes("--fixture") ? "fixture" : "live";
const blocked = mode === "live" ? connector.blockedReason?.() : null;
if (blocked) { console.error(`✗ ${name} not run: ${blocked}`); process.exit(3); } // no request was made, so nothing is logged as a run

runConnector(connector, { mode, saveFixture: flags.includes("--save-fixture") }).then((run) => {
  if (run.status === "failed") { console.error(`✗ ${name} ${mode} failed: ${run.message}`); process.exit(1); }
  console.log(`✓ ${name} ${mode}: ${run.records} records staged, ${run.rejected} rejected`);
});
