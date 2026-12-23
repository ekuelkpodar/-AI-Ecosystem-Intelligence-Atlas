import { Suspense } from "react";
import { repo } from "@/lib/data/repository";
import { CompareWorkspace } from "@/components/compare/compare-workspace";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Compare" };
export default async function ComparePage() {
  const r = await repo();
  const profiles = r.compare();
  const entitySlugs = Object.fromEntries(profiles.filter((p) => p.entity_id).map((p) => [p.entity_id!, r.entity(p.entity_id!)?.slug ?? ""]));
  return (
    <div>
      <PageHeader eyebrow="Comparison workspace" title="Compare like with like" lead="Side-by-side features of hardware classes, cooling technologies, process categories and model architectures. Metrics appear only when definitions, units, dates and test conditions are comparable — otherwise values are flagged." />
      <Suspense><CompareWorkspace profiles={profiles} entitySlugs={entitySlugs} /></Suspense>
    </div>
  );
}
