import type { NextRequest } from "next/server";
import { fail, jsonBody, ok, rateLimit } from "@/lib/api";
import { LABS, type LabId } from "@/lib/sim/labs";

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const limited = rateLimit(req, "labs", 60);
  if (limited) return limited;
  const { id } = await ctx.params;
  if (!(id in LABS)) return fail(404, "not_found", `Unknown lab ${id}`, { available: Object.keys(LABS) });
  const lab = LABS[id as LabId];
  const body = await jsonBody(req, 4096);
  if (!body.ok) return body.res;
  const parsed = lab.params.safeParse(body.value);
  if (!parsed.success) return fail(422, "invalid_parameters", "Parameters out of bounds or malformed", parsed.error.issues);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const result = (lab.run as (p: any) => unknown)(parsed.data);
  return ok({ lab: id, title: lab.title, parameters: parsed.data, result, reproducible: true }, { cache: "none" });
}
