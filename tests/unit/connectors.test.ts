import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CONNECTORS } from "@/lib/connectors";
import { runConnector } from "@/lib/connectors/run";
import { fetchWithRetry, FixtureFile, retryAfterMs, StagedFile } from "@/lib/connectors/types";
import { connectorStatuses, stagedForModule } from "@/lib/updates";
import { repo } from "@/lib/data/repository";
import { loadRawDataset } from "@/lib/data/load";

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "aeia-"));
const readJson = (f: string) => JSON.parse(fs.readFileSync(f, "utf8"));
const CAPTURED = Object.keys(CONNECTORS).filter((id) => fs.existsSync(`data/fixtures/${id}.json`));

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.useRealTimers(); });

describe("captured fixtures, end to end", () => {
  it("exist for every connector that has run live", () => expect(CAPTURED.sort()).toEqual(["arxiv", "huggingface-hub", "openalex"]));

  it.each(CAPTURED)("%s: replay parses, stages and logs every record", async (id) => {
    const root = tmp();
    fs.mkdirSync(path.join(root, "data/fixtures"), { recursive: true });
    fs.copyFileSync(`data/fixtures/${id}.json`, path.join(root, `data/fixtures/${id}.json`));
    const fixture = FixtureFile.parse(readJson(`data/fixtures/${id}.json`));
    const run = await runConnector(CONNECTORS[id], { mode: "fixture", root });
    expect(run).toMatchObject({ status: "success", mode: "fixture", rejected: 0 });
    const staged = StagedFile.parse(readJson(path.join(root, `data/ingested/staged/${id}.json`)));
    expect(staged.records).toHaveLength(run.records);
    expect(staged.retrieved_at).toBe(fixture.captured_at); // the capture date, not today's
    expect(staged.review_status).toBe("unreviewed");
    // the committed staged records are exactly what the committed capture parses to
    expect(StagedFile.parse(readJson(`data/ingested/staged/${id}.json`)).records).toEqual(staged.records);
    expect(readJson(path.join(root, "data/ingested/runs.json"))).toHaveLength(1);
  });

  it("a replay does not overwrite live records", async () => {
    const root = tmp();
    fs.cpSync("data/fixtures", path.join(root, "data/fixtures"), { recursive: true });
    fs.cpSync("data/ingested/staged", path.join(root, "data/ingested/staged"), { recursive: true });
    await runConnector(CONNECTORS.openalex, { mode: "fixture", root });
    expect(readJson(path.join(root, "data/ingested/staged/openalex.json")).mode).toBe("live");
  });
});

describe("connector safety", () => {
  it.each(Object.keys(CONNECTORS))("%s refuses queries outside its allowlist without a request", async (id) => {
    const f = vi.fn(); vi.stubGlobal("fetch", f);
    vi.stubEnv("AEIA_SEC_USER_AGENT", "Test test@example.org");
    await expect(CONNECTORS[id].fetchRaw("https://evil.example/")).rejects.toThrow("allowlist");
    expect(f).not.toHaveBeenCalled();
  });
  it("tags every query with real taxonomy ids", async () => {
    const r = await repo(); const ids = new Set([...r.domains(), ...r.subdomains()].map((x) => x.id));
    for (const c of Object.values(CONNECTORS)) for (const q of c.queries) for (const t of q.taxonomy) expect(ids, `${c.meta.id} ${t}`).toContain(t);
  });
  it("SEC EDGAR makes no request without contact details", async () => {
    vi.stubEnv("AEIA_SEC_USER_AGENT", "");
    const f = vi.fn(); vi.stubGlobal("fetch", f);
    expect(CONNECTORS["sec-edgar"].blockedReason!()).toMatch(/AEIA_SEC_USER_AGENT/);
    await expect(CONNECTORS["sec-edgar"].fetchRaw("0001045810")).rejects.toThrow("AEIA_SEC_USER_AGENT");
    expect(f).not.toHaveBeenCalled();
  });
  it("SEC EDGAR sends the declared User-Agent and rejects an unexpected registrant", async () => {
    vi.stubEnv("AEIA_SEC_USER_AGENT", "Test Org test@example.org");
    const f = vi.fn(async () => new Response("{}")); vi.stubGlobal("fetch", f);
    await CONNECTORS["sec-edgar"].fetchRaw("0001045810");
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://data.sec.gov/submissions/CIK0001045810.json");
    expect((init.headers as Record<string, string>)["User-Agent"]).toBe("Test Org test@example.org");
    // Synthetic input, not a captured response.
    const p = CONNECTORS["sec-edgar"].parse({ name: "Someone Else Inc", filings: { recent: { accessionNumber: ["1"] } } }, "0001045810");
    expect(p.records).toEqual([]);
    expect(p.rejected[0].reason).toMatch(/unexpected registrant/);
  });
  it("sends the OpenAlex key as a header, never in the URL", async () => {
    vi.stubEnv("OPENALEX_API_KEY", "k-secret");
    const f = vi.fn(async () => new Response("{}")); vi.stubGlobal("fetch", f);
    await CONNECTORS.openalex.fetchRaw(CONNECTORS.openalex.queries[0].query);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).not.toContain("k-secret");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer k-secret");
  });
  it("reports malformed payloads instead of dropping them", () => {
    for (const c of Object.values(CONNECTORS)) expect(c.parse({ nope: 1 }, c.queries[0].query).rejected.length, c.meta.id).toBe(1);
  });
});

