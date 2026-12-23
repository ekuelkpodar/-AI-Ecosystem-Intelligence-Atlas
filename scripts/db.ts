/**
 * Optional database tasks. Needs DATABASE_URL.
 *   npm run db:setup   apply migrations, then import the seed files (safe to repeat)
 *   npm run db:embed   compute vectors for semantic search (needs AEIA_EMBEDDINGS_URL and AEIA_EMBEDDINGS_MODEL)
 */
import { loadRawDataset } from "../src/lib/data/load";
import { createRepository } from "../src/lib/data/repository";
import { importDataset, loadDatasetFromPostgres } from "../src/lib/db/dataset";
import { migrate } from "../src/lib/db/migrate";
import { databaseEnabled, pool } from "../src/lib/db/pool";
import { syncEmbeddings } from "../src/lib/embeddings/index-store";
import { embeddingProvider } from "../src/lib/embeddings/provider";

async function main() {
  if (!databaseEnabled()) throw new Error("DATABASE_URL is not set. The app does not need a database; set it only to use Postgres.");
  const task = process.argv[2];
  if (task === "setup") {
    const applied = await migrate(pool());
    console.log(applied.length ? `applied ${applied.join(", ")}` : "migrations already applied");
    const { changed, hash } = await importDataset(pool(), loadRawDataset());
    console.log(changed ? `imported seed dataset ${hash.slice(0, 8)}` : `dataset ${hash.slice(0, 8)} already imported`);
  } else if (task === "embed") {
    const provider = embeddingProvider();
    if (!provider) throw new Error("Set AEIA_EMBEDDINGS_URL and AEIA_EMBEDDINGS_MODEL first. Without them search stays lexical.");
    const r = await syncEmbeddings(pool(), provider, createRepository((await loadDatasetFromPostgres(pool())).ds).searchDocuments());
    console.log(`${provider.model}: embedded ${r.embedded}, unchanged ${r.unchanged}, removed ${r.removed}`);
  } else throw new Error("usage: tsx scripts/db.ts setup|embed");
}
main().then(() => process.exit(0), (e) => { console.error((e as Error).message); process.exit(1); });
