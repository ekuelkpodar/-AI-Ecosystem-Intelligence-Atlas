"use client";
import { useState } from "react";
import { K1_LIMIT, LITHO_SOURCES, runKvCache, runLithography, runMoe, runQuantization, type LithoSource } from "@/lib/sim/explainers";
import { Assumptions, fmt, Slider, Stat } from "./controls";
import { LineChart } from "./line-chart";

const Panel = ({ title, children }: { title: string; children: React.ReactNode }) => <div className="rounded-xl border border-paper-3 bg-white p-4"><h3 className="mb-3 font-semibold text-navy">{title}</h3>{children}</div>;
const pct = (x: number) => `${fmt(x * 100, 1)}%`;

export function MoeRouter() {
  const [p, setP] = useState({ experts: 8, top_k: 2, capacity_factor: 1.25, expert_params_m: 100, shared_params_m: 200 });
  const r = runMoe(p);
  const most = Math.max(...r.load, r.capacity);
  return (
    <Panel title="Each token is sent to only a few experts">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-3">
          <Slider id="moe-e" label="Experts (E)" value={p.experts} set={(v) => setP({ ...p, experts: Math.round(v), top_k: Math.min(p.top_k, Math.round(v)) })} min={2} max={16} step={1} />
          <Slider id="moe-k" label="Experts used per token (k)" value={p.top_k} set={(v) => setP({ ...p, top_k: Math.round(v) })} min={1} max={Math.min(4, p.experts)} step={1} />
          <Slider id="moe-c" label="Capacity factor (room per expert)" value={p.capacity_factor} set={(v) => setP({ ...p, capacity_factor: v })} min={1} max={3} step={0.25} />
          <Slider id="moe-s" label="Size of one expert" unit="million parameters" value={p.expert_params_m} set={(v) => setP({ ...p, expert_params_m: v })} min={10} max={1000} step={10} />
          <Slider id="moe-sh" label="Shared by all tokens" unit="million parameters" value={p.shared_params_m} set={(v) => setP({ ...p, shared_params_m: v })} min={0} max={2000} step={50} />
        </div>
        <div className="grid grid-cols-2 gap-2 self-start" aria-live="polite">
          <Stat label="Parameters held in memory" value={fmt(r.total_params_m, 0)} unit="million" />
          <Stat label="Parameters used per token" value={fmt(r.active_params_m, 0)} unit="million" />
          <Stat label="Share used per token" value={pct(r.active_share)} unit="" />
          <Stat label="Dropped assignments" value={`${r.dropped} of ${r.assignments}`} unit="" />
        </div>
      </div>
      <h4 className="mt-4 text-sm font-semibold">Load per expert (each can take {r.capacity} {r.capacity === 1 ? "token" : "tokens"})</h4>
      <ul className="mt-1 space-y-1 text-xs">{r.load.map((n, e) => (
        <li key={e} className="flex items-center gap-2"><span className="w-16">Expert {e + 1}</span><span className="h-3 flex-1 rounded bg-paper-2"><span className={`block h-3 rounded ${n >= r.capacity ? "bg-amber" : "bg-teal"}`} style={{ width: `${(n / most) * 100}%` }} /></span><span className="w-20 font-mono">{n} {n >= r.capacity ? "(full)" : ""}</span></li>
      ))}</ul>
      <div className="mt-3 overflow-x-auto" tabIndex={0} role="region" aria-label="Routing table"><table className="data"><thead><tr><th>Token</th><th>Sent to (share of the output)</th></tr></thead>
        <tbody>{r.routes.map((t, i) => <tr key={i}><th scope="row">{t.token}</th><td>{t.chosen.map((c) => `Expert ${c.expert + 1} (${pct(c.weight)}${c.dropped ? ", dropped: full" : ""})`).join(", ")}</td></tr>)}</tbody></table></div>
      <Assumptions formula={r.formula} items={r.assumptions} />
    </Panel>
  );
}

