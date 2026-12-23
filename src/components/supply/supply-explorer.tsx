"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import type { SupplyChain } from "@/lib/schema";

const LANES = ["materials", "equipment", "design", "manufacturing", "hardware", "infrastructure", "software", "applications"] as const;
const LANE_COLOR: Record<string, string> = { materials: "#8a5a2b", equipment: "#8a6a10", design: "#7a5a00", manufacturing: "#356f3e", hardware: "#1f6f6a", infrastructure: "#2f5f9a", software: "#4a55b0", applications: "#7a4aa8" };
const EDGE_STYLE: Record<string, { dash?: string; color: string; label: string }> = {
  material_flow: { color: "#475569", label: "Physical goods (conceptual, unquantified)" },
  conceptual_dependency: { color: "#94a3b8", dash: "5 4", label: "Conceptual dependency" },
  service_dependency: { color: "#0f766e", dash: "2 3", label: "Service / utility dependency" },
};
const CW = 168, RH = 92, NW = 140, NH = 54, PADX = 16, PADY = 28;

interface EntityRef { id: string; slug: string; name: string }

export function SupplyExplorer({ data, entities, domainNames }: { data: SupplyChain; entities: Record<string, EntityRef>; domainNames: Record<string, string> }) {
  const sp = useSearchParams();
  const router = useRouter();
  const [category, setCategory] = useState<string | null>(sp.get("category"));
  const [selected, setSelected] = useState<string | null>(sp.get("stage"));
  const [kinds, setKinds] = useState<Set<string>>(new Set(Object.keys(EDGE_STYLE)));
  const [lane, setLane] = useState<string>("all");
  const [domain, setDomain] = useState<string>("all");
  const [view, setView] = useState<"diagram" | "list">("diagram");
  const ordered = useMemo(() => [...data.stages].sort((a, b) => a.order - b.order || LANES.indexOf(a.lane) - LANES.indexOf(b.lane)), [data.stages]);
  const [step, setStep] = useState<number | null>(null);

  const cat = data.categories.find((c) => c.id === category) ?? null;
  const pos = useMemo(() => {
    const cellCount = new Map<string, number>();
    const m = new Map<string, { x: number; y: number }>();
    const maxOrder = Math.max(...data.stages.map((s) => s.order));
    for (const s of ordered) {
      const key = `${s.order}|${s.lane}`;
      const k = cellCount.get(key) ?? 0; cellCount.set(key, k + 1);
      m.set(s.id, { x: PADX + (s.order - 1) * CW + k * 14, y: PADY + LANES.indexOf(s.lane) * RH + k * (NH + 6) * 0.0 + k * 34 });
    }
    return { m, width: PADX * 2 + maxOrder * CW, height: PADY + LANES.length * RH + 30 };
  }, [ordered, data.stages]);

  const visibleStage = (id: string) => {
    const s = data.stages.find((x) => x.id === id)!;
    return (lane === "all" || s.lane === lane) && (domain === "all" || s.domains.includes(domain));
  };
  const role = (id: string): "path" | "up" | "down" | "none" | null => {
    if (!cat) return null;
    if (cat.stages.includes(id)) return "path";
    if (cat.upstream.includes(id)) return "up";
    if (cat.downstream.includes(id)) return "down";
    return "none";
  };
  const stepId = step !== null ? ordered[step]?.id : null;
  const sel = data.stages.find((s) => s.id === (selected ?? stepId)) ?? null;
  const inbound = sel ? data.edges.filter((e) => e.to === sel.id) : [];
  const outbound = sel ? data.edges.filter((e) => e.from === sel.id) : [];
  const name = (id: string) => data.stages.find((s) => s.id === id)?.name ?? id;
  const allDomains = [...new Set(data.stages.flatMap((s) => s.domains))].sort();

  const pick = (c: string | null) => { setCategory(c); const u = new URLSearchParams(sp.toString()); if (c) u.set("category", c); else u.delete("category"); router.replace(`/supply-chain?${u}`, { scroll: false }); };

  return (
    <div>
      <div className="mb-4">
        <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted">Follow a technology category</div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Technology category">
          <button aria-pressed={!category} onClick={() => pick(null)} className={`chip px-3 py-1 text-sm ${!category ? "bg-navy text-white" : "bg-white border border-paper-3"}`}>Whole chain</button>
          {data.categories.map((c) => <button key={c.id} aria-pressed={category === c.id} onClick={() => pick(c.id)} className={`chip px-3 py-1 text-sm ${category === c.id ? "bg-navy text-white" : "bg-white border border-paper-3"}`}>{c.name}</button>)}
        </div>
      </div>

      {cat && (
        <div className="card mb-4 p-4">
          <h2 className="font-serif text-lg font-semibold text-navy">{cat.name}</h2>
          <p className="text-sm">{cat.summary}</p>
          <div className="mt-2 grid gap-3 text-sm md:grid-cols-3">
            <div><div className="text-xs font-semibold uppercase text-muted">Upstream inputs</div>{cat.upstream.map((s) => <div key={s}>↑ {name(s)}</div>)}</div>
            <div><div className="text-xs font-semibold uppercase text-muted">Path</div>{cat.stages.map((s, i) => <div key={s}>{i + 1}. {name(s)}</div>)}</div>
            <div><div className="text-xs font-semibold uppercase text-muted">Downstream uses</div>{cat.downstream.map((s) => <div key={s}>↓ {name(s)}</div>)}</div>
          </div>
          <p className="mt-2 rounded bg-paper-2 p-2 text-sm"><strong>Where paths converge:</strong> {cat.convergence_note}</p>
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-end gap-3 text-sm">
        <div><label className="block text-xs font-semibold text-muted" htmlFor="sc-lane">Lane</label>
          <select id="sc-lane" value={lane} onChange={(e) => setLane(e.target.value)} className="rounded-md border border-paper-3 bg-white px-2 py-1.5"><option value="all">All lanes</option>{LANES.map((l) => <option key={l} value={l}>{l}</option>)}</select></div>
        <div><label className="block text-xs font-semibold text-muted" htmlFor="sc-dom">Domain</label>
          <select id="sc-dom" value={domain} onChange={(e) => setDomain(e.target.value)} className="rounded-md border border-paper-3 bg-white px-2 py-1.5"><option value="all">All domains</option>{allDomains.map((d) => <option key={d} value={d}>{d} {domainNames[d]}</option>)}</select></div>
        <fieldset className="flex flex-wrap gap-3"><legend className="text-xs font-semibold text-muted">Edge types</legend>
          {Object.entries(EDGE_STYLE).map(([k, v]) => (
            <label key={k} className="flex items-center gap-1.5"><input type="checkbox" checked={kinds.has(k)} onChange={() => { const n = new Set(kinds); if (n.has(k)) n.delete(k); else n.add(k); setKinds(n); }} />
              <svg width="26" height="8" aria-hidden><line x1="0" y1="4" x2="26" y2="4" stroke={v.color} strokeWidth="2" strokeDasharray={v.dash} /></svg>{v.label}</label>
          ))}
        </fieldset>
        <div className="flex max-w-full flex-wrap items-center gap-1.5 sm:ml-auto">
          <button className="btn btn-ghost py-1 text-sm" onClick={() => { setStep((s) => (s === null ? 0 : Math.max(0, s - 1))); setSelected(null); }}>◀ Prev</button>
          <span className="text-xs text-muted" aria-live="polite">{step === null ? "Walkthrough" : `Step ${step + 1}/${ordered.length}`}</span>
          <button className="btn btn-primary py-1 text-sm" onClick={() => { setStep((s) => (s === null ? 0 : Math.min(ordered.length - 1, s + 1))); setSelected(null); }}>{step === null ? "Start walkthrough" : "Next ▶"}</button>
          <div role="tablist" aria-label="Supply chain view" className="inline-flex rounded-lg border border-paper-3 bg-white p-0.5">
            {(["diagram", "list"] as const).map((v) => <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)} className={`rounded-md px-2.5 py-1 ${view === v ? "bg-navy text-white" : "text-muted"}`}>{v === "diagram" ? "Diagram" : "Text"}</button>)}
          </div>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_22rem]">
        <div className="min-w-0">
          <h2 className="mb-1 text-sm font-semibold text-navy">Which stages depend on which? <span className="font-normal text-muted">Conceptual dependency diagram — line widths and positions encode no quantities.</span></h2>
          {view === "diagram" ? (
            <div className="overflow-x-auto rounded-xl border border-paper-3 bg-white" tabIndex={0} role="region" aria-label="Supply chain table">
              <svg width={pos.width} height={pos.height} role="img" aria-label="Conceptual supply chain diagram from natural resources to applications. Use the Text view for a full list." className="block">
                <defs>{Object.entries(EDGE_STYLE).map(([k, v]) => <marker key={k} id={`arr-${k}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill={v.color} /></marker>)}</defs>
                {LANES.map((l, i) => <g key={l}><rect x={0} y={PADY + i * RH - 12} width={pos.width} height={RH} fill={i % 2 ? "#fbfaf6" : "#ffffff"} /><text x={6} y={PADY + i * RH - 1} fontSize="9" fill={LANE_COLOR[l]} fontWeight="700" style={{ textTransform: "uppercase" }}>{l}</text></g>)}
                {data.edges.filter((e) => kinds.has(e.kind)).map((e, i) => {
                  const a = pos.m.get(e.from), b = pos.m.get(e.to); if (!a || !b) return null;
                  const st = EDGE_STYLE[e.kind];
                  const x1 = a.x + NW, y1 = a.y + NH / 2, x2 = b.x, y2 = b.y + NH / 2;
                  const back = x2 <= x1;
                  const d = back ? `M${a.x + NW / 2},${a.y + NH} C${a.x + NW / 2},${a.y + NH + 40} ${b.x + NW / 2},${b.y + NH + 40} ${b.x + NW / 2},${b.y + NH}` : `M${x1},${y1} C${x1 + 40},${y1} ${x2 - 40},${y2} ${x2},${y2}`;
                  const active = sel && (e.from === sel.id || e.to === sel.id);
                  const dim = (cat && !(role(e.from) !== "none" && role(e.to) !== "none")) || !visibleStage(e.from) || !visibleStage(e.to);
                  return <path key={i} d={d} fill="none" stroke={active ? "#1d4ed8" : st.color} strokeWidth={active ? 2.5 : 1.4} strokeDasharray={st.dash} opacity={dim ? 0.12 : 1} markerEnd={`url(#arr-${e.kind})`}><title>{`${name(e.from)} → ${name(e.to)}: ${e.label} (${e.kind.replace("_", " ")}, ${e.evidence_status})`}</title></path>;
                })}
                {ordered.map((s) => {
                  const p = pos.m.get(s.id)!; const r = role(s.id); const isSel = sel?.id === s.id;
                  const dim = r === "none" || !visibleStage(s.id);
                  return (
                    <g key={s.id} transform={`translate(${p.x},${p.y})`} opacity={dim ? 0.3 : 1} tabIndex={0} role="button" aria-label={`${s.name}. ${s.description}`} aria-pressed={isSel}
                      onClick={() => { setSelected(s.id); setStep(null); }} onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); setSelected(s.id); setStep(null); } if (ev.key === "Escape") setSelected(null); }} style={{ cursor: "pointer" }}>
                      <rect width={NW} height={NH} rx="8" fill={r === "path" ? LANE_COLOR[s.lane] : "#fff"} stroke={isSel ? "#0b1b33" : LANE_COLOR[s.lane]} strokeWidth={isSel ? 3 : r === "up" || r === "down" ? 2 : 1.2} strokeDasharray={r === "up" || r === "down" ? "4 2" : undefined} />
                      <foreignObject width={NW} height={NH}><div style={{ padding: "5px 7px", fontSize: 11, lineHeight: 1.2, color: r === "path" ? "#fff" : "#14213d", fontWeight: 600 }}>{s.name}</div></foreignObject>
                    </g>
                  );
                })}
              </svg>
            </div>
          ) : (
            <ol className="space-y-2">
              {ordered.map((s) => (
                <li key={s.id} className="card p-3 text-sm">
                  <div className="font-semibold text-navy">{s.order}. {s.name} <span className="text-xs font-normal text-muted">({s.lane})</span></div>
                  <p className="text-muted">{s.description}</p>
                  <div className="mt-1 text-xs">Depends on: {data.edges.filter((e) => e.to === s.id).map((e) => `${name(e.from)} (${e.kind.replace("_", " ")})`).join("; ") || "—"}</div>
                </li>
              ))}
            </ol>
          )}
          <p className="mt-2 text-xs text-muted">Nodes are generic stages, not companies or facilities. Edges show general industrial dependencies; they do not imply specific supplier contracts or complete bills of materials. All edges are currently editorial (evidence: unverified).</p>
        </div>

        <aside className="card p-4" aria-live="polite">
          {sel ? (
            <div className="text-sm">
              <div className="flex items-start justify-between"><h2 className="font-serif text-lg font-semibold text-navy">{sel.name}</h2><button aria-label="Close stage details" onClick={() => { setSelected(null); setStep(null); }}>✕</button></div>
              <div className="mb-2 text-xs uppercase tracking-wider" style={{ color: LANE_COLOR[sel.lane] }}>{sel.lane} lane</div>
              <p>{sel.description}</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div><div className="text-xs font-semibold uppercase text-muted">Generic inputs</div><ul className="list-disc pl-4">{sel.inputs.map((x) => <li key={x}>{x}</li>)}</ul></div>
                <div><div className="text-xs font-semibold uppercase text-muted">Generic outputs</div><ul className="list-disc pl-4">{sel.outputs.map((x) => <li key={x}>{x}</li>)}</ul></div>
              </div>
              <div className="mt-3"><div className="text-xs font-semibold uppercase text-muted">Upstream ({inbound.length})</div>{inbound.map((e, i) => <div key={i}>← <button className="link" onClick={() => setSelected(e.from)}>{name(e.from)}</button>: {e.label} <span className="text-xs text-muted">[{e.kind.replace("_", " ")}, {e.evidence_status}]</span></div>)}</div>
              <div className="mt-2"><div className="text-xs font-semibold uppercase text-muted">Downstream ({outbound.length})</div>{outbound.map((e, i) => <div key={i}>→ <button className="link" onClick={() => setSelected(e.to)}>{name(e.to)}</button>: {e.label} <span className="text-xs text-muted">[{e.kind.replace("_", " ")}, {e.evidence_status}]</span></div>)}</div>
              <div className="mt-3"><div className="text-xs font-semibold uppercase text-muted">Domains</div><div className="flex flex-wrap gap-1">{sel.domains.map((d) => <Link key={d} className="chip bg-paper-2 hover:bg-paper-3" href={`/domains/${d}`}>{d} {domainNames[d]}</Link>)}</div></div>
              {sel.example_entity_ids.length > 0 && <div className="mt-3"><div className="text-xs font-semibold uppercase text-muted">Example entities</div><div className="flex flex-wrap gap-x-2">{sel.example_entity_ids.map((id) => entities[id] ? <Link key={id} className="link" href={`/entities/${entities[id].slug}`}>{entities[id].name}</Link> : null)}</div></div>}
            </div>
          ) : (
            <div className="text-sm text-muted">
              <h2 className="mb-2 font-semibold text-navy">Select a stage</h2>
              <p>Click or press Enter on a stage to see its generic inputs, outputs and dependencies, or start the step-by-step walkthrough. Choose a category such as HBM to highlight its path (filled), upstream inputs and downstream uses (dashed outline).</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
