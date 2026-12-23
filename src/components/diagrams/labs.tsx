"use client";
import { useMemo, useState } from "react";
import { runAdoption, runCompute, runEnergy, runNetwork, runSupply, runThroughput, networkEdges, SupplyParams, type NetworkParams } from "@/lib/sim/labs";
import { LineChart } from "./line-chart";

const fmt = (n: number, d = 1) => n.toLocaleString("en-US", { maximumFractionDigits: d });

function Slider({ label, value, set, min, max, step, unit, id }: { label: string; value: number; set: (n: number) => void; min: number; max: number; step: number; unit?: string; id: string }) {
  return (
    <div className="text-sm">
      <label htmlFor={id} className="flex justify-between font-medium"><span>{label}</span><span className="font-mono">{fmt(value, 3)}{unit ? ` ${unit}` : ""}</span></label>
      <div className="flex items-center gap-2">
        <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(+e.target.value)} className="w-full" />
        <input aria-label={`${label} exact value`} type="number" min={min} max={max} step={step} value={value} onChange={(e) => { const n = +e.target.value; if (Number.isFinite(n)) set(Math.min(max, Math.max(min, n))); }} className="w-24 rounded border border-paper-3 px-1.5 py-0.5 text-right font-mono text-xs" />
      </div>
    </div>
  );
}
function Assumptions({ items, formula }: { items: string[]; formula?: string }) {
  return (
    <div className="mt-3 rounded-lg bg-amber-soft/50 p-3 text-xs">
      {formula && <div className="mb-1 font-mono text-sm">{formula}</div>}
      <div className="font-semibold">Assumptions & limitations</div>
      <ul className="list-disc pl-4">{items.map((a) => <li key={a}>{a}</li>)}</ul>
    </div>
  );
}
const Stat = ({ label, value, unit }: { label: string; value: string; unit: string }) => (
  <div className="rounded-lg bg-paper p-3"><div className="text-xs text-muted">{label}</div><div className="font-mono text-lg font-semibold text-navy">{value} <span className="text-sm font-normal text-muted">{unit}</span></div></div>
);

// ---------- Energy ----------
export function EnergyLab() {
  const [p, setP] = useState({ it_power_kw: 1000, load_factor: 0.8, hours: 24, pue: 1.3 });
  const r = runEnergy(p);
  return (
    <div className="rounded-xl border border-paper-3 bg-white p-4" data-testid="energy-lab">
      <h3 className="mb-3 font-semibold text-navy">How much electricity does a computing facility use over a period?</h3>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-3">
          <Slider id="e-kw" label="Rated IT equipment power" unit="kW" value={p.it_power_kw} set={(v) => setP({ ...p, it_power_kw: v })} min={1} max={100000} step={1} />
          <Slider id="e-lf" label="Average load factor" value={p.load_factor} set={(v) => setP({ ...p, load_factor: v })} min={0.05} max={1} step={0.05} />
          <Slider id="e-h" label="Duration" unit="h" value={p.hours} set={(v) => setP({ ...p, hours: v })} min={1} max={8760} step={1} />
          <Slider id="e-pue" label="PUE (power usage effectiveness)" value={p.pue} set={(v) => setP({ ...p, pue: v })} min={1} max={2.5} step={0.01} />
        </div>
        <div className="grid grid-cols-2 gap-2 self-start" aria-live="polite">
          <Stat label="IT energy" value={fmt(r.it_energy_kwh, 0)} unit="kWh" />
          <Stat label="Facility energy" value={fmt(r.facility_energy_kwh, 0)} unit="kWh" />
          <Stat label="Facility energy" value={fmt(r.facility_energy_mwh, 2)} unit="MWh" />
          <Stat label="Overhead (cooling, conversion…)" value={fmt(r.overhead_kwh, 0)} unit="kWh" />
          <Stat label="Average facility power" value={fmt(r.average_facility_power_kw, 0)} unit="kW" />
        </div>
      </div>
      <div className="mt-4"><LineChart title="How sensitive is total energy to PUE? (other inputs held fixed)" xLabel="PUE (ratio)" yLabel="Facility energy (MWh)" series={[{ name: "Facility energy", color: "#0f766e", points: r.sensitivity.map((s) => ({ x: s.pue, y: s.facility_mwh })) }]} markers={[{ x: Math.min(2, p.pue), label: `your PUE ${p.pue}` }]} /></div>
      <Assumptions formula={r.formula} items={r.assumptions} />
      <p className="mt-2 text-xs text-muted">Power (kW) is a rate; energy (kWh) is power × time. 1 MWh = 1,000 kWh.</p>
    </div>
  );
}

