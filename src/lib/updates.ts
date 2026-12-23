import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./data/load";
import { IngestionRun } from "./connectors/types";
import { z } from "zod";

const ChangelogEntry = z.object({ date: z.string(), kind: z.enum(["editorial_release", "review", "schema"]), title: z.string(), detail: z.string() });

export interface UpdateItem { date: string; kind: string; title: string; detail: string; status: "seeded" | "fixture" | "live" | "failed" }

function readJson(rel: string): unknown {
  const f = path.join(ROOT, rel);
  if (!fs.existsSync(f)) return [];
  try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return []; }
}

/** Dated editorial releases + observed ingestion runs. Never fabricated: only what is recorded on disk. */
export function updatesFeed(): UpdateItem[] {
  const log = z.array(ChangelogEntry).safeParse(readJson("data/seed/updates/changelog.json"));
  const runs = z.array(IngestionRun).safeParse(readJson("data/ingested/runs.json"));
  const items: UpdateItem[] = [];
  if (log.success) for (const e of log.data) items.push({ date: e.date, kind: e.kind, title: e.title, detail: e.detail, status: "seeded" });
  if (runs.success)
    for (const r of runs.data)
      items.push({
        date: r.finished_at, kind: "ingestion_run",
        title: `${r.connector} ${r.mode === "live" ? "live ingestion" : "fixture ingestion"} ${r.status}`,
        detail: `${r.records} records staged, ${r.rejected} rejected. ${r.message}`,
        status: r.status === "failed" ? "failed" : r.mode,
      });
  return items.sort((a, b) => b.date.localeCompare(a.date));
}

export function ingestedWorks(): { mode: string; retrieved_at: string | null; records: Record<string, unknown>[] } {
  const v = readJson("data/ingested/openalex-works.json") as { mode?: string; retrieved_at?: string; records?: Record<string, unknown>[] };
  return { mode: v?.mode ?? "none", retrieved_at: v?.retrieved_at ?? null, records: Array.isArray(v?.records) ? v.records : [] };
}
