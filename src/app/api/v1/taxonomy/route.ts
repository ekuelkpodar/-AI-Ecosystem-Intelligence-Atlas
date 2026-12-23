import { ok } from "@/lib/api";
import { repo } from "@/lib/data/repository";

export async function GET() {
  const r = await repo();
  return ok({
    version: r.version(),
    layers: r.layers().map((l) => ({
      id: l.id, name: l.name, short: l.short, color: l.color, summary: l.summary,
      domains: r.domains().filter((d) => d.layer === l.id).map((d) => ({
        id: d.id, name: d.name, summary: d.summary,
        subdomains: r.subdomainsOf(d.id).map((s) => ({ id: s.id, name: s.name })),
      })),
    })),
    counts: { layers: r.layers().length, domains: r.domains().length, subdomains: r.subdomains().length },
  }, { cache: "static" });
}
