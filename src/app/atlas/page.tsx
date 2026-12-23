import { Suspense } from "react";
import { chainLayers } from "@/lib/view-models";
import { AtlasTree } from "@/components/atlas/atlas-tree";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Ecosystem atlas" };

export default async function AtlasPage() {
  const layers = await chainLayers();
  return (
    <div>
      <PageHeader eyebrow="Ecosystem atlas" title="8 layers · 40 domains · 50 subdomains"
        lead="Open a layer to see its domains, then a domain to see its operational subdomains and example entities. A subdomain can sit under more than one domain; it is the same concept in each place, not a copy." />
      <Suspense><AtlasTree layers={layers} /></Suspense>
    </div>
  );
}
