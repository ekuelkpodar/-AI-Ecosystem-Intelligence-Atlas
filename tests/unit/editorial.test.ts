import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { DELETE as signOut, POST as signIn } from "@/app/api/v1/editorial/session/route";
import { GET as list, POST as propose } from "@/app/api/v1/editorial/proposals/route";
import { POST as decide } from "@/app/api/v1/editorial/proposals/[id]/decision/route";
import { GET as patchFile } from "@/app/api/v1/editorial/proposals/[id]/patch/route";
import { csrfToken, issueSession, readSession, SESSION_COOKIE } from "@/lib/editorial/auth";
import { planChange } from "@/lib/editorial/change";
import { ProposalInput } from "@/lib/editorial/types";

const TOKEN = "unit-test-editor-token";
let n = 0;
type Opts = { method?: string; body?: unknown; headers?: Record<string, string>; cookie?: string };
const req = (url: string, o: Opts = {}) => new NextRequest(new URL(url, "http://localhost"), {
  method: o.method ?? "GET", body: o.body === undefined ? undefined : JSON.stringify(o.body),
  headers: { host: "localhost", "x-forwarded-for": `198.51.100.${n++ % 250}`, ...(o.cookie ? { cookie: `${SESSION_COOKIE}=${o.cookie}` } : {}), ...o.headers },
} as never);
const at = (id: string) => ({ params: Promise.resolve({ id }) });
const bearer = { authorization: `Bearer ${TOKEN}` };
const audit = () => fs.readFileSync(path.join(process.env.AEIA_EDITORIAL_DIR!, "audit.log.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));

const EDIT = { kind: "edit_entity", target_id: "org:asml", summary: "Synthetic test edit of an existing record", patch: { why_it_matters: "Synthetic test text that is long enough to pass." } };
async function submit(body: unknown): Promise<string> {
  const res = await propose(req("/p", { method: "POST", headers: bearer, body }));
  expect(res.status).toBe(201);
  return (await res.json()).proposal.id;
}

beforeAll(() => { process.env.AEIA_EDITOR_TOKEN = TOKEN; });
afterAll(() => { delete process.env.AEIA_EDITOR_TOKEN; });

describe("editor session", () => {
  let cookie: string, csrf: string;
  beforeEach(() => { const s = issueSession("Test Reviewer"); cookie = s.value; csrf = csrfToken(s.session); });

  it("exchanges the token for an HttpOnly, SameSite=Strict cookie that does not contain it", async () => {
    const res = await signIn(req("/s", { method: "POST", body: { token: TOKEN, reviewer: "Test Reviewer" } }));
    expect(res.status).toBe(200);
    const set = res.headers.get("set-cookie")!;
    expect(set).toMatch(/HttpOnly/i); expect(set).toMatch(/SameSite=strict/i);
    expect(set).not.toContain(TOKEN);
    expect(Buffer.from(set.split("=")[1].split(".")[0], "base64url").toString()).not.toContain(TOKEN);
  });
  it("marks the cookie Secure everywhere except localhost", async () => {
    const r = new NextRequest("https://atlas.example/s", { method: "POST", body: JSON.stringify({ token: TOKEN, reviewer: "Test Reviewer" }) });
    expect((await signIn(r)).headers.get("set-cookie")).toMatch(/Secure/i);
  });
  it("refuses a wrong token and a cross-site sign-in, and audits the wrong token", async () => {
    expect((await signIn(req("/s", { method: "POST", body: { token: "wrong", reviewer: "Test Reviewer" } }))).status).toBe(403);
    expect(audit().at(-1)).toMatchObject({ action: "sign_in", allowed: false });
    expect((await signIn(req("/s", { method: "POST", headers: { origin: "https://evil.example" }, body: { token: TOKEN, reviewer: "Test Reviewer" } }))).status).toBe(403);
  });
  it("rejects tampered, expired and re-keyed sessions", () => {
    const [body, sig] = cookie.split(".");
    const forged = Buffer.from(JSON.stringify({ reviewer: "Mallory", exp: Date.now() + 1e9, nonce: "x" })).toString("base64url");
    expect(readSession(cookie)?.reviewer).toBe("Test Reviewer");
    expect(readSession(`${forged}.${sig}`)).toBeNull();
    expect(readSession(body)).toBeNull();
    expect(readSession(cookie, Date.now() + 9 * 3600_000)).toBeNull();
    vi.stubEnv("AEIA_EDITOR_TOKEN", "a-different-editor-token");
    expect(readSession(cookie)).toBeNull();
    vi.stubEnv("AEIA_EDITOR_TOKEN", "");
    expect(readSession(cookie)).toBeNull();
    vi.unstubAllEnvs();
  });
  it("needs the CSRF token and a same-site origin for every cookie-authenticated write", async () => {
    const id = await submit(EDIT);
    const d = (headers: Record<string, string>) => decide(req("/d", { method: "POST", cookie, headers, body: { decision: "rejected", reason: "Synthetic test" } }), at(id));
    expect((await d({})).status).toBe(403);
    expect((await d({ "x-csrf-token": "wrong" })).status).toBe(403);
    expect((await d({ "x-csrf-token": csrf, origin: "https://evil.example" })).status).toBe(403);
    expect((await d({ "x-csrf-token": csrf, "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect((await propose(req("/p", { method: "POST", cookie, body: EDIT }))).status).toBe(403);
    expect((await signOut(req("/s", { method: "DELETE", cookie }))).status).toBe(403);
    expect((await d({ "x-csrf-token": csrf, origin: "http://localhost" })).status).toBe(200);
  });
  it("does not let a bearer client decide, because no reviewer would be named", async () => {
    const id = await submit(EDIT);
    expect((await decide(req("/d", { method: "POST", headers: bearer, body: { decision: "approved", reason: "Synthetic test" } }), at(id))).status).toBe(403);
  });

  it("approval yields a patch that git applies cleanly, changes no seed file, and is audited", async () => {
    const before = execFileSync("git", ["status", "--porcelain", "data/seed"]).toString();
    const id = await submit(EDIT);
    const post = (decision: string) => decide(req("/d", { method: "POST", cookie, headers: { "x-csrf-token": csrf }, body: { decision, reason: "Synthetic test approval" } }), at(id));
    const res = await post("approved");
    expect(res.status).toBe(200);
    expect(execFileSync("git", ["status", "--porcelain", "data/seed"]).toString()).toBe(before);
    expect((await res.json()).proposal).toMatchObject({ status: "approved", decision: { reviewer: "Test Reviewer", reason: "Synthetic test approval" } });
    expect(audit().at(-1)).toMatchObject({ action: "proposal_approved", reviewer: "Test Reviewer", proposal_id: id, detail: "Synthetic test approval" });
    expect((await post("rejected")).status).toBe(409); // final

    expect((await patchFile(req("/x"), at(id))).status).toBe(403);
    const patch = await (await patchFile(req("/x", { cookie }), at(id))).text();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "aeia-apply-"));
    fs.cpSync("data/seed", path.join(dir, "data/seed"), { recursive: true });
    fs.writeFileSync(path.join(dir, "p.patch"), patch);
    execFileSync("git", ["init", "-q"], { cwd: dir });
    execFileSync("git", ["apply", "p.patch"], { cwd: dir });
    const asml = JSON.parse(fs.readFileSync(path.join(dir, "data/seed/catalog/organizations.json"), "utf8")).find((e: { id: string }) => e.id === "org:asml");
    expect(asml).toMatchObject({ review_status: "reviewed", why_it_matters: EDIT.patch.why_it_matters, last_reviewed: new Date().toISOString().slice(0, 10) });
    // only the changed fields differ: no reformatting noise
    expect(patch.split("\n").filter((l) => /^[+-][^+-]/.test(l)).length).toBeLessThanOrEqual(8);
  });

  it("creates new files for new records and sources, and the patch applies", async () => {
    const src = { id: "src:synthetic-test", title: "Synthetic", publisher: "Test", uri: "https://example.org/", content_type: "educational_resource", license: "n/a", access_method: "link_only" };
    const id = await submit({ kind: "new_assertion", summary: "Synthetic new assertion\ndiff --git a/x b/x", new_sources: [src], patch: { assertion_id: "a:synthetic-test", subject_id: "org:asml", predicate: "RELATED_CONCEPT", object_id: "mem:hbm", claim: "Synthetic claim used by a test.", assertion_class: "conceptual", evidence_status: "unverified" } });
    const res = await decide(req("/d", { method: "POST", cookie, headers: { "x-csrf-token": csrf }, body: { decision: "approved", reason: "Synthetic test" } }), at(id));
    const { patch } = (await res.json()).proposal.decision;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "aeia-apply-"));
    fs.writeFileSync(path.join(dir, "p.patch"), patch);
    execFileSync("git", ["init", "-q"], { cwd: dir });
    execFileSync("git", ["apply", "p.patch"], { cwd: dir });
    expect(JSON.parse(fs.readFileSync(path.join(dir, "data/seed/assertions/editorial.json"), "utf8"))[0]).toMatchObject({ assertion_id: "a:synthetic-test", review_status: "reviewed", source_ids: ["src:synthetic-test"] });
    expect(fs.existsSync(path.join(dir, "data/seed/sources/editorial.json"))).toBe(true);
  });

  it("blocks approval of a change that would break the dataset, and leaves it pending", async () => {
    const id = await submit({ ...EDIT, patch: { evidence_status: "single_source", source_ids: ["src:does-not-exist"] } });
    const res = await decide(req("/d", { method: "POST", cookie, headers: { "x-csrf-token": csrf }, body: { decision: "approved", reason: "Synthetic test" } }), at(id));
    expect(res.status).toBe(422);
    expect(JSON.stringify(await res.json())).toContain("dangling source");
    const { proposals } = await (await list(req("/p", { headers: bearer }))).json();
    expect(proposals.find((p: { id: string }) => p.id === id).status).toBe("pending_review");
  });
});

describe("planChange", () => {
  const plan = (p: unknown) => planChange(ProposalInput.parse(p));
  it("refuses workflow fields, unknown fields, unknown targets and duplicates", () => {
    expect(plan({ ...EDIT, patch: { review_status: "reviewed", id: "org:x" } }).errors).toHaveLength(2);
    expect(plan({ ...EDIT, patch: { surprise: 1 } }).errors[0]).toMatch(/Unknown field/);
    expect(plan({ ...EDIT, target_id: "org:nobody" }).errors[0]).toMatch(/not in the seed data/);
    expect(plan({ kind: "new_entity", summary: EDIT.summary, patch: { id: "org:asml" } }).errors[0]).toMatch(/already exists/);
  });
  it("adds a cited source to an assertion and marks it reviewed", () => {
    const c = plan({ kind: "source_link", target_id: "a:asml-manufactures-euv-scanner", summary: EDIT.summary, source_ids: ["src:usgs-mcs"] });
    expect(c.errors).toEqual([]);
    expect(c.fields.map((f) => f.field).sort()).toEqual(["review_status", "revision", "source_ids"]);
    expect(c.fields.find((f) => f.field === "review_status")).toMatchObject({ current: "editorial_draft", proposed: "reviewed" });
  });
  it("offers no patch for judgement-only kinds", () => {
    expect(plan({ kind: "conflict_report", target_id: "org:asml", summary: EDIT.summary })).toMatchObject({ patchable: false, files: [] });
  });
});
