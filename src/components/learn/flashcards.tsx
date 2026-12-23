"use client";
import { useMemo, useState } from "react";
import { useGuest } from "../client-state";

/** Leitner spaced repetition: box n → review after INTERVAL_DAYS[n-1] days. "Again" resets to box 1. */
export const INTERVAL_DAYS = [0, 1, 3, 7, 14];

export function Flashcards({ cards }: { cards: { slug: string; term: string; definition: string }[] }) {
  const { state, update, ready } = useGuest();
  const [revealed, setRevealed] = useState(false);
  const [i, setI] = useState(0);
  const now = new Date().toISOString();
  const queue = useMemo(() => {
    const due = cards.filter((c) => !state.flashcards[c.slug] || state.flashcards[c.slug].due <= now);
    return due.sort((a, b) => (state.flashcards[a.slug]?.box ?? 0) - (state.flashcards[b.slug]?.box ?? 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards, ready]);
  const card = queue[i];
  const boxes = [1, 2, 3, 4, 5].map((b) => cards.filter((c) => (state.flashcards[c.slug]?.box ?? 1) === b && state.flashcards[c.slug]).length);

  function rate(good: boolean) {
    if (!card) return;
    update((s) => {
      const cur = s.flashcards[card.slug]?.box ?? 1;
      const box = good ? Math.min(5, cur + 1) : 1;
      const due = new Date(Date.now() + INTERVAL_DAYS[box - 1] * 86_400_000).toISOString();
      return { ...s, flashcards: { ...s.flashcards, [card.slug]: { box, due } } };
    });
    setRevealed(false); setI((x) => x + 1);
  }
  if (!ready) return <div className="h-48 animate-pulse rounded-xl bg-paper-2" />;
  return (
    <div className="max-w-xl">
      <p className="mb-3 text-sm text-muted">{queue.length} due today · boxes 1–5: {boxes.join(" / ")}. Intervals: {INTERVAL_DAYS.join(", ")} days.</p>
      {card ? (
        <div className="card p-6">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted">Card {i + 1} of {queue.length} · box {state.flashcards[card.slug]?.box ?? "new"}</div>
          <div className="mt-2 font-serif text-2xl font-semibold text-navy">{card.term}</div>
          <div aria-live="polite" className="mt-4 min-h-16">{revealed ? <p>{card.definition}</p> : <button className="btn btn-primary" onClick={() => setRevealed(true)}>Reveal definition</button>}</div>
          {revealed && <div className="mt-4 flex gap-2"><button className="btn btn-ghost" onClick={() => rate(false)}>Again (box 1)</button><button className="btn btn-primary" onClick={() => rate(true)}>I knew it</button></div>}
        </div>
      ) : <div className="card p-6"><div className="font-semibold text-navy">All caught up.</div><p className="text-sm text-muted">No cards are due. Come back later or <button className="link" onClick={() => { update((s) => ({ ...s, flashcards: {} })); setI(0); }}>reset the deck</button>.</p></div>}
    </div>
  );
}
