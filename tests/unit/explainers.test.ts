import { describe, expect, it } from "vitest";
import { exampleWeights, K1_LIMIT, LITHO_SOURCES, MOE_TOKENS, runKvCache, runLithography, runMoe, runQuantization } from "@/lib/sim/explainers";
import { LAB_PAGES } from "@/lib/lab-pages";
import { loadRawDataset } from "@/lib/data/load";

describe("mixture of experts", () => {
  const base = { experts: 8, top_k: 2, capacity_factor: 1.25, expert_params_m: 100, shared_params_m: 200 };
  it("counts parameters: 200 + 8×100 held, 200 + 2×100 used", () => {
    expect(runMoe(base)).toMatchObject({ total_params_m: 1000, active_params_m: 400, active_share: 0.4 });
  });
  it("routes each token to k different experts with weights summing to 1, repeatably", () => {
    const r = runMoe(base);
    for (const t of r.routes) { expect(new Set(t.chosen.map((c) => c.expert)).size).toBe(2); expect(t.chosen.reduce((a, c) => a + c.weight, 0)).toBeCloseTo(1); }
    expect(runMoe(base)).toEqual(r);
  });
  it("never exceeds capacity, and accounts for every assignment", () => {
    for (const experts of [2, 5, 16]) for (const top_k of [1, 2, 4]) for (const capacity_factor of [1, 3]) {
      const r = runMoe({ ...base, experts, top_k, capacity_factor });
      expect(Math.max(...r.load)).toBeLessThanOrEqual(r.capacity);
      expect(r.load.reduce((a, b) => a + b, 0) + r.dropped).toBe(MOE_TOKENS.length * Math.min(top_k, experts));
    }
  });
  it("uses everything when every expert is chosen", () => expect(runMoe({ ...base, experts: 2 }).active_share).toBe(1));
});

describe("quantization", () => {
  const base = { bits: 4, outlier: false, group_size: 64, model_params_b: 7 };
  it("uses 2^bits − 1 symmetric levels and never errs by more than half a step", () => {
    for (const bits of [2, 3, 4, 8]) { const r = runQuantization({ ...base, bits }); expect(r.levels).toBe(2 ** bits - 1); expect(r.max_error).toBeLessThanOrEqual(r.groups[0].step / 2 + 1e-12); }
  });
  it("gets more accurate with more bits", () => {
    const e = [2, 3, 4, 5, 6, 7, 8].map((bits) => runQuantization({ ...base, bits }).rms_error);
    expect([...e].sort((a, b) => b - a)).toEqual(e);
  });
  it("shows that one outlier hurts, and that smaller groups contain the damage", () => {
    const plain = runQuantization(base).rms_error, out = runQuantization({ ...base, outlier: true }).rms_error;
    expect(out).toBeGreaterThan(plain * 3);
    expect(runQuantization({ ...base, outlier: true, group_size: 16 }).rms_error).toBeLessThan(out * 0.7);
  });
  it("computes memory: 7 billion × 16 bit = 14 GB; 4 bit + 16/64 scale = 3.72 GB", () => {
    const r = runQuantization(base); expect(r.baseline_gb).toBe(14); expect(r.memory_gb).toBeCloseTo(3.71875);
  });
  it("uses fixed example weights", () => { expect(exampleWeights(false)).toEqual(exampleWeights(false)); expect(exampleWeights(true)[10]).toBe(1); });
});

describe("KV cache", () => {
  const base = { layers: 32, heads: 32, kv_heads: 32, head_dim: 128, bytes_per_value: 2, context_tokens: 8192, sequences: 1, memory_gb: 40 };
  it("matches the worked example in the inference lesson: 524,288 bytes per token", () => {
    const r = runKvCache(base); expect(r.bytes_per_token).toBe(524_288); expect(r.per_sequence_gb).toBeCloseTo(4.295, 3);
    expect(JSON.stringify(loadRawDataset().lessons.find((l) => l.slug === "inference-engineering"))).toMatch(/524[, ]?288/);
  });
  it("scales linearly and saves in proportion to shared heads", () => {
    expect(runKvCache({ ...base, sequences: 16 }).total_gb).toBeCloseTo(16 * runKvCache(base).total_gb);
    const g = runKvCache({ ...base, kv_heads: 8 }); expect(g.saving_vs_full).toBe(0.75); expect(g.bytes_per_token).toBe(131_072);
  });
  it("reports a token budget that really fits", () => {
    const r = runKvCache({ ...base, sequences: 16 }); expect(r.fits).toBe(false);
    expect(runKvCache({ ...base, sequences: 16, context_tokens: r.max_tokens_per_sequence }).fits).toBe(true);
    expect(runKvCache({ ...base, sequences: 16, context_tokens: r.max_tokens_per_sequence + 1 }).fits).toBe(false);
  });
});

describe("lithography resolution", () => {
  it("matches hand calculations", () => {
    expect(runLithography({ source: "euv", na: 0.33, k1: 0.4, k2: 0.5 }).half_pitch_nm).toBeCloseTo((0.4 * 13.5) / 0.33);
    expect(runLithography({ source: "arfi", na: 1.35, k1: K1_LIMIT, k2: 0.5 }).half_pitch_nm).toBeCloseTo(35.74, 2);
  });
  it("reduces to k₂·λ/NA² for small apertures", () => {
    const r = runLithography({ source: "euv", na: 0.25, k1: 0.4, k2: 0.5 }); expect(r.depth_of_focus_nm / ((0.5 * 13.5) / 0.0625)).toBeCloseTo(1, 1);
  });
  it("trades focus for resolution, and keeps NA physical", () => {
    for (const source of Object.keys(LITHO_SOURCES) as (keyof typeof LITHO_SOURCES)[]) {
      const { sweep, na } = runLithography({ source, na: 99, k1: 0.4, k2: 0.5 });
      expect(na).toBe(LITHO_SOURCES[source].na[1]);
      for (let i = 1; i < sweep.length; i++) { expect(sweep[i].half_pitch_nm).toBeLessThan(sweep[i - 1].half_pitch_nm); expect(sweep[i].depth_of_focus_nm).toBeLessThan(sweep[i - 1].depth_of_focus_nm); expect(Number.isFinite(sweep[i].depth_of_focus_nm)).toBe(true); }
    }
  });
});

it("lists a lab page for every new explainer", () => {
  for (const id of ["moe-router", "quantization", "kv-cache", "lithography-resolution"]) expect(LAB_PAGES.some((l) => l.id === id)).toBe(true);
});
