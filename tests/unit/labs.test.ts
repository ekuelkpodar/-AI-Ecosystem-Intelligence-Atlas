import { describe, expect, it } from "vitest";
import { EnergyParams, runAdoption, runCompute, runEnergy, runNetwork, runSupply, runThroughput, SupplyParams, LABS } from "@/lib/sim/labs";
import { attentionWeights, fuse, gradientDescent, matmul, softmax, toyTokenize, valueIteration, DEFAULT_GRID } from "@/lib/sim/toys";

describe("energy classroom", () => {
  it("matches known values: 1 MW × 24 h × PUE 1.5 = 36 MWh", () => {
    const r = runEnergy({ it_power_kw: 1000, load_factor: 1, hours: 24, pue: 1.5 });
    expect(r.it_energy_kwh).toBe(24000);
    expect(r.facility_energy_kwh).toBe(36000);
    expect(r.overhead_kwh).toBe(12000);
    expect(r.facility_energy_mwh).toBe(36);
  });
  it("applies load factor", () => {
    expect(runEnergy({ it_power_kw: 500, load_factor: 0.5, hours: 10, pue: 1 }).facility_energy_kwh).toBe(2500);
  });
  it("rejects out-of-range inputs", () => {
    expect(EnergyParams.safeParse({ it_power_kw: -1, hours: 1, pue: 1.2 }).success).toBe(false);
    expect(EnergyParams.safeParse({ it_power_kw: 1, hours: 1, pue: 0.9 }).success).toBe(false);
    expect(EnergyParams.safeParse({ it_power_kw: 1, hours: 1e9, pue: 1.2 }).success).toBe(false);
  });
});

describe("compute classroom", () => {
  it("counts FLOPs and identifies matrix-vector as memory-bound", () => {
    const r = runCompute({ m: 4096, k: 4096, n: 1, bytes_per_element: 2, peak_tflops: 400, memory_bandwidth_gbs: 3000 });
    expect(r.flops).toBe(2 * 4096 * 4096);
    expect(r.bound).toBe("memory-bandwidth-bound");
    const big = runCompute({ m: 4096, k: 4096, n: 4096, bytes_per_element: 2, peak_tflops: 400, memory_bandwidth_gbs: 3000 });
    expect(big.bound).toBe("compute-bound");
  });
});

describe("fictional supply classroom", () => {
  it("is deterministic for a seed", () => {
    const p = SupplyParams.parse({});
    expect(runSupply(p)).toEqual(runSupply(p));
    expect(runSupply({ ...p, seed: 1 }).series[0].demand).not.toBe(runSupply({ ...p, seed: 2 }).series[0].demand);
  });
  it("disruption lowers fill rate and substitution recovers some of it", () => {
    const base = SupplyParams.parse({ disrupted_stage: -1 });
    const hit = SupplyParams.parse({ disrupted_stage: 1, disruption_severity: 0.9, disruption_weeks: 20, substitution: 0, initial_buffer: 0 });
    const sub = { ...hit, substitution: 0.8 };
    const a = runSupply(base).fill_rate, b = runSupply(hit).fill_rate, c = runSupply(sub).fill_rate;
    expect(b).toBeLessThan(a);
    expect(c).toBeGreaterThan(b);
    expect(runSupply(base).synthetic).toBe(true);
  });
  it("rejects oversized parameters", () => {
    expect(SupplyParams.safeParse({ weeks: 10_000 }).success).toBe(false);
    expect(SupplyParams.safeParse({ capacities: [1, 2] }).success).toBe(false);
  });
});

describe("other labs", () => {
  it("logistic adoption is K/2 at midpoint", () => {
    const r = runAdoption({ ceiling: 100, rate: 0.5, midpoint: 10, years: 20 });
    expect(r.series[10].adopters).toBeCloseTo(50, 6);
    expect(r.time_10_to_90).toBeCloseTo((2 * Math.log(9)) / 0.5, 6);
  });
  it("throughput rises and latency rises with batch", () => {
    const r = runThroughput({ base_step_ms: 20, per_sequence_ms: 0.5, max_batch: 64, latency_slo_ms: 40 });
    expect(r.series.at(-1)!.tokens_per_second).toBeGreaterThan(r.series[0].tokens_per_second);
    expect(r.best_batch_within_slo!.step_latency_ms).toBeLessThanOrEqual(40);
  });
  it("network: removing the bridge splits the two clusters", () => {
    expect(runNetwork({ topology: "mesh-with-bridge", remove: null, seed: 7 }).components).toBe(1);
    expect(runNetwork({ topology: "hub-and-spoke", remove: "A", seed: 7 }).components).toBe(11);
    const n = runNetwork({ topology: "mesh-with-bridge", remove: null, seed: 7 });
    const top = [...n.nodes].sort((a, b) => b.betweenness - a.betweenness)[0];
    expect(["F", "G"]).toContain(top.id);
  });
  it("every lab has a validated parameter schema", () => {
    for (const [id, lab] of Object.entries(LABS)) expect(lab.params.safeParse({}).success || id === "energy" || id === "compute").toBe(true);
  });
});

describe("toy algorithms", () => {
  it("matmul and softmax are correct", () => {
    expect(matmul([[1, 2], [3, 4]], [[5, 0], [1, 2]])).toEqual([[7, 4], [19, 8]]);
    const s = softmax([1, 2, 3]);
    expect(s.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
    expect(attentionWeights([[1, 0]], [[1, 0], [0, 1]])[0][0]).toBeGreaterThan(0.5);
  });
  it("gradient descent converges for a small learning rate and diverges for a large one", () => {
    expect(gradientDescent([-2.5, 1.5], 0.2, 60).at(-1)!.loss).toBeLessThan(1e-3);
    expect(gradientDescent([-2.5, 1.5], 0.55, 60).at(-1)!.loss).toBeGreaterThan(10);
  });
  it("sensor fusion uses inverse-variance weighting", () => {
    const f = fuse({ value: 10, variance: 1 }, { value: 20, variance: 1 });
    expect(f.value).toBe(15); expect(f.variance).toBe(0.5);
  });
  it("tokenizer is deterministic and value iteration finds the goal", () => {
    expect(toyTokenize("the chips")).toEqual(toyTokenize("the chips"));
    const { policy } = valueIteration(DEFAULT_GRID, 0.9, 0.04, 30);
    expect(policy[0][2]).toBe("→");
  });
});