// ---------- Compute (roofline) ----------
export function ComputeLab() {
  const [p, setP] = useState({ m: 4096, k: 4096, n: 1, bytes_per_element: 2 as 1 | 2 | 4, peak_tflops: 400, memory_bandwidth_gbs: 3000 });
  const r = runCompute(p);
  return (
    <div className="rounded-xl border border-paper-3 bg-white p-4">
      <h3 className="mb-3 font-semibold text-navy">Is a matrix multiplication limited by compute or by memory movement?</h3>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1 text-xs"><span className="font-medium">Presets:</span>
            <button className="chip bg-paper-2" onClick={() => setP({ ...p, m: 4096, k: 4096, n: 1 })}>Matrix × vector (like token-by-token inference)</button>
            <button className="chip bg-paper-2" onClick={() => setP({ ...p, m: 4096, k: 4096, n: 4096 })}>Big square matmul (like training)</button></div>
          <Slider id="c-m" label="M (rows of A)" value={p.m} set={(v) => setP({ ...p, m: Math.round(v) })} min={1} max={16384} step={1} />
          <Slider id="c-k" label="K (shared dimension)" value={p.k} set={(v) => setP({ ...p, k: Math.round(v) })} min={1} max={16384} step={1} />
          <Slider id="c-n" label="N (columns of B, e.g. batch)" value={p.n} set={(v) => setP({ ...p, n: Math.round(v) })} min={1} max={16384} step={1} />
          <div className="text-sm"><span className="font-medium">Bytes per element: </span>{([1, 2, 4] as const).map((b) => <button key={b} aria-pressed={p.bytes_per_element === b} onClick={() => setP({ ...p, bytes_per_element: b })} className={`chip ml-1 ${p.bytes_per_element === b ? "bg-navy text-white" : "bg-paper-2"}`}>{b}</button>)}</div>
          <Slider id="c-pk" label="Fictional device peak compute" unit="TFLOP/s" value={p.peak_tflops} set={(v) => setP({ ...p, peak_tflops: v })} min={1} max={2000} step={1} />
          <Slider id="c-bw" label="Fictional device memory bandwidth" unit="GB/s" value={p.memory_bandwidth_gbs} set={(v) => setP({ ...p, memory_bandwidth_gbs: v })} min={50} max={10000} step={50} />
        </div>
        <div className="grid grid-cols-2 gap-2 self-start" aria-live="polite">
          <Stat label="Arithmetic" value={fmt(r.flops / 1e9, 2)} unit="GFLOP" />
          <Stat label="Minimum data moved" value={fmt(r.bytes_moved / 1e6, 2)} unit="MB" />
          <Stat label="Arithmetic intensity" value={fmt(r.arithmetic_intensity, 2)} unit="FLOP/byte" />
          <Stat label="Ridge point" value={fmt(r.ridge_point, 1)} unit="FLOP/byte" />
          <Stat label="Attainable" value={fmt(r.attainable_tflops, 2)} unit="TFLOP/s" />
          <Stat label="Idealized time" value={fmt(r.estimated_seconds * 1e6, 2)} unit="µs" />
          <div className={`col-span-2 rounded-lg p-3 text-sm font-semibold ${r.bound === "compute-bound" ? "bg-teal-soft text-teal" : "bg-amber-soft text-amber"}`}>{r.bound === "compute-bound" ? "Compute-bound: arithmetic units are the limit." : "Memory-bandwidth-bound: waiting on data, not math."}</div>
        </div>
      </div>
      <div className="mt-4"><LineChart logX title="Roofline: attainable throughput vs arithmetic intensity (fictional device)" xLabel="Arithmetic intensity (FLOP/byte, log scale)" yLabel="Attainable (TFLOP/s)" series={[{ name: "Roofline", color: "#1d4ed8", points: r.roofline.map((q) => ({ x: q.intensity, y: q.attainable_tflops })) }]} markers={[{ x: Math.max(0.1, Math.min(r.arithmetic_intensity, 10 ** 3.8)), label: "this workload" }]} /></div>
      <Assumptions formula="FLOPs = 2·M·K·N;  bytes ≥ (MK + KN + MN)·b;  attainable = min(peak, intensity × bandwidth)" items={r.assumptions} />
    </div>
  );
}

