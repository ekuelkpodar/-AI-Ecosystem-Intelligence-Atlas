import Link from "next/link";
import { notFound } from "next/navigation";
import { repo } from "@/lib/data/repository";
import { Breadcrumbs, EvidenceBadge, KindBadge, PageHeader, ReviewBadge, Section } from "@/components/ui";
import { DepthText } from "@/components/depth";
import { RelationList, SourceList } from "@/components/entity-bits";
import { BookmarkButton } from "@/components/bookmark";
import { entityLayer } from "@/lib/view-models";

export async function generateStaticParams() { return (await repo()).entities({ limit: 200 }).items.map((e) => ({ slug: e.slug })); }
export const dynamicParams = true;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const e = (await repo()).entity((await params).slug);
  return { title: e?.display_name ?? "Entity" };
}

const isOrg = (k: string) => k === "Organization" || k === "ResearchInstitution";

export default async function EntityPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const r = await repo();
  const e = r.entity(decodeURIComponent(slug));
  if (!e) notFound();
  const rel = r.relationsOf(e.id);
  const name = (id: string) => { const x = r.entity(id); return x ? { name: x.display_name, slug: x.slug } : undefined; };
  const srcIds = [...new Set([...e.source_ids, ...e.metrics.flatMap((m) => m.source_ids)])];
  const sources = srcIds.map((s) => r.source(s)!).filter(Boolean);
  const layerId = entityLayer(r, e.classifications);
  const layer = r.layers().find((l) => l.id === layerId);
  const firstDomain = e.classifications.find((c) => c.startsWith("O"));
  const lessons = [...new Map(e.classifications.flatMap((c) => r.lessonsFor(c)).map((l) => [l.slug, l])).values()].slice(0, 4);
  const cmp = r.compare().find((c) => c.entity_id === e.id);
  const country = e.headquarters_country ? r.regions().find((x) => x.iso2 === e.headquarters_country) : undefined;

  return (
    <div>
      <Breadcrumbs items={[{ href: isOrg(e.kind) ? "/companies" : "/technology", label: isOrg(e.kind) ? "Companies" : "Technology library" }, ...(firstDomain ? [{ href: `/domains/${firstDomain}`, label: `${firstDomain} ${r.domain(firstDomain)?.name ?? ""}` }] : []), { label: e.display_name }]} />
      <PageHeader eyebrow={layer ? <span style={{ color: layer.color }}>{layer.id} · {layer.name}</span> : undefined} title={e.display_name} lead={e.descriptions.beginner.split(/(?<=\.)\s/)[0]}>
        <KindBadge kind={e.kind} />
        <EvidenceBadge status={e.evidence_status} />
        <ReviewBadge status={e.review_status} />
        <BookmarkButton href={`/entities/${e.slug}`} title={e.display_name} />
      </PageHeader>
      {e.aliases.length > 0 && <p className="-mt-3 mb-5 text-sm text-muted">Also known as: {e.aliases.join(", ")}</p>}

      <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <div>
          <Section title="Explanation"><DepthText descriptions={e.descriptions} /></Section>
          <Section title="Why it matters to AI"><p>{e.why_it_matters}</p></Section>
          <Section title="Role in the value chain">
            <div className="grid gap-3 sm:grid-cols-3">
              {(["requires", "produces", "enables"] as const).map((k) => (
                <div key={k} className="rounded-lg bg-paper-2 p-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-muted">{k === "requires" ? "Generally requires" : k === "produces" ? "Produces / provides" : "Enables"}</div>
                  {e.role[k].length ? <ul className="mt-1 list-disc pl-4 text-sm">{e.role[k].map((x) => <li key={x}>{x}</li>)}</ul> : <p className="mt-1 text-sm italic text-muted">Not yet researched.</p>}
                </div>
              ))}
            </div>
            {isOrg(e.kind) && <p className="mt-2 text-xs text-muted">Industrial roles describe publicly documented product categories, not specific contracts, customers or facility locations.</p>}
          </Section>
          <Section title="Typed relationships">
            <div className="grid gap-5 md:grid-cols-2">
              <RelationList title="Outbound" items={rel.outbound} entityName={name} sourceTitle={(id) => r.source(id)?.title ?? id} direction="out" />
              <RelationList title="Inbound" items={rel.inbound} entityName={name} sourceTitle={(id) => r.source(id)?.title ?? id} direction="in" />
            </div>
            <Link className="link mt-3 inline-block text-sm" href={`/graph?focus=${encodeURIComponent(e.id)}`}>Explore neighborhood in the knowledge graph →</Link>
          </Section>
          <Section title="Metrics">
            {e.metrics.length ? (
              <table className="data"><thead><tr><th>Metric</th><th>Value</th><th>Period</th><th>Scope</th><th>Evidence</th></tr></thead>
                <tbody>{e.metrics.map((m, i) => <tr key={i}><td>{m.definition}</td><td>{m.value} {m.unit}</td><td>{m.period}</td><td>{m.scope}</td><td><EvidenceBadge status={m.evidence_status} compact /></td></tr>)}</tbody></table>
            ) : <p className="text-sm italic text-muted">No sourced metrics yet. AEIA does not show numbers without a definition, unit, period and source.</p>}
          </Section>
        </div>
        <aside className="space-y-6">
          <div className="card p-4 text-sm">
            <h2 className="mb-2 font-semibold text-navy">Record</h2>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
              <dt className="text-muted">Stable ID</dt><dd className="font-mono text-xs break-all">{e.id}</dd>
              <dt className="text-muted">Class</dt><dd>{e.kind}</dd>
              {e.headquarters_country && <><dt className="text-muted">Headquarters</dt><dd>{country?.name ?? e.headquarters_country} <span className="text-xs text-muted">(HQ only; not where products are made)</span></dd></>}
              <dt className="text-muted">Version</dt><dd>{e.version}</dd>
              <dt className="text-muted">Last reviewed</dt><dd>{e.last_reviewed ?? "Not yet reviewed"}</dd>
            </dl>
            {e.product_categories && e.product_categories.length > 0 && <><h3 className="mt-3 mb-1 font-semibold text-navy">Product categories</h3><div className="flex flex-wrap gap-1">{e.product_categories.map((p) => <span key={p} className="chip bg-paper-2">{p}</span>)}</div></>}
          </div>
          <div className="card p-4">
            <h2 className="mb-2 text-sm font-semibold text-navy">Taxonomy membership</h2>
            <div className="flex flex-wrap gap-1">{e.classifications.map((c) => <Link key={c} href={c.startsWith("O") ? `/domains/${c}` : `/subdomains/${c}`} className="chip bg-paper-2 text-ink hover:bg-paper-3">{c} {(c.startsWith("O") ? r.domain(c)?.name : r.subdomain(c)?.name) ?? ""}</Link>)}</div>
          </div>
          <div className="card p-4">
            <h2 className="mb-2 text-sm font-semibold text-navy">Sources</h2>
            <SourceList sources={sources} />
          </div>
          <div className="card p-4">
            <h2 className="mb-2 text-sm font-semibold text-navy">Learn & compare</h2>
            <ul className="space-y-1 text-sm">
              {lessons.map((l) => <li key={l.slug}><Link className="link" href={`/learn/lesson/${l.slug}`}>Lesson: {l.title}</Link></li>)}
              {cmp && <li><Link className="link" href={`/compare?ids=${cmp.id}`}>Compare {e.display_name} with alternatives</Link></li>}
              {!lessons.length && !cmp && <li className="italic text-muted">No lesson linked yet.</li>}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
