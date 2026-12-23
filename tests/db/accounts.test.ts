import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Pool } from "pg";
import { NextRequest } from "next/server";
import { GET as authGet, POST as authPost } from "@/app/api/auth/[...all]/route";
import { DELETE as deleteMe, GET as getMe } from "@/app/api/v1/me/route";
import { GET as exportMe } from "@/app/api/v1/me/export/route";
import { GET as getProgress, PUT as putProgress } from "@/app/api/v1/me/progress/route";
import { loadRawDataset } from "@/lib/data/load";
import { importDataset } from "@/lib/db/dataset";
import { EMPTY_PROGRESS, type ProgressState } from "@/lib/progress";
import { freshDatabase } from "../setup/fresh-db";
import { createSession } from "../setup/session";

const SECRET = "unit-test-secret-that-is-long-enough-0123";
const ORIGIN = "http://localhost:3000";
let db: Pool, n = 0;
beforeAll(async () => {
  db = await freshDatabase();
  await importDataset(db, loadRawDataset());
  vi.stubEnv("DATABASE_URL", process.env.TEST_DATABASE_URL!); vi.stubEnv("BETTER_AUTH_SECRET", SECRET); vi.stubEnv("BETTER_AUTH_URL", ORIGIN);
  vi.stubEnv("GITHUB_CLIENT_ID", "test-client"); vi.stubEnv("GITHUB_CLIENT_SECRET", "test-client-secret");
});
afterAll(async () => { vi.unstubAllEnvs(); await db.end(); });
afterEach(() => { vi.unstubAllGlobals(); });

const req = (path: string, o: { method?: string; cookie?: string; body?: unknown; headers?: Record<string, string> } = {}) => new NextRequest(new URL(path, ORIGIN), {
  method: o.method ?? "GET", body: o.body === undefined ? undefined : JSON.stringify(o.body),
  headers: { host: "localhost:3000", origin: ORIGIN, "content-type": "application/json", "x-forwarded-for": `198.51.100.${n++ % 250}`, "user-agent": "secret-browser/1.0", ...(o.cookie ? { cookie: o.cookie } : {}), ...o.headers },
} as never);
const withNote = (text: string): ProgressState => ({ ...EMPTY_PROGRESS, notes: { "/a": text } });

