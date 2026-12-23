import { Suspense } from "react";
import { repo } from "@/lib/data/repository";
import { SupplyExplorer } from "@/components/supply/supply-explorer";
import { PageHeader, EmptyState } from "@/components/ui";

export const metadata = { title: "Supply chain explorer" };
export default async function SupplyChainPage() {
  const r = await repo();
  const sc = r.supplyChain();
  const ids = new Set(sc.stages.flatMap((s) => s.example_entity_ids));
  const entities = Object.fromEntries([...ids].map((id) => r.entity(id)).filter(Boolean).map((e) => [e!.id, { id: e!.id, slug: e!.slug, name: e!.display_name }]));
  const domainNames = Object.fromEntries(r.domains().map((d) => [d.id, d.name]));
  return (
    <div>
      <PageHeader eyebrow="Supply chain explorer" title="From minerals to intelligent applications"
        lead="AI's supply chain is a network, not a single line. Equipment and chip design converge at fabrication; logic and memory converge at packaging; energy and cooling independently support data centers; data and algorithms converge at training." />
      {sc.stages.length ? <Suspense><SupplyExplorer data={sc} entities={entities} domainNames={domainNames} /></Suspense> : <EmptyState title="Supply chain data not loaded" />}
    </div>
  );
}
