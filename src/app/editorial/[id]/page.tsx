import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { DecisionForm } from "@/components/editorial/forms";
import { Breadcrumbs, PageHeader, Section } from "@/components/ui";
import { repo } from "@/lib/data/repository";
import { csrfToken, readSession, SESSION_COOKIE } from "@/lib/editorial/auth";
import { planChange } from "@/lib/editorial/change";
import { editorialStore } from "@/lib/editorial/store";
import { ProposalId } from "@/lib/editorial/types";

export const metadata = { title: "Review proposal", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function ProposalPage({ params }: { params: Promise<{ id: string }> }) {
  const session = readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) redirect("/editorial");
  const { id } = await params;
  const p = ProposalId.safeParse(id).success ? await editorialStore().get(id) : null;
  if (!p) notFound();
  const change = p.decision ? null : planChange(p);
  const r = await repo();
  const cell = "max-w-[24rem] whitespace-pre-wrap break-words font-mono text-xs";
  return (
    <div>
      <Breadcrumbs items={[{ href: "/editorial", label: "Editorial review" }, { label: p.id }]} />
      <PageHeader eyebrow={p.kind.replace(/_/g, " ")} title={p.target_id ?? "New record"} lead={p.summary}>{p.drafted_by_llm && <span className="chip bg-amber-soft text-amber">AI-drafted: check every claim against its source</span>}</PageHeader>
      <Section title="Sources cited">
        {p.source_ids.length + p.new_sources.length ? <ul className="list-disc pl-5 text-sm">
          {p.source_ids.map((s) => { const src = r.source(s); return <li key={s}>{src ? <><Link className="link" href={`/sources/${s.slice(4)}`}>{src.title}</Link> (<a className="link" href={src.uri} target="_blank" rel="noopener noreferrer nofollow">open</a>)</> : <>{s}: not registered</>}</li>; })}
          {p.new_sources.map((s) => <li key={s.id}>New source: {s.title}, {s.publisher} <span className="break-all font-mono text-xs">{s.uri}</span></li>)}
        </ul> : <p className="text-sm">None cited.</p>}
      </Section>
      {change && <>
        <Section title="Proposed change">
          {change.patchable ? (
            <div className="overflow-x-auto rounded-xl border border-paper-3 bg-white" tabIndex={0} role="region" aria-label="Field by field comparison">
              <table className="data"><thead><tr><th>Field</th><th>Current</th><th>After approval</th></tr></thead>
                <tbody>{change.fields.map((f) => <tr key={f.field}><th scope="row">{f.field}</th><td className={cell}>{f.current ?? <em className="font-sans">Not set</em>}</td><td className={cell}>{f.proposed ?? <em className="font-sans">Removed</em>}</td></tr>)}</tbody></table>
            </div>
          ) : <p className="text-sm">This kind of proposal cannot be turned into a patch automatically. Approving records that someone should make the edit by hand.</p>}
          {change.errors.length > 0 && <div role="alert" className="mt-3 rounded-md bg-rose-soft p-3 text-sm"><strong>This change cannot be approved because it would break the dataset:</strong><ul className="list-disc pl-5">{change.errors.map((e) => <li key={e} className="break-words">{e}</li>)}</ul></div>}
        </Section>
        <Section title="Decision"><DecisionForm id={p.id} csrf={csrfToken(session)} canApprove={!change.errors.length} patchable={change.patchable} /></Section>
      </>}
      {p.decision && (
        <Section title="Decision">
          <div className="card space-y-2 p-4 text-sm">
            <p><strong className="capitalize">{p.decision.decision}</strong> by {p.decision.reviewer} on {p.decision.decided_at.slice(0, 10)}</p>
            <p className="whitespace-pre-wrap break-words">{p.decision.reason}</p>
            {p.decision.patch && <>
              <p>Not published yet. Download the patch, apply it with <code>git apply</code>, run <code>npm run validate</code>, and merge it through a pull request.</p>
              <a className="btn btn-primary" href={`/api/v1/editorial/proposals/${p.id}/patch`} download>Download patch</a>
              <pre className="max-h-96 overflow-auto rounded bg-paper-2 p-3 text-xs" tabIndex={0} aria-label="Patch preview">{p.decision.patch}</pre>
            </>}
          </div>
        </Section>
      )}
    </div>
  );
}