// ---------- Supply (fictional) ----------
export function SupplyLab() {
  const [p, setP] = useState(SupplyParams.parse({}));
  const r = useMemo(() => runSupply(p), [p]);
  return (
    <div className="rounded-xl border border-paper-3 bg-white p-4" data-testid="supply-lab">
      <h3 className="mb-1 font-semibold text-navy">How do buffers, lead times and substitution affect aggregate throughput in a fictional network?</h3>
      <p className="mb-3 rounded bg-paper-2 p-2 text-xs"><strong>Synthetic scenario.</strong> Four generic stages (A→B→C→D) with made-up capacities. It is not a model of any real industry, company, facility or country.</p>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-3">
          <Slider id="s-dem" label="Base weekly demand" unit="units" value={p.base_demand} set={(v) => setP({ ...p, base_demand: v })} min={10} max={300} step={5} />
          <Slider id="s-buf" label="Initial buffer inventory per stage" unit="units" value={p.initial_buffer} set={(v) => setP({ ...p, initial_buffer: v })} min={0} max={800} step={10} />
          <div className="text-sm"><label htmlFor="s-stage" className="font-medium">Disrupted stage</label>
            <select id="s-stage" value={p.disrupted_stage} onChange={(e) => setP({ ...p, disrupted_stage: +e.target.value })} className="ml-2 rounded border border-paper-3 px-2 py-1"><option value={-1}>None</option>{r.stage_names.map((s, i) => <option key={i} value={i}>{s}</option>)}</select></div>
          <Slider id="s-sev" label="Capacity lost during disruption" value={p.disruption_severity} set={(v) => setP({ ...p, disruption_severity: v })} min={0} max={1} step={0.05} />
          <Slider id="s-dur" label="Disruption length" unit="weeks" value={p.disruption_weeks} set={(v) => setP({ ...p, disruption_weeks: Math.round(v) })} min={0} max={26} step={1} />
          <Slider id="s-sub" label="Share of lost capacity recovered by substitution" value={p.substitution} set={(v) => setP({ ...p, substitution: v })} min={0} max={1} step={0.05} />
          <Slider id="s-seed" label="Random seed (same seed ⇒ same result)" value={p.seed} set={(v) => setP({ ...p, seed: Math.round(v) })} min={0} max={1000} step={1} />
        </div>
        <div className="grid grid-cols-2 gap-2 self-start" aria-live="polite">
          <Stat label="Fill rate (delivered ÷ demand)" value={fmt(r.fill_rate * 100, 1)} unit="%" />
          <Stat label="Final backlog" value={fmt(r.final_backlog, 0)} unit="units" />
          <Stat label="Capacities (A/B/C/D)" value={p.capacities.join("/")} unit="units/wk" />
          <Stat label="Lead times (A/B/C/D)" value={p.lead_times.join("/")} unit="weeks" />
        </div>
      </div>
      <div className="mt-4"><LineChart title="Weekly demand, deliveries and backlog (synthetic units)" xLabel="Week" yLabel="Units" series={[
        { name: "Demand", color: "#94a3b8", dashed: true, points: r.series.map((s) => ({ x: s.week, y: s.demand })) },
        { name: "Delivered", color: "#0f766e", points: r.series.map((s) => ({ x: s.week, y: s.delivered })) },
        { name: "Backlog", color: "#b42344", points: r.series.map((s) => ({ x: s.week, y: s.backlog })) },
      ]} markers={p.disrupted_stage >= 0 && p.disruption_weeks > 0 ? [{ x: p.disruption_start + 1, label: "disruption starts" }] : []} /></div>
      <Assumptions items={r.assumptions} />
    </div>
  );
}

