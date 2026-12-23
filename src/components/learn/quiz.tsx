"use client";
import { useState } from "react";
import type { PublicQuiz } from "@/lib/public-quiz";
import { useGuest } from "../client-state";

interface Grade { correct: boolean; feedback: string; correct_answer: unknown; per_option?: Record<string, string> }

export function Quiz({ items, lessonSlug }: { items: PublicQuiz[]; lessonSlug: string }) {
  const { state } = useGuest();
  const answered = items.filter((q) => q.id in state.quiz).length;
  const right = items.filter((q) => state.quiz[q.id]).length;
  if (!items.length) return <p className="text-sm italic text-muted">Practice questions for this lesson are planned.</p>;
  return (
    <div className="space-y-4" data-lesson={lessonSlug}>
      <p className="text-sm text-muted">Mastery rule: answer every question, with at least 80% correct on your latest attempts. Current: {right}/{items.length} correct, {answered}/{items.length} attempted.</p>
      {items.map((q, i) => <QuizCard key={q.id} q={q} n={i + 1} />)}
    </div>
  );
}

function QuizCard({ q, n }: { q: PublicQuiz; n: number }) {
  const { update } = useGuest();
  const [choice, setChoice] = useState<string>("");
  const [order, setOrder] = useState<string[]>(q.type === "order" ? q.items.map((i) => i.id) : []);
  const [match, setMatch] = useState<Record<string, string>>({});
  const [num, setNum] = useState("");
  const [grade, setGrade] = useState<Grade | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const response = q.type === "mcq" ? choice : q.type === "order" ? order : q.type === "match" ? match : Number(num);
  const canSubmit = q.type === "mcq" ? !!choice : q.type === "match" ? Object.keys(match).length === q.left.length : q.type === "numeric" ? num.trim() !== "" && !Number.isNaN(Number(num)) : true;

  async function submit() {
    setBusy(true); setErr(null);
    try {
      const res = await fetch("/api/v1/quiz/grade", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: q.id, response }) });
      if (!res.ok) throw new Error((await res.json()).error?.message ?? "Grading failed");
      const g: Grade = await res.json();
      setGrade(g);
      update((s) => ({ ...s, quiz: { ...s.quiz, [q.id]: g.correct } }));
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  const move = (i: number, d: -1 | 1) => { const n2 = [...order]; const j = i + d; if (j < 0 || j >= n2.length) return; [n2[i], n2[j]] = [n2[j], n2[i]]; setOrder(n2); setGrade(null); };
  const itemText = (id: string) => (q.type === "order" ? q.items.find((x) => x.id === id)?.text : "") ?? id;

  return (
    <fieldset className="card p-4">
      <legend className="sr-only">Question {n}</legend>
      <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Question {n} · {q.type === "mcq" ? "Multiple choice" : q.type === "order" ? "Put in order" : q.type === "match" ? "Match" : "Calculate"}</div>
      <p className="mb-3 font-medium">{q.prompt}</p>
      {q.type === "mcq" && (
        <div className="space-y-1.5">
          {q.options.map((o) => {
            const isAns = grade && grade.correct_answer === o.id;
            const picked = choice === o.id;
            return (
              <label key={o.id} className={`flex cursor-pointer items-start gap-2 rounded-md border p-2 text-sm ${grade ? (isAns ? "border-teal bg-teal-soft" : picked ? "border-rose bg-rose-soft" : "border-paper-3") : picked ? "border-blue bg-blue-soft" : "border-paper-3 hover:bg-paper"}`}>
                <input type="radio" name={q.id} value={o.id} checked={picked} onChange={() => { setChoice(o.id); setGrade(null); }} className="mt-1" />
                <span><span>{o.text}</span>{grade?.per_option && (picked || isAns) && <span className="mt-1 block text-xs text-muted">{isAns ? "✓ " : "✗ "}{grade.per_option[o.id]}</span>}</span>
              </label>
            );
          })}
        </div>
      )}
      {q.type === "order" && (
        <ol className="space-y-1.5">
          {order.map((id, i) => (
            <li key={id} className="flex items-center gap-2 rounded-md border border-paper-3 bg-white p-2 text-sm">
              <span className="w-5 text-muted">{i + 1}.</span><span className="flex-1">{itemText(id)}</span>
              <button className="btn btn-ghost px-2 py-0.5" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move “${itemText(id)}” up`}>↑</button>
              <button className="btn btn-ghost px-2 py-0.5" onClick={() => move(i, 1)} disabled={i === order.length - 1} aria-label={`Move “${itemText(id)}” down`}>↓</button>
            </li>
          ))}
        </ol>
      )}
      {q.type === "match" && (
        <div className="space-y-2">
          {q.left.map((l) => (
            <div key={l.id} className="grid grid-cols-[minmax(0,1fr)] items-center gap-2 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <label htmlFor={`${q.id}-${l.id}`}>{l.text}</label>
              <select id={`${q.id}-${l.id}`} value={match[l.id] ?? ""} onChange={(e) => { setMatch({ ...match, [l.id]: e.target.value }); setGrade(null); }} className="w-full min-w-0 rounded-md border border-paper-3 bg-white px-2 py-1.5">
                <option value="" disabled>Choose…</option>
                {q.right.map((r) => <option key={r.id} value={r.id}>{r.text}</option>)}
              </select>
            </div>
          ))}
        </div>
      )}
      {q.type === "numeric" && (
        <div className="flex items-center gap-2 text-sm">
          <label htmlFor={`${q.id}-n`} className="sr-only">Your answer</label>
          <input id={`${q.id}-n`} inputMode="decimal" value={num} onChange={(e) => { setNum(e.target.value); setGrade(null); }} className="w-40 rounded-md border border-paper-3 px-2 py-1.5" />
          <span className="text-muted">{q.unit}</span>
        </div>
      )}
      <div className="mt-3 flex items-center gap-3">
        <button className="btn btn-primary py-1.5 text-sm" disabled={!canSubmit || busy} onClick={submit}>{busy ? "Checking…" : grade ? "Check again" : "Check answer"}</button>
        {err && <span className="text-sm text-rose" role="alert">{err}</span>}
      </div>
      {grade && (
        <div role="status" className={`mt-3 rounded-md p-3 text-sm ${grade.correct ? "bg-teal-soft" : "bg-rose-soft"}`}>
          <strong>{grade.correct ? "Correct." : "Not quite."}</strong>{" "}
          {q.type !== "mcq" && grade.feedback}
          {!grade.correct && q.type === "order" && <div className="mt-1">Correct order: {(grade.correct_answer as string[]).map(itemText).join(" → ")}</div>}
          {!grade.correct && q.type === "numeric" && <div className="mt-1">Expected: {String(grade.correct_answer)} {q.unit}</div>}
          {!grade.correct && q.type === "match" && <div className="mt-1">{Object.entries(grade.correct_answer as Record<string, string>).map(([l, r]) => `${q.left.find((x) => x.id === l)?.text} → ${q.right.find((x) => x.id === r)?.text}`).join("; ")}</div>}
          {q.type === "mcq" && grade.feedback}
        </div>
      )}
    </fieldset>
  );
}
