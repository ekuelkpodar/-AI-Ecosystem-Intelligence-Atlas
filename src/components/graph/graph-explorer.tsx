"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Core } from "cytoscape";

interface GNode { id: string; label: string; kind: string; layer: string | null; evidence_status: string; country?: string }
interface GEdge { assertion_id: string; predicate: string; claim: string; assertion_class: string; evidence_status: string; source_ids: string[]; source: string; target: string }
interface Layer { id: string; name: string; color: string }

const KIND_SHAPE: Record<string, string> = { Organization: "round-rectangle", ResearchInstitution: "round-rectangle", Material: "hexagon", Chemical: "hexagon", Equipment: "diamond", ManufacturingProcess: "diamond", Software: "rectangle", Protocol: "rectangle", CloudService: "rectangle", Standard: "tag", Regulation: "tag", RiskCategory: "triangle", DefensiveControl: "triangle" };
const shapeOf = (k: string) => KIND_SHAPE[k] ?? "ellipse";
const SHAPE_LEGEND = [["ellipse", "Technology / concept / device"], ["round-rectangle", "Organization"], ["hexagon", "Material / chemical"], ["diamond", "Equipment / process"], ["rectangle", "Software / service / protocol"], ["tag", "Standard / regulation"], ["triangle", "Risk / control"]];
const EVIDENCE_COLOR: Record<string, string> = { verified: "#0f766e", corroborated: "#0f766e", single_source: "#1d4ed8", unverified: "#b7791f", disputed: "#b42344", synthetic: "#6b7280" };
const KIND_PALETTE = ["#1d4ed8", "#0f766e", "#9a5b00", "#7c3aed", "#b42344", "#0e7490", "#4d7c0f", "#be185d", "#475569"];
type ColorBy = "layer" | "kind" | "evidence" | "country";

