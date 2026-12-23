"use client";
import Link from "next/link";
import { useState } from "react";
import { AccountPanel } from "./account-panel";
import { useGuest } from "./client-state";

export function Workspace({ lessonTitles, accounts }: { lessonTitles: Record<string, string>; accounts: boolean }) {
  const { state, update, reset, ready } = useGuest();
  const [noteHref, setNoteHref] = useState("");
  const [noteText, setNoteText] = useState("");
  const [viewName, setViewName] = useState("");
  const [viewHref, setViewHref] = useState("");
  const [confirming, setConfirming] = useState(false);
  if (!ready) return <div className="h-40 animate-pulse rounded-xl bg-paper-2" />;
  const done = Object.entries(state.lessons);
  const quizN = Object.keys(state.quiz).length, quizOk = Object.values(state.quiz).filter(Boolean).length;
  const exportData = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "aeia-guest-data.json"; a.click(); URL.revokeObjectURL(a.href);
  };
  const sameOrigin = (h: string) => h.startsWith("/") && !h.startsWith("//");
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {accounts && <AccountPanel />}
      <section className="card p-4">
        <h2 className="mb-2 font-semibold text-navy">Learning progress</h2>
        <p className="text-sm text-muted">{done.length} lessons completed · {quizOk}/{quizN} quiz answers correct (latest attempts)</p>
        <ul className="mt-2 max-h-56 space-y-1 overflow-auto text-sm">{done.map(([s, v]) => <li key={s}><Link className="link" href={`/learn/lesson/${s}`}>{lessonTitles[s] ?? s}</Link> <span className="text-xs text-muted">{v.completed_at.slice(0, 10)}</span></li>)}{!done.length && <li className="italic text-muted">No lessons completed yet.</li>}</ul>
      </section>
      <section className="card p-4">
        <h2 className="mb-2 font-semibold text-navy">Bookmarks ({state.bookmarks.length})</h2>
        <ul className="max-h-56 space-y-1 overflow-auto text-sm">{state.bookmarks.map((b) => <li key={b.href} className="flex justify-between gap-2"><Link className="link" href={b.href}>{b.title}</Link><button className="text-xs text-muted hover:text-rose" onClick={() => update((s) => ({ ...s, bookmarks: s.bookmarks.filter((x) => x.href !== b.href) }))}>Remove</button></li>)}{!state.bookmarks.length && <li className="italic text-muted">Use the ☆ Bookmark button on any domain, entity or lesson.</li>}</ul>
      </section>
      <section className="card p-4">
        <h2 className="mb-2 font-semibold text-navy">Private notes</h2>
        <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); if (!sameOrigin(noteHref) || !noteText.trim()) return; update((s) => ({ ...s, notes: { ...s.notes, [noteHref]: noteText.slice(0, 5000) } })); setNoteText(""); }}>
          <input value={noteHref} onChange={(e) => setNoteHref(e.target.value)} placeholder="Page path, e.g. /entities/asml" className="w-full rounded border border-paper-3 px-2 py-1.5 text-sm" aria-label="Page path for note" />
          <textarea value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Your note" className="h-20 w-full rounded border border-paper-3 px-2 py-1.5 text-sm" aria-label="Note text" maxLength={5000} />
          <button className="btn btn-primary py-1 text-sm" disabled={!sameOrigin(noteHref) || !noteText.trim()}>Save note</button>
        </form>
        <ul className="mt-3 space-y-2 text-sm">{Object.entries(state.notes).map(([h, t]) => <li key={h} className="rounded bg-paper p-2"><Link className="link" href={h}>{h}</Link><p className="whitespace-pre-wrap">{t}</p><button className="text-xs text-muted hover:text-rose" onClick={() => update((s) => { const n = { ...s.notes }; delete n[h]; return { ...s, notes: n }; })}>Delete</button></li>)}</ul>
      </section>
      <section className="card p-4">
        <h2 className="mb-2 font-semibold text-navy">Saved views</h2>
        <p className="mb-2 text-xs text-muted">Graph, map, supply-chain and compare views keep their state in the URL. Paste one here to save it.</p>
        <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); let href = viewHref.trim(); try { const u = new URL(href, window.location.origin); if (u.origin !== window.location.origin) return; href = u.pathname + u.search; } catch { return; } update((s) => ({ ...s, savedViews: [...s.savedViews, { name: viewName.slice(0, 80) || href, href, saved_at: new Date().toISOString() }] })); setViewName(""); setViewHref(""); }}>
          <input value={viewName} onChange={(e) => setViewName(e.target.value)} placeholder="Name" className="w-32 rounded border border-paper-3 px-2 py-1.5 text-sm" aria-label="View name" />
          <input value={viewHref} onChange={(e) => setViewHref(e.target.value)} placeholder="/graph?focus=mem:hbm" className="flex-1 rounded border border-paper-3 px-2 py-1.5 text-sm" aria-label="View URL" />
          <button className="btn btn-primary py-1 text-sm">Save</button>
        </form>
        <ul className="mt-2 space-y-1 text-sm">{state.savedViews.map((v, i) => <li key={i} className="flex justify-between"><Link className="link" href={v.href}>{v.name}</Link><button className="text-xs text-muted hover:text-rose" onClick={() => update((s) => ({ ...s, savedViews: s.savedViews.filter((_, j) => j !== i) }))}>Remove</button></li>)}</ul>
      </section>
      <section className="card p-4 lg:col-span-2">
        <h2 className="mb-2 font-semibold text-navy">Your data & preferences</h2>
        <p className="text-sm text-muted">{accounts ? "Everything above lives in this browser’s local storage. It is sent to the server only if you sign in and merge it into an account." : "Everything above lives only in this browser’s local storage. Accounts are not enabled on this server, so none of it is sent anywhere."}</p>
        <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={state.reduceMotion} onChange={(e) => update((s) => ({ ...s, reduceMotion: e.target.checked }))} /> Reduce motion (also follows your system setting)</label>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="btn btn-ghost text-sm" onClick={exportData}>Export my data (JSON)</button>
          <a className="btn btn-ghost text-sm" href="/api/v1/export?format=json">Download public catalog (JSON)</a>
          <a className="btn btn-ghost text-sm" href="/api/v1/export?format=csv&kind=assertions">Relationships (CSV)</a>
          {confirming ? <><span className="self-center text-sm text-rose">Delete all progress, notes and bookmarks in this browser?</span><button className="btn bg-rose text-white text-sm" onClick={() => { reset(); setConfirming(false); }}>Yes, reset</button><button className="btn btn-ghost text-sm" onClick={() => setConfirming(false)}>Cancel</button></> : <button className="btn btn-ghost text-sm text-rose" onClick={() => setConfirming(true)}>Reset guest data…</button>}
        </div>
      </section>
    </div>
  );
}
