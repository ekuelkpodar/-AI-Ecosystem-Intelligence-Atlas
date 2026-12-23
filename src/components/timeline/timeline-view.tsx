"use client";
import Link from "next/link";
import { useState } from "react";
import type { TimelineEvent } from "@/lib/schema";

export function TimelineView({ events, entities }: { events: TimelineEvent[]; entities: Record<string, { slug: string; name: string }> }) {
  const years = events.map((e) => +e.date.slice(0, 4));
  const minY = Math.min(...years), maxY = Math.max(...years);
  const [from, setFrom] = useState(minY);
  const [cats, setCats] = useState<Set<string>>(new Set(events.map((e) => e.category)));
  const [status, setStatus] = useState<"all" | "accomplished" | "proposed_emerging">("all");
  const allCats = [...new Set(events.map((e) => e.category))].sort();
  const list = events.filter((e) => +e.date.slice(0, 4) >= from && cats.has(e.category) && (status === "all" || e.status === status));
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end gap-4 text-sm">
        <label className="flex flex-col"><span className="text-xs font-semibold text-muted">From year: {from}</span><input type="range" min={minY} max={maxY} value={from} onChange={(e) => setFrom(+e.target.value)} /></label>
        <fieldset className="flex flex-wrap gap-1"><legend className="text-xs font-semibold text-muted">Categories</legend>{allCats.map((c) => <button key={c} aria-pressed={cats.has(c)} onClick={() => { const n = new Set(cats); if (n.has(c)) n.delete(c); else n.add(c); setCats(n); }} className={`chip ${cats.has(c) ? "bg-navy text-white" : "bg-white border border-paper-3"}`}>{c}</button>)}</fieldset>
        <label className="flex flex-col"><span className="text-xs font-semibold text-muted">Status</span><select value={status} onChange={(e) => setStatus(e.target.value as "all")} className="rounded border border-paper-3 px-2 py-1"><option value="all">All</option><option value="accomplished">Accomplished</option><option value="proposed_emerging">Proposed / emerging research</option></select></label>
        <span className="text-muted" aria-live="polite">{list.length} events</span>
      </div>
      <ol className="relative border-l-2 border-paper-3 pl-6">
        {list.map((e) => (
          <li key={e.id} className="mb-5">
            <span className={`absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full ${e.status === "accomplished" ? "bg-teal" : "border-2 border-dashed border-amber bg-white"}`} aria-hidden />
            <div className="flex flex-wrap items-baseline gap-2">
              <time className="font-mono text-sm font-semibold text-navy">{e.date}</time>
              <span className="chip bg-paper-2 text-muted">{e.date_type}</span>
              <span className="chip bg-blue-soft text-blue">{e.category}</span>
              {e.status === "proposed_emerging" && <span className="chip bg-amber-soft text-amber">proposed / emerging — not accomplished</span>}
            </div>
            <div className="font-serif text-lg font-semibold text-ink">{e.title}</div>
            <p className="text-sm">{e.description}</p>
            <div className="mt-1 text-xs text-muted">
              Evidence: {e.evidence_status.replace("_", " ")}
              {e.source_ids.map((s) => <Link key={s} className="link ml-2" href={`/sources/${s.slice(4)}`}>{s.slice(4)}</Link>)}
              {e.entity_ids.length > 0 && <> · Related: {e.entity_ids.map((id, i) => entities[id] ? <span key={id}>{i > 0 && ", "}<Link className="link" href={`/entities/${entities[id].slug}`}>{entities[id].name}</Link></span> : null)}</>}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
