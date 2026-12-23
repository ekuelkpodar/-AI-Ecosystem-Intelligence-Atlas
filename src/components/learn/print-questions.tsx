import type { PublicQuiz } from "@/lib/public-quiz";

/** Paper version of the quiz. Answers are not on the page: they are graded online. */
export function PrintQuestions({ items }: { items: PublicQuiz[] }) {
  if (!items.length) return null;
  return (
    <div className="hidden print:block">
      <ol className="list-decimal space-y-4 pl-5 text-sm">
        {items.map((q) => (
          <li key={q.id}>
            <p className="font-medium">{q.prompt}</p>
            {q.type === "mcq" && <ul className="mt-1 space-y-1">{q.options.map((o) => <li key={o.id}>☐ {o.text}</li>)}</ul>}
            {q.type === "order" && <><p className="mt-1">Number these in order:</p><ul className="space-y-1">{q.items.map((o) => <li key={o.id}>____ {o.text}</li>)}</ul></>}
            {q.type === "match" && <><ul className="mt-1 space-y-1">{q.left.map((o) => <li key={o.id}>{o.text}: ____</li>)}</ul><p className="mt-1">Choose from:</p><ul>{q.right.map((o, i) => <li key={o.id}>{String.fromCharCode(65 + i)}. {o.text}</li>)}</ul></>}
            {q.type === "numeric" && <p className="mt-1">Answer: ____________ {q.unit}</p>}
          </li>
        ))}
      </ol>
      <p className="mt-3 text-xs">Check your answers on the online version of this lesson.</p>
    </div>
  );
}
