import type { NextRequest } from "next/server";
import { z } from "zod";
import { fail, jsonBody, ok, rateLimit } from "@/lib/api";
import { repo } from "@/lib/data/repository";
import { gradeQuiz } from "@/lib/quiz";

const Body = z.object({
  id: z.string().max(120),
  response: z.union([z.string().max(100), z.array(z.string().max(100)).max(20), z.record(z.string().max(100), z.string().max(100)), z.number()]),
});

export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "quiz", 120);
  if (limited) return limited;
  const body = await jsonBody(req, 4096);
  if (!body.ok) return body.res;
  const parsed = Body.safeParse(body.value);
  if (!parsed.success) return fail(400, "invalid_body", "Expected { id, response }", parsed.error.issues);
  const item = (await repo()).quiz(parsed.data.id);
  if (!item) return fail(404, "not_found", `Quiz item ${parsed.data.id} not found`);
  return ok(gradeQuiz(item, parsed.data.response), { cache: "none" });
}
