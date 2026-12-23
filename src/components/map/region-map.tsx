"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Region, Statistic } from "@/lib/schema";
import { formatValue, markerRadius } from "@/lib/statistics-format";
import "maplibre-gl/dist/maplibre-gl.css";

const OVERLAY_LABEL: Record<string, string> = { materials: "Materials & minerals", semiconductor: "Semiconductor ecosystem", hardware: "Hardware", cloud: "Cloud", datacenter: "Data centers", research: "Research" };
const BASIS_LABEL: Record<string, string> = { headquarters: "Headquarters of firms (not production)", production: "Production geography", research: "Research activity", consumption: "Demand / consumption", mixed: "Mixed" };

type Marker = { iso2: string; name: string; centroid: [number, number]; radius: number; label: string };

export function RegionMap({ regions, statistics, entities }: { regions: Region[]; statistics: (Statistic & { source_title: string })[]; entities: Record<string, { slug: string; name: string }> }) {
  const sp = useSearchParams();
  const router = useRouter();
  const [overlay, setOverlay] = useState<string>(sp.get("overlay") ?? "all");
  const [basis, setBasis] = useState<string>("all");
  const [statId, setStatId] = useState<string>(sp.get("stat") ?? "");
  const stat = statistics.find((s) => s.id === `stat:${statId}`);
  const [sel, setSel] = useState<string | null>(sp.get("region"));
  const [mapState, setMapState] = useState<"loading" | "ready" | "failed" | "disabled">(process.env.NEXT_PUBLIC_AEIA_BASEMAP === "0" ? "disabled" : "loading");
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("maplibre-gl").Map | null>(null);

  const filtered = useMemo(() => regions
    .map((r) => ({ ...r, roles: r.roles.filter((x) => (overlay === "all" || x.overlay === overlay) && (basis === "all" || x.basis === basis)) }))
    .filter((r) => r.roles.length), [regions, overlay, basis]);

  const markers = useMemo<Marker[]>(() => {
    if (!stat) return filtered.map((r) => ({ iso2: r.iso2, name: r.name, centroid: r.centroid, radius: 7 + 3 * r.roles.length, label: r.name }));
    const onMap = stat.values.flatMap((v) => { const r = regions.find((x) => x.iso2 === v.iso2); return r ? [{ v, r }] : []; });
    const max = Math.max(0, ...onMap.map(({ v }) => v.value ?? 0));
    return onMap.flatMap(({ v, r }) => {
      const radius = markerRadius(v.value, max);
      return radius ? [{ iso2: r.iso2, name: r.name, centroid: r.centroid, radius, label: `${r.name}: ${formatValue(v)} ${stat.unit}, ${stat.period}` }] : [];
    });
  }, [filtered, regions, stat]);

  const geojson = useMemo(() => ({
    type: "FeatureCollection" as const,
    features: markers.map((m) => ({ type: "Feature" as const, properties: { iso2: m.iso2, name: m.name, radius: m.radius }, geometry: { type: "Point" as const, coordinates: m.centroid } })),
  }), [markers]);

  useEffect(() => {
    if (mapState === "disabled" || !box.current) return;
    let cancelled = false;
    const timeout = setTimeout(() => { if (!mapRef.current?.loaded()) setMapState((s) => (s === "loading" ? "failed" : s)); }, 9000);
    (async () => {
      try {
        const maplibre = await import("maplibre-gl");
        maplibre.setWorkerUrl("/vendor/maplibre/maplibre-gl-worker.mjs");
        if (cancelled || !box.current) return;
        const map = new maplibre.Map({ container: box.current, style: "https://demotiles.maplibre.org/style.json", center: [40, 25], zoom: 0.9, attributionControl: { compact: true }, cooperativeGestures: true });
        map.addControl(new maplibre.NavigationControl({ showCompass: false }));
        map.on("error", () => { if (!map.loaded()) setMapState("failed"); });
        map.on("load", () => {
          map.addSource("regions", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
          map.addLayer({ id: "regions-circle", type: "circle", source: "regions", paint: { "circle-radius": ["get", "radius"], "circle-color": "#0f766e", "circle-opacity": 0.8, "circle-stroke-color": "#fff", "circle-stroke-width": 2 } });
          map.addLayer({ id: "regions-label", type: "symbol", source: "regions", layout: { "text-field": ["get", "iso2"], "text-size": 10, "text-font": ["Open Sans Semibold"] }, paint: { "text-color": "#fff" } });
          map.on("click", "regions-circle", (e: import("maplibre-gl").MapLayerMouseEvent) => { const f = e.features?.[0]; if (f) setSel(String(f.properties?.iso2)); });
          map.on("mouseenter", "regions-circle", () => { map.getCanvas().style.cursor = "pointer"; });
          map.on("mouseleave", "regions-circle", () => { map.getCanvas().style.cursor = ""; });
          map.fitBounds([[-125, -45], [150, 62]], { padding: 20, duration: 0 });
          setMapState("ready");
        });
        mapRef.current = map;
      } catch { setMapState("failed"); }
    })();
    return () => { cancelled = true; clearTimeout(timeout); mapRef.current?.remove(); mapRef.current = null; };
  }, [mapState === "disabled"]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const m = mapRef.current;
    if (mapState !== "ready" || !m) return;
    (m.getSource("regions") as import("maplibre-gl").GeoJSONSource | undefined)?.setData(geojson);
  }, [geojson, mapState]);

  const setParam = (k: string, v: string | null) => { const u = new URLSearchParams(sp.toString()); if (v) u.set(k, v); else u.delete(k); router.replace(`/map?${u}`, { scroll: false }); };
  const region = regions.find((r) => r.iso2 === sel);
  const showFallback = mapState === "failed" || mapState === "disabled";

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-end gap-3 text-sm">
        <div><label className="block text-xs font-semibold text-muted" htmlFor="m-stat">Public statistic</label>
          <select id="m-stat" value={stat ? statId : ""} onChange={(e) => { setStatId(e.target.value); setParam("stat", e.target.value || null); }} className="max-w-full rounded-md border border-paper-3 bg-white px-2 py-1.5">
            <option value="">None (show roles)</option>
            {(["materials", "energy"] as const).map((t) => <optgroup key={t} label={t === "materials" ? "Materials" : "Electricity"}>{statistics.filter((s) => s.topic === t).map((s) => <option key={s.id} value={s.id.slice(5)}>{s.label} ({s.period})</option>)}</optgroup>)}
          </select></div>
        {!stat && <><div><label className="block text-xs font-semibold text-muted" htmlFor="m-ov">Overlay</label>
          <select id="m-ov" value={overlay} onChange={(e) => { setOverlay(e.target.value); setParam("overlay", e.target.value === "all" ? null : e.target.value); }} className="rounded-md border border-paper-3 bg-white px-2 py-1.5">
            <option value="all">All roles</option>{Object.entries(OVERLAY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select></div>
        <div><label className="block text-xs font-semibold text-muted" htmlFor="m-basis">Geography basis</label>
          <select id="m-basis" value={basis} onChange={(e) => setBasis(e.target.value)} className="rounded-md border border-paper-3 bg-white px-2 py-1.5">
            <option value="all">Any basis</option>{Object.entries(BASIS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select></div></>}
        <button className="btn btn-ghost py-1.5" onClick={() => { setOverlay("all"); setBasis("all"); setSel(null); setStatId(""); router.replace("/map", { scroll: false }); }}>Reset</button>
        {!stat && <span className="text-xs text-muted">{filtered.length} of {regions.length} countries/regions match</span>}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <div>
          {stat ? <h2 className="mb-1 text-sm font-semibold text-navy">{stat.label}, {stat.period} ({stat.unit}). <span className="font-normal text-muted">Marker area is proportional to the value. {stat.values.some((v) => !v.iso2) ? "Countries outside this atlas are in the table only, so the map alone is incomplete." : ""}</span></h2>
          : <h2 className="mb-1 text-sm font-semibold text-navy">Where do countries play publicly documented roles in the AI value chain? <span className="font-normal text-muted">Marker size = number of matching role summaries (not economic size).</span></h2>}
          {!showFallback && <div className="relative"><div ref={box} className="h-[440px] w-full overflow-hidden rounded-xl border border-paper-3 bg-blue-soft" aria-label="Interactive map of country-level role summaries; the table below lists the same data." role="region" />
            {mapState === "loading" && <div className="absolute inset-0 flex items-center justify-center text-sm text-muted">Loading basemap…</div>}</div>}
          {showFallback && <FallbackMap markers={markers} onSelect={setSel} selected={sel} note={mapState === "disabled" ? "Basemap disabled by configuration." : "Basemap tiles unavailable (offline or blocked); showing a simplified locator instead."} />}
          {stat ? <StatisticTable stat={stat} onSelect={setSel} /> : <table className="data mt-4 rounded-xl bg-white">
            <caption className="py-2 text-left text-sm font-semibold text-navy">Table: country-level roles ({overlay === "all" ? "all overlays" : OVERLAY_LABEL[overlay]})</caption>
            <thead><tr><th>Country / region</th><th>Roles (basis)</th><th>Evidence</th></tr></thead>
            <tbody>{filtered.map((r) => (
              <tr key={r.iso2}><td><button className="link" onClick={() => setSel(r.iso2)}>{r.name}</button></td><td>{r.roles.map((x, i) => <div key={i}>{OVERLAY_LABEL[x.overlay]} <span className="text-xs text-muted">({x.basis})</span></div>)}</td><td className="text-xs">{[...new Set(r.roles.map((x) => x.evidence_status.replace("_", " ")))].join(", ")}</td></tr>
            ))}{!filtered.length && <tr><td colSpan={3} className="italic text-muted">No region summaries match these filters. Absence means not yet researched, not that no activity exists.</td></tr>}</tbody>
          </table>}
        </div>
        <aside className="card self-start p-4 text-sm" aria-live="polite">
          {region ? (
            <div>
              <div className="flex items-start justify-between"><h2 className="font-serif text-lg font-semibold text-navy">{region.name}</h2><button aria-label="Close region details" onClick={() => setSel(null)}>✕</button></div>
              <p className="mt-1">{region.summary}</p>
              <ul className="mt-3 space-y-2">{region.roles.map((x, i) => (
                <li key={i} className="rounded border border-paper-3 p-2">
                  <div className="font-semibold">{OVERLAY_LABEL[x.overlay]}</div>
                  <div className="text-xs text-teal">{BASIS_LABEL[x.basis]}</div>
                  <p className="mt-1">{x.description}</p>
                  {x.example_entity_ids.length > 0 && <div className="mt-1 text-xs">Examples: {x.example_entity_ids.map((id, j) => entities[id] ? <span key={id}>{j > 0 && ", "}<Link className="link" href={`/entities/${entities[id].slug}`}>{entities[id].name}</Link></span> : null)}</div>}
                  <div className="mt-1 text-xs text-muted">Evidence: {x.evidence_status.replace("_", " ")}{x.source_ids.map((s) => <Link key={s} className="link ml-1" href={`/sources/${s.slice(4)}`}>{s.slice(4)}</Link>)}</div>
                </li>
              ))}</ul>
              <RegionStatistics iso2={region.iso2} statistics={statistics} />
              <p className="mt-3 rounded bg-amber-soft/60 p-2 text-xs"><strong>Coverage:</strong> {region.coverage_note}</p>
            </div>
          ) : (
            <div className="text-muted">
              <h2 className="mb-2 font-semibold text-navy">Select a country</h2>
              <p>Summaries are country-level and editorial. AEIA separates where firms are <em>headquartered</em> from where things are <em>produced</em>, and does not show facility locations or capacity rankings.</p>
              <p className="mt-2">Mineral-production and electricity figures come from public-domain U.S. government datasets, each with its unit, year and source. No trade or capacity figures are loaded.</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function StatisticTable({ stat, onSelect }: { stat: Statistic & { source_title: string }; onSelect: (s: string) => void }) {
  return (
    <div className="mt-4">
      <p className="rounded bg-amber-soft/60 p-2 text-xs"><strong>What this does not show:</strong> {stat.caveat}</p>
      <div className="mt-2 overflow-x-auto" tabIndex={0} role="region" aria-label={`${stat.label}: data table`}>
        <table className="data rounded-xl bg-white">
          <caption className="py-2 text-left text-sm font-semibold text-navy">Table: {stat.label}, {stat.period}. Listed alphabetically, not ranked.</caption>
          <thead><tr><th>Country</th><th className="text-right">Value ({stat.unit})</th><th>Status and notes</th></tr></thead>
          <tbody>{stat.values.map((v) => (
            <tr key={v.name}><td>{v.iso2 ? <button className="link" onClick={() => onSelect(v.iso2!)}>{v.name}</button> : v.name}</td><td className="text-right tabular-nums">{formatValue(v)}</td>
              <td className="text-xs">{v.status === "estimated" ? "Estimated by the source. " : v.status === "reported" ? "As published. " : ""}{v.note}</td></tr>
          ))}</tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted">Source: <Link className="link" href={`/sources/${stat.source_id.slice(4)}`}>{stat.source_title}</Link> ({stat.locator}). Licence: {stat.license}. Retrieved {stat.retrieved_at}.</p>
    </div>
  );
}

function RegionStatistics({ iso2, statistics }: { iso2: string; statistics: (Statistic & { source_title: string })[] }) {
  const rows = statistics.flatMap((s) => s.values.filter((v) => v.iso2 === iso2).map((v) => ({ s, v })));
  if (!rows.length) return null;
  return (
    <div className="mt-3">
      <h3 className="font-semibold text-navy">Public statistics</h3>
      <dl className="mt-1 space-y-1 text-xs">{rows.map(({ s, v }) => (
        <div key={s.id}><dt className="font-semibold">{s.label}, {s.period}</dt>
          <dd>{formatValue(v)}{v.value !== null && ` ${s.unit}`}{v.status === "estimated" && " (estimated)"} <Link className="link" href={`/sources/${s.source_id.slice(4)}`}>{s.source_id.slice(4)}</Link></dd></div>
      ))}</dl>
    </div>
  );
}

function FallbackMap({ markers, onSelect, selected, note }: { markers: Marker[]; onSelect: (s: string) => void; selected: string | null; note: string }) {
  const W = 720, H = 360;
  const proj = ([lon, lat]: [number, number]) => [((lon + 180) / 360) * W, ((90 - lat) / 180) * H];
  return (
    <div className="rounded-xl border border-paper-3 bg-white p-2">
      <p className="mb-1 text-xs text-muted">{note}</p>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Simplified locator: country markers on a latitude/longitude grid">
        <rect width={W} height={H} fill="#eef3fb" />
        {Array.from({ length: 11 }, (_, i) => <line key={`v${i}`} x1={(i * W) / 12 + W / 12} x2={(i * W) / 12 + W / 12} y1={0} y2={H} stroke="#d8e1ef" />)}
        {Array.from({ length: 5 }, (_, i) => <line key={`h${i}`} y1={(i * H) / 6 + H / 6} y2={(i * H) / 6 + H / 6} x1={0} x2={W} stroke="#d8e1ef" />)}
        {markers.map((r) => { const [x, y] = proj(r.centroid); return (
          <g key={r.iso2} tabIndex={0} role="button" aria-label={r.label} onClick={() => onSelect(r.iso2)} onKeyDown={(e) => { if (e.key === "Enter") onSelect(r.iso2); }} style={{ cursor: "pointer" }}>
            <circle cx={x} cy={y} r={r.radius} fill={selected === r.iso2 ? "#0b1b33" : "#0f766e"} opacity={0.85} stroke="#fff" strokeWidth="1.5" />
            <text x={x} y={y + 3} textAnchor="middle" fontSize="8" fill="#fff" fontWeight="700">{r.iso2}</text>
          </g>); })}
      </svg>
    </div>
  );
}
