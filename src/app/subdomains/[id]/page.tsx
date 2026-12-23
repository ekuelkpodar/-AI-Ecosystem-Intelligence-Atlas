import Link from "next/link";
import { notFound } from "next/navigation";
import { repo } from "@/lib/data/repository";
import { Breadcrumbs, PageHeader, Section, ReviewBadge } from "@/components/ui";
import { DepthText } from "@/components/depth";
import { EntityGrid } from "@/components/entity-bits";
import { BookmarkButton } from "@/components/bookmark";

export async function generateStaticParams() { return (await repo()).subdomains().map((s) => ({ id: s.id })); }
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const s = (await repo()).subdomain((await params).id);
  return { title: s ? `${s.id} ${s.name}` : "Subdomain" };
}

export default async function SubdomainPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await repo();
  const s = r.subdomain(id);
  if (!s) notFound();
  const doms = r.domainsOf(s.id);
  const primary = doms[0];
  const layer = primary ? r.layerOf(primary.id) : undefined;
  const ents = r.entitiesFor(s.id);
  const lessons = r.lessonsFor(s.id);
  return (
    <div>
      <Breadcrumbs items={[{ href: "/atlas", label: "Atlas" }, ...(layer ? [{ href: `/atlas?layer=${layer.id}`, label: `${layer.id} ${layer.name}` }] : []), ...(primary ? [{ href: `/domains/${primary.id}`, label: `${primary.id} ${primary.name}` }] : []), { label: `${s.id} ${s.name}` }]} />
      <PageHeader eyebrow={`Operational subdomain · ${s.id}`} title={s.name} lead={s.summary}>
        <ReviewBadge status="editorial_draft" />
        <BookmarkButton href={`/subdomains/${s.id}`} title={`${s.id} ${s.name}`} />
      </PageHeader>
      <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <div>
          <Section title="Explanation"><DepthText descriptions={s.descriptions} /></Section>
          <Section title="Why it matters"><p>{s.why_it_matters}</p></Section>
          <Section title="Illustrative children and technologies">
            <div className="flex flex-wrap gap-1.5">{s.children.map((c) => <span key={c} className="chip bg-paper-2 text-ink">{c}</span>)}</div>
          </Section>
          <Section title={`Entities (${ents.length})`}><EntityGrid entities={ents} /></Section>
        </div>
        <aside className="space-y-6">
          <div className="card p-4">
            <h2 className="mb-2 text-sm font-semibold text-navy">Classified under {doms.length} domain{doms.length === 1 ? "" : "s"}</h2>
            <ul className="space-y-1 text-sm">{doms.map((d) => <li key={d.id}><Link className="link" href={`/domains/${d.id}`}>{d.id} {d.name}</Link> <span className="text-muted">({d.layer})</span></li>)}</ul>
            {doms.length > 1 && <p className="mt-2 text-xs text-muted">This subdomain overlaps several domains. It is one concept linked from each, not duplicated.</p>}
          </div>
          <div className="card p-4">
            <h2 className="mb-2 text-sm font-semibold text-navy">Learn</h2>
            {lessons.length ? <ul className="space-y-1 text-sm">{lessons.map((l) => <li key={l.slug}><Link className="link" href={`/learn/lesson/${l.slug}`}>{l.title}</Link></li>)}</ul> : <p className="text-sm italic text-muted">A dedicated lesson is planned.</p>}
          </div>
        </aside>
      </div>
    </div>
  );
}
