import type { QuizItem } from "./schema";

/** Strip answer keys and per-option explanations before sending a quiz item to the browser. */
export function publicQuiz(q: QuizItem) {
  switch (q.type) {
    case "mcq": return { id: q.id, type: q.type, prompt: q.prompt, options: q.options.map(({ id, text }) => ({ id, text })) };
    case "order": {
      // deterministic shuffle so the correct order is not the presented order
      const items = [...q.items].sort((a, b) => hash(q.id + a.id) - hash(q.id + b.id));
      if (items.every((it, i) => it.id === q.answer[i])) items.reverse();
      return { id: q.id, type: q.type, prompt: q.prompt, items };
    }
    case "match": return { id: q.id, type: q.type, prompt: q.prompt, left: q.left, right: [...q.right].sort((a, b) => hash(q.id + a.id) - hash(q.id + b.id)) };
    case "numeric": return { id: q.id, type: q.type, prompt: q.prompt, unit: q.unit };
  }
}
export type PublicQuiz = ReturnType<typeof publicQuiz>;

function hash(s: string) {
  let h = 2166136261;
  for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
