import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/v1/openapi/route";

const ROOT = "src/app/api/v1";
/** Every route file as "/path/{id}" → its HTTP methods. */
function routes(dir = ROOT): [string, string[]][] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((f): [string, string[]][] => {
    const p = path.join(dir, f.name);
    if (f.isDirectory()) return routes(p);
    if (f.name !== "route.ts") return [];
    const methods = [...fs.readFileSync(p, "utf8").matchAll(/export (?:async )?function (GET|POST|PUT|PATCH|DELETE)\b/g)].map((m) => m[1].toLowerCase());
    return [[dir.slice(ROOT.length).replace(/\[(\w+)\]/g, "{$1}"), methods.sort()]];
  });
}

describe("OpenAPI document", async () => {
  const doc = await GET().json();
  it("describes exactly the routes and methods that exist", () => {
    const actual = Object.fromEntries(Object.entries(doc.paths).map(([p, ops]) => [p, Object.keys(ops as object).sort()]));
    expect(actual).toEqual(Object.fromEntries(routes()));
  });
  it("only refers to schemas and security schemes it defines", () => {
    const text = JSON.stringify(doc);
    for (const [, name] of text.matchAll(/"#\/components\/schemas\/(\w+)"/g)) expect(doc.components.schemas).toHaveProperty(name);
    for (const ops of Object.values(doc.paths) as Record<string, { security?: object[] }>[]) for (const op of Object.values(ops)) for (const s of op.security ?? []) expect(doc.components.securitySchemes).toHaveProperty(Object.keys(s)[0]);
  });
  it("names every {parameter} in a path", () => {
    for (const [p, ops] of Object.entries(doc.paths) as [string, Record<string, { parameters?: { name: string; in: string }[] }>][])
      for (const op of Object.values(ops)) for (const [, name] of p.matchAll(/\{(\w+)\}/g)) expect(op.parameters?.some((x) => x.in === "path" && x.name === name), p).toBe(true);
  });
});
