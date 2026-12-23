import type { NextRequest } from "next/server";
import { fail, intParam, ok, param } from "@/lib/api";
import { repo } from "@/lib/data/repository";

export async function GET(req: NextRequest) {
  const limit = intParam(req, "limit", 50, 1, 200);
  if (limit === null) return fail(400, "invalid_parameter", "limit must be an integer 1–200");
  const page = (await repo()).entities({
    kind: param(req, "kind", 40), domain: param(req, "domain", 3), region: param(req, "region", 2),
    status: param(req, "status", 20), q: param(req, "keyword", 200) ?? param(req, "q", 200),
    cursor: param(req, "cursor", 40), limit,
  });
  return ok(page);
}
