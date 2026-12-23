"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";

export interface BrowseItem { id: string; slug: string; name: string; kind: string; aliases: string[]; summary: string; classifications: string[]; layer: string | null; evidence: string; group?: string; country?: string }

function Sel({ id, label, value, onChange, children }: { id: string; label: string; value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  return (
    <div><label htmlFor={id} className="block text-xs font-semibold text-muted">{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="max-w-[14rem] rounded-md border border-paper-3 bg-white px-2 py-1.5 text-sm">{children}</select></div>
  );
}

export function EntityBrowser({ items, layers, domains, groups, base }: { items: BrowseItem[]; layers: { id: string; name: string; color: string }[]; domains: { id: string; name: string }[]; groups?: string[]; base: string }) {
  const sp = useSearchParams();
  const router = useRouter();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [kind, setKind] = useState(sp.get("kind") ?? "all");
  const [domain, setDomain] = useState(sp.get("domain") ?? "all");
  const [layer, setLayer] = useState(sp.get("layer") ?? "all");
  const [evidence, setEvidence] = useState(sp.get("evidence") ?? "all");
  const kinds = useMemo(() => [...new Set(items.map((i) => i.kind))].sort(), [items]);
  const color = Object.fromEntries(layers.map((l) => [l.id, l.color]));
  const sync = (k: string, v: string) => { const u = new URLSearchParams(sp.toString()); if (v && v !== "all") u.set(k, v); else u.delete(k); router.replace(`${base}?${u}`, { scroll: false }); };

  const filtered = items.filter((i) => {
    const t = q.trim().toLowerCase();
    if (t && ![i.name, ...i.aliases, i.summary].some((s) => s.toLowerCase().includes(t))) return false;
    if (kind !== "all" && i.kind !== kind) return false;
    if (domain !== "all" && !i.classifications.includes(domain)) return false;
    if (layer !== "all" && i.layer !== layer) return false;
    if (evidence !== "all" && i.evidence !== evidence) return false;
    return true;
  });
  const grouped = groups ? groups.map((g) => [g, filtered.filter((i) => i.group === g)] as const).filter(([, l]) => l.length) : [["", filtered] as const];

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div><label htmlFor="eb-q" className="block text-xs font-semibold text-muted">Filter by name or alias</label>
          <input id="eb-q" value={q} onChange={(e) => { setQ(e.target.value); sync("q", e.target.value); }} className="w-56 rounded-md border border-paper-3 bg-white px-2.5 py-1.5 text-sm" placeholder="e.g. lithography" /></div>
        <Sel id="eb-layer" label="Layer" value={layer} onChange={(v) => { setLayer(v); sync("layer", v); }}><option value="all">All layers</option>{layers.map((l) => <option key={l.id} value={l.id}>{l.id} {l.name}</option>)}</Sel>
        <Sel id="eb-domain" label="Domain" value={domain} onChange={(v) => { setDomain(v); sync("domain", v); }}><option value="all">All domains</option>{domains.map((d) => <option key={d.id} value={d.id}>{d.id} {d.name}</option>)}</Sel>
        {kinds.length > 1 && <Sel id="eb-kind" label="Type" value={kind} onChange={(v) => { setKind(v); sync("kind", v); }}><option value="all">All types</option>{kinds.map((k) => <option key={k} value={k}>{k}</option>)}</Sel>}
        <Sel id="eb-ev" label="Evidence" value={evidence} onChange={(v) => { setEvidence(v); sync("evidence", v); }}><option value="all">Any</option><option value="single_source">Single source</option><option value="unverified">Unverified</option><option value="synthetic">Synthetic</option></Sel>
        <button className="btn btn-ghost py-1.5 text-sm" onClick={() => { setQ(""); setKind("all"); setDomain("all"); setLayer("all"); setEvidence("all"); router.replace(base, { scroll: false }); }}>Reset</button>
        <span className="text-sm text-muted" aria-live="polite">{filtered.length} of {items.length}</span>
      </div>
      {filtered.length === 0 && <p className="rounded-lg border border-dashed border-paper-3 p-4 text-sm text-muted">Nothing matches these filters.</p>}
      {grouped.map(([g, list]) => (
        <section key={g} className="mb-6">
          {g && <h2 className="mb-2 text-lg font-semibold text-navy">{g} <span className="text-sm font-normal text-muted">({list.length})</span></h2>}
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((i) => (
              <li key={i.id}>
                <Link href={`/entities/${i.slug}`} className="card block h-full p-3 hover:border-navy/30" style={{ borderLeft: `4px solid ${color[i.layer ?? ""] ?? "#cbd5e1"}` }}>
                  <div className="flex items-baseline justify-between gap-2"><span className="font-semibold text-navy">{i.name}</span><span className="shrink-0 text-xs text-muted">{i.kind.replace(/([a-z])([A-Z])/g, "$1 $2")}{i.country ? ` · HQ ${i.country}` : ""}</span></div>
                  <p className="mt-1 line-clamp-3 text-sm text-muted">{i.summary}</p>
                  <div className="mt-1 text-xs text-muted">{i.classifications.filter((c) => c.startsWith("O")).join(" · ")} · {i.evidence.replace("_", " ")}</div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
