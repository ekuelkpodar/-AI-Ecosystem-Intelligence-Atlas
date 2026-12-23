/**
 * Turns a proposal into a validated change to seed files. Nothing here writes to disk: approval yields a
 * unified diff that a person applies, reviews and merges like any other change.
 */
import fs from "node:fs";
import path from "node:path";
import { createTwoFilesPatch } from "diff";
import { loadRawDataset, ROOT, type Overrides } from "../data/load";
import { validateDataset } from "../data/validate";
import { Assertion, Entity } from "../schema";
import type { Proposal, ProposalInput } from "./types";

type Rec = Record<string, unknown>;
export interface FieldChange { field: string; current: string | null; proposed: string | null }
export interface Change {
  /** false: this kind records an editor's judgement and needs a manual edit, so there is no patch. */
  patchable: boolean;
  target: string | null;
  fields: FieldChange[];
  errors: string[];
  files: { path: string; before: string | null; after: string }[];
}

const CATALOG = { dir: "data/seed/catalog", id: "id", shape: Object.keys(Entity.shape), version: "version" };
const ASSERTIONS = { dir: "data/seed/assertions", id: "assertion_id", shape: Object.keys(Assertion.shape), version: "revision" };
/** Set by the workflow or fixed for the life of a record, never by a proposal. */
const RESERVED = ["id", "slug", "assertion_id", "review_status", "last_reviewed", "version", "revision"];

const text = (v: unknown) => (v === undefined ? null : typeof v === "string" ? v : JSON.stringify(v, null, 2));
const serialize = (rows: Rec[]) => JSON.stringify(rows, null, 2) + "\n";
const union = (a: unknown, b: string[]) => [...new Set([...((a as string[]) ?? []), ...b])];

function readRows(rel: string): { raw: string | null; rows: Rec[] } {
  const f = path.join(ROOT, rel);
  const raw = fs.existsSync(f) ? fs.readFileSync(f, "utf8") : null;
  return { raw, rows: raw ? (JSON.parse(raw) as Rec[]) : [] };
}
function locate(spec: typeof CATALOG, id: string) {
  for (const f of fs.readdirSync(path.join(ROOT, spec.dir)).filter((x) => x.endsWith(".json")).sort()) {
    const rel = `${spec.dir}/${f}`;
    const { raw, rows } = readRows(rel);
    const index = rows.findIndex((r) => r[spec.id] === id);
    if (index >= 0) return { rel, raw, rows, index };
  }
  return null;
}

/** Work out what approving would change, and check the whole dataset as it would then stand. */
export function planChange(p: ProposalInput, today = new Date().toISOString().slice(0, 10)): Change {
  const c: Change = { patchable: !["merge_suggestion", "conflict_report"].includes(p.kind), target: p.target_id ?? null, fields: [], errors: [], files: [] };
  if (!c.patchable) return c;
  const isNew = p.kind.startsWith("new_");
  const spec = p.kind.endsWith("assertion") || p.target_id?.startsWith("a:") ? ASSERTIONS : CATALOG;
  const patch: Rec = p.kind === "source_link" ? {} : { ...(p.patch ?? {}) };

  for (const k of Object.keys(patch)) {
    if (!spec.shape.includes(k)) c.errors.push(`Unknown field “${k}”.`);
    if (!isNew && RESERVED.includes(k)) c.errors.push(`Field “${k}” cannot be changed by a proposal.`);
  }
  const cited = [...p.source_ids, ...p.new_sources.map((s) => s.id)];
  if (p.kind === "source_link" && !cited.length) c.errors.push("A source_link proposal must name at least one source.");

  let current: Rec | null = null, rel: string, raw: string | null, rows: Rec[], index: number;
  if (isNew) {
    rel = `${spec.dir}/editorial.json`;
    ({ raw, rows } = readRows(rel));
    index = rows.length;
    c.target = String(patch[spec.id] ?? "");
    if (locate(spec, c.target)) c.errors.push(`${c.target} already exists.`);
  } else {
    const at = locate(spec, p.target_id!);
    if (!at) { c.errors.push(`${p.target_id} is not in the seed data.`); return c; }
    ({ rel, raw, rows, index } = at);
    current = rows[index];
  }
  const proposed: Rec = { ...(current ?? {}), ...patch, source_ids: union(patch.source_ids ?? current?.source_ids, cited), review_status: "reviewed" };
  if (spec === CATALOG) proposed.last_reviewed = today;
  proposed[spec.version] = isNew ? 1 : Number(current?.[spec.version] ?? 1) + 1;

  for (const k of new Set([...Object.keys(current ?? {}), ...Object.keys(proposed)])) {
    // A missing assertion review_status means the schema default.
    const before = text(current && k === "review_status" ? current[k] ?? "editorial_draft" : current?.[k]), after = text(proposed[k]);
    if (before !== after) c.fields.push({ field: k, current: before, proposed: after });
  }
  c.files.push({ path: rel, before: raw, after: serialize(rows.toSpliced(index, 1, proposed)) });
  if (p.new_sources.length) {
    const f = "data/seed/sources/editorial.json", s = readRows(f);
    c.files.push({ path: f, before: s.raw, after: serialize([...s.rows, ...p.new_sources]) });
    for (const x of p.new_sources) c.fields.push({ field: `new source ${x.id}`, current: null, proposed: text(x) });
  }
  if (!c.errors.length) {
    const overrides: Overrides = Object.fromEntries(c.files.map((f) => [f.path, f.after]));
    c.errors.push(...validateDataset(loadRawDataset(overrides)).errors.slice(0, 20));
  }
  return c;
}

/** One line, so text from a proposal or reviewer cannot be mistaken for part of the diff. */
const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();

export function renderPatch(p: Proposal, c: Change, by: { reviewer: string; reason: string; decided_at: string }): string {
  const head = [
    `# AEIA editorial patch for ${p.id}`,
    `# Change: ${p.kind} ${c.target}`,
    `# Summary: ${oneLine(p.summary)}`,
    `# Drafted by an AI model: ${p.drafted_by_llm ? "yes" : "no"}`,
    `# Reviewed by: ${oneLine(by.reviewer)} on ${by.decided_at.slice(0, 10)}`,
    `# Reason: ${oneLine(by.reason)}`,
    `# Apply with: git apply <this file> && npm run validate`,
  ].join("\n");
  const diffs = c.files.map((f) => createTwoFilesPatch(f.before === null ? "/dev/null" : `a/${f.path}`, `b/${f.path}`, f.before ?? "", f.after, undefined, undefined, { context: 3 }).replace(/^=+\n/, ""));
  return `${head}\n\n${diffs.join("")}`;
}
