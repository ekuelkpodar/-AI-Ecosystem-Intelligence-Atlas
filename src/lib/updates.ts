import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./data/load";
import { CONNECTORS } from "./connectors";
import { stagedPath } from "./connectors/run";
import { IngestionRun, StagedFile, type ConnectorMeta } from "./connectors/types";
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

/** Staged, unreviewed records from every connector that serves a module. */
export function stagedForModule(moduleId: string): StagedFile[] {
  return Object.values(CONNECTORS)
    .filter((c) => c.meta.modules.includes(moduleId))
    .flatMap((c) => { const f = StagedFile.safeParse(readJson(stagedPath(c.meta.id))); return f.success ? [f.data] : []; });
}

export interface ConnectorStatus { meta: ConnectorMeta; last_success: string | null; last_run: IngestionRun | null; note: string }

/** A connector counts as working only once a live run has succeeded; the evidence is the run log. */
export function connectorStatuses(): ConnectorStatus[] {
  const parsed = z.array(IngestionRun).safeParse(readJson("data/ingested/runs.json"));
  const live = (parsed.success ? parsed.data : []).filter((r) => r.mode === "live");
  return Object.values(CONNECTORS).map((c) => {
    const mine = live.filter((r) => r.connector === c.meta.id);
    const last_run = mine.at(-1) ?? null;
    const last_success = mine.filter((r) => r.status === "success").at(-1)?.finished_at ?? null;
    const note = last_success
      ? last_run?.status === "failed" ? "Has worked, but the latest live run failed" : "Working: latest live run succeeded"
      : last_run ? "Not working yet: no live run has succeeded" : "Implemented but never run";
    return { meta: c.meta, last_success, last_run, note };
  });
}
