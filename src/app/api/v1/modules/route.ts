import { ok } from "@/lib/api";
import { moduleCoverage } from "@/lib/modules";

export async function GET() {
  return ok({ modules: (await moduleCoverage()) }, { cache: "static" });
}
