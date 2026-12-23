/**
 * Educational simulation labs. Pure, deterministic functions with explicit,
 * bounded, Zod-validated parameters. Shared by the UI (runs locally) and
 * POST /api/v1/labs/{id}/run. All outputs are illustrative, never measurements.
 */
import { z } from "zod";

// ---------- seeded RNG (mulberry32) ----------
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- 1. Energy classroom ----------
export const EnergyParams = z.object({
  it_power_kw: z.number().min(0.1).max(2_000_000), // rated IT equipment power
  load_factor: z.number().min(0).max(1).default(1), // average fraction of rated IT power drawn
  hours: z.number().min(1).max(87_600),
  pue: z.number().min(1).max(3),
});
export type EnergyParams = z.infer<typeof EnergyParams>;
export function runEnergy(p: EnergyParams) {
  const itEnergyKwh = p.it_power_kw * p.load_factor * p.hours;
  const facilityKwh = itEnergyKwh * p.pue;
  const overheadKwh = facilityKwh - itEnergyKwh;
  const sensitivity = Array.from({ length: 11 }, (_, i) => {
    const pue = 1 + i * 0.1;
    return { pue: +pue.toFixed(1), facility_mwh: (itEnergyKwh * pue) / 1000 };
  });
  return {
    it_energy_kwh: itEnergyKwh,
    facility_energy_kwh: facilityKwh,
    overhead_kwh: overheadKwh,
    facility_energy_mwh: facilityKwh / 1000,
    average_facility_power_kw: p.it_power_kw * p.load_factor * p.pue,
    sensitivity,
    formula: "Facility energy (kWh) = IT power (kW) × load factor × hours (h) × PUE",
    assumptions: [
      "Average IT draw = rated IT power × load factor (a simplification; real draw varies with workload).",
      "PUE is treated as constant over the period; in reality it varies with weather and load.",
      "No water or carbon figures are computed: they require verified, location- and time-specific factors.",
    ],
  };
}

// ---------- 2. Compute classroom (toy roofline) ----------
export const ComputeParams = z.object({
  m: z.number().int().min(1).max(65_536),
  k: z.number().int().min(1).max(65_536),
  n: z.number().int().min(1).max(65_536),
  bytes_per_element: z.union([z.literal(1), z.literal(2), z.literal(4)]),
  peak_tflops: z.number().min(0.1).max(10_000), // fictional device
  memory_bandwidth_gbs: z.number().min(1).max(100_000), // fictional device
});
export type ComputeParams = z.infer<typeof ComputeParams>;
export function runCompute(p: ComputeParams) {
  const flops = 2 * p.m * p.k * p.n;
  const bytes = (p.m * p.k + p.k * p.n + p.m * p.n) * p.bytes_per_element; // ideal: each matrix moved once
  const intensity = flops / bytes; // FLOP/byte
  const peak = p.peak_tflops * 1e12;
  const bw = p.memory_bandwidth_gbs * 1e9;
  const ridge = peak / bw;
  const attainable = Math.min(peak, intensity * bw);
  const seconds = flops / attainable;
  const roofline = Array.from({ length: 25 }, (_, i) => {
    const ai = Math.pow(10, -1 + i * 0.2);
    return { intensity: ai, attainable_tflops: Math.min(peak, ai * bw) / 1e12 };
  });
  return {
    flops, bytes_moved: bytes, arithmetic_intensity: intensity, ridge_point: ridge,
    bound: intensity < ridge ? "memory-bandwidth-bound" : "compute-bound",
    attainable_tflops: attainable / 1e12, estimated_seconds: seconds, roofline,
    assumptions: [
      "Fictional device: peak compute and bandwidth are user inputs, not any real product.",
      "Ideal data movement (each matrix read/written once); real kernels move more data and rarely reach peak.",
      "Ignores caches, tiling efficiency, launch overhead and precision-specific hardware paths.",
    ],
  };
}

