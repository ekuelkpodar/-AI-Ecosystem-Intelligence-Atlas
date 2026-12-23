"use client";
/** Inputs and result tiles shared by labs and explainers. */
export const fmt = (n: number, d = 1) => n.toLocaleString("en-US", { maximumFractionDigits: d });

export function Slider({ label, value, set, min, max, step, unit, id }: { label: string; value: number; set: (n: number) => void; min: number; max: number; step: number; unit?: string; id: string }) {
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
export function Assumptions({ items, formula }: { items: string[]; formula?: string }) {
  return (
    <div className="mt-3 rounded-lg bg-amber-soft/50 p-3 text-xs">
      {formula && <div className="mb-1 font-mono text-sm">{formula}</div>}
      <div className="font-semibold">Assumptions & limitations</div>
      <ul className="list-disc pl-4">{items.map((a) => <li key={a}>{a}</li>)}</ul>
    </div>
  );
}
export const Stat = ({ label, value, unit }: { label: string; value: string; unit: string }) => (
  <div className="rounded-lg bg-paper p-3"><div className="text-xs text-muted">{label}</div><div className="font-mono text-lg font-semibold text-navy">{value} <span className="text-sm font-normal text-muted">{unit}</span></div></div>
);
