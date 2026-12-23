import type { NextRequest } from "next/server";
import { fail, ok, param } from "@/lib/api";
import { repo } from "@/lib/data/repository";
import { OVERLAYS } from "@/lib/schema";

export async function GET(req: NextRequest) {
  const overlay = param(req, "domain", 20) ?? param(req, "overlay", 20);
  if (overlay && !(OVERLAYS as readonly string[]).includes(overlay)) return fail(400, "invalid_parameter", `overlay must be one of ${OVERLAYS.join(", ")}`);
  const regions = (await repo()).regions()
    .map((r) => ({ ...r, roles: overlay ? r.roles.filter((x) => x.overlay === overlay) : r.roles }))
    .filter((r) => r.roles.length);
  return ok({
    resolution: "country",
    period: param(req, "period", 10) ?? null,
    metrics: [],
    coverage: "Editorial country-level role summaries only. No quantitative trade or capacity indicators are loaded yet.",
    regions,
  }, { cache: "static" });
}
