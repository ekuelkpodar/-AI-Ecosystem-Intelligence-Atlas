import { describe, expect, it } from "vitest";
import { classifyError, classifyStatus, LinkCheckFile, linkChecks, summarize } from "@/lib/source-checks";
import { currentLinkChecks, updatesFeed } from "@/lib/updates";
import { repo } from "@/lib/data/repository";

describe("link outcomes", () => {
  it("keeps refusals apart from dead links", () => {
    for (const s of [401, 403, 429, 451]) expect(classifyStatus(s)).toBe("blocked");
    for (const s of [404, 410]) expect(classifyStatus(s)).toBe("dead");
    for (const s of [500, 503, 302]) expect(classifyStatus(s)).toBe("inconclusive");
    expect(classifyStatus(200)).toBe("reachable");
  });
  it("treats only a non-existent host as dead", () => {
    expect(classifyError("ENOTFOUND")).toBe("dead");
    for (const c of ["ETIMEDOUT", "ECONNRESET", "CERT_HAS_EXPIRED", undefined]) expect(classifyError(c)).toBe("inconclusive");
  });
});

describe("recorded results", () => {
  it("are valid and cover registered sources", async () => {
    const checks = LinkCheckFile.parse(linkChecks());
    const ids = new Set((await repo()).sources().map((s) => s.id));
    expect(Object.keys(checks).length).toBeGreaterThan(100);
    for (const id of Object.keys(checks)) expect(ids, id).toContain(id);
  });
  it("appear in the update log, with one line per broken link", async () => {
    const n = summarize(Object.fromEntries((await currentLinkChecks()).current));
    const lines = (await updatesFeed()).filter((u) => u.kind === "link_check");
    expect(lines).toHaveLength(1 + n.dead + n.inconclusive);
    expect(lines.some((l) => l.detail.includes("not evidence"))).toBe(true);
  });
});
