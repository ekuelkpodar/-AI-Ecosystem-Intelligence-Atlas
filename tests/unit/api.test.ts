import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { GET as neighborhood } from "@/app/api/v1/graph/neighborhood/route";
import { POST as grade } from "@/app/api/v1/quiz/grade/route";
import { POST as runLab } from "@/app/api/v1/labs/[id]/run/route";
import { POST as propose } from "@/app/api/v1/editorial/proposals/route";
import { rateLimit } from "@/lib/api";
import { GET as listProposals } from "@/app/api/v1/editorial/proposals/route";
import { GET as taxonomy } from "@/app/api/v1/taxonomy/route";

const req = (url: string, init?: RequestInit) => new NextRequest(new URL(url, "http://localhost"), init as never);
const params = (id: string) => ({ params: Promise.resolve({ id }) });

describe("API contracts", () => {
  it("taxonomy returns 8 layers / 40 domains / 50 subdomains", async () => {
    const d = await (await taxonomy()).json();
    expect(d.counts).toEqual({ layers: 8, domains: 40, subdomains: 50 });
  });
  it("rejects invalid graph parameters with a stable error model", async () => {
    const res = await neighborhood(req("/api/v1/graph/neighborhood?depth=50"));
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("invalid_parameter");
    expect((await neighborhood(req("/api/v1/graph/neighborhood?limit=100000"))).status).toBe(400);
  });
  it("grades a quiz and validates input", async () => {
    const bad = await grade(req("/api/v1/quiz/grade", { method: "POST", body: "not json" }));
    expect(bad.status).toBe(400);
    const missing = await grade(req("/api/v1/quiz/grade", { method: "POST", body: JSON.stringify({ id: "q:nope", response: "a" }) }));
    expect(missing.status).toBe(404);
  });
  it("runs labs with bounded parameters and refuses oversized input", async () => {
    const ok = await runLab(req("/api/v1/labs/energy/run", { method: "POST", body: JSON.stringify({ it_power_kw: 1000, hours: 24, pue: 1.5 }) }), params("energy"));
    expect((await ok.json()).result.facility_energy_kwh).toBe(36000);
    const bad = await runLab(req("/api/v1/labs/energy/run", { method: "POST", body: JSON.stringify({ it_power_kw: 1e12, hours: 24, pue: 1.5 }) }), params("energy"));
    expect(bad.status).toBe(422);
    const huge = await runLab(req("/api/v1/labs/energy/run", { method: "POST", body: "x".repeat(10_000) }), params("energy"));
    expect(huge.status).toBe(413);
    expect((await runLab(req("/api/v1/labs/hack/run", { method: "POST", body: "{}" }), params("hack"))).status).toBe(404);
  });
  it("guests cannot write editorial proposals", async () => {
    delete process.env.AEIA_EDITOR_TOKEN;
    const res = await propose(req("/api/v1/editorial/proposals", { method: "POST", body: JSON.stringify({ kind: "new_entity", summary: "A test proposal summary" }) }));
    expect(res.status).toBe(403);
    process.env.AEIA_EDITOR_TOKEN = "a-very-long-test-token-123";
    const wrong = await propose(req("/api/v1/editorial/proposals", { method: "POST", headers: { authorization: "Bearer wrong" }, body: "{}" }));
    expect(wrong.status).toBe(403);
    delete process.env.AEIA_EDITOR_TOKEN;
  });
});

describe("rate limiting", () => {
  const from = (xff: string) => req("/x", { headers: { "x-forwarded-for": xff } });
  it("ignores caller-supplied addresses to the left of the trusted proxy's entry", () => {
    for (let i = 0; i < 3; i++) expect(rateLimit(from(`10.0.0.${i}, 203.0.113.9`), "t-spoof", 3)).toBeNull();
    expect(rateLimit(from("10.9.9.9, 203.0.113.9"), "t-spoof", 3)?.status).toBe(429);
    expect(rateLimit(from("203.0.113.10"), "t-spoof", 3)).toBeNull();
  });
  it("limits refused editorial reads, which would otherwise write an audit line each", async () => {
    const get = () => listProposals(req("/api/v1/editorial/proposals", { headers: { "x-forwarded-for": "203.0.113.77" } }));
    for (let i = 0; i < 60; i++) expect((await get()).status).toBe(403);
    expect((await get()).status).toBe(429);
  });
});
