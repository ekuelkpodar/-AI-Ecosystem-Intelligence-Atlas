/** Pure, deterministic models behind four explainers. Shared by the UI and the unit tests. */

// ---------- Mixture of experts ----------
export const MOE_TOKENS = ["The", "cat", "sat", "on", "the", "mat", "and", "slept"];
export interface MoeParams { experts: number; top_k: number; capacity_factor: number; expert_params_m: number; shared_params_m: number }

/** Repeatable made-up score in [0, 1) for a token and expert. */
function score(token: number, expert: number): number {
  let h = (token + 1) * 374761393 + (expert + 1) * 668265263;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
}

export function runMoe(p: MoeParams) {
  const k = Math.min(p.top_k, p.experts);
  const capacity = Math.ceil((p.capacity_factor * MOE_TOKENS.length * k) / p.experts);
  const load = Array<number>(p.experts).fill(0);
  const routes = MOE_TOKENS.map((token, t) => {
    const exp = Array.from({ length: p.experts }, (_, e) => Math.exp(3 * score(t, e)));
    const total = exp.reduce((a, b) => a + b, 0);
    const ranked = exp.map((x, e) => ({ expert: e, probability: x / total })).sort((a, b) => b.probability - a.probability || a.expert - b.expert).slice(0, k);
    const chosenTotal = ranked.reduce((a, r) => a + r.probability, 0);
    return { token, chosen: ranked.map((r) => { const dropped = load[r.expert] >= capacity; if (!dropped) load[r.expert]++; return { expert: r.expert, weight: r.probability / chosenTotal, dropped }; }) };
  });
  const total_params_m = p.shared_params_m + p.experts * p.expert_params_m;
  const active_params_m = p.shared_params_m + k * p.expert_params_m;
  return {
    routes, load, capacity, dropped: routes.flatMap((r) => r.chosen).filter((c) => c.dropped).length, assignments: MOE_TOKENS.length * k,
    total_params_m, active_params_m, active_share: active_params_m / total_params_m,
    formula: "active parameters = shared + k × expert size;  total = shared + E × expert size",
    assumptions: [
      "Routing scores are made up and fixed so the picture is repeatable. In a real model a small learned layer produces them.",
      "One mixture-of-experts layer and eight tokens. Tokens are placed in order; once an expert is full, later assignments to it are dropped and skip that expert.",
      "Every expert is the same size. All experts must still be held in memory, so this saves computation, not storage.",
      "Expert numbers have no meaning. Real experts rarely map to human topics.",
    ],
  };
}

// ---------- Quantization ----------
export interface QuantParams { bits: number; outlier: boolean; group_size: number; model_params_b: number }
const QUANT_N = 64;

/** 64 fixed, bell-shaped example weights (standard deviation about 0.1), optionally with one large outlier. */
export function exampleWeights(outlier: boolean): number[] {
  let s = 12345;
  const rand = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return (s + 0.5) / 2 ** 32; };
  const w = Array.from({ length: QUANT_N }, () => 0.1 * Math.sqrt(-2 * Math.log(rand())) * Math.cos(2 * Math.PI * rand()));
  if (outlier) w[10] = 1;
  return w;
}

export function runQuantization(p: QuantParams) {
  const weights = exampleWeights(p.outlier);
  const maxLevel = 2 ** (p.bits - 1) - 1;
  const groups: { step: number; max: number }[] = [];
  const restored = weights.map((w, i) => {
    const g = Math.floor(i / p.group_size);
    if (!groups[g]) {
      const max = Math.max(...weights.slice(g * p.group_size, (g + 1) * p.group_size).map(Math.abs));
      groups[g] = { max, step: max / maxLevel };
    }
    return Math.round(w / groups[g].step) * groups[g].step;
  });
  const errors = weights.map((w, i) => restored[i] - w);
  const rms = (x: number[]) => Math.sqrt(x.reduce((a, b) => a + b * b, 0) / x.length);
  const scaleBits = 16 / p.group_size; // one 16-bit scale stored per group
  const gb = (bits: number) => (p.model_params_b * 1e9 * bits) / 8 / 1e9;
  return {
    weights, restored, groups, levels: 2 * maxLevel + 1,
    rms_error: rms(errors), max_error: Math.max(...errors.map(Math.abs)), relative_error: rms(errors) / rms(weights),
    zeroed: restored.filter((x) => x === 0).length,
    memory_gb: gb(p.bits + scaleBits), baseline_gb: gb(16),
    formula: "step = largest |weight| in group ÷ (2^(bits−1) − 1);  stored value = round(weight ÷ step)",
    assumptions: [
      "Symmetric, evenly spaced (uniform) levels. Real methods also use uneven levels, offsets and calibration data.",
      "64 fixed example weights, not taken from any model. One 16-bit scale is stored per group.",
      "Error here means rounding error in the weights. It does not predict how much a model's answers change; that has to be measured.",
      "Memory counts weights only, with 1 GB = 10⁹ bytes. The comparison is 16-bit storage.",
    ],
  };
}

