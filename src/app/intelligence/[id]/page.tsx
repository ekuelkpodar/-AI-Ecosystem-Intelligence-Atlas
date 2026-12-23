import Link from "next/link";
import { notFound } from "next/navigation";
import { repo } from "@/lib/data/repository";
import { moduleCoverage } from "@/lib/modules";
import { ingestedWorks } from "@/lib/updates";
import { Breadcrumbs, PageHeader, Section } from "@/components/ui";
import { EntityGrid } from "@/components/entity-bits";

export function generateStaticParams() { return repo().modules().map((m) => ({ id: m.id })); }
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = repo().modules().find((x) => x.id === id);
  return { title: m ? `${m.id} ${m.name}` : "Module" };
}

export default async function ModulePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = repo();
  const m = moduleCoverage().find((x) => x.id === id.toUpperCase());
  if (!m) notFound();
  const ents = m.entity_ids.map((e) => r.entity(e)!).filter(Boolean);
  const tl = r.timeline().filter((t) => t.entity_ids.some((e) => m.entity_ids.includes(e)));
  const works = m.id === "I19" || m.id === "I12" ? ingestedWorks() : null;
  return (
    <div>
      <Breadcrumbs items={[{ href: "/intelligence", label: "Intelligence" }, { label: `${m.id} ${m.name}` }]} />
      <PageHeader eyebrow={`Intelligence module ${m.id}`} title={m.name} lead={m.scope}>
        <span className="chip bg-paper-2 text-muted">{m.ingestion === "catalog_only" ? "Catalog only — seeded editorial data, not monitored" : "Connector available (manual run); not continuous monitoring"}</span>
      </PageHeader>
      <div className="mb-6 grid gap-3 sm:grid-cols-4">
        <div className="card p-3"><div className="text-xs text-muted">Entities in scope</div><div className="text-2xl font-semibold text-navy">{m.coverage.entities}</div></div>
        <div className="card p-3"><div className="text-xs text-muted">With at least one source</div><div className="text-2xl font-semibold text-navy">{m.coverage.with_sources}</div></div>
        <div className="card p-3 sm:col-span-2"><div className="text-xs text-muted">By evidence status</div><div className="mt-1 flex flex-wrap gap-2 text-sm">{Object.entries(m.coverage.by_evidence_status).map(([k, v]) => <span key={k} className="chip bg-paper-2">{k.replace("_", " ")}: {v}</span>)}</div></div>
      </div>
      <Section title="Configuration">
        <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[12rem_1fr]">
          <dt className="text-muted">Domains</dt><dd className="flex flex-wrap gap-1">{m.domains.map((d) => <Link key={d} className="chip bg-paper-2 hover:bg-paper-3" href={`/domains/${d}`}>{d} {r.domain(d)?.name}</Link>)}</dd>
          <dt className="text-muted">Subdomains</dt><dd className="flex flex-wrap gap-1">{m.subdomains.map((s) => <Link key={s} className="chip bg-paper-2 hover:bg-paper-3" href={`/subdomains/${s}`}>{s}</Link>)}</dd>
          <dt className="text-muted">View</dt><dd>{m.view}</dd>
          <dt className="text-muted">Capabilities</dt><dd>{m.capabilities.join(", ")}</dd>
          <dt className="text-muted">Candidate connectors</dt><dd>{m.allowed_connectors.join(", ")} <span className="text-xs text-muted">(candidates to evaluate; only “openalex” is implemented)</span></dd>
        </dl>
      </Section>
      {works && (
        <Section title="Ingested research works (OpenAlex)">
          {works.records.length ? (
            <>
              <p className="mb-2 text-sm"><span className={`chip ${works.mode === "live" ? "bg-teal-soft text-teal" : "bg-amber-soft text-amber"}`}>{works.mode === "live" ? "Live retrieval" : "Fixture"}</span> retrieved {works.retrieved_at?.slice(0, 10)} · status: ingested, unreviewed · metadata CC0 (OpenAlex). Preprints are not peer reviewed.</p>
              <table className="data rounded-xl bg-white"><thead><tr><th>Title</th><th>Year</th><th>Type</th><th>Venue</th><th>Citations</th></tr></thead>
                <tbody>{works.records.slice(0, 30).map((w) => <tr key={String(w.openalex_id)}><td><a className="link" href={String(w.openalex_id)} rel="noopener noreferrer" target="_blank">{String(w.title)}</a>{w.is_retracted ? <span className="chip bg-rose-soft text-rose ml-1">retracted</span> : null}</td><td>{String(w.publication_year ?? "—")}</td><td>{String(w.type ?? "—")}</td><td>{String(w.venue ?? "—")}</td><td>{String(w.cited_by_count)}</td></tr>)}</tbody></table>
            </>
          ) : <p className="text-sm italic text-muted">No ingested records yet. Run <code>npm run ingest -- openalex</code> (or <code>--fixture</code> offline).</p>}
        </Section>
      )}
      {tl.length > 0 && <Section title="Related timeline events"><ul className="space-y-1 text-sm">{tl.map((t) => <li key={t.id}><span className="font-mono text-muted">{t.date}</span> {t.title}</li>)}</ul></Section>}
      <Section title={`Catalog (${ents.length})`}><EntityGrid entities={ents} /></Section>
    </div>
  );
}
