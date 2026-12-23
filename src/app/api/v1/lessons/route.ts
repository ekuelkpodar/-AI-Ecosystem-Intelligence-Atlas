import { ok } from "@/lib/api";
import { repo } from "@/lib/data/repository";

export async function GET() {
  const r = await repo();
  return ok({
    lessons: r.lessons().map(({ slug, title, domain_id, subdomain_ids, level, estimated_minutes, prerequisites, status }) => ({ slug, title, domain_id, subdomain_ids, level, estimated_minutes, prerequisites, status })),
    paths: r.paths(),
  }, { cache: "static" });
}
