"use client";
import Link from "next/link";
import { useGuest } from "../client-state";

export function ResumeLearning({ lessonTitles }: { lessonTitles: Record<string, string> }) {
  const { state, ready } = useGuest();
  if (!ready) return <div className="h-16 animate-pulse rounded-xl bg-paper-2" aria-hidden />;
  const done = Object.keys(state.lessons).length;
  if (!state.last) {
    return (
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div><div className="font-semibold text-navy">New here?</div><div className="text-sm text-muted">Start with the beginner journey “From sand to intelligence”. No sign-up; progress stays in this browser.</div></div>
        <Link href="/learn/journey-a-sand-to-intelligence" className="btn btn-primary">Learn from scratch</Link>
      </div>
    );
  }
  return (
    <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
      <div>
        <div className="font-semibold text-navy">Continue learning</div>
        <div className="text-sm text-muted">{lessonTitles[state.last.lesson] ?? state.last.lesson} · {done} lesson{done === 1 ? "" : "s"} completed</div>
      </div>
      <Link href={`/learn/${state.last.path}/${state.last.lesson}`} className="btn btn-primary">Resume</Link>
    </div>
  );
}