// ---------- KV cache ----------
export interface KvParams { layers: number; heads: number; kv_heads: number; head_dim: number; bytes_per_value: number; context_tokens: number; sequences: number; memory_gb: number }

export function runKvCache(p: KvParams) {
  const perToken = (kv: number) => 2 * p.layers * kv * p.head_dim * p.bytes_per_value;
  const kv = Math.min(p.kv_heads, p.heads);
  const bytes_per_token = perToken(kv);
  const total = (heads: number, tokens: number) => (perToken(heads) * tokens * p.sequences) / 1e9;
  const budget = Math.floor((p.memory_gb * 1e9) / (bytes_per_token * p.sequences));
  return {
    kv_heads: kv, bytes_per_token, per_sequence_gb: (bytes_per_token * p.context_tokens) / 1e9, total_gb: total(kv, p.context_tokens),
    fits: total(kv, p.context_tokens) <= p.memory_gb, max_tokens_per_sequence: budget, saving_vs_full: 1 - kv / p.heads,
    growth: Array.from({ length: 9 }, (_, i) => { const tokens = Math.round((p.context_tokens * i) / 8); return { tokens, chosen_gb: total(kv, tokens), full_gb: total(p.heads, tokens) }; }),
    formula: "bytes = 2 (key + value) × layers × KV heads × head size × bytes per value × tokens × sequences",
    assumptions: [
      "A standard Transformer decoder that keeps every token. Sliding windows, compression and shared prefixes would use less.",
      "All sequences have the same length, and no memory is lost to fragmentation or padding.",
      "The memory budget is for the cache alone. Model weights and working memory come on top.",
      "1 GB = 10⁹ bytes. The default sizes are illustrative and do not describe a particular model.",
    ],
  };
}

// ---------- Lithography ----------
export const LITHO_SOURCES = {
  krf: { name: "KrF deep ultraviolet, in air", wavelength_nm: 248, medium_index: 1, na: [0.5, 0.93], default_na: 0.8 },
  arf: { name: "ArF deep ultraviolet, in air", wavelength_nm: 193, medium_index: 1, na: [0.5, 0.93], default_na: 0.93 },
  arfi: { name: "ArF deep ultraviolet, water immersion", wavelength_nm: 193, medium_index: 1.44, na: [0.85, 1.35], default_na: 1.35 },
  euv: { name: "Extreme ultraviolet, in vacuum", wavelength_nm: 13.5, medium_index: 1, na: [0.25, 0.55], default_na: 0.33 },
} as const;
export type LithoSource = keyof typeof LITHO_SOURCES;
export interface LithoParams { source: LithoSource; na: number; k1: number; k2: number }
/** Smallest k1 at which one exposure can print dense, equal lines and spaces. */
export const K1_LIMIT = 0.25;

export function runLithography(p: LithoParams) {
  const { wavelength_nm: wl, medium_index: n, na: [lo, hi] } = LITHO_SOURCES[p.source];
  const na = Math.min(hi, Math.max(lo, p.na));
  const half = (x: number) => (p.k1 * wl) / x;
  // Exact form; for small NA in air it reduces to the textbook k2·λ/NA².
  const dof = (x: number) => (p.k2 * wl) / (2 * (n - Math.sqrt(n * n - x * x)));
  return {
    na, wavelength_nm: wl, half_pitch_nm: half(na), pitch_nm: 2 * half(na), limit_half_pitch_nm: (K1_LIMIT * wl) / na, depth_of_focus_nm: dof(na),
    sweep: Array.from({ length: 11 }, (_, i) => { const x = lo + ((hi - lo) * i) / 10; return { na: x, half_pitch_nm: half(x), depth_of_focus_nm: dof(x) }; }),
    formula: "half-pitch = k₁ × λ ÷ NA;  depth of focus = k₂ × λ ÷ (2 × (n − √(n² − NA²)))",
    assumptions: [
      "Textbook optics for dense, equal lines and spaces printed in one exposure. It says nothing about a specific machine, process or factory.",
      "k₁ and k₂ gather everything else: resist, illumination and mask techniques. For this pattern k₁ cannot go below 0.25; smaller features need several exposures.",
      "Refractive index n = 1 in air or vacuum and 1.44 for water at 193 nm.",
      "Process names such as “3 nm” are marketing labels, not measured half-pitches, so do not compare them with these results.",
    ],
  };
}
