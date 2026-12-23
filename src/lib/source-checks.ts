/**
 * Link-check results for registered sources. Reachability only says that a link resolves:
 * it is never evidence that the page supports a claim.
 */
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { ROOT } from "./data/load";

/** blocked = the site refused an automated client, so the page may well be fine in a browser. */
export const LinkOutcome = z.enum(["reachable", "blocked", "dead", "inconclusive"]);
export type LinkOutcome = z.infer<typeof LinkOutcome>;

export const LinkCheck = z.object({
  outcome: LinkOutcome,
  status: z.number().int().nullable(),
  uri: z.string(), // the address checked; a result is ignored once the source's address changes
  checked_at: z.string(),
  final_uri: z.string().optional(), // only when a redirect led elsewhere
  error: z.string().optional(),
});
export type LinkCheck = z.infer<typeof LinkCheck>;
export const LinkCheckFile = z.record(z.string(), LinkCheck);

export function classifyStatus(status: number): LinkOutcome {
  if (status >= 200 && status < 300) return "reachable";
  if ([401, 403, 405, 406, 418, 429, 451, 999].includes(status)) return "blocked";
  if (status === 404 || status === 410) return "dead";
  return "inconclusive"; // 5xx and anything unusual: try again before acting
}

/** Only a name that does not exist is dead; timeouts and TLS or connection errors may be temporary. */
export function classifyError(code: string | undefined): LinkOutcome {
  return code === "ENOTFOUND" ? "dead" : "inconclusive";
}

export const OUTCOME_LABEL: Record<LinkOutcome, string> = {
  reachable: "Reachable",
  blocked: "Blocked automated check",
  dead: "Broken link",
  inconclusive: "Inconclusive",
};

export function linkChecks(): Record<string, LinkCheck> {
  const f = path.join(ROOT, "data/ingested/source-checks.json");
  if (!fs.existsSync(f)) return {};
  try { const p = LinkCheckFile.safeParse(JSON.parse(fs.readFileSync(f, "utf8"))); return p.success ? p.data : {}; } catch { return {}; }
}

export function summarize(checks: Record<string, LinkCheck>) {
  const n: Record<LinkOutcome, number> = { reachable: 0, blocked: 0, dead: 0, inconclusive: 0 };
  for (const c of Object.values(checks)) n[c.outcome]++;
  return n;
}