describe("progress authorization", () => {
  let alice: { id: string; cookie: string }, bob: { id: string; cookie: string };
  const user = async (name: string) => { const s = await createSession(db, SECRET, name); return { id: s.id, cookie: `${s.cookie.name}=${s.cookie.value}` }; };
  const put = (cookie: string | undefined, body: unknown, headers = {}) => putProgress(req("/api/v1/me/progress", { method: "PUT", cookie, body, headers }));
  const read = async (cookie: string) => (await getProgress(req("/api/v1/me/progress", { cookie }))).json();
  beforeEach(async () => { alice = await user("alice"); bob = await user("bob"); });

  it("refuses requests with no session, a forged session or an expired one", async () => {
    const forged = alice.cookie.slice(0, alice.cookie.indexOf(".")) + ".Zm9yZ2Vk";
    for (const c of [undefined, forged, "better-auth.session_token=x"]) {
      expect((await getProgress(req("/p", { cookie: c }))).status).toBe(401);
      expect((await put(c, { mode: "merge", account_id: alice.id, progress: EMPTY_PROGRESS })).status).toBe(401);
      expect((await exportMe(req("/e", { cookie: c }))).status).toBe(401);
      expect((await deleteMe(req("/m", { method: "DELETE", cookie: c, body: { confirm: "delete my account" } }))).status).toBe(401);
    }
    await db.query(`UPDATE auth_sessions SET "expiresAt" = now() - interval '1 minute' WHERE "userId" = $1`, [alice.id]);
    expect((await getProgress(req("/p", { cookie: alice.cookie }))).status).toBe(401);
  });
  it("never lets one user read or change another's progress", async () => {
    expect((await put(alice.cookie, { mode: "merge", account_id: alice.id, progress: withNote("alice only") })).status).toBe(200);
    expect(JSON.stringify(await read(bob.cookie))).not.toContain("alice only");
    // Bob names Alice's account in every place a request can.
    for (const mode of [{ mode: "merge" }, { mode: "replace", base_revision: 1 }]) {
      const res = await putProgress(req(`/api/v1/me/progress?user_id=${alice.id}&account_id=${alice.id}`, { method: "PUT", cookie: bob.cookie, body: { ...mode, account_id: alice.id, user_id: alice.id, progress: withNote("bob was here") } }));
      expect(res.status).toBe(409);
    }
    expect((await read(alice.cookie)).progress.notes["/a"]).toBe("alice only");
    expect(JSON.stringify(await (await exportMe(req(`/e?user_id=${alice.id}`, { cookie: bob.cookie }))).json())).not.toContain("alice");
    await deleteMe(req(`/m?id=${alice.id}`, { method: "DELETE", cookie: bob.cookie, body: { confirm: "delete my account", id: alice.id } }));
    expect((await read(alice.cookie)).progress.notes["/a"]).toBe("alice only");
  });
  it("refuses cross-site writes", async () => {
    expect((await put(alice.cookie, { mode: "merge", account_id: alice.id, progress: EMPTY_PROGRESS }, { origin: "https://evil.example" })).status).toBe(403);
    expect((await deleteMe(req("/m", { method: "DELETE", cookie: alice.cookie, body: { confirm: "delete my account" }, headers: { origin: "https://evil.example" } }))).status).toBe(403);
  });
  it("merges without loss, and refuses a replace based on an old revision", async () => {
    await put(alice.cookie, { mode: "merge", account_id: alice.id, progress: withNote("phone") });
    const merged = await (await put(alice.cookie, { mode: "merge", account_id: alice.id, progress: { ...withNote("laptop"), quiz: { "q:1": true } } })).json();
    expect(merged.revision).toBe(2);
    expect(merged.progress.notes["/a"]).toMatch(/phone[\s\S]*laptop/);
    expect((await put(alice.cookie, { mode: "replace", account_id: alice.id, base_revision: 1, progress: EMPTY_PROGRESS })).status).toBe(409);
    expect((await read(alice.cookie)).progress).toEqual(merged.progress);
    expect((await put(alice.cookie, { mode: "replace", account_id: alice.id, base_revision: 2, progress: EMPTY_PROGRESS })).status).toBe(200);
    expect((await read(alice.cookie)).progress).toEqual(EMPTY_PROGRESS);
  });
  it("keeps every change when ten devices merge at the same time", async () => {
    const res = await Promise.all(Array.from({ length: 10 }, (_, i) => put(alice.cookie, { mode: "merge", account_id: alice.id, progress: { ...EMPTY_PROGRESS, quiz: { [`q:${i}`]: true } } })));
    expect(res.every((r) => r.status === 200)).toBe(true);
    const saved = await read(alice.cookie);
    expect(Object.keys(saved.progress.quiz)).toHaveLength(10);
    expect(saved.revision).toBe(10);
  });
  it("rejects malformed progress", async () => {
    expect((await put(alice.cookie, { mode: "merge", account_id: alice.id, progress: { version: 1 } })).status).toBe(422);
    expect((await put(alice.cookie, { mode: "replace", account_id: alice.id, progress: EMPTY_PROGRESS })).status).toBe(422);
  });
  it("exports everything except session secrets, and deletion removes every trace", async () => {
    await put(alice.cookie, { mode: "merge", account_id: alice.id, progress: withNote("mine") });
    const text = await (await exportMe(req("/e", { cookie: alice.cookie }))).text();
    expect(JSON.parse(text)).toMatchObject({ user: { id: alice.id, name: "alice" }, sign_in: [{ provider: "github" }], saved: { progress: { notes: { "/a": "mine" } } } });
    expect(text).not.toContain((await db.query('SELECT "token" FROM auth_sessions WHERE "userId" = $1', [alice.id])).rows[0].token);
    expect((await deleteMe(req("/m", { method: "DELETE", cookie: alice.cookie, body: {} }))).status).toBe(422);
    expect((await deleteMe(req("/m", { method: "DELETE", cookie: alice.cookie, body: { confirm: "delete my account" } }))).status).toBe(200);
    for (const [t, c] of [["auth_users", '"id"'], ["auth_sessions", '"userId"'], ["auth_accounts", '"userId"'], ["user_progress", "user_id"]]) expect((await db.query(`SELECT 1 FROM ${t} WHERE ${c} = $1`, [alice.id])).rowCount).toBe(0);
    expect((await getMe(req("/m", { cookie: alice.cookie }))).status).toBe(401);
  });
});

