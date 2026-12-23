import type { NextRequest } from "next/server";
import { fail, intParam, ok, param, rateLimit } from "@/lib/api";
import { repo } from "@/lib/data/repository";

const TYPES = ["layer", "domain", "subdomain", "entity", "lesson", "glossary"];
export function GET(req: NextRequest) {
  const limited = rateLimit(req, "search", 240);
  if (limited) return limited;
  const q = param(req, "q", 200) ?? "";
  const type = param(req, "type", 20);
  if (type && !TYPES.includes(type)) return fail(400, "invalid_parameter", `type must be one of ${TYPES.join(", ")}`);
  const limit = intParam(req, "limit", 20, 1, 100);
  if (limit === null) return fail(400, "invalid_parameter", "limit must be an integer 1–100");
  return ok({ q, results: repo().search(q, { type, domain: param(req, "domain", 3), limit }) });
}
