import { repo } from "@/lib/data/repository";
import { TimelineView } from "@/components/timeline/timeline-view";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Timeline" };
export default async function TimelinePage() {
  const r = await repo();
  const events = r.timeline();
  const ids = new Set(events.flatMap((e) => e.entity_ids));
  const entities = Object.fromEntries([...ids].map((id) => r.entity(id)).filter(Boolean).map((e) => [e!.id, { slug: e!.slug, name: e!.display_name }]));
  return (
    <div>
      <PageHeader eyebrow="Historical evolution" title="Milestones in semiconductors, computing and AI" lead="Dated, cited events. Each shows what kind of date it is — publication, announcement, availability, observation or revision — and emerging research directions are kept separate from accomplished facts." />
      <TimelineView events={events} entities={entities} />
    </div>
  );
}
