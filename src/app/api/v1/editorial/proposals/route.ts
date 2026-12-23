/**
 * Role-protected editorial proposals. Proposals are queued for human review and are
 * NEVER auto-published: publishing happens by merging reviewed seed files (see CLAUDE.md).
 * Disabled entirely unless AEIA_EDITOR_TOKEN is configured. Every attempt is audited.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { fail, jsonBody, ok, rateLimit } from "@/lib/api";
import { ROOT } from "@/lib/data/load";
import { EntityIdStr, SourceIdStr } from "@/lib/schema";

const Proposal = z.object({
  kind: z.enum(["new_entity", "edit_entity", "new_assertion", "merge_suggestion", "source_link", "conflict_report"]),
  target_id: EntityIdStr.optional(),
  summary: z.string().min(10).max(2000),
  patch: z.record(z.string(), z.unknown()).optional(),
  source_ids: z.array(SourceIdStr).max(20).default([]),
  drafted_by_llm: z.boolean().default(false),
});

const dir = () => path.join(ROOT, "data/editorial");

function authorize(req: NextRequest): { role: "editor" } | null {
  const token = process.env.AEIA_EDITOR_TOKEN;
  if (!token || token.length < 16) return null; // disabled
  const h = req.headers.get("authorization") ?? "";
  const given = h.startsWith("Bearer ") ? h.slice(7) : "";
  const a = Buffer.from(given), b = Buffer.from(token);
  return a.length === b.length && crypto.timingSafeEqual(a, b) ? { role: "editor" } : null;
}

function audit(event: Record<string, unknown>) {
  fs.mkdirSync(dir(), { recursive: true });
  fs.appendFileSync(path.join(dir(), "audit.log.jsonl"), JSON.stringify({ at: new Date().toISOString(), ...event }) + "\n");
}

export async function GET(req: NextRequest) {
  const limited = rateLimit(req, "editorial-read", 60);
  if (limited) return limited; // before the audit write, so refused callers cannot grow the log without bound
  const who = authorize(req);
  audit({ action: "list_proposals", allowed: !!who });
  if (!who) return fail(403, "forbidden", "Editorial role required.");
  const f = path.join(dir(), "proposals.jsonl");
  const items = fs.existsSync(f) ? fs.readFileSync(f, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
  return ok({ proposals: items }, { cache: "none" });
}

export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "editorial", 20);
  if (limited) return limited;
  const who = authorize(req);
  if (!who) { audit({ action: "create_proposal", allowed: false }); return fail(403, "forbidden", "Editorial role required."); }
  const body = await jsonBody(req, 32_768);
  if (!body.ok) return body.res;
  const p = Proposal.safeParse(body.value);
  if (!p.success) return fail(422, "invalid_proposal", "Proposal failed validation", p.error.issues);
  if (p.data.drafted_by_llm && p.data.source_ids.length === 0)
    return fail(422, "evidence_required", "LLM-drafted proposals must cite at least one registered source.");
  const rec = { id: `prop-${crypto.randomUUID()}`, status: "pending_review", created_at: new Date().toISOString(), ...p.data };
  fs.mkdirSync(dir(), { recursive: true });
  fs.appendFileSync(path.join(dir(), "proposals.jsonl"), JSON.stringify(rec) + "\n");
  audit({ action: "create_proposal", allowed: true, id: rec.id });
  return ok({ proposal: rec }, { status: 201, cache: "none" });
}
