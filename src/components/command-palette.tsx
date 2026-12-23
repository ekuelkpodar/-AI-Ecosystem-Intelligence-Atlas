"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { NAV } from "./nav-items";

interface Hit { type: string; id: string; title: string; subtitle: string; href: string; snippet: string; matched_alias?: string }

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) { lastFocus.current = document.activeElement as HTMLElement; setTimeout(() => input.current?.focus(), 0); }
    else lastFocus.current?.focus?.();
  }, [open]);

  useEffect(() => {
    if (!q.trim()) return;
    const ctrl = new AbortController(); // cancel outdated requests
    const t = setTimeout(() => {
      setLoading(true);
      fetch(`/api/v1/search?q=${encodeURIComponent(q)}&limit=12&mode=lexical`, { signal: ctrl.signal })
        .then((r) => r.json()).then((d) => { setHits(d.results ?? []); setActive(0); })
        .catch(() => {}).finally(() => setLoading(false));
    }, 120);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q]);

  if (!open) return null;
  const navHits: Hit[] = q.trim() ? [] : NAV.map((n) => ({ type: "page", id: n.href, title: n.label, subtitle: "Go to", href: n.href, snippet: "" }));
  const list = q.trim() ? hits : navHits; // stale hits are hidden when the query is empty
  const go = (h: Hit) => { onClose(); setQ(""); router.push(h.href); };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-navy/50 p-4 pt-[10vh]" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Search the atlas" className="w-full max-w-xl overflow-hidden rounded-xl bg-white shadow-2xl" onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
          if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, list.length - 1)); }
          if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          if (e.key === "Enter" && list[active]) go(list[active]);
          if (e.key === "Tab") e.preventDefault(); // keep focus in dialog
        }}>
        <div className="flex items-center gap-2 border-b border-paper-3 px-4">
          <span aria-hidden className="text-muted">⌕</span>
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search entities, domains, lessons, glossary…" className="w-full py-3.5 text-base outline-none" aria-label="Search query" aria-controls="palette-results" aria-activedescendant={list[active] ? `pal-${active}` : undefined} role="combobox" aria-expanded="true" />
          <kbd className="rounded border border-paper-3 px-1.5 text-xs text-muted">Esc</kbd>
        </div>
        <ul id="palette-results" role="listbox" className="max-h-[60vh] overflow-y-auto p-2">
          {list.map((h, i) => (
            <li key={h.type + h.id} id={`pal-${i}`} role="option" aria-selected={i === active}
              className={`cursor-pointer rounded-lg px-3 py-2 ${i === active ? "bg-blue-soft" : ""}`} onMouseEnter={() => setActive(i)} onClick={() => go(h)}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-medium text-ink">{h.title}</span>
                <span className="shrink-0 text-xs text-muted">{h.subtitle}</span>
              </div>
              {h.matched_alias && <div className="text-xs text-teal">matched alias “{h.matched_alias}”</div>}
              {h.snippet && <div className="line-clamp-1 text-xs text-muted">{h.snippet}</div>}
            </li>
          ))}
          {q.trim() && !loading && !hits.length && <li className="px-3 py-6 text-center text-sm text-muted">No matches for “{q}”. Try a broader term or browse the <a className="link" href="/atlas">atlas</a>.</li>}
        </ul>
        <div className="flex justify-between border-t border-paper-3 px-4 py-2 text-xs text-muted">
          <span>↑↓ navigate · Enter open · Esc close</span>
          {q.trim() && <a className="link" href={`/search?q=${encodeURIComponent(q)}`} onClick={onClose}>All results →</a>}
        </div>
      </div>
    </div>
  );
}
