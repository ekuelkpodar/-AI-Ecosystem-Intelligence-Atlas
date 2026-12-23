import type { NextRequest } from "next/server";
import { fail, ok, param } from "@/lib/api";
import { repo } from "@/lib/data/repository";

export async function GET(req: NextRequest) {
  const ids = (param(req, "ids", 400) ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (ids.length < 2 || ids.length > 4) return fail(400, "invalid_parameter", "ids must list 2–4 comparison profile ids");
  const all = (await repo()).compare();
  const items = ids.map((id) => all.find((c) => c.id === id || c.entity_id === id));
  const missing = ids.filter((_, i) => !items[i]);
  if (missing.length) return fail(404, "not_found", "Unknown comparison ids", { missing });
  const groups = new Set(items.map((i) => i!.group));
  const fields = [...new Set(items.flatMap((i) => Object.keys(i!.fields)))];
  return ok({
    comparable_group: groups.size === 1 ? [...groups][0] : null,
    warning: groups.size > 1 ? "Items come from different groups; fields are not comparable across groups." : null,
    fields,
    items,
  });
}
