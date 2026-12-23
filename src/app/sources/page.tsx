import Link from "next/link";
import { repo } from "@/lib/data/repository";
import { PageHeader, Section } from "@/components/ui";
import { OUTCOME_LABEL } from "@/lib/source-checks";
import { connectorStatuses, currentLinkChecks, updatesFeed } from "@/lib/updates";
import { allEntities } from "@/lib/directory";

export const metadata = { title: "Sources & methodology" };

export default async function SourcesPage() {
  const r = await repo();
  const sources = [...r.sources()].sort((a, b) => a.publisher.localeCompare(b.publisher));
  const ck = Object.fromEntries((await currentLinkChecks()).current);
  const ents = r.entities({ limit: 200 });
  const allAssertions = r.assertions();
  const ev = (list: { evidence_status: string }[]) => list.reduce<Record<string, number>>((m, x) => ((m[x.evidence_status] = (m[x.evidence_status] ?? 0) + 1), m), {});
  const v = r.version();
  return (
    <div>
      <PageHeader eyebrow="Sources & methodology" title="How AEIA knows what it says" lead="Every factual assertion carries an evidence status and, where available, a source. Missing information is shown as “not yet researched”, never filled in." />
      <Section title="Data status">
        <div className="grid gap-3 md:grid-cols-3 text-sm">
          <div className="card p-4"><div className="font-semibold text-navy">Mode</div><p>Seeded editorial draft · schema {v.schema} · data {v.data}. Works fully offline. Nothing is live-monitored.</p></div>
          <div className="card p-4"><div className="font-semibold text-navy">Entities ({ents.total})</div><p>{Object.entries(ev((await allEntities()))).map(([k, n]) => `${k.replace("_", " ")}: ${n}`).join(" · ")}</p></div>
          <div className="card p-4"><div className="font-semibold text-navy">Relationships ({allAssertions.length})</div><p>{Object.entries(ev(allAssertions)).map(([k, n]) => `${k.replace("_", " ")}: ${n}`).join(" · ")}</p></div>
        </div>
      </Section>
      <Section title="Evidence statuses">
        <dl className="grid gap-2 text-sm md:grid-cols-2">
          {[["Verified", "Checked against the cited primary source by a human reviewer. (None yet in this seed release.)"], ["Corroborated", "Two or more independent sources agree. (None yet.)"], ["Single source", "One cited source that would directly support the claim; not yet reviewer-verified."], ["Unverified", "Editorial or conceptual statement (e.g. a general technical dependency) without a checked citation."], ["Disputed", "Sources disagree; both positions are shown."], ["Synthetic", "Fictional or illustrative data for teaching (simulations)."]].map(([t, d]) => <div key={t} className="card p-3"><dt className="font-semibold">{t}</dt><dd className="text-muted">{d}</dd></div>)}
        </dl>
        <p className="mt-3 text-sm">Assertion classes: <strong>conceptual</strong> (general dependency, e.g. GPUs generally require HBM), <strong>observed</strong> (publicly documented fact, e.g. a company develops a product category), <strong>inferred</strong> and <strong>scenario</strong> (synthetic). AEIA never infers supplier contracts from industry roles, and “unknown” is never shown as “false”.</p>
      </Section>
      <Section title="Methodology & limitations">
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>Seed content was drafted editorially (with AI assistance) and has not yet been reviewed by a domain expert. Treat it as a well-structured draft.</li>
          <li>Sources are linked, not republished. “Last opened” is the date a person or software last opened a source, not a review. A link that opens is not evidence that a claim is true.</li>
          <li>Some sources were found by an AI assistant, which matched a passage to the claim. Those relationships say where in the source to look. No person has reviewed the matches yet.</li>
          <li>Country summaries are aggregate and editorial; headquarters ≠ production geography. Country statistics come from USGS and EIA, each with its unit, year and licence. No facility-level or capacity data is included by design.</li>
          <li>No market shares, prices or financial metrics are shown. Nothing here is investment, legal or engineering advice.</li>
          <li>Simulations are educational models with stated assumptions; they are not forecasts or benchmarks.</li>
        </ul>
      </Section>
      <Section title="Connectors">
        <p className="mb-2 text-sm">Connectors run only when an editor starts them. “Working” means a real run succeeded, as recorded in the update log.</p>
        <div className="overflow-x-auto rounded-xl border border-paper-3 bg-white">
          <table className="data"><thead><tr><th>Connector</th><th>Status</th><th>Last successful run</th><th>Licence</th><th>Limits</th></tr></thead>
            <tbody>{connectorStatuses().map((c) => <tr key={c.meta.id}><td><a className="link" href={c.meta.terms_url} target="_blank" rel="noopener noreferrer">{c.meta.name}</a></td><td>{c.note}</td><td>{c.last_success?.slice(0, 10) ?? "None"}</td><td className="text-xs">{c.meta.license}</td><td className="text-xs">{c.meta.rate_limit}</td></tr>)}</tbody></table>
        </div>
      </Section>
      <Section title="Update log">
        <ul className="space-y-1 text-sm">{(await updatesFeed()).map((u, i) => <li key={i}><span className="font-mono text-muted">{u.date.slice(0, 10)}</span> <span className="chip bg-paper-2">{u.status}</span> <strong>{u.title}</strong> — {u.detail}</li>)}</ul>
      </Section>
      <Section title={`Source registry (${sources.length})`} aside={<span className="text-sm"><a className="link" href="/api/v1/export?format=json">Export JSON</a> · <a className="link" href="/api/v1/export?format=csv&kind=entities">CSV</a> · <a className="link" href="/api/v1/export?format=jsonld">JSON-LD</a></span>}>
        <div className="overflow-x-auto rounded-xl border border-paper-3 bg-white">
          <table className="data">
            <thead><tr><th>Source</th><th>Publisher</th><th>Type</th><th>License / use</th><th>Cited by</th><th>Link check</th></tr></thead>
            <tbody>{sources.map((s) => { const c = r.citationsOf(s.id); const k = ck[s.id]; return (
              <tr key={s.id}><td><Link className="link" href={`/sources/${s.id.slice(4)}`}>{s.title}</Link></td><td>{s.publisher}</td><td>{s.content_type.replace(/_/g, " ")}</td><td className="text-xs">{s.license}</td><td>{c.entities.length + c.assertions.length}</td><td className="text-xs">{k ? `${OUTCOME_LABEL[k.outcome]} (${k.outcome === "reachable" ? "" : `${k.status ?? k.error}, `}${k.checked_at.slice(0, 10)})` : "Not checked"}</td></tr>
            ); })}</tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}
