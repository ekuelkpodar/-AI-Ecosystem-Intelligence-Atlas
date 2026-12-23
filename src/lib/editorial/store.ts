/**
 * Persistence for the editorial queue. The file store suits one server with a writable disk;
 * a Postgres store implements the same interface when DATABASE_URL is set.
 */
import fs from "node:fs";
import path from "node:path";
import type { Pool } from "pg";
import { ROOT } from "../data/load";
import { databaseEnabled, pool } from "../db/pool";
import type { Decision, Proposal } from "./types";

export interface AuditEvent { action: string; allowed: boolean; reviewer?: string; proposal_id?: string; detail?: string }

export interface EditorialStore {
  list(): Promise<Proposal[]>; // newest first
  get(id: string): Promise<Proposal | null>;
  add(p: Proposal): Promise<void>;
  /** Records a decision and its audit entry together. Returns false if the proposal was already decided. */
  decide(id: string, d: Decision): Promise<boolean>;
  audit(e: AuditEvent): Promise<void>;
}

type StoredProposal = Omit<Proposal, "status" | "decision">;

export class FileEditorialStore implements EditorialStore {
  constructor(private dir: string) {}
  private file(name: string) { return path.join(this.dir, name); }
  private append(name: string, value: unknown) {
    fs.mkdirSync(this.dir, { recursive: true });
    fs.appendFileSync(this.file(name), JSON.stringify(value) + "\n");
  }
  private lines<T>(name: string): T[] {
    const f = this.file(name);
    return fs.existsSync(f) ? fs.readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as T) : [];
  }
  private all(): Proposal[] {
    const decisions = new Map(this.lines<Decision & { proposal_id: string }>("decisions.jsonl").map(({ proposal_id, ...d }) => [proposal_id, d]));
    return this.lines<StoredProposal>("proposals.jsonl").reverse().map((p) => {
      const decision = decisions.get(p.id) ?? null;
      return { ...p, new_sources: p.new_sources ?? [], decision, status: decision?.decision ?? "pending_review" };
    });
  }
  async list() { return this.all(); }
  async get(id: string) { return this.all().find((p) => p.id === id) ?? null; }
  async add({ status: _s, decision: _d, ...p }: Proposal) { void _s; void _d; this.append("proposals.jsonl", p); }
  async decide(id: string, d: Decision) {
    // Synchronous from check to append, so two requests to this process cannot both decide.
    const p = this.all().find((x) => x.id === id);
    if (!p || p.decision) return false;
    this.append("audit.log.jsonl", { at: d.decided_at, action: `proposal_${d.decision}`, allowed: true, reviewer: d.reviewer, proposal_id: id, detail: d.reason });
    this.append("decisions.jsonl", { proposal_id: id, ...d });
    return true;
  }
  async audit(e: AuditEvent) { this.append("audit.log.jsonl", { at: new Date().toISOString(), ...e }); }
}

type Row = { doc: StoredProposal; decision: Decision["decision"] | null; reviewer: string; reason: string; decided_at: Date; patch: string | null };
const toProposal = (r: Row): Proposal => ({
  ...r.doc, status: r.decision ?? "pending_review",
  decision: r.decision && { decision: r.decision, reviewer: r.reviewer, reason: r.reason, decided_at: r.decided_at.toISOString(), patch: r.patch },
});
const SELECT = "SELECT p.doc, d.decision, d.reviewer, d.reason, d.decided_at, d.patch FROM editorial_proposals p LEFT JOIN editorial_decisions d ON d.proposal_id = p.id";
const AUDIT = "INSERT INTO editorial_audit (action, allowed, reviewer, proposal_id, detail) VALUES ($1, $2, $3, $4, $5)";

export class PostgresEditorialStore implements EditorialStore {
  constructor(private db: Pool) {}
  async list() { return (await this.db.query<Row>(`${SELECT} ORDER BY p.created_at DESC, p.id`)).rows.map(toProposal); }
  async get(id: string) { const r = (await this.db.query<Row>(`${SELECT} WHERE p.id = $1`, [id])).rows[0]; return r ? toProposal(r) : null; }
  async add({ status: _s, decision: _d, ...p }: Proposal) {
    void _s; void _d;
    await this.db.query("INSERT INTO editorial_proposals (id, created_at, doc) VALUES ($1, $2, $3)", [p.id, p.created_at, JSON.stringify(p)]);
  }
  async decide(id: string, d: Decision) {
    const c = await this.db.connect();
    try {
      await c.query("BEGIN");
      // The primary key on proposal_id makes the first decision win, across any number of servers.
      const r = await c.query(
        `INSERT INTO editorial_decisions (proposal_id, decision, reviewer, reason, decided_at, patch)
         SELECT id, $2, $3, $4, $5, $6 FROM editorial_proposals WHERE id = $1 ON CONFLICT DO NOTHING`,
        [id, d.decision, d.reviewer, d.reason, d.decided_at, d.patch]);
      if (r.rowCount) await c.query(AUDIT, [`proposal_${d.decision}`, true, d.reviewer, id, d.reason]);
      await c.query("COMMIT");
      return r.rowCount === 1;
    } catch (e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); }
  }
  async audit(e: AuditEvent) { await this.db.query(AUDIT, [e.action, e.allowed, e.reviewer ?? null, e.proposal_id ?? null, e.detail ?? null]); }
}

export function editorialStore(): EditorialStore {
  if (databaseEnabled()) return new PostgresEditorialStore(pool());
  return new FileEditorialStore(process.env.AEIA_EDITORIAL_DIR ?? path.join(ROOT, "data/editorial"));
}

/** Audit a refusal. Storage trouble must not turn a refusal into a server error. */
export async function auditRefusal(e: Omit<AuditEvent, "allowed">) {
  try { await editorialStore().audit({ ...e, allowed: false }); } catch (err) { console.error("editorial audit write failed", (err as Error).message); }
}