describe("retry behaviour", () => {
  it("reads Retry-After seconds, dates and the RateLimit reset", () => {
    const now = Date.parse("2026-01-01T00:00:00Z");
    expect(retryAfterMs(new Headers({ "Retry-After": "7" }))).toBe(7000);
    expect(retryAfterMs(new Headers({ "Retry-After": "Thu, 01 Jan 2026 00:00:30 GMT" }), now)).toBe(30_000);
    expect(retryAfterMs(new Headers({ RateLimit: '"api";r=0;t=212' }))).toBe(212_000);
    expect(retryAfterMs(new Headers())).toBeNull();
  });
  it("waits as long as Retry-After says before trying again", async () => {
    vi.useFakeTimers();
    const f = vi.fn().mockResolvedValueOnce(new Response("slow", { status: 429, headers: { "Retry-After": "9" } })).mockResolvedValueOnce(new Response('{"ok":1}'));
    vi.stubGlobal("fetch", f);
    const p = fetchWithRetry("https://x.example/");
    await vi.advanceTimersByTimeAsync(8900);
    expect(f).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(200);
    await expect(p).resolves.toEqual({ ok: 1 });
  });
  it("gives up at once when the wait is too long, and never retries a plain client error", async () => {
    const f = vi.fn(async () => new Response("daily_budget", { status: 429, headers: { "Retry-After": "40000" } }));
    vi.stubGlobal("fetch", f);
    await expect(fetchWithRetry("https://x.example/")).rejects.toThrow(/40000 s; not retrying/);
    expect(f).toHaveBeenCalledTimes(1);
    const g = vi.fn(async () => new Response("no", { status: 403 })); vi.stubGlobal("fetch", g);
    await expect(fetchWithRetry("https://x.example/")).rejects.toThrow("HTTP 403");
    expect(g).toHaveBeenCalledTimes(1);
  });
  it("logs a failed run and stages nothing", async () => {
    const root = tmp();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("no", { status: 400 })));
    expect(await runConnector(CONNECTORS.openalex, { mode: "live", root, pacingMs: 0, saveFixture: true })).toMatchObject({ status: "failed", records: 0 });
    expect(fs.existsSync(path.join(root, "data/ingested/staged"))).toBe(false);
    expect(fs.existsSync(path.join(root, "data/fixtures"))).toBe(false);
  });
});

describe("module status is honest", () => {
  it("claims a live connector only where a live run succeeded", () => {
    const working = connectorStatuses().filter((c) => c.last_success).flatMap((c) => c.meta.modules);
    for (const m of loadRawDataset().modules) expect(m.ingestion === "live_connector", m.id).toBe(working.includes(m.id));
  });
  it("serves staged records on I19", () => expect(stagedForModule("I19").map((f) => f.connector.id).sort()).toEqual(["arxiv", "openalex"]));
});
