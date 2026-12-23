"use client";
/**
 * Keeps a linked browser and an account in step. Does nothing until the visitor chooses to link this browser,
 * so guests never send anything. Edits save shortly after they are made; if another device saved first, the
 * server merges both and this browser takes the result.
 */
import { mergeProgress, type ProgressState } from "@/lib/progress";

const LINK_KEY = "aeia:v1:account";
const SAVE_DELAY_MS = 800;
export interface Link { account_id: string; revision: number; dirty: boolean }
interface Saved { account_id: string; progress: ProgressState; revision: number }
export type SyncStatus = "off" | "saving" | "saved" | "signed_out" | "error";
type Result = { ok: true; saved: Saved } | { ok: false; code: string; message: string };

export function readLink(): Link | null {
  try { const l = JSON.parse(localStorage.getItem(LINK_KEY) ?? "null"); return l && typeof l.account_id === "string" && typeof l.revision === "number" ? l : null; } catch { return null; }
}
export function writeLink(l: Link | null) {
  try { if (l) localStorage.setItem(LINK_KEY, JSON.stringify(l)); else localStorage.removeItem(LINK_KEY); } catch { /* storage disabled */ }
}

async function call(method: "GET" | "PUT", body?: unknown): Promise<Result> {
  try {
    const res = await fetch("/api/v1/me/progress", { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined, cache: "no-store" });
    const json = await res.json();
    return res.ok ? { ok: true, saved: json } : { ok: false, code: json.error.code, message: json.error.message };
  } catch { return { ok: false, code: "network", message: "Could not reach the server." }; }
}
export const fetchSaved = () => call("GET");

export class AccountSync {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private busy = false;
  constructor(private getState: () => ProgressState, private setState: (s: ProgressState) => void, private onStatus: (s: SyncStatus) => void) {}

  /** The visitor pressed “merge”: combine both copies and link this browser. */
  async link(accountId: string): Promise<string | null> {
    const r = await this.push(accountId, "merge");
    return r.ok ? null : r.message;
  }

  /** On page load: pick up what other devices saved. */
  async start() {
    const link = readLink();
    if (!link) return;
    if (link.dirty) return this.save();
    const r = await fetchSaved();
    if (!r.ok) return this.failed(r.code);
    if (r.saved.account_id !== link.account_id) return this.stop();
    const now = readLink();
    if (!now || now.dirty) return; // edited or unlinked meanwhile; the pending save handles it
    if (r.saved.revision !== link.revision) { this.setState(r.saved.progress); writeLink({ ...link, revision: r.saved.revision }); }
    this.onStatus("saved");
  }

  /** Called after every local edit. */
  changed() {
    const link = readLink();
    if (!link) return;
    writeLink({ ...link, dirty: true });
    this.onStatus("saving"); // from the edit on, not from the request: until then it is not saved
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.save(), SAVE_DELAY_MS);
  }

  /** Forget the link. The data in this browser stays. */
  stop() { clearTimeout(this.timer); writeLink(null); this.onStatus("off"); }

  private async save() {
    const link = readLink();
    if (!link?.dirty || this.busy) return;
    const r = await this.push(link.account_id, link.revision);
    if (!r.ok && r.code === "revision_conflict") await this.push(link.account_id, "merge");
  }

  private async push(accountId: string, base: number | "merge"): Promise<Result> {
    this.busy = true;
    this.onStatus("saving");
    const sent = this.getState();
    const r = await call("PUT", { account_id: accountId, progress: sent, ...(base === "merge" ? { mode: "merge" } : { mode: "replace", base_revision: base }) });
    this.busy = false;
    if (!r.ok) { if (r.code !== "revision_conflict") this.failed(r.code); return r; }
    const edited = this.getState() !== sent;
    if (base === "merge") this.setState(edited ? mergeProgress(r.saved.progress, this.getState()) : r.saved.progress);
    writeLink({ account_id: accountId, revision: r.saved.revision, dirty: edited });
    if (edited) this.changed(); else this.onStatus("saved");
    return r;
  }

  private failed(code: string) {
    // Unsaved edits stay marked and are sent after the next sign-in. A different account must be linked explicitly.
    if (code === "account_changed" || code === "auth_not_enabled") this.stop();
    else this.onStatus(code === "sign_in_required" ? "signed_out" : "error");
  }
}
