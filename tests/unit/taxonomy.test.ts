import { describe, expect, it } from "vitest";
import { loadRawDataset } from "@/lib/data/load";
import { validateDataset, EXPECTED_DOMAINS, EXPECTED_SUBDOMAINS } from "@/lib/data/validate";

const ds = loadRawDataset();

describe("canonical taxonomy", () => {
  it("passes full integrity validation with no errors", () => {
    const r = validateDataset(ds);
    expect(r.errors).toEqual([]);
  });
  it("has exactly O01–O40 and S01–S50", () => {
    expect(ds.domains.map((d) => d.id).sort()).toEqual(EXPECTED_DOMAINS);
    expect(ds.subdomains.map((s) => s.id).sort()).toEqual(EXPECTED_SUBDOMAINS);
    expect(ds.layers).toHaveLength(8);
  });
  it("keeps spec labels for anchor IDs", () => {
    const d = Object.fromEntries(ds.domains.map((x) => [x.id, x.name]));
    const s = Object.fromEntries(ds.subdomains.map((x) => [x.id, x.name]));
    expect(d.O05).toBe("Semiconductor equipment");
    expect(d.O30).toBe("Agentic AI");
    expect(d.O40).toBe("Societal transformation");
    expect(s.S06).toBe("Lithography");
    expect(s.S30).toBe("Computational runtimes");
    expect(s.S50).toBe("AI economics and institutions");
  });
  it("maps overlapping subdomains to multiple domains without duplicating them", () => {
    const owners = ds.mappings.filter((m) => m.subdomains.includes("S31")).map((m) => m.domain);
    expect(owners).toEqual(expect.arrayContaining(["O15", "O16"]));
    expect(ds.subdomains.filter((s) => s.id === "S31")).toHaveLength(1);
  });
});

describe("validator detects defects", () => {
  const clone = () => structuredClone(ds);
  it("flags a missing domain", () => {
    const c = clone(); c.domains = c.domains.filter((d) => d.id !== "O07");
    expect(validateDataset(c).errors.some((e) => e.includes("missing id O07"))).toBe(true);
  });
  it("flags a duplicate subdomain", () => {
    const c = clone(); c.subdomains.push(c.subdomains[0]);
    expect(validateDataset(c).errors.some((e) => e.includes("duplicate id S01"))).toBe(true);
  });
  it("flags dangling crosswalk and assertion references", () => {
    const c = clone(); c.mappings[0] = { domain: "O01", subdomains: ["S01", "S02"] }; c.mappings[0].subdomains.push("S99" as never);
    c.assertions.push({ ...c.assertions[0], assertion_id: "a:test-dangling", object_id: "tech:does-not-exist" });
    const errs = validateDataset(c).errors;
    expect(errs.some((e) => e.includes("dangling subdomain S99"))).toBe(true);
    expect(errs.some((e) => e.includes("dangling object tech:does-not-exist"))).toBe(true);
  });
  it("enforces predicate subject/object type constraints", () => {
    const c = clone();
    c.assertions.push({ ...c.assertions[0], assertion_id: "a:test-bad-kind", subject_id: "mem:hbm", predicate: "MANUFACTURES", object_id: "hw:gpu", source_ids: ["src:atlas-usgs-mcs"] });
    expect(validateDataset(c).errors.some((e) => e.includes("a:test-bad-kind") && e.includes("subject kind"))).toBe(true);
  });
  it("rejects sourced evidence status without a source", () => {
    const c = clone(); c.entities[0] = { ...c.entities[0], evidence_status: "single_source", source_ids: [] };
    expect(validateDataset(c).errors.some((e) => e.includes("requires at least one source"))).toBe(true);
  });
  it("flags unclassified subdomains", () => {
    const c = clone(); c.mappings = c.mappings.map((m) => ({ ...m, subdomains: m.subdomains.filter((s) => s !== "S36") })).filter((m) => m.subdomains.length);
    expect(validateDataset(c).errors.some((e) => e.includes("S36 is not mapped"))).toBe(true);
  });
});

describe("seed data honesty", () => {
  it("labels AI-found evidence as such, says where to look, and leaves it for a person to review", () => {
    const found = ds.assertions.filter((a) => a.confidence_basis?.includes("AI assistant"));
    expect(found.length).toBeGreaterThan(0);
    for (const a of found) {
      expect([a.evidence_status, a.review_status], a.assertion_id).toEqual(["single_source", "editorial_draft"]);
      expect(a.source_ids.length && a.evidence_pointer, a.assertion_id).toBeTruthy();
      expect(a.confidence_basis).toContain("not reviewed by a person");
    }
  });
  it("never claims reviewer-verified evidence in the seed release", () => {
    expect(ds.entities.filter((e) => e.evidence_status === "verified" || e.evidence_status === "corroborated")).toHaveLength(0);
    expect(ds.assertions.filter((a) => a.evidence_status === "verified" || a.evidence_status === "corroborated")).toHaveLength(0);
  });
  it("only attaches metrics with sources", () => {
    for (const e of ds.entities) for (const m of e.metrics) expect(m.source_ids.length).toBeGreaterThan(0);
  });
  it("meets catalog coverage targets", () => {
    expect(ds.entities.length).toBeGreaterThanOrEqual(120);
    expect(ds.assertions.length).toBeGreaterThanOrEqual(150);
    expect(ds.lessons.length).toBeGreaterThanOrEqual(40);
  });
});
