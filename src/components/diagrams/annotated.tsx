"use client";
import { useState, type ReactNode } from "react";
import { Illustrative } from "../ui";

export interface Part { id: string; label: string; desc: string; x: number; y: number; w: number; h: number; fill: string; text?: string; rx?: number }

/** An original, simplified SVG diagram with clickable/keyboard-activatable parts and an explanation panel. */
export function Annotated({ title, parts, width = 600, height = 320, extra, caption, steps }: { title: string; parts: Part[]; width?: number; height?: number; extra?: ReactNode; caption?: string; steps?: { label: string; ids: string[] }[] }) {
  const [sel, setSel] = useState<string>(parts[0]?.id);
  const [step, setStep] = useState<number>(steps ? 0 : -1);
  const visible = steps && step >= 0 ? new Set(steps.slice(0, step + 1).flatMap((s) => s.ids)) : null;
  const part = parts.find((p) => p.id === sel);
  return (
    <figure className="rounded-xl border border-paper-3 bg-white p-3">
      <figcaption className="mb-2 text-sm font-semibold text-navy">{title}</figcaption>
      {steps && (
        <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
          <button className="btn btn-ghost py-1" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step <= 0}>◀</button>
          <span aria-live="polite" className="font-medium">Step {step + 1}/{steps.length}: {steps[step].label}</span>
          <button className="btn btn-primary py-1" onClick={() => setStep((s) => Math.min(steps.length - 1, s + 1))} disabled={step >= steps.length - 1}>▶</button>
          <button className="btn btn-ghost py-1" onClick={() => setStep(steps.length - 1)}>Show all</button>
        </div>
      )}
      <div className="grid gap-3 md:grid-cols-[1.4fr_1fr]">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label={`${title}. Parts: ${parts.map((p) => p.label).join(", ")}.`}>
          {extra}
          {parts.map((p) => {
            const hidden = visible && !visible.has(p.id);
            return (
              <g key={p.id} opacity={hidden ? 0.12 : 1} tabIndex={hidden ? -1 : 0} role="button" aria-label={p.label} aria-pressed={sel === p.id} style={{ cursor: "pointer" }}
                onClick={() => setSel(p.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel(p.id); } }}>
                <rect x={p.x} y={p.y} width={p.w} height={p.h} rx={p.rx ?? 4} fill={p.fill} stroke={sel === p.id ? "#0b1b33" : "#ffffff"} strokeWidth={sel === p.id ? 3 : 1} />
                <text x={p.x + p.w / 2} y={p.y + p.h / 2 + 4} textAnchor="middle" fontSize={p.w < 70 ? 9 : 11} fill={p.text ?? "#14213d"} fontWeight="600" style={{ pointerEvents: "none" }}>{p.label.length > p.w / 6 ? p.label.slice(0, Math.floor(p.w / 6)) + "…" : p.label}</text>
              </g>
            );
          })}
        </svg>
        <div aria-live="polite" className="rounded-lg bg-paper p-3 text-sm">
          {part && <><div className="font-semibold text-navy">{part.label}</div><p className="mt-1">{part.desc}</p></>}
          <div className="mt-3 flex flex-wrap gap-1" role="group" aria-label="Parts">
            {parts.map((p) => <button key={p.id} onClick={() => setSel(p.id)} aria-pressed={sel === p.id} className={`chip ${sel === p.id ? "bg-navy text-white" : "bg-white border border-paper-3"}`}>{p.label}</button>)}
          </div>
        </div>
      </div>
      <Illustrative>{caption ?? "Simplified, original explanatory diagram — not a production schematic of any product."}</Illustrative>
    </figure>
  );
}