// ---------- 3. Fictional supply capacity classroom ----------
export const SupplyParams = z.object({
  weeks: z.number().int().min(4).max(104).default(52),
  base_demand: z.number().min(1).max(10_000).default(100),
  capacities: z.array(z.number().min(0).max(100_000)).length(4).default([130, 120, 115, 125]),
  lead_times: z.array(z.number().int().min(0).max(8)).length(4).default([2, 1, 1, 0]),
  initial_buffer: z.number().min(0).max(100_000).default(150),
  disrupted_stage: z.number().int().min(-1).max(3).default(1), // -1 = none
  disruption_start: z.number().int().min(0).max(103).default(10),
  disruption_weeks: z.number().int().min(0).max(52).default(6),
  disruption_severity: z.number().min(0).max(1).default(0.6), // fraction of capacity lost
  substitution: z.number().min(0).max(1).default(0.25), // fraction of lost capacity recoverable via substitute
  seed: z.number().int().min(0).max(2 ** 31).default(42),
});
export type SupplyParams = z.infer<typeof SupplyParams>;
export const SUPPLY_STAGE_NAMES = ["Stage A · generic input", "Stage B · processing", "Stage C · assembly", "Stage D · delivery"];
export function runSupply(p: SupplyParams) {
  const r = rng(p.seed);
  const buffers = [p.initial_buffer, p.initial_buffer, p.initial_buffer, 0];
  const pipelines: number[][] = p.lead_times.map((lt) => Array(lt).fill(0));
  let backlog = 0;
  const series: { week: number; demand: number; delivered: number; backlog: number; buffers: number[]; effective_capacity: number[] }[] = [];
  let totalDemand = 0, totalDelivered = 0;
  for (let w = 0; w < p.weeks; w++) {
    const demand = p.base_demand * (0.9 + 0.2 * r());
    totalDemand += demand;
    const cap = p.capacities.map((c, i) => {
      const hit = i === p.disrupted_stage && w >= p.disruption_start && w < p.disruption_start + p.disruption_weeks;
      if (!hit) return c;
      const lost = c * p.disruption_severity;
      return c - lost + lost * p.substitution;
    });
    // Stage 0 draws unlimited raw input up to capacity (pull toward downstream need).
    const produced: number[] = [0, 0, 0, 0];
    for (let i = 0; i < 4; i++) {
      const available = i === 0 ? Infinity : buffers[i - 1];
      const want = i === 3 ? demand + backlog : cap[i];
      const out = Math.max(0, Math.min(cap[i], available, want));
      if (i > 0) buffers[i - 1] -= out;
      produced[i] = out;
    }
    // Apply lead-time delays.
    const arrived = produced.map((q, i) => {
      if (p.lead_times[i] === 0) return q;
      pipelines[i].push(q);
      return pipelines[i].shift()!;
    });
    for (let i = 0; i < 3; i++) buffers[i] += arrived[i];
    const delivered = Math.min(arrived[3], demand + backlog);
    backlog = Math.max(0, backlog + demand - delivered);
    totalDelivered += delivered;
    series.push({ week: w + 1, demand: +demand.toFixed(2), delivered: +delivered.toFixed(2), backlog: +backlog.toFixed(2), buffers: buffers.slice(0, 3).map((b) => +b.toFixed(2)), effective_capacity: cap.map((c) => +c.toFixed(2)) });
  }
  return {
    series,
    fill_rate: totalDemand ? totalDelivered / totalDemand : 1,
    final_backlog: backlog,
    stage_names: SUPPLY_STAGE_NAMES,
    synthetic: true,
    assumptions: [
      "Entirely fictional, generic four-stage network. Not calibrated to any real industry, firm or facility.",
      "Demand varies ±10% around the base using a seeded pseudo-random generator (same seed ⇒ same result).",
      "Substitution recovers a fixed share of lost capacity immediately; real substitution takes qualification time.",
    ],
  };
}

// ---------- 4. Technology adoption (logistic diffusion) ----------
export const AdoptionParams = z.object({
  ceiling: z.number().min(1).max(1e10).default(100), // K, saturation level (e.g. % of potential adopters)
  rate: z.number().min(0.01).max(5).default(0.6), // r per year
  midpoint: z.number().min(0).max(50).default(8), // t0, year of fastest growth
  years: z.number().int().min(2).max(60).default(20),
});
export type AdoptionParams = z.infer<typeof AdoptionParams>;
export function runAdoption(p: AdoptionParams) {
  const series = Array.from({ length: p.years + 1 }, (_, t) => {
    const n = p.ceiling / (1 + Math.exp(-p.rate * (t - p.midpoint)));
    const growth = p.rate * n * (1 - n / p.ceiling);
    return { year: t, adopters: n, growth };
  });
  return {
    series,
    formula: "N(t) = K / (1 + e^(−r (t − t₀)))",
    time_10_to_90: (2 * Math.log(9)) / p.rate,
    assumptions: ["A conditional scenario, not a forecast: K, r and t₀ are assumptions you choose.", "Real adoption can stall, have multiple waves or depend on price and policy."],
  };
}

// ---------- 5. Training/inference throughput-latency tradeoff ----------
export const ThroughputParams = z.object({
  base_step_ms: z.number().min(0.1).max(1000).default(20), // fixed cost per decode step (e.g. reading weights)
  per_sequence_ms: z.number().min(0).max(100).default(0.6), // marginal cost per extra sequence in batch
  max_batch: z.number().int().min(1).max(1024).default(128),
  latency_slo_ms: z.number().min(1).max(10_000).default(60),
});
export type ThroughputParams = z.infer<typeof ThroughputParams>;
export function runThroughput(p: ThroughputParams) {
  const series = [] as { batch: number; step_latency_ms: number; tokens_per_second: number; meets_slo: boolean }[];
  for (let b = 1; b <= p.max_batch; b = b < 8 ? b + 1 : Math.ceil(b * 1.25)) {
    const lat = p.base_step_ms + p.per_sequence_ms * b;
    series.push({ batch: b, step_latency_ms: lat, tokens_per_second: (b * 1000) / lat, meets_slo: lat <= p.latency_slo_ms });
  }
  const ok = series.filter((s) => s.meets_slo);
  const best = ok.length ? ok[ok.length - 1] : null;
  return {
    series, best_batch_within_slo: best,
    formula: "step latency = base + per_sequence × batch;  throughput = batch / step latency",
    assumptions: ["Synthetic linear cost model for decode steps; real systems have memory limits, KV-cache growth and nonlinear effects.", "Numbers are illustrative, not measurements of any model or accelerator."],
  };
}

