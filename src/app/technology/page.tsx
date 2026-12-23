import { Suspense } from "react";
import { repo } from "@/lib/data/repository";
import { allEntities, toBrowse } from "@/lib/directory";
import { EntityBrowser } from "@/components/directory/entity-browser";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Technology library" };
export default async function TechnologyPage() {
  const r = await repo();
  const items = (await allEntities()).filter((e) => e.kind !== "Organization" && e.kind !== "ResearchInstitution").map((e) => toBrowse(r, e));
  return (
    <div>
      <PageHeader eyebrow="Technology library" title="Concepts, components, methods and processes" lead="Every technology, material, process, device, method, protocol, standard and risk in the catalog. Filter by layer, domain or type; each card links to layered explanations, relationships and sources." />
      <Suspense><EntityBrowser base="/technology" items={items} layers={r.layers().map((l) => ({ id: l.id, name: l.name, color: l.color }))} domains={r.domains().map((d) => ({ id: d.id, name: d.name }))} /></Suspense>
    </div>
  );
}
