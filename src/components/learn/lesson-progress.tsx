"use client";
import Link from "next/link";
import { useEffect } from "react";
import { useGuest } from "../client-state";

export function TrackLesson({ path, lesson }: { path: string; lesson: string }) {
  const { update, ready } = useGuest();
  useEffect(() => { if (ready) update((s) => ({ ...s, last: { path, lesson } })); }, [ready, path, lesson, update]);
  return null;
}

export function CompleteButton({ lesson, next }: { lesson: string; next?: { href: string; title: string } }) {
  const { state, update } = useGuest();
  const done = !!state.lessons[lesson];
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button className={`btn ${done ? "btn-ghost" : "btn-primary"}`} aria-pressed={done}
        onClick={() => update((s) => { const l = { ...s.lessons }; if (done) delete l[lesson]; else l[lesson] = { completed_at: new Date().toISOString() }; return { ...s, lessons: l }; })}>
        {done ? "✓ Completed (undo)" : "Mark lesson complete"}
      </button>
      {next && <Link className="btn btn-ghost" href={next.href}>Next: {next.title} →</Link>}
    </div>
  );
}

export function PathProgress({ slugs, path }: { slugs: string[]; path: string }) {
  const { state, ready } = useGuest();
  const done = slugs.filter((s) => state.lessons[s]).length;
  const nextSlug = slugs.find((s) => !state.lessons[s]) ?? slugs[0];
  return (
    <div className="card p-4">
      <div className="mb-1 flex justify-between text-sm"><span className="font-semibold text-navy">Your progress</span><span className="text-muted">{ready ? `${done}/${slugs.length}` : "…"}</span></div>
      <div className="h-2 overflow-hidden rounded-full bg-paper-2" role="progressbar" aria-valuemin={0} aria-valuemax={slugs.length} aria-valuenow={done} aria-label="Lessons completed"><div className="h-full bg-teal" style={{ width: `${(done / slugs.length) * 100}%` }} /></div>
      <Link className="btn btn-primary mt-3 w-full justify-center" href={`/learn/${path}/${nextSlug}`}>{done === 0 ? "Start path" : done === slugs.length ? "Review from start" : "Continue"}</Link>
      <p className="mt-2 text-xs text-muted">Stored only in this browser. Lessons are never locked — skip around freely.</p>
    </div>
  );
}

export function LessonStatusDot({ slug }: { slug: string }) {
  const { state } = useGuest();
  return state.lessons[slug] ? <span className="text-teal" aria-label="completed">✓</span> : <span className="text-paper-3" aria-label="not completed">○</span>;
}
