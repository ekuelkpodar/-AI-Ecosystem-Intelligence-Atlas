import Link from "next/link";
import { notFound } from "next/navigation";
import { repo } from "@/lib/data/repository";
import { Breadcrumbs, PageHeader, Section, ReviewBadge } from "@/components/ui";
import { DepthText, DepthOnly } from "@/components/depth";
import { EntityGrid } from "@/components/entity-bits";
import { BookmarkButton } from "@/components/bookmark";

export async function generateStaticParams() { return (await repo()).domains().map((d) => ({ id: d.id })); }

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const d = (await repo()).domain((await params).id);
  return { title: d ? `${d.id} ${d.name}` : "Domain" };
}

export default async function DomainPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await repo();
  const d = r.domain(id);
  if (!d) notFound();
  const layer = r.layerOf(d.id)!;
  const subs = r.subdomainsOf(d.id);
  const ents = r.entitiesFor(d.id);
  const lessons = r.lessonsFor(d.id);
  const siblings = r.domains().filter((x) => x.layer === d.layer && x.id !== d.id);
  // Related domains: share at least one subdomain (cross-domain overlap)
  const related = r.domains().filter((x) => x.id !== d.id && r.subdomainsOf(x.id).some((s) => subs.some((y) => y.id === s.id)));
  return (
    <div>
      <Breadcrumbs items={[{ href: "/atlas", label: "Atlas" }, { href: `/atlas?layer=${layer.id}`, label: `${layer.id} ${layer.name}` }, { label: `${d.id} ${d.name}` }]} />
      <PageHeader eyebrow={<span style={{ color: layer.color }}>{layer.id} · {layer.name} · Ontology domain</span>} title={d.name} lead={d.summary}>
        <ReviewBadge status="editorial_draft" />
        <BookmarkButton href={`/domains/${d.id}`} title={`${d.id} ${d.name}`} />
        {lessons[0] && <Link className="btn btn-primary py-1 text-sm" href={`/learn/lesson/${lessons[0].slug}`}>Start the lesson</Link>}
      </PageHeader>

      <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <div>
          <Section title="Overview"><DepthText descriptions={d.descriptions} /></Section>
          <Section title="Why it matters to AI"><p>{d.why_it_matters}</p>{d.analogy && <p className="mt-2 rounded-lg bg-paper-2 p-3 text-sm"><strong>Analogy:</strong> {d.analogy}</p>}</Section>
          {d.equations.length > 0 && (
            <DepthOnly level="intermediate">
              <Section title="Key relationships and equations">
                <ul className="space-y-2">{d.equations.map((e) => <li key={e.label}><div className="text-sm font-semibold">{e.label}</div><code className="eq">{e.expression}</code>{e.note && <p className="mt-1 text-xs text-muted">{e.note}</p>}</li>)}</ul>
              </Section>
            </DepthOnly>
          )}
          <Section title="Operational subdomains">
            <ul className="grid gap-2 sm:grid-cols-2">
              {subs.map((s) => (
                <li key={s.id}><Link href={`/subdomains/${s.id}`} className="card block p-3 hover:border-navy/30"><div className="font-semibold text-navy"><span className="font-mono text-xs text-muted">{s.id}</span> {s.name}</div><p className="text-sm text-muted line-clamp-2">{s.summary}</p></Link></li>
              ))}
            </ul>
          </Section>
          <Section title={`Example entities (${ents.length})`}><EntityGrid entities={ents} /></Section>
        </div>
        <aside className="space-y-6">
          <div className="card p-4">
            <h2 className="mb-2 text-sm font-semibold text-navy">Relationship mini-map</h2>
            <MiniMap center={`${d.id}`} layerColor={layer.color} subs={subs.map((s) => s.id)} related={related.map((x) => x.id)} />
            <p className="mt-2 text-xs text-muted">Center: this domain. Inner ring: its subdomains. Outer ring: other domains sharing a subdomain (taxonomy overlap, not supply flows).</p>
          </div>
          <div className="card p-4">
            <h2 className="mb-2 text-sm font-semibold text-navy">Key concepts</h2>
            <div className="flex flex-wrap gap-1">{d.key_concepts.map((k) => <span key={k} className="chip bg-paper-2 text-ink">{k}</span>)}</div>
            <p className="mt-3 text-xs text-muted">Scope: {d.scope}</p>
          </div>
          <div className="card p-4">
            <h2 className="mb-2 text-sm font-semibold text-navy">Next actions</h2>
            <ul className="space-y-1 text-sm">
              {lessons.map((l) => <li key={l.slug}><Link className="link" href={`/learn/lesson/${l.slug}`}>Lesson: {l.title}</Link></li>)}
              {ents[0] && <li><Link className="link" href={`/graph?focus=${encodeURIComponent(ents[0].id)}`}>See {ents[0].display_name} in the knowledge graph</Link></li>}
              <li><Link className="link" href={`/technology?domain=${d.id}`}>Browse technologies in this domain</Link></li>
            </ul>
          </div>
          <div className="card p-4">
            <h2 className="mb-2 text-sm font-semibold text-navy">Other domains in {layer.name}</h2>
            <ul className="space-y-1 text-sm">{siblings.map((s) => <li key={s.id}><Link className="link" href={`/domains/${s.id}`}>{s.id} {s.name}</Link></li>)}</ul>
          </div>
        </aside>
      </div>
    </div>
  );
}

function MiniMap({ center, subs, related, layerColor }: { center: string; subs: string[]; related: string[]; layerColor: string }) {
  const W = 280, C = 140;
  const ring = (ids: string[], rad: number) => ids.map((id, i) => ({ id, x: C + rad * Math.cos((2 * Math.PI * i) / ids.length - Math.PI / 2), y: C + rad * Math.sin((2 * Math.PI * i) / ids.length - Math.PI / 2) }));
  const inner = ring(subs, 62), outer = ring(related.slice(0, 12), 118);
  return (
    <svg viewBox={`0 0 ${W} ${W}`} className="w-full" role="group" aria-label={`Mini-map: ${center} with subdomains ${subs.join(", ")}${related.length ? ` and overlapping domains ${related.join(", ")}` : ""}`}>
      {inner.map((n) => <line key={n.id} x1={C} y1={C} x2={n.x} y2={n.y} stroke="#94a3b8" />)}
      {outer.map((n) => { const s = inner[0]; return s ? <line key={n.id} x1={s.x} y1={s.y} x2={n.x} y2={n.y} stroke="#cbd5e1" strokeDasharray="3 3" /> : null; })}
      <circle cx={C} cy={C} r={24} fill={layerColor} />
      <text x={C} y={C + 4} textAnchor="middle" fontSize="12" fill="white" fontWeight="700">{center}</text>
      {inner.map((n) => <g key={n.id}><circle cx={n.x} cy={n.y} r={16} fill="white" stroke={layerColor} strokeWidth="2" /><a href={`/subdomains/${n.id}`}><text x={n.x} y={n.y + 4} textAnchor="middle" fontSize="10" fill="#14213d">{n.id}</text></a></g>)}
      {outer.map((n) => <g key={n.id}><rect x={n.x - 15} y={n.y - 10} width="30" height="20" rx="4" fill="#efe9dc" /><a href={`/domains/${n.id}`}><text x={n.x} y={n.y + 4} textAnchor="middle" fontSize="10" fill="#14213d">{n.id}</text></a></g>)}
    </svg>
  );
}