// ---------- 6. Network science classroom ----------
export const NetworkParams = z.object({
  topology: z.enum(["hub-and-spoke", "ring", "mesh-with-bridge", "random"]).default("mesh-with-bridge"),
  remove: z.string().max(2).nullable().default(null),
  seed: z.number().int().min(0).max(2 ** 31).default(7),
});
export type NetworkParams = z.infer<typeof NetworkParams>;
const LETTERS = "ABCDEFGHIJKL".split("");
export function networkEdges(topology: NetworkParams["topology"], seed: number): [string, string][] {
  switch (topology) {
    case "hub-and-spoke": return LETTERS.slice(1).map((l) => ["A", l] as [string, string]);
    case "ring": return LETTERS.map((l, i) => [l, LETTERS[(i + 1) % LETTERS.length]] as [string, string]);
    case "mesh-with-bridge": {
      const left = LETTERS.slice(0, 6), right = LETTERS.slice(6);
      const e: [string, string][] = [];
      for (const g of [left, right]) for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) if ((i + j) % 2 === 1 || j === i + 1) e.push([g[i], g[j]]);
      e.push(["F", "G"]);
      return e;
    }
    case "random": {
      const r = rng(seed); const e: [string, string][] = [];
      for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) if (r() < 0.22) e.push([LETTERS[i], LETTERS[j]]);
      return e;
    }
  }
}
export function runNetwork(p: NetworkParams) {
  const nodes = LETTERS.filter((l) => l !== p.remove);
  const edges = networkEdges(p.topology, p.seed).filter(([a, b]) => a !== p.remove && b !== p.remove);
  const adj = new Map(nodes.map((n) => [n, [] as string[]]));
  for (const [a, b] of edges) { adj.get(a)!.push(b); adj.get(b)!.push(a); }
  // Brandes betweenness (unweighted, undirected)
  const bc = new Map(nodes.map((n) => [n, 0]));
  for (const s of nodes) {
    const stack: string[] = []; const pred = new Map(nodes.map((n) => [n, [] as string[]]));
    const sigma = new Map(nodes.map((n) => [n, 0])); const dist = new Map(nodes.map((n) => [n, -1]));
    sigma.set(s, 1); dist.set(s, 0); const q = [s];
    while (q.length) {
      const v = q.shift()!; stack.push(v);
      for (const w of adj.get(v)!) {
        if (dist.get(w)! < 0) { dist.set(w, dist.get(v)! + 1); q.push(w); }
        if (dist.get(w) === dist.get(v)! + 1) { sigma.set(w, sigma.get(w)! + sigma.get(v)!); pred.get(w)!.push(v); }
      }
    }
    const delta = new Map(nodes.map((n) => [n, 0]));
    while (stack.length) {
      const w = stack.pop()!;
      for (const v of pred.get(w)!) delta.set(v, delta.get(v)! + (sigma.get(v)! / sigma.get(w)!) * (1 + delta.get(w)!));
      if (w !== s) bc.set(w, bc.get(w)! + delta.get(w)!);
    }
  }
  // components
  const seen = new Set<string>(); let components = 0; let largest = 0;
  for (const n of nodes) {
    if (seen.has(n)) continue; components++; let size = 0; const st = [n]; seen.add(n);
    while (st.length) { const v = st.pop()!; size++; for (const w of adj.get(v)!) if (!seen.has(w)) { seen.add(w); st.push(w); } }
    largest = Math.max(largest, size);
  }
  return {
    nodes: nodes.map((n) => ({ id: n, degree: adj.get(n)!.length, betweenness: +(bc.get(n)! / 2).toFixed(3) })),
    edges, components, largest_component: largest,
    assumptions: ["Abstract teaching network with generic letter nodes; it represents no real system."],
  };
}

export const LABS = {
  energy: { title: "Energy classroom", params: EnergyParams, run: runEnergy },
  compute: { title: "Compute classroom", params: ComputeParams, run: runCompute },
  supply: { title: "Fictional supply capacity classroom", params: SupplyParams, run: runSupply },
  adoption: { title: "Technology adoption classroom", params: AdoptionParams, run: runAdoption },
  throughput: { title: "Training/inference tradeoff classroom", params: ThroughputParams, run: runThroughput },
  network: { title: "Network science classroom", params: NetworkParams, run: runNetwork },
} as const;
export type LabId = keyof typeof LABS;
