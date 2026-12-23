"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ChainLayer } from "@/lib/view-models";
import { DepthText } from "../depth";

/** V1 — interactive eight-layer value chain with drilldown panel. */
export function ValueChain({ layers, initial }: { layers: ChainLayer[]; initial?: string }) {
  const [sel, setSel] = useState<string | null>(initial ?? null);
  const [focus, setFocus] = useState(false);
  const [openDomain, setOpenDomain] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const selected = layers.find((l) => l.id === sel) ?? null;
  const connected = new Set(selected ? [...selected.connects.map((c) => c.layer), ...layers.filter((l) => l.connects.some((c) => c.layer === selected.id)).map((l) => l.id)] : []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && sel) { setSel(null); setFocus(false); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sel]);

  const visible = focus && selected ? layers.filter((l) => l.id === selected.id || connected.has(l.id)) : layers;

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-navy" id="chain-h">How do raw materials become intelligent applications?</h2>
        <div className="flex items-center gap-2 text-sm">
          {selected && (
            <button className="btn btn-ghost py-1" aria-pressed={focus} onClick={() => setFocus((f) => !f)}>
              {focus ? "Show whole chain" : "Focus on connections"}
            </button>
          )}
          {selected && <button className="btn btn-ghost py-1" onClick={() => { setSel(null); setFocus(false); }}>Reset</button>}
        </div>
      </div>
      <p className="mb-3 text-sm text-muted">Eight layers, ordered from physical foundations to society. Select a layer to see what it does and how it connects. Dashed outlines mark conceptual dependencies (not measured flows).</p>
      <ol aria-labelledby="chain-h" className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
        {visible.map((l, i) => {
          const isSel = l.id === sel;
          const isConn = connected.has(l.id);
          return (
            <li key={l.id} className="relative">
              <button
                onClick={() => { setSel(isSel ? null : l.id); setOpenDomain(null); setTimeout(() => panelRef.current?.focus(), 0); }}
                aria-expanded={isSel}
                aria-controls="layer-panel"
                className={`group flex h-full w-full flex-col rounded-xl border-2 bg-white p-3 text-left transition hover:-translate-y-0.5 hover:shadow-md ${isSel ? "shadow-md" : ""}`}
                style={{ borderColor: isSel ? l.color : isConn ? l.color : "transparent", borderStyle: isConn && !isSel ? "dashed" : "solid", boxShadow: isSel ? `0 0 0 3px ${l.color}33` : undefined }}
              >
                <span className="mb-2 block h-1.5 w-10 rounded-full" style={{ background: l.color }} aria-hidden />
                <span className="text-xs font-semibold text-muted">{l.id}</span>
                <span className="font-serif text-base font-semibold leading-tight text-navy">{l.name}</span>
                <span className="mt-1 line-clamp-3 text-xs text-muted">{l.summary}</span>
                <span className="mt-auto pt-2 text-xs text-muted">{l.domains.length} domains</span>
              </button>
              {i < visible.length - 1 && <span aria-hidden className="absolute -right-2 top-1/2 z-10 hidden -translate-y-1/2 text-paper-3 xl:block">▶</span>}
            </li>
          );
        })}
      </ol>

      {selected && (
        <div id="layer-panel" ref={panelRef} tabIndex={-1} role="region" aria-label={`${selected.name} details`} className="card mt-4 p-5 outline-none" style={{ borderTop: `4px solid ${selected.color}` }}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: selected.color }}>{selected.id} · Macro-layer</div>
              <h3 className="text-2xl font-semibold text-navy">{selected.name}</h3>
            </div>
            <button className="btn btn-ghost py-1 text-sm" onClick={() => setSel(null)} aria-label="Close layer details">Close <kbd className="text-xs">Esc</kbd></button>
          </div>
          <div className="mt-3 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
            <div>
              <DepthText descriptions={selected.descriptions} />
              <div className="mt-4 rounded-lg bg-paper p-3 text-sm"><strong>Why it matters: </strong>{selected.why}</div>
              <div className="mt-2 rounded-lg bg-paper p-3 text-sm"><strong>Analogy: </strong>{selected.analogy}</div>
              <h4 className="mt-4 mb-1 text-sm font-semibold text-navy">How it connects</h4>
              <ul className="space-y-1 text-sm">
                {selected.connects.map((c) => {
                  const t = layers.find((x) => x.id === c.layer);
                  return (
                    <li key={c.layer} className="flex gap-2">
                      <span aria-hidden className="mt-1.5 inline-block h-2 w-2 shrink-0 rounded-full" style={{ background: t?.color }} />
                      <span><button className="link" onClick={() => setSel(c.layer)}>{t?.name ?? c.layer}</button> — {c.how} <span className="text-xs text-muted">(conceptual)</span></span>
                    </li>
                  );
                })}
              </ul>
            </div>
            <div>
              <h4 className="mb-2 text-sm font-semibold text-navy">Domains in this layer</h4>
              <ul className="space-y-1.5">
                {selected.domains.map((d) => (
                  <li key={d.id} className="rounded-lg border border-paper-3">
                    <button className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm" aria-expanded={openDomain === d.id} onClick={() => setOpenDomain(openDomain === d.id ? null : d.id)}>
                      <span><span className="font-mono text-xs text-muted">{d.id}</span> <span className="font-medium">{d.name}</span></span>
                      <span aria-hidden>{openDomain === d.id ? "−" : "+"}</span>
                    </button>
                    {openDomain === d.id && (
                      <div className="border-t border-paper-3 px-3 py-2 text-sm">
                        <p className="text-muted">{d.summary}</p>
                        <div className="mt-2 flex flex-wrap gap-1">
                          {d.subdomains.map((s) => <Link key={s.id} href={`/subdomains/${s.id}`} className="chip bg-paper-2 text-ink hover:bg-paper-3">{s.id} {s.name}</Link>)}
                        </div>
                        {d.entities.length > 0 && <div className="mt-2 text-xs text-muted">Examples: {d.entities.map((e, i) => <span key={e.slug}>{i > 0 && ", "}<Link className="link" href={`/entities/${e.slug}`}>{e.name}</Link></span>)}</div>}
                        <div className="mt-2 flex gap-3 text-xs">
                          <Link className="link" href={`/domains/${d.id}`}>Open domain →</Link>
                          {d.lesson && <Link className="link" href={`/learn/lesson/${d.lesson}`}>Lesson →</Link>}
                        </div>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex flex-wrap gap-2">
                {selected.path && <Link className="btn btn-primary text-sm" href={`/learn/${selected.path}`}>Learn this layer</Link>}
                <Link className="btn btn-ghost text-sm" href={`/atlas?layer=${selected.id}`}>Explore in atlas</Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
