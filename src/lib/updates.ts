import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./data/load";
import { repo } from "./data/repository";
import { linkChecks, OUTCOME_LABEL, summarize } from "./source-checks";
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
export async function updatesFeed(): Promise<UpdateItem[]> {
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
  const { titles, current } = await currentLinkChecks();
  if (current.length) {
    const n = summarize(Object.fromEntries(current));
    items.push({
      date: current.map(([, c]) => c.checked_at).sort().at(-1)!, kind: "link_check",
      title: `Source link check: ${n.dead} broken, ${n.blocked} blocked, ${n.inconclusive} inconclusive`,
      detail: `${n.reachable} of ${current.length} source links resolved. Blocked sites refuse automated clients and may work in a browser. A working link is not evidence that a claim is true.`,
      status: n.dead ? "failed" : "live",
    });
    for (const [id, c] of current.filter(([, c]) => c.outcome === "dead" || c.outcome === "inconclusive"))
      items.push({ date: c.checked_at, kind: "link_check", title: `${OUTCOME_LABEL[c.outcome]}: ${titles.get(id)}`, detail: `${c.uri} returned ${c.status ?? c.error}. An editor needs to look at this source.`, status: "failed" });
  }
  return items.sort((a, b) => b.date.localeCompare(a.date));
}

/** Results that still apply: a check is dropped once its source is removed or its address changes. */
export async function currentLinkChecks() {
  const sources = new Map((await repo()).sources().map((s) => [s.id, s]));
  const current = Object.entries(linkChecks()).filter(([id, c]) => sources.get(id)?.uri === c.uri);
  return { titles: new Map([...sources].map(([id, s]) => [id, s.title])), current };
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
