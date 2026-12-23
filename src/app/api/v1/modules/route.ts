import { ok } from "@/lib/api";
import { moduleCoverage } from "@/lib/modules";

export function GET() {
  return ok({ modules: moduleCoverage() }, { cache: "static" });
}
