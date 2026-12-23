import type { NextRequest } from "next/server";
import { fail, ok, param } from "@/lib/api";
import { repo } from "@/lib/data/repository";

export async function GET(req: NextRequest) {
  const sc = (await repo()).supplyChain();
  const category = param(req, "category", 60);
  const cat = category ? sc.categories.find((c) => c.id === category) : undefined;
  if (category && !cat) return fail(404, "not_found", `Unknown category ${category}`, { available: sc.categories.map((c) => c.id) });
  return ok({
    view: "conceptual_dependency_diagram",
    note: "Conceptual dependencies between generic stages. No quantities are encoded; edges are not supplier contracts.",
    category: cat ?? null,
    ...sc,
  }, { cache: "static" });
}
