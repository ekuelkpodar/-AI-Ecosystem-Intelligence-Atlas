import { Suspense } from "react";
import { repo } from "@/lib/data/repository";
import { GraphExplorer } from "@/components/graph/graph-explorer";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Knowledge graph" };
export default async function GraphPage() {
  const layers = (await repo()).layers().map((l) => ({ id: l.id, name: l.name, color: l.color }));
  return (
    <div>
      <PageHeader eyebrow="Knowledge graph" title="Explore typed relationships" lead="Nodes have stable identifiers; edges are directional and typed. Solid edges carry a source; dashed edges are conceptual or not yet sourced." />
      <Suspense><GraphExplorer layers={layers} /></Suspense>
    </div>
  );
}