// ---------- Adoption ----------
export function AdoptionLab() {
  const [p, setP] = useState({ ceiling: 100, rate: 0.6, midpoint: 8, years: 20 });
  const r = runAdoption(p);
  return (
    <div className="rounded-xl border border-paper-3 bg-white p-4">
      <h3 className="mb-3 font-semibold text-navy">How does a technology spread under a logistic diffusion assumption?</h3>
      <div className="grid gap-4 md:grid-cols-[1fr_1.4fr]">
        <div className="space-y-3">
          <Slider id="a-k" label="Saturation level K" unit="% of potential adopters" value={p.ceiling} set={(v) => setP({ ...p, ceiling: v })} min={10} max={100} step={1} />
          <Slider id="a-r" label="Growth rate r" unit="per year" value={p.rate} set={(v) => setP({ ...p, rate: v })} min={0.1} max={2} step={0.05} />
          <Slider id="a-t0" label="Midpoint t₀" unit="years" value={p.midpoint} set={(v) => setP({ ...p, midpoint: v })} min={1} max={20} step={0.5} />
          <Stat label="Time from 10% to 90% of K" value={fmt(r.time_10_to_90, 1)} unit="years" />
        </div>
        <LineChart title="Adopters and yearly growth (scenario)" xLabel="Year" yLabel="% of potential adopters" series={[{ name: "Cumulative adopters", color: "#1d4ed8", points: r.series.map((s) => ({ x: s.year, y: s.adopters })) }, { name: "New adopters per year", color: "#0f766e", dashed: true, points: r.series.map((s) => ({ x: s.year, y: s.growth })) }]} />
      </div>
      <Assumptions formula={r.formula} items={r.assumptions} />
    </div>
  );
}

// ---------- Throughput / latency ----------
export function ThroughputLab() {
  const [p, setP] = useState({ base_step_ms: 20, per_sequence_ms: 0.6, max_batch: 128, latency_slo_ms: 60 });
  const r = runThroughput(p);
  return (
    <div className="rounded-xl border border-paper-3 bg-white p-4">
      <h3 className="mb-3 font-semibold text-navy">Why does batching raise throughput but also latency?</h3>
      <div className="grid gap-4 md:grid-cols-[1fr_1.4fr]">
        <div className="space-y-3">
          <Slider id="t-b" label="Fixed cost per decode step" unit="ms" value={p.base_step_ms} set={(v) => setP({ ...p, base_step_ms: v })} min={1} max={100} step={1} />
          <Slider id="t-s" label="Extra cost per sequence in batch" unit="ms" value={p.per_sequence_ms} set={(v) => setP({ ...p, per_sequence_ms: v })} min={0.05} max={5} step={0.05} />
          <Slider id="t-slo" label="Latency target per token" unit="ms" value={p.latency_slo_ms} set={(v) => setP({ ...p, latency_slo_ms: v })} min={5} max={300} step={5} />
          <div aria-live="polite">{r.best_batch_within_slo ? <Stat label={`Largest batch meeting ${p.latency_slo_ms} ms`} value={`${r.best_batch_within_slo.batch} → ${fmt(r.best_batch_within_slo.tokens_per_second, 0)}`} unit="tokens/s" /> : <Stat label="No batch meets the target" value="—" unit="" />}</div>
        </div>
        <div className="space-y-2">
          <LineChart title="Throughput vs batch size (synthetic)" xLabel="Batch size (sequences)" yLabel="Tokens per second" series={[{ name: "Throughput", color: "#0f766e", points: r.series.map((s) => ({ x: s.batch, y: s.tokens_per_second })) }]} height={180} />
          <LineChart title="Per-token latency vs batch size (synthetic)" xLabel="Batch size (sequences)" yLabel="ms per step" series={[{ name: "Latency", color: "#b42344", points: r.series.map((s) => ({ x: s.batch, y: s.step_latency_ms })) }, { name: "Target", color: "#94a3b8", dashed: true, points: r.series.map((s) => ({ x: s.batch, y: p.latency_slo_ms })) }]} height={180} />
        </div>
      </div>
      <Assumptions formula={r.formula} items={r.assumptions} />
    </div>
  );
}

