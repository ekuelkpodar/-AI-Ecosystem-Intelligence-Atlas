import type { NextRequest } from "next/server";
import { fail, ok, param } from "@/lib/api";
import { repo } from "@/lib/data/repository";
import { OVERLAYS } from "@/lib/schema";

export async function GET(req: NextRequest) {
  const overlay = param(req, "domain", 20) ?? param(req, "overlay", 20);
  if (overlay && !(OVERLAYS as readonly string[]).includes(overlay)) return fail(400, "invalid_parameter", `overlay must be one of ${OVERLAYS.join(", ")}`);
  const period = param(req, "period", 10);
  const r = await repo();
  const regions = r.regions()
    .map((r) => ({ ...r, roles: overlay ? r.roles.filter((x) => x.overlay === overlay) : r.roles }))
    .filter((r) => r.roles.length);
  return ok({
    resolution: "country",
    period: period ?? null,
    metrics: r.statistics().filter((s) => (!overlay || s.topic === overlay) && (!period || s.period === period)),
    coverage: "Editorial country-level role summaries, plus public mineral-production and electricity statistics. No trade or capacity indicators are loaded.",
    regions,
  }, { cache: "static" });
}
