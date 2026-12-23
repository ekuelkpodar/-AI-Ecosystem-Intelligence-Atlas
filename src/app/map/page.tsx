import { Suspense } from "react";
import { repo } from "@/lib/data/repository";
import { RegionMap } from "@/components/map/region-map";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Global map" };
export default async function MapPage() {
  const r = await repo();
  const regions = r.regions();
  const ids = new Set(regions.flatMap((x) => x.roles.flatMap((y) => y.example_entity_ids)));
  const entities = Object.fromEntries([...ids].map((id) => r.entity(id)).filter(Boolean).map((e) => [e!.id, { slug: e!.slug, name: e!.display_name }]));
  const statistics = r.statistics().map((s) => ({ ...s, source_title: r.source(s.source_id)?.title ?? s.source_id }));
  return (
    <div>
      <PageHeader eyebrow="Global ecosystem map" title="Country-level roles in the AI value chain" lead="Editorial role summaries and public statistics, by country. Headquarters is not production location; announced is not operational. Basemap: MapLibre demo tiles (Natural Earth, public domain)." />
      <Suspense><RegionMap regions={regions} statistics={statistics} entities={entities} /></Suspense>
    </div>
  );
}
