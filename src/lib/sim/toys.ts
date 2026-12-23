/** Pure logic for the V7 algorithm explainers (toy, deterministic). */

export function matmul(a: number[][], b: number[][]): number[][] {
  return a.map((row) => b[0].map((_, j) => row.reduce((s, v, k) => s + v * b[k][j], 0)));
}

export function softmax(xs: number[]): number[] {
  const m = Math.max(...xs);
  const e = xs.map((x) => Math.exp(x - m));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((x) => x / s);
}

/** Scaled dot-product attention weights for toy query/key vectors. */
export function attentionWeights(q: number[][], k: number[][]): number[][] {
  const d = q[0].length;
  return q.map((qi) => softmax(k.map((kj) => qi.reduce((s, v, i) => s + v * kj[i], 0) / Math.sqrt(d))));
}

/** Illustrative 2-D loss surface: an elongated bowl, minimum at (1, -0.5). */
export const loss2d = (x: number, y: number) => 0.5 * (x - 1) ** 2 + 2 * (y + 0.5) ** 2;
export const grad2d = (x: number, y: number): [number, number] => [x - 1, 4 * (y + 0.5)];
export function gradientDescent(start: [number, number], lr: number, steps: number) {
  const path: { x: number; y: number; loss: number }[] = [];
  let [x, y] = start;
  for (let i = 0; i <= steps; i++) {
    const l = loss2d(x, y);
    path.push({ x, y, loss: l });
    if (!Number.isFinite(l) || Math.abs(x) > 1e6) break;
    const [gx, gy] = grad2d(x, y);
    x -= lr * gx; y -= lr * gy;
  }
  return path;
}

/** Tiny forward pass: 2 inputs → 3 hidden (ReLU) → 1 output (sigmoid), fixed weights. */
export const FORWARD_WEIGHTS = {
  w1: [[0.8, -0.4], [0.3, 0.9], [-0.6, 0.5]],
  b1: [0.1, -0.2, 0.05],
  w2: [1.2, -0.7, 0.9],
  b2: -0.1,
};
export function forwardPass(x: [number, number], w = FORWARD_WEIGHTS) {
  const z1 = w.w1.map((row, i) => row[0] * x[0] + row[1] * x[1] + w.b1[i]);
  const h = z1.map((z) => Math.max(0, z));
  const z2 = h.reduce((s, v, i) => s + v * w.w2[i], w.b2);
  const y = 1 / (1 + Math.exp(-z2));
  return { z1, h, z2, y };
}

/** Deterministic teaching tokenizer: greedy longest-match over a tiny subword vocabulary. */
export const TOY_VOCAB = ["the", "chip", "s", "ing", "learn", "model", "data", "center", "gpu", "memory", "power", "un", "token", "ize", "er", "a", "i", " ", ".", ","];
export function toyTokenize(text: string): { token: string; id: number }[] {
  const out: { token: string; id: number }[] = [];
  const s = text.toLowerCase().slice(0, 200);
  let i = 0;
  const vocab = [...TOY_VOCAB].sort((a, b) => b.length - a.length);
  while (i < s.length) {
    const hit = vocab.find((v) => s.startsWith(v, i));
    if (hit) { out.push({ token: hit, id: TOY_VOCAB.indexOf(hit) }); i += hit.length; }
    else { out.push({ token: s[i], id: 1000 + s.charCodeAt(i) }); i++; } // byte-level fallback
  }
  return out;
}
/** Deterministic toy embedding: hash token into a 2-D point (for visualization only, no semantics). */
export function toyEmbedding(token: string): [number, number] {
  let h = 2166136261;
  for (const c of token) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return [((h >>> 0) % 1000) / 1000, (((h >>> 10) >>> 0) % 1000) / 1000];
}

/** Gridworld value iteration (4×4, goal +1, pit −1, step cost). */
export interface Grid { size: number; goal: [number, number]; pit: [number, number]; walls: [number, number][] }
export const DEFAULT_GRID: Grid = { size: 4, goal: [0, 3], pit: [1, 3], walls: [[1, 1]] };
const ACTIONS: [number, number, string][] = [[-1, 0, "↑"], [1, 0, "↓"], [0, -1, "←"], [0, 1, "→"]];
export function valueIteration(grid: Grid, gamma: number, stepCost: number, iterations: number) {
  const { size } = grid;
  const isWall = (r: number, c: number) => grid.walls.some(([a, b]) => a === r && b === c);
  const terminal = (r: number, c: number) => (r === grid.goal[0] && c === grid.goal[1] ? 1 : r === grid.pit[0] && c === grid.pit[1] ? -1 : null);
  let V = Array.from({ length: size }, () => Array(size).fill(0));
  for (let it = 0; it < iterations; it++) {
    const nv = V.map((row) => [...row]);
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
      if (isWall(r, c)) continue;
      const t = terminal(r, c);
      if (t !== null) { nv[r][c] = t; continue; }
      nv[r][c] = Math.max(...ACTIONS.map(([dr, dc]) => {
        let nr = r + dr, nc = c + dc;
        if (nr < 0 || nc < 0 || nr >= size || nc >= size || isWall(nr, nc)) { nr = r; nc = c; }
        return -stepCost + gamma * V[nr][nc];
      }));
    }
    V = nv;
  }
  const policy = V.map((row, r) => row.map((_, c) => {
    if (isWall(r, c) || terminal(r, c) !== null) return "";
    let best = -Infinity, arrow = "";
    for (const [dr, dc, a] of ACTIONS) {
      let nr = r + dr, nc = c + dc;
      if (nr < 0 || nc < 0 || nr >= size || nc >= size || isWall(nr, nc)) { nr = r; nc = c; }
      if (V[nr][nc] > best) { best = V[nr][nc]; arrow = a; }
    }
    return arrow;
  }));
  return { V, policy };
}

/** 1-D sensor fusion: inverse-variance weighted combination (static Kalman update). */
export function fuse(a: { value: number; variance: number }, b: { value: number; variance: number }) {
  const w = b.variance / (a.variance + b.variance);
  return { value: w * a.value + (1 - w) * b.value, variance: (a.variance * b.variance) / (a.variance + b.variance), weight_a: w };
}
