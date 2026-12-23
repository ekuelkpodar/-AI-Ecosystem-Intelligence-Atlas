"use client";
/** Minimal accessible SVG line chart with axes, units, legend and a data-table alternative. */
export interface Series { name: string; color: string; points: { x: number; y: number }[]; dashed?: boolean }

const fmt = (v: number) => (Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : Math.abs(v) >= 1e3 ? `${(v / 1e3).toFixed(1)}k` : Math.abs(v) < 1 && v !== 0 ? v.toFixed(2) : v.toFixed(Math.abs(v) < 10 ? 1 : 0));

export function LineChart({ title, series, xLabel, yLabel, height = 240, logX = false, markers = [], yMin }: { title: string; series: Series[]; xLabel: string; yLabel: string; height?: number; logX?: boolean; markers?: { x: number; label: string }[]; yMin?: number }) {
  const W = 560, H = height, L = 56, R = 14, T = 14, B = 40;
  const all = series.flatMap((s) => s.points);
  if (!all.length) return <p className="text-sm italic text-muted">No data to chart.</p>;
  const tx = (x: number) => (logX ? Math.log10(x) : x);
  const xs = all.map((p) => tx(p.x)), ys = all.map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs) || 1;
  const y0 = yMin ?? Math.min(0, ...ys), y1 = Math.max(...ys) * 1.05 || 1;
  const sx = (x: number) => L + ((tx(x) - x0) / (x1 - x0 || 1)) * (W - L - R);
  const sy = (y: number) => T + (1 - (y - y0) / (y1 - y0 || 1)) * (H - T - B);
  const ticks = (a: number, b: number, n = 5) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  return (
    <figure className="rounded-xl border border-paper-3 bg-white p-3">
      <figcaption className="mb-1 text-sm font-semibold text-navy">{title}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${title}. ${series.map((s) => `${s.name}: ${s.points.length} points`).join("; ")}. See data table.`}>
        {ticks(y0, y1).map((t) => <g key={t}><line x1={L} x2={W - R} y1={sy(t)} y2={sy(t)} stroke="#eee8dc" /><text x={L - 6} y={sy(t) + 3} fontSize="10" textAnchor="end" fill="#4f5a6e">{fmt(t)}</text></g>)}
        {ticks(x0, x1).map((t) => { const xv = logX ? 10 ** t : t; return <text key={t} x={sx(xv)} y={H - B + 14} fontSize="10" textAnchor="middle" fill="#4f5a6e">{fmt(xv)}</text>; })}
        <line x1={L} x2={L} y1={T} y2={H - B} stroke="#4f5a6e" /><line x1={L} x2={W - R} y1={H - B} y2={H - B} stroke="#4f5a6e" />
        <text x={(L + W - R) / 2} y={H - 6} fontSize="11" textAnchor="middle" fill="#14213d">{xLabel}</text>
        <text x={12} y={(T + H - B) / 2} fontSize="11" textAnchor="middle" fill="#14213d" transform={`rotate(-90 12 ${(T + H - B) / 2})`}>{yLabel}</text>
        {markers.map((m) => <g key={m.label}><line x1={sx(m.x)} x2={sx(m.x)} y1={T} y2={H - B} stroke="#b42344" strokeDasharray="4 3" /><text x={sx(m.x) + 4} y={T + 10} fontSize="10" fill="#b42344">{m.label}</text></g>)}
        {series.map((s) => <polyline key={s.name} fill="none" stroke={s.color} strokeWidth="2.2" strokeDasharray={s.dashed ? "5 4" : undefined} points={s.points.map((p) => `${sx(p.x)},${sy(p.y)}`).join(" ")} />)}
      </svg>
      {series.length > 1 && <div className="mt-1 flex flex-wrap gap-3 text-xs">{series.map((s) => <span key={s.name} className="flex items-center gap-1"><svg width="20" height="6" aria-hidden><line x1="0" y1="3" x2="20" y2="3" stroke={s.color} strokeWidth="2.5" strokeDasharray={s.dashed ? "4 3" : undefined} /></svg>{s.name}</span>)}</div>}
      <details className="mt-1 text-xs"><summary className="cursor-pointer text-muted">Data table</summary>
        <div className="max-h-48 overflow-auto" tabIndex={0} role="region" aria-label={`Data for: ${title}`}><table className="data"><thead><tr><th>{xLabel}</th>{series.map((s) => <th key={s.name}>{s.name} ({yLabel})</th>)}</tr></thead>
          <tbody>{series[0].points.map((p, i) => <tr key={i}><td>{fmt(p.x)}</td>{series.map((s) => <td key={s.name}>{s.points[i] ? fmt(s.points[i].y) : "—"}</td>)}</tr>)}</tbody></table></div>
      </details>
    </figure>
  );
}
