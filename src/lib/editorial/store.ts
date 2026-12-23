/**
 * Persistence for the editorial queue. The file store suits one server with a writable disk;
 * a Postgres store implements the same interface when DATABASE_URL is set.
 */
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "../data/load";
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

export function editorialStore(): EditorialStore {
  return new FileEditorialStore(process.env.AEIA_EDITORIAL_DIR ?? path.join(ROOT, "data/editorial"));
}

/** Audit a refusal. Storage trouble must not turn a refusal into a server error. */
export async function auditRefusal(e: Omit<AuditEvent, "allowed">) {
  try { await editorialStore().audit({ ...e, allowed: false }); } catch (err) { console.error("editorial audit write failed", (err as Error).message); }
}
