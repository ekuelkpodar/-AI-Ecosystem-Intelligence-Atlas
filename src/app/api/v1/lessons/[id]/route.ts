import type { NextRequest } from "next/server";
import { fail, ok } from "@/lib/api";
import { repo } from "@/lib/data/repository";
import { publicQuiz } from "@/lib/public-quiz";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const r = await repo();
  const l = r.lesson(id);
  if (!l) return fail(404, "not_found", `Lesson ${id} not found`);
  // Answer keys are never sent to clients through this endpoint; grade via POST /quiz/grade.
  return ok({ lesson: l, quiz: r.quizzesFor(l.slug).map(publicQuiz) }, { cache: "static" });
}