describe("GitHub sign-in, with GitHub's endpoints stubbed", () => {
  const cookies = (res: Response) => res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  function stubGitHub() {
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input instanceof Request ? input.url : input);
      if (url.startsWith("https://github.com/login/oauth/access_token")) return Response.json({ access_token: "gho_secret_token", token_type: "bearer", scope: "" });
      if (url === "https://api.github.com/user") return Response.json({ id: 4242, login: "octo-test", name: "Real Name", email: "public@example.org", avatar_url: "https://example.org/a.png" });
      if (url === "https://api.github.com/user/emails") return Response.json({ message: "Not Found" }, { status: 404 });
      throw new Error(`unexpected request to ${url}`);
    }));
  }
  const begin = () => authPost(req("/api/auth/sign-in/social", { method: "POST", body: { provider: "github", callbackURL: "/workspace", errorCallbackURL: "/workspace?signin_failed=1", disableRedirect: true } }));

  it("asks for no scopes, stores only id and username, and signs the user in", async () => {
    stubGitHub();
    const start = await begin();
    const url = new URL((await start.json()).url);
    expect(url.origin + url.pathname).toBe("https://github.com/login/oauth/authorize");
    expect(url.searchParams.get("scope") ?? "").toBe("");
    expect(url.searchParams.get("redirect_uri")).toBe(`${ORIGIN}/api/auth/callback/github`);
    const done = await authGet(req(`/api/auth/callback/github?code=abc&state=${url.searchParams.get("state")}`, { cookie: cookies(start) }));
    expect(done.headers.get("location")).toMatch(/\/workspace$/);
    expect(done.headers.getSetCookie().find((c) => c.includes("session_token"))).toMatch(/HttpOnly/i);
    expect(await (await getMe(req("/api/v1/me", { cookie: cookies(done) }))).json()).toMatchObject({ user: { name: "octo-test" } });

    const dump = JSON.stringify(await Promise.all(["auth_users", "auth_sessions", "auth_accounts", "auth_verifications"].map(async (t) => (await db.query(`SELECT * FROM ${t}`)).rows)));
    for (const s of ["gho_secret_token", "public@example.org", "Real Name", "example.org/a.png", "secret-browser", "198.51.100"]) expect(dump).not.toContain(s);

    // Signing in again reuses the account.
    const again = await begin(); const st = new URL((await again.json()).url).searchParams.get("state");
    await authGet(req(`/api/auth/callback/github?code=abc&state=${st}`, { cookie: cookies(again) }));
    expect((await db.query("SELECT 1 FROM auth_users WHERE name = 'octo-test'")).rowCount).toBe(1);
    expect(JSON.stringify((await db.query("SELECT * FROM auth_accounts")).rows)).not.toContain("gho_secret_token");

    const out = await authPost(req("/api/auth/sign-out", { method: "POST", cookie: cookies(done), body: {} }));
    expect(out.status).toBe(200);
    expect((await getMe(req("/api/v1/me", { cookie: cookies(done) }))).status).toBe(401);
  });
  it("refuses a callback whose state it did not issue to this browser", async () => {
    stubGitHub();
    const before = (await db.query("SELECT count(*) FROM auth_sessions")).rows[0].count;
    const start = await begin(); const state = new URL((await start.json()).url).searchParams.get("state");
    for (const p of ["code=abc&state=forged", `code=abc&state=${state}`]) { const res = await authGet(req(`/api/auth/callback/github?${p}`)); expect(res.headers.getSetCookie().some((c) => /session_token=[^;]/.test(c))).toBe(false); }
    expect((await db.query("SELECT count(*) FROM auth_sessions")).rows[0].count).toBe(before);
  });
  it("refuses redirects to other sites and exposes no other endpoints", async () => {
    expect((await authPost(req("/api/auth/sign-in/social", { method: "POST", body: { provider: "github", callbackURL: "https://evil.example" } }))).status).toBe(403);
    for (const p of ["sign-up/email", "update-user", "delete-user"]) expect((await authPost(req(`/api/auth/${p}`, { method: "POST", body: {} }))).status).toBe(404);
    expect((await authGet(req("/api/auth/list-sessions"))).status).toBe(404);
  });
});
