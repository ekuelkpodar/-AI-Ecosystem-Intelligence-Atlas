import Link from "next/link";
import { notFound } from "next/navigation";
import { repo } from "@/lib/data/repository";
import { moduleCoverage } from "@/lib/modules";
import { connectorStatuses, stagedForModule } from "@/lib/updates";
import { Breadcrumbs, PageHeader, Section } from "@/components/ui";
import { EntityGrid } from "@/components/entity-bits";

export async function generateStaticParams() { return (await repo()).modules().map((m) => ({ id: m.id })); }
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = (await repo()).modules().find((x) => x.id === id);
  return { title: m ? `${m.id} ${m.name}` : "Module" };
}

export default async function ModulePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await repo();
  const m = (await moduleCoverage()).find((x) => x.id === id.toUpperCase());
  if (!m) notFound();
  const ents = m.entity_ids.map((e) => r.entity(e)!).filter(Boolean);
  const tl = r.timeline().filter((t) => t.entity_ids.some((e) => m.entity_ids.includes(e)));
  const statuses = connectorStatuses();
  const implemented = statuses.map((c) => c.meta.id);
  const connectors = statuses.filter((c) => c.meta.modules.includes(m.id));
  const staged = stagedForModule(m.id);
  return (
    <div>
      <Breadcrumbs items={[{ href: "/intelligence", label: "Intelligence" }, { label: `${m.id} ${m.name}` }]} />
      <PageHeader eyebrow={`Intelligence module ${m.id}`} title={m.name} lead={m.scope}>
        <span className="chip bg-paper-2 text-muted">{m.ingestion === "catalog_only" ? "Catalog only — seeded editorial data, not monitored" : m.ingestion === "live_connector" ? "Connector run manually; not continuous monitoring" : "Connector implemented, not yet run live"}</span>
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
          <dt className="text-muted">Candidate connectors</dt><dd>{m.allowed_connectors.map((c) => implemented.includes(c) ? `${c} (implemented)` : c).join(", ")} <span className="text-xs text-muted">(unmarked names are candidates to evaluate, not integrations)</span></dd>
        </dl>
      </Section>
      {connectors.length > 0 && (
        <Section title="Ingested records (unreviewed)">
          <p className="mb-3 text-sm text-muted">Retrieved by manual connector runs and shown as received. Nobody has reviewed these records, and nothing here is added to the catalog automatically. Preprints are not peer reviewed.</p>
          {connectors.map((c) => {
            const f = staged.find((x) => x.connector.id === c.meta.id);
            return (
              <section key={c.meta.id} className="mb-5" aria-labelledby={`c-${c.meta.id}`} data-testid={`staged-${c.meta.id}`}>
                <h3 id={`c-${c.meta.id}`} className="font-semibold text-navy">{c.meta.name}</h3>
                {f ? (
                  <>
                    <p className="mb-2 text-sm"><span className="chip bg-amber-soft text-amber">Ingested, unreviewed</span> Retrieved <time dateTime={f.retrieved_at}>{f.retrieved_at.slice(0, 10)}</time>{f.mode === "fixture" && " (replayed capture)"} · {f.records.length} records · Licence: {f.connector.license} · <a className="link" href={f.connector.terms_url} target="_blank" rel="noopener noreferrer">terms</a></p>
                    <div className="max-h-96 overflow-auto rounded-xl border border-paper-3 bg-white" tabIndex={0} role="region" aria-label={`${c.meta.name} records`}>
                      <table className="data"><thead><tr><th>Record</th><th>Date</th><th>Type</th><th>Details</th><th>Taxonomy</th></tr></thead>
                        <tbody>{f.records.map((w) => (
                          <tr key={w.record_id}><td><a className="link break-words" href={w.url} rel="noopener noreferrer nofollow" target="_blank">{w.title}</a>{w.flags.map((x) => <span key={x} className="chip ml-1 bg-rose-soft text-rose">{x}</span>)}</td><td className="whitespace-nowrap">{w.date ?? "Not stated"}</td><td>{w.type ?? "Not stated"}</td><td className="text-xs">{w.facts.map((x) => <div key={x}>{x}</div>)}</td><td className="text-xs">{w.taxonomy.join(", ")}</td></tr>
                        ))}</tbody></table>
                    </div>
                  </>
                ) : <p className="text-sm italic text-muted">{c.note}. No records are staged.</p>}
              </section>
            );
          })}
        </Section>
      )}
      {tl.length > 0 && <Section title="Related timeline events"><ul className="space-y-1 text-sm">{tl.map((t) => <li key={t.id}><span className="font-mono text-muted">{t.date}</span> {t.title}</li>)}</ul></Section>}
      <Section title={`Catalog (${ents.length})`}><EntityGrid entities={ents} /></Section>
    </div>
  );
}
