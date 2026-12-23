/** Behaviour both editorial stores must share. */
import { describe, expect, it } from "vitest";
import type { EditorialStore } from "@/lib/editorial/store";
import type { Decision, Proposal } from "@/lib/editorial/types";

let n = 0;
export const syntheticProposal = (over: Partial<Proposal> = {}): Proposal => ({
  id: `prop-00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`, created_at: new Date(Date.UTC(2030, 0, 1) + n * 1000).toISOString(),
  kind: "edit_entity", target_id: "org:asml", summary: "Synthetic test proposal", patch: { z: 1, a: "é'\"; --" }, source_ids: [], new_sources: [], drafted_by_llm: false,
  status: "pending_review", decision: null, ...over,
});
const decision = (over: Partial<Decision> = {}): Decision => ({ decision: "approved", reviewer: "Test O'Reviewer", reason: "Synthetic test", decided_at: "2030-01-02T03:04:05.678Z", patch: "+line\n", ...over });

export function editorialStoreContract(name: string, make: () => EditorialStore) {
  describe(`EditorialStore contract: ${name}`, () => {
    it("stores proposals unchanged and lists the newest first", async () => {
      const s = make(), a = syntheticProposal(), b = syntheticProposal();
      await s.add(a); await s.add(b);
      expect(await s.get(a.id)).toEqual(a);
      expect((await s.list()).slice(0, 2).map((p) => p.id)).toEqual([b.id, a.id]);
      expect(await s.get("prop-missing")).toBeNull();
    });
    it("keeps the first decision only, even when several arrive together", async () => {
      const s = make(), p = syntheticProposal();
      await s.add(p);
      const won = await Promise.all([s.decide(p.id, decision()), s.decide(p.id, decision({ decision: "rejected", patch: null })), s.decide(p.id, decision())]);
      expect(won.filter(Boolean)).toHaveLength(1);
      const stored = await s.get(p.id);
      expect(stored!.status).toBe(stored!.decision!.decision);
      expect(await s.decide(p.id, decision({ reviewer: "Someone Else" }))).toBe(false);
      expect(await s.get(p.id)).toEqual(stored);
    });
    it("round-trips every decision field and refuses unknown proposals", async () => {
      const s = make(), p = syntheticProposal(), d = decision();
      await s.add(p);
      expect(await s.decide(p.id, d)).toBe(true);
      expect((await s.get(p.id))!.decision).toEqual(d);
      expect(await s.decide("prop-missing", d)).toBe(false);
    });
  });
}