export function QuantizationViz() {
  const [p, setP] = useState({ bits: 4, outlier: false, group_size: 64, model_params_b: 7 });
  const r = runQuantization(p);
  const span = Math.max(...r.weights.map(Math.abs)) * 1.05;
  const x = (v: number) => 10 + ((v + span) / (2 * span)) * 540;
  const shown = r.levels <= 31 && r.groups.length === 1;
  return (
    <Panel title="Rounding 64 example weights to fewer levels">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-3">
          <Slider id="q-b" label="Bits per weight" value={p.bits} set={(v) => setP({ ...p, bits: Math.round(v) })} min={2} max={8} step={1} />
          <Slider id="q-m" label="Model size" unit="billion parameters" value={p.model_params_b} set={(v) => setP({ ...p, model_params_b: v })} min={1} max={500} step={1} />
          <div className="text-sm"><span className="font-medium">Weights that share one scale: </span>{[64, 32, 16].map((g) => <button key={g} type="button" aria-pressed={p.group_size === g} onClick={() => setP({ ...p, group_size: g })} className={`chip ml-1 ${p.group_size === g ? "bg-navy text-white" : "bg-paper-2"}`}>{g}</button>)}</div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.outlier} onChange={(e) => setP({ ...p, outlier: e.target.checked })} /> Add one weight much larger than the rest</label>
        </div>
        <div className="grid grid-cols-2 gap-2 self-start" aria-live="polite">
          <Stat label="Available levels" value={fmt(r.levels, 0)} unit="" />
          <Stat label="Typical (RMS) error" value={pct(r.relative_error)} unit="of weight size" />
          <Stat label="Weights rounded to zero" value={`${r.zeroed} of 64`} unit="" />
          <Stat label="Memory for weights" value={fmt(r.memory_gb, 2)} unit={`GB (16-bit: ${fmt(r.baseline_gb, 1)})`} />
        </div>
      </div>
      <svg viewBox="0 0 560 110" className="mt-4 w-full" role="img" aria-label={`Each weight moves from its original value to the nearest of ${r.levels} levels. Exact values are in the table below.`}>
        {shown && Array.from({ length: r.levels }, (_, i) => (i - (r.levels - 1) / 2) * r.groups[0].step).map((l, i) => <line key={i} x1={x(l)} x2={x(l)} y1="14" y2="96" stroke="#e4dccb" />)}
        <text x="10" y="10" fontSize="10" fill="#4f5a6e">Original</text><text x="10" y="107" fontSize="10" fill="#4f5a6e">Stored</text>
        {r.weights.map((w, i) => <g key={i}><line x1={x(w)} y1="26" x2={x(r.restored[i])} y2="84" stroke="#0f766e" strokeOpacity="0.45" /><circle cx={x(w)} cy="26" r="2.5" fill="#1d4ed8" /><circle cx={x(r.restored[i])} cy="84" r="3" fill="#b42344" /></g>)}
      </svg>
      <p className="text-xs text-muted">Many lines meeting at one point means different weights became the same stored value.</p>
      <details className="mt-2 text-xs"><summary className="cursor-pointer text-muted">Data table (first 16 weights; no unit)</summary><table className="data"><thead><tr><th>Weight</th><th>Original</th><th>Stored</th><th>Error</th></tr></thead><tbody>{r.weights.slice(0, 16).map((w, i) => <tr key={i}><th scope="row">{i + 1}</th><td>{w.toFixed(4)}</td><td>{r.restored[i].toFixed(4)}</td><td>{(r.restored[i] - w).toFixed(4)}</td></tr>)}</tbody></table></details>
      <Assumptions formula={r.formula} items={r.assumptions} />
    </Panel>
  );
}

