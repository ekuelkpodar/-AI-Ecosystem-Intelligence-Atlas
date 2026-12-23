import type { NextRequest } from "next/server";
import { fail, intParam, ok, param, rateLimit } from "@/lib/api";
import { repo } from "@/lib/data/repository";

export async function GET(req: NextRequest) {
  const limited = rateLimit(req, "graph", 120);
  if (limited) return limited;
  const depth = intParam(req, "depth", 1, 1, 3);
  const limit = intParam(req, "limit", 60, 1, 150);
  if (depth === null) return fail(400, "invalid_parameter", "depth must be an integer 1–3");
  if (limit === null) return fail(400, "invalid_parameter", "limit must be an integer 1–150");
  const id = param(req, "entity_id", 120) ?? null;
  const n = (await repo()).neighborhood(id, depth, limit);
  if (id && !n.center) return fail(404, "not_found", `Entity ${id} not found`);
  return ok(n);
}