// ---------- Network ----------
export function NetworkLab() {
  const [p, setP] = useState<NetworkParams>({ topology: "mesh-with-bridge", remove: null, seed: 7 });
  const r = runNetwork(p);
  const all = "ABCDEFGHIJKL".split("");
  const pos = Object.fromEntries(all.map((l, i) => [l, [200 + 150 * Math.cos((2 * Math.PI * i) / 12), 160 + 130 * Math.sin((2 * Math.PI * i) / 12)]]));
  const maxB = Math.max(...r.nodes.map((n) => n.betweenness), 1);
  const baseEdges = networkEdges(p.topology, p.seed);
  return (
    <div className="rounded-xl border border-paper-3 bg-white p-4">
      <h3 className="mb-1 font-semibold text-navy">Which nodes hold an abstract network together?</h3>
      <p className="mb-3 text-xs text-muted">Generic letter nodes on an abstract teaching graph — not any real system.</p>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <label htmlFor="n-top" className="font-medium">Topology</label>
        <select id="n-top" value={p.topology} onChange={(e) => setP({ ...p, topology: e.target.value as NetworkParams["topology"], remove: null })} className="rounded border border-paper-3 px-2 py-1"><option value="hub-and-spoke">Hub and spoke</option><option value="ring">Ring</option><option value="mesh-with-bridge">Two clusters + bridge</option><option value="random">Random (seeded)</option></select>
        <span className="ml-2">Remove a node:</span>
        {all.map((l) => <button key={l} aria-pressed={p.remove === l} onClick={() => setP({ ...p, remove: p.remove === l ? null : l })} className={`chip ${p.remove === l ? "bg-rose text-white" : "bg-paper-2"}`}>{l}</button>)}
      </div>
      <div className="grid gap-4 md:grid-cols-[400px_1fr]">
        <svg viewBox="0 0 400 320" className="w-full rounded bg-paper" role="img" aria-label={`${r.components} connected component(s); largest has ${r.largest_component} nodes`}>
          {baseEdges.map(([a, b], i) => { const gone = a === p.remove || b === p.remove; return <line key={i} x1={pos[a][0]} y1={pos[a][1]} x2={pos[b][0]} y2={pos[b][1]} stroke={gone ? "#fca5a5" : "#94a3b8"} strokeDasharray={gone ? "3 3" : undefined} />; })}
          {all.map((l) => { const n = r.nodes.find((x) => x.id === l); return <g key={l}><circle cx={pos[l][0]} cy={pos[l][1]} r={n ? 10 + 12 * (n.betweenness / maxB) : 10} fill={n ? `rgba(15,118,110,${0.3 + 0.7 * (n.betweenness / maxB)})` : "#fecaca"} stroke="#fff" /><text x={pos[l][0]} y={pos[l][1] + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#14213d">{l}</text></g>; })}
        </svg>
        <div className="text-sm" aria-live="polite">
          <div className="grid grid-cols-2 gap-2"><Stat label="Connected components" value={String(r.components)} unit="" /><Stat label="Largest component" value={String(r.largest_component)} unit="nodes" /></div>
          <table className="data mt-3"><thead><tr><th>Node</th><th>Degree</th><th>Betweenness</th></tr></thead><tbody>{[...r.nodes].sort((a, b) => b.betweenness - a.betweenness).slice(0, 6).map((n) => <tr key={n.id}><td>{n.id}</td><td>{n.degree}</td><td>{n.betweenness}</td></tr>)}</tbody></table>
          <p className="mt-2 text-muted">Degree counts direct links. Betweenness counts how often a node lies on shortest paths between others; high-betweenness nodes are bridges. Remove one and see whether the network splits. Circle size = betweenness.</p>
        </div>
      </div>
    </div>
  );
}