export function KvCacheViz() {
  const [p, setP] = useState({ layers: 32, heads: 32, kv_heads: 8, head_dim: 128, bytes_per_value: 2, context_tokens: 8192, sequences: 16, memory_gb: 40 });
  const r = runKvCache(p);
  const set = (k: keyof typeof p) => (v: number) => setP({ ...p, [k]: v });
  return (
    <Panel title="The cache grows with every token of every conversation">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-3">
          <Slider id="kv-t" label="Tokens per sequence" unit="tokens" value={p.context_tokens} set={set("context_tokens")} min={512} max={131072} step={512} />
          <Slider id="kv-s" label="Sequences served at once" value={p.sequences} set={set("sequences")} min={1} max={128} step={1} />
          <Slider id="kv-l" label="Layers" value={p.layers} set={set("layers")} min={1} max={128} step={1} />
          <Slider id="kv-m" label="Memory set aside for the cache" unit="GB" value={p.memory_gb} set={set("memory_gb")} min={1} max={512} step={1} />
          <div className="text-sm"><span className="font-medium">Key/value heads (of 32 attention heads): </span>{[[32, "32, full"], [8, "8, grouped"], [1, "1, shared"]].map(([h, label]) => <button key={h} type="button" aria-pressed={p.kv_heads === h} onClick={() => setP({ ...p, kv_heads: h as number })} className={`chip ml-1 ${p.kv_heads === h ? "bg-navy text-white" : "bg-paper-2"}`}>{label}</button>)}</div>
          <div className="text-sm"><span className="font-medium">Bytes per value: </span>{[2, 1].map((b) => <button key={b} type="button" aria-pressed={p.bytes_per_value === b} onClick={() => setP({ ...p, bytes_per_value: b })} className={`chip ml-1 ${p.bytes_per_value === b ? "bg-navy text-white" : "bg-paper-2"}`}>{b}</button>)}</div>
        </div>
        <div className="grid grid-cols-2 gap-2 self-start" aria-live="polite">
          <Stat label="Added per token" value={fmt(r.bytes_per_token / 1e6, 3)} unit="MB" />
          <Stat label="One full sequence" value={fmt(r.per_sequence_gb, 2)} unit="GB" />
          <Stat label="All sequences" value={fmt(r.total_gb, 1)} unit="GB" />
          <Stat label="Saved by sharing heads" value={pct(r.saving_vs_full)} unit="" />
          <div className={`col-span-2 rounded-lg p-3 text-sm font-semibold ${r.fits ? "bg-teal-soft text-teal" : "bg-amber-soft text-amber"}`}>{r.fits ? "Fits in the memory set aside." : "Does not fit."} Room for {fmt(r.max_tokens_per_sequence, 0)} tokens per sequence.</div>
        </div>
      </div>
      <div className="mt-4"><LineChart title="Cache size as sequences get longer" xLabel="Tokens per sequence" yLabel="Cache for all sequences (GB)" series={[{ name: `${r.kv_heads} KV heads (chosen)`, color: "#0f766e", points: r.growth.map((g) => ({ x: g.tokens, y: g.chosen_gb })) }, { name: "32 KV heads (full)", color: "#b42344", dashed: true, points: r.growth.map((g) => ({ x: g.tokens, y: g.full_gb })) }]} /></div>
      <Assumptions formula={r.formula} items={[...r.assumptions, `Head size is fixed at ${p.head_dim} values.`]} />
    </Panel>
  );
}

export function LithographyCalc() {
  const [p, setP] = useState<{ source: LithoSource; na: number; k1: number; k2: number }>({ source: "euv", na: 0.33, k1: 0.4, k2: 0.5 });
  const src = LITHO_SOURCES[p.source], r = runLithography(p);
  return (
    <Panel title="Shorter wavelength or larger aperture prints finer lines, but focus gets shallower">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-3">
          <div className="text-sm"><label htmlFor="li-s" className="font-medium">Light source</label><select id="li-s" value={p.source} onChange={(e) => { const s = e.target.value as LithoSource; setP({ ...p, source: s, na: LITHO_SOURCES[s].default_na }); }} className="mt-1 w-full min-w-0 rounded-md border border-paper-3 bg-white px-2 py-1.5">{Object.entries(LITHO_SOURCES).map(([k, s]) => <option key={k} value={k}>{s.name} ({s.wavelength_nm} nm)</option>)}</select></div>
          <Slider id="li-na" label="Numerical aperture (NA)" value={r.na} set={(v) => setP({ ...p, na: v })} min={src.na[0]} max={src.na[1]} step={0.01} />
          <Slider id="li-k1" label="Process factor k₁" value={p.k1} set={(v) => setP({ ...p, k1: v })} min={K1_LIMIT} max={0.8} step={0.01} />
          <Slider id="li-k2" label="Focus factor k₂" value={p.k2} set={(v) => setP({ ...p, k2: v })} min={0.3} max={1} step={0.05} />
        </div>
        <div className="grid grid-cols-2 gap-2 self-start" aria-live="polite">
          <Stat label="Half-pitch (one line)" value={fmt(r.half_pitch_nm, 1)} unit="nm" />
          <Stat label="Pitch (line + space)" value={fmt(r.pitch_nm, 1)} unit="nm" />
          <Stat label="Single-exposure limit (k₁ = 0.25)" value={fmt(r.limit_half_pitch_nm, 1)} unit="nm" />
          <Stat label="Depth of focus" value={fmt(r.depth_of_focus_nm, 0)} unit="nm" />
        </div>
      </div>
      <div className="mt-4"><LineChart title="Aperture trade-off for this light source" xLabel="Numerical aperture" yLabel="nm" series={[{ name: "Half-pitch", color: "#1d4ed8", points: r.sweep.map((s) => ({ x: s.na, y: s.half_pitch_nm })) }, { name: "Depth of focus", color: "#9a5b00", dashed: true, points: r.sweep.map((s) => ({ x: s.na, y: s.depth_of_focus_nm })) }]} markers={[{ x: r.na, label: `NA ${fmt(r.na, 2)}` }]} /></div>
      <Assumptions formula={r.formula} items={r.assumptions} />
    </Panel>
  );
}
