"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import type { ChainLayer } from "@/lib/view-models";

/** Expandable 8-layer → 40-domain → 50-subdomain explorer, with a flat text alternative. */
export function AtlasTree({ layers }: { layers: ChainLayer[] }) {
  const sp = useSearchParams();
  const router = useRouter();
  const initial = sp.get("layer");
  const [openLayers, setOpenLayers] = useState<Set<string>>(new Set(initial ? [initial] : ["L1"]));
  const [openDomains, setOpenDomains] = useState<Set<string>>(new Set());
  const [view, setView] = useState<"tree" | "list">(sp.get("view") === "list" ? "list" : "tree");
  const toggle = (set: Set<string>, id: string, fn: (s: Set<string>) => void) => { const n = new Set(set); if (n.has(id)) n.delete(id); else n.add(id); fn(n); };

  const setUrl = (v: "tree" | "list") => { setView(v); const u = new URLSearchParams(sp.toString()); u.set("view", v); router.replace(`/atlas?${u}`, { scroll: false }); };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Atlas view" className="inline-flex rounded-lg border border-paper-3 bg-white p-0.5 text-sm">
          {(["tree", "list"] as const).map((v) => (
            <button key={v} role="tab" aria-selected={view === v} onClick={() => setUrl(v)} className={`rounded-md px-3 py-1 font-medium ${view === v ? "bg-navy text-white" : "text-muted"}`}>{v === "tree" ? "Expandable tree" : "Text list"}</button>
          ))}
        </div>
        {view === "tree" && <>
          <button className="btn btn-ghost py-1 text-sm" onClick={() => { setOpenLayers(new Set(layers.map((l) => l.id))); setOpenDomains(new Set(layers.flatMap((l) => l.domains.map((d) => d.id)))); }}>Expand all</button>
          <button className="btn btn-ghost py-1 text-sm" onClick={() => { setOpenLayers(new Set()); setOpenDomains(new Set()); }}>Collapse all</button>
        </>}
      </div>

      {view === "list" ? (
        <div className="space-y-6">
          {layers.map((l) => (
            <section key={l.id}>
              <h2 className="text-lg font-semibold text-navy">{l.id} {l.name}</h2>
              <ul className="ml-5 list-disc text-sm">
                {l.domains.map((d) => (
                  <li key={d.id}><Link className="link" href={`/domains/${d.id}`}>{d.id} {d.name}</Link>: {d.subdomains.map((s, i) => <span key={s.id}>{i > 0 && "; "}<Link className="link" href={`/subdomains/${s.id}`}>{s.id} {s.name}</Link></span>)}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <ul className="space-y-3" role="tree" aria-label="Ecosystem taxonomy">
          {layers.map((l) => {
            const open = openLayers.has(l.id);
            return (
              <li key={l.id} role="treeitem" aria-expanded={open} aria-selected={false} className="card overflow-hidden" style={{ borderLeft: `6px solid ${l.color}` }}>
                <button className="flex w-full items-start gap-3 p-4 text-left" onClick={() => toggle(openLayers, l.id, setOpenLayers)}>
                  <span aria-hidden className="mt-1 font-mono text-muted">{open ? "▾" : "▸"}</span>
                  <span className="flex-1">
                    <span className="text-xs font-semibold text-muted">{l.id} · {l.domains.length} domains</span>
                    <span className="block font-serif text-xl font-semibold text-navy">{l.name}</span>
                    <span className="block text-sm text-muted">{l.summary}</span>
                  </span>
                </button>
                {open && (
                  <ul role="group" className="grid gap-2 border-t border-paper-3 bg-paper/50 p-3 md:grid-cols-2">
                    {l.domains.map((d) => {
                      const dOpen = openDomains.has(d.id);
                      return (
                        <li key={d.id} role="treeitem" aria-expanded={dOpen} aria-selected={false} className="rounded-lg border border-paper-3 bg-white">
                          <div className="flex items-start gap-2 p-3">
                            <button aria-label={`${dOpen ? "Collapse" : "Expand"} ${d.name}`} className="mt-0.5 font-mono text-muted" onClick={() => toggle(openDomains, d.id, setOpenDomains)}>{dOpen ? "▾" : "▸"}</button>
                            <div className="flex-1">
                              <Link href={`/domains/${d.id}`} className="font-semibold text-navy hover:underline"><span className="font-mono text-xs text-muted">{d.id}</span> {d.name}</Link>
                              <p className="text-sm text-muted">{d.summary}</p>
                            </div>
                          </div>
                          {dOpen && (
                            <div className="border-t border-paper-3 p-3 text-sm">
                              <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted">Operational subdomains</div>
                              <div className="flex flex-wrap gap-1">{d.subdomains.map((s) => <Link key={s.id} href={`/subdomains/${s.id}`} className="chip bg-paper-2 text-ink hover:bg-paper-3">{s.id} {s.name}</Link>)}</div>
                              {d.entities.length > 0 && <><div className="mt-2 mb-1 text-xs font-semibold uppercase tracking-wider text-muted">Example entities</div>
                                <div className="flex flex-wrap gap-x-3 gap-y-1">{d.entities.map((e) => <Link key={e.slug} className="link" href={`/entities/${e.slug}`}>{e.name}</Link>)}</div></>}
                              {d.lesson && <Link className="link mt-2 inline-block" href={`/learn/lesson/${d.lesson}`}>Start the lesson →</Link>}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