export function GraphExplorer({ layers }: { layers: Layer[] }) {
  const sp = useSearchParams();
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const cy = useRef<Core | null>(null);
  const [nodes, setNodes] = useState<Map<string, GNode>>(new Map());
  const [edges, setEdges] = useState<Map<string, GEdge>>(new Map());
  const [expandedBy, setExpandedBy] = useState<Map<string, string[]>>(new Map()); // node -> nodes it added
  const [selected, setSelected] = useState<string | null>(null);
  const [colorBy, setColorBy] = useState<ColorBy>((sp.get("color") as ColorBy) || "layer");
  const [evidenceFilter, setEvidenceFilter] = useState<"all" | "sourced" | "conceptual">((sp.get("ev") as "all") || "all");
  const [view, setView] = useState<"graph" | "table">(sp.get("view") === "table" ? "table" : "graph");
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [truncated, setTruncated] = useState(false);
  const [q, setQ] = useState("");
  const [qHits, setQHits] = useState<{ id: string; title: string }[]>([]);
  const focus = sp.get("focus");

  const layerColor = useMemo(() => Object.fromEntries(layers.map((l) => [l.id, l.color])), [layers]);
  const kinds = useMemo(() => [...new Set([...nodes.values()].map((n) => n.kind))].sort(), [nodes]);
  const countries = useMemo(() => [...new Set([...nodes.values()].map((n) => n.country).filter(Boolean))].sort() as string[], [nodes]);
  const colorOf = useCallback((n: GNode) => {
    if (colorBy === "layer") return layerColor[n.layer ?? ""] ?? "#64748b";
    if (colorBy === "evidence") return EVIDENCE_COLOR[n.evidence_status] ?? "#64748b";
    if (colorBy === "country") return n.country ? KIND_PALETTE[countries.indexOf(n.country) % KIND_PALETTE.length] : "#cbd5e1";
    return KIND_PALETTE[kinds.indexOf(n.kind) % KIND_PALETTE.length];
  }, [colorBy, layerColor, kinds, countries]);

  const load = useCallback(async (center: string | null) => {
    setStatus("loading");
    try {
      const res = await fetch(`/api/v1/graph/neighborhood?${center ? `entity_id=${encodeURIComponent(center)}&depth=1&limit=60` : "limit=60"}`);
      if (!res.ok) throw new Error();
      const d = await res.json();
      setNodes(new Map(d.nodes.map((n: GNode) => [n.id, n])));
      setEdges(new Map(d.edges.map((e: GEdge) => [e.assertion_id, e])));
      setExpandedBy(new Map());
      setTruncated(d.truncated);
      setSelected(center ? d.center : null);
      setStatus("ready");
    } catch { setStatus("error"); }
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- load data when focus changes
  useEffect(() => { load(focus); }, [focus, load]);

  const expand = useCallback(async (id: string) => {
    if (expandedBy.has(id)) return;
    const res = await fetch(`/api/v1/graph/neighborhood?entity_id=${encodeURIComponent(id)}&depth=1&limit=25`);
    if (!res.ok) return;
    const d = await res.json();
    const added: string[] = [];
    setNodes((prev) => {
      const n = new Map(prev);
      for (const x of d.nodes as GNode[]) if (!n.has(x.id) && n.size < 150) { n.set(x.id, x); added.push(x.id); }
      return n;
    });
    setEdges((prev) => { const n = new Map(prev); for (const e of d.edges as GEdge[]) n.set(e.assertion_id, e); return n; });
    setExpandedBy((prev) => new Map(prev).set(id, added));
    if (d.truncated) setTruncated(true);
  }, [expandedBy]);

  const collapse = useCallback((id: string) => {
    const added = expandedBy.get(id) ?? [];
    setNodes((prev) => { const n = new Map(prev); for (const a of added) if (a !== selected) n.delete(a); return n; });
    setExpandedBy((prev) => { const n = new Map(prev); n.delete(id); return n; });
  }, [expandedBy, selected]);

  const visibleEdges = useMemo(() => [...edges.values()].filter((e) => nodes.has(e.source) && nodes.has(e.target) && (evidenceFilter === "all" || (evidenceFilter === "sourced" ? e.source_ids.length > 0 : e.assertion_class === "conceptual"))), [edges, nodes, evidenceFilter]);

  // Build / update cytoscape (lazy-loaded library)
  useEffect(() => {
    if (view !== "graph" || !box.current || status !== "ready") return;
    let cancelled = false;
    (async () => {
      const cytoscape = (await import("cytoscape")).default;
      if (cancelled || !box.current) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("reduce-motion");
      const elements = [
        ...[...nodes.values()].map((n) => ({ data: { id: n.id, label: n.label, color: colorOf(n), shape: shapeOf(n.kind) } })),
        ...visibleEdges.map((e) => ({ data: { id: e.assertion_id, source: e.source, target: e.target, label: e.predicate.toLowerCase().replace(/_/g, " "), dashed: e.source_ids.length ? "solid" : "dashed" } })),
      ];
      cy.current?.destroy();
      const c = cytoscape({
        container: box.current, elements, minZoom: 0.2, maxZoom: 3, wheelSensitivity: 0.3,
        style: [
          { selector: "node", style: { "background-color": "data(color)", shape: "data(shape)" as never, label: "data(label)", "font-size": 10, color: "#14213d", "text-valign": "bottom", "text-margin-y": 4, width: 22, height: 22, "text-wrap": "ellipsis", "text-max-width": "110px", "border-width": 1.5, "border-color": "#fff" } },
          { selector: "node:selected", style: { "border-width": 4, "border-color": "#0b1b33", width: 30, height: 30 } },
          { selector: "edge", style: { width: 1.3, "line-color": "#94a3b8", "target-arrow-color": "#94a3b8", "target-arrow-shape": "triangle", "curve-style": "bezier", "line-style": "data(dashed)" as never, "arrow-scale": 0.8 } },
          { selector: "edge.hl", style: { "line-color": "#1d4ed8", "target-arrow-color": "#1d4ed8", width: 2.5, label: "data(label)", "font-size": 8, "text-background-color": "#fff", "text-background-opacity": 1 } },
        ],
        layout: { name: "cose", animate: !reduce, numIter: 600, nodeRepulsion: () => 9000, idealEdgeLength: () => 90, randomize: false, fit: true, padding: 30 } as never,
      });
      c.on("tap", "node", (ev) => setSelected(ev.target.id()));
      c.on("tap", (ev) => { if (ev.target === c) setSelected(null); });
      c.on("dbltap", "node", (ev) => expand(ev.target.id()));
      cy.current = c;
    })();
    return () => { cancelled = true; };
  }, [nodes, visibleEdges, colorOf, view, status, expand]);

  useEffect(() => {
    const c = cy.current; if (!c) return;
    c.elements().unselect(); c.edges().removeClass("hl");
    if (selected) { const n = c.getElementById(selected); n.select(); n.connectedEdges().addClass("hl"); }
  }, [selected, nodes, visibleEdges]);

  useEffect(() => () => { cy.current?.destroy(); }, []);

  useEffect(() => {
    if (!q.trim()) return;
    const ctrl = new AbortController();
    fetch(`/api/v1/search?type=entity&limit=8&q=${encodeURIComponent(q)}`, { signal: ctrl.signal }).then((r) => r.json()).then((d) => setQHits(d.results.map((h: { id: string; title: string }) => ({ id: h.id, title: h.title })))).catch(() => {});
    return () => ctrl.abort();
  }, [q]);

  const setParam = (k: string, v: string | null) => { const u = new URLSearchParams(sp.toString()); if (v) u.set(k, v); else u.delete(k); router.replace(`/graph?${u}`, { scroll: false }); };
  const sel = selected ? nodes.get(selected) : undefined;
  const selOut = visibleEdges.filter((e) => e.source === selected);
  const selIn = visibleEdges.filter((e) => e.target === selected);
  const label = (id: string) => nodes.get(id)?.label ?? id;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <div className="relative">
          <label className="block text-xs font-semibold text-muted" htmlFor="g-search">Find & center a node</label>
          <input id="g-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. HBM, TSMC, CUDA" className="w-56 rounded-md border border-paper-3 bg-white px-2.5 py-1.5 text-sm" />
          {q.trim() && qHits.length > 0 && (
            <ul className="absolute z-20 mt-1 w-72 rounded-md border border-paper-3 bg-white shadow-lg">
              {qHits.map((h) => <li key={h.id}><button className="w-full px-3 py-1.5 text-left text-sm hover:bg-blue-soft" onClick={() => { setQ(""); setParam("focus", h.id); }}>{h.title}</button></li>)}
            </ul>
          )}
        </div>
        <div>
          <label className="block text-xs font-semibold text-muted" htmlFor="g-color">Color / group by</label>
          <select id="g-color" value={colorBy} onChange={(e) => { setColorBy(e.target.value as ColorBy); setParam("color", e.target.value); }} className="rounded-md border border-paper-3 bg-white px-2 py-1.5 text-sm">
            <option value="layer">Layer (domain)</option><option value="kind">Node type</option><option value="evidence">Evidence status</option><option value="country">Country (HQ)</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-muted" htmlFor="g-ev">Edges</label>
          <select id="g-ev" value={evidenceFilter} onChange={(e) => { setEvidenceFilter(e.target.value as "all"); setParam("ev", e.target.value === "all" ? null : e.target.value); }} className="rounded-md border border-paper-3 bg-white px-2 py-1.5 text-sm">
            <option value="all">All relationships</option><option value="sourced">Only sourced (solid)</option><option value="conceptual">Only conceptual</option>
          </select>
        </div>
        <div className="flex gap-1.5">
          <button className="btn btn-ghost py-1.5 text-sm" onClick={() => cy.current?.fit(undefined, 30)} disabled={view !== "graph"}>Fit</button>
          <button className="btn btn-ghost py-1.5 text-sm" onClick={() => { if (selected) cy.current?.center(cy.current.getElementById(selected)); }} disabled={!selected || view !== "graph"}>Center</button>
          <button className="btn btn-ghost py-1.5 text-sm" onClick={() => { setParam("focus", null); load(null); }}>Reset</button>
        </div>
        <div role="tablist" aria-label="Graph view" className="ml-auto inline-flex rounded-lg border border-paper-3 bg-white p-0.5 text-sm">
          {(["graph", "table"] as const).map((v) => <button key={v} role="tab" aria-selected={view === v} onClick={() => { setView(v); setParam("view", v === "graph" ? null : v); }} className={`rounded-md px-3 py-1 font-medium ${view === v ? "bg-navy text-white" : "text-muted"}`}>{v === "graph" ? "Graph" : "Table (accessible)"}</button>)}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0">
          {view === "graph" ? (
            <div className="relative">
              <div ref={box} className="h-[560px] w-full rounded-xl border border-paper-3 bg-white" role="application" aria-label="Interactive knowledge graph. Use the table view for a keyboard and screen-reader alternative." />
              {status === "loading" && <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-white/70 text-sm text-muted">Loading graph…</div>}
              {status === "error" && <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-white text-sm text-rose">Could not load the graph. <button className="link ml-1" onClick={() => load(focus)}>Retry</button></div>}
              {status === "ready" && nodes.size === 0 && <div className="absolute inset-0 flex items-center justify-center text-sm text-muted">No nodes to show.</div>}
            </div>
          ) : (
            <div className="max-h-[560px] overflow-auto rounded-xl border border-paper-3 bg-white">
              <table className="data">
                <caption className="sr-only">Relationships currently shown in the graph</caption>
                <thead><tr><th>Subject</th><th>Relationship</th><th>Object</th><th>Class</th><th>Evidence</th></tr></thead>
                <tbody>
                  {visibleEdges.map((e) => (
                    <tr key={e.assertion_id}>
                      <td><button className="link text-left" onClick={() => setSelected(e.source)}>{label(e.source)}</button></td>
                      <td title={e.claim}>{e.predicate.toLowerCase().replace(/_/g, " ")}<div className="text-xs text-muted">{e.claim}</div></td>
                      <td><button className="link text-left" onClick={() => setSelected(e.target)}>{label(e.target)}</button></td>
                      <td>{e.assertion_class}</td><td>{e.evidence_status.replace(/_/g, " ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
            <span>{nodes.size} nodes · {visibleEdges.length} edges {truncated && "· bounded view (expand nodes to see more)"}</span>
            <span>Double-click a node to expand one hop.</span>
            <span><span className="inline-block w-6 border-t-2 border-slate-400 align-middle" /> sourced</span>
            <span><span className="inline-block w-6 border-t-2 border-dashed border-slate-400 align-middle" /> conceptual / unsourced</span>
          </div>
          <details className="mt-2 text-xs text-muted">
            <summary className="cursor-pointer font-semibold">Legend</summary>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <div><div className="font-semibold text-ink">Shapes (node type)</div><ul>{SHAPE_LEGEND.map(([s, l]) => <li key={s}>{s.replace("-", " ")} — {l}</li>)}</ul></div>
              <div><div className="font-semibold text-ink">Colors ({colorBy})</div>
                <ul>
                  {colorBy === "layer" && layers.map((l) => <li key={l.id}><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: l.color }} />{l.id} {l.name}</li>)}
                  {colorBy === "evidence" && Object.entries(EVIDENCE_COLOR).map(([k, c]) => <li key={k}><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: c }} />{k.replace("_", " ")}</li>)}
                  {colorBy === "kind" && kinds.map((k, i) => <li key={k}><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: KIND_PALETTE[i % KIND_PALETTE.length] }} />{k}</li>)}
                  {colorBy === "country" && <>{countries.map((k, i) => <li key={k}><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: KIND_PALETTE[i % KIND_PALETTE.length] }} />{k} (headquarters)</li>)}<li><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-slate-300 align-middle" />not an organization</li></>}
                </ul>
              </div>
            </div>
          </details>
        </div>

        <aside aria-live="polite" className="card max-h-[640px] overflow-y-auto p-4">
          {sel ? (
            <div>
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-serif text-lg font-semibold text-navy">{sel.label}</h2>
                <button className="text-muted" aria-label="Close details" onClick={() => setSelected(null)}>✕</button>
              </div>
              <div className="mb-2 text-xs text-muted">{sel.kind} · {sel.layer ?? "—"} · evidence: {sel.evidence_status.replace("_", " ")}</div>
              <div className="mb-3 flex flex-wrap gap-1.5">
                {expandedBy.has(sel.id) ? <button className="btn btn-ghost py-1 text-xs" onClick={() => collapse(sel.id)}>Collapse added</button> : <button className="btn btn-primary py-1 text-xs" onClick={() => expand(sel.id)}>Expand one hop</button>}
                <Link className="btn btn-ghost py-1 text-xs" href={`/entities/${sel.id.split(":")[1]}`}>Open details</Link>
                <button className="btn btn-ghost py-1 text-xs" onClick={() => setParam("focus", sel.id)}>Make center</button>
              </div>
              {[["Outbound", selOut, "out"], ["Inbound", selIn, "in"]].map(([t, list, dir]) => (
                <div key={t as string} className="mb-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">{t as string} ({(list as GEdge[]).length})</h3>
                  <ul className="mt-1 space-y-1.5 text-sm">
                    {(list as GEdge[]).map((e) => (
                      <li key={e.assertion_id} className="rounded border border-paper-3 p-2">
                        <span className="font-mono text-xs">{dir === "out" ? "→" : "←"} {e.predicate.toLowerCase().replace(/_/g, " ")}</span>{" "}
                        <button className="link" onClick={() => setSelected(dir === "out" ? e.target : e.source)}>{label(dir === "out" ? e.target : e.source)}</button>
                        <div className="text-xs text-muted">{e.claim}</div>
                        <div className="text-xs text-muted">{e.assertion_class} · {e.evidence_status.replace("_", " ")}{e.source_ids.length ? <> · {e.source_ids.map((s) => <Link key={s} className="link ml-1" href={`/sources/${s.slice(4)}`}>{s.slice(4)}</Link>)}</> : " · no source"}</div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-sm text-muted">
              <h2 className="mb-2 font-semibold text-navy">Select a node</h2>
              <p>Click a node to see its details and typed inbound/outbound relationships. Double-click to expand its neighbors. The default view is a curated subgraph of well-connected entities across all eight layers.</p>
              <p className="mt-2">Share this view: the URL keeps the focus node, color scheme and edge filter.</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
