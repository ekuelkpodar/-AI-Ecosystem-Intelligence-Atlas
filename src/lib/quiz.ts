import type { QuizItem } from "./schema";

export type QuizResponse = string | string[] | Record<string, string> | number;
export interface GradeResult { id: string; correct: boolean; feedback: string; correct_answer: unknown; per_option?: Record<string, string> }

/** Deterministic grading against editorially-reviewed answer keys. */
export function gradeQuiz(item: QuizItem, response: QuizResponse): GradeResult {
  switch (item.type) {
    case "mcq": {
      const chosen = item.options.find((o) => o.id === response);
      const correct = response === item.answer;
      return {
        id: item.id, correct, correct_answer: item.answer,
        feedback: chosen ? chosen.why : "No option selected.",
        per_option: Object.fromEntries(item.options.map((o) => [o.id, o.why])),
      };
    }
    case "order": {
      const r = Array.isArray(response) ? response : [];
      const correct = r.length === item.answer.length && r.every((x, i) => x === item.answer[i]);
      return { id: item.id, correct, correct_answer: item.answer, feedback: item.explanation };
    }
    case "match": {
      const r = (response && typeof response === "object" && !Array.isArray(response) ? response : {}) as Record<string, string>;
      const correct = Object.entries(item.answer).every(([l, rr]) => r[l] === rr);
      return { id: item.id, correct, correct_answer: item.answer, feedback: item.explanation };
    }
    case "numeric": {
      const n = typeof response === "number" ? response : Number(response);
      const correct = Number.isFinite(n) && Math.abs(n - item.answer) <= item.tolerance;
      return { id: item.id, correct, correct_answer: item.answer, feedback: item.explanation };
    }
  }
}

/** Mastery rule (documented in docs/LEARNING_DESIGN.md): a lesson is mastered when ≥ 80% of its questions were answered correctly on the latest attempt and at least one question exists. */
export function masteryOf(results: Record<string, boolean>, questionIds: string[]): "none" | "practicing" | "mastered" {
  if (!questionIds.length) return "none";
  const answered = questionIds.filter((id) => id in results);
  if (!answered.length) return "none";
  const right = questionIds.filter((id) => results[id]).length;
  return answered.length === questionIds.length && right / questionIds.length >= 0.8 ? "mastered" : "practicing";
}
