import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { fail, param } from "@/lib/api";
import { exportCsv, exportJson, exportJsonLd } from "@/lib/export";

export async function GET(req: NextRequest) {
  const format = param(req, "format", 10) ?? "json";
  const kind = (param(req, "kind", 20) ?? "entities") as "entities" | "assertions" | "taxonomy";
  if (format === "json") return NextResponse.json((await exportJson()), { headers: { "Content-Disposition": "attachment; filename=aeia-catalog.json" } });
  if (format === "jsonld") return new NextResponse(JSON.stringify((await exportJsonLd()), null, 2), { headers: { "Content-Type": "application/ld+json", "Content-Disposition": "attachment; filename=aeia-catalog.jsonld" } });
  if (format === "csv") {
    if (!["entities", "assertions", "taxonomy"].includes(kind)) return fail(400, "invalid_parameter", "kind must be entities, assertions or taxonomy");
    return new NextResponse((await exportCsv(kind)), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename=aeia-${kind}.csv` } });
  }
  return fail(400, "invalid_parameter", "format must be json, csv or jsonld");
}
