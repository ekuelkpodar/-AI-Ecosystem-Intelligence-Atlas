import Link from "next/link";
import { notFound } from "next/navigation";
import { repo } from "@/lib/data/repository";
import { OUTCOME_LABEL } from "@/lib/source-checks";
import { currentLinkChecks } from "@/lib/updates";
import { Breadcrumbs, EvidenceBadge, PageHeader, Section } from "@/components/ui";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  return { title: (await repo()).source(`src:${(await params).id}`)?.title ?? "Source" };
}

export default async function SourcePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await repo();
  const s = r.source(`src:${decodeURIComponent(id)}`);
  if (!s) notFound();
  const c = r.citationsOf(s.id);
  const check = (await currentLinkChecks()).current.find(([k]) => k === s.id)?.[1];
  const lessons = r.lessons().filter((l) => l.source_ids.includes(s.id));
  const timeline = r.timeline().filter((t) => t.source_ids.includes(s.id));
  const name = (eid: string) => r.entity(eid);
  return (
    <div>
      <Breadcrumbs items={[{ href: "/sources", label: "Sources" }, { label: s.title }]} />
      <PageHeader eyebrow="Source record" title={s.title} lead={`${s.publisher} · ${s.content_type.replace(/_/g, " ")}`} />
      <div className="card mb-6 p-4 text-sm">
        <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[10rem_1fr]">
          <dt className="text-muted">Link</dt><dd><a className="link break-all" href={s.uri} target="_blank" rel="noopener noreferrer nofollow">{s.uri}</a> <span className="text-xs text-muted">(external)</span></dd>
          <dt className="text-muted">Link check</dt><dd>{check ? `${OUTCOME_LABEL[check.outcome]} on ${check.checked_at.slice(0, 10)}` : "Not checked"} <span className="text-xs text-muted">(says whether the link resolves, not whether a claim is true)</span></dd>
          <dt className="text-muted">Stable ID</dt><dd className="font-mono text-xs">{s.id}</dd>
          <dt className="text-muted">License / use</dt><dd>{s.license}</dd>
          <dt className="text-muted">Access</dt><dd>{s.access_method.replace("_", " ")}</dd>
          {s.jurisdiction && <><dt className="text-muted">Jurisdiction</dt><dd>{s.jurisdiction}</dd></>}
          <dt className="text-muted">Published</dt><dd>{s.published_at ?? "Unknown"}</dd>
          <dt className="text-muted">Last accessed by reviewer</dt><dd>{s.accessed_at ?? "Not yet re-checked by a reviewer"}</dd>
          {s.notes && <><dt className="text-muted">Notes</dt><dd>{s.notes}</dd></>}
        </dl>
      </div>
      <Section title={`Entities citing this source (${c.entities.length})`}>
        {c.entities.length ? <ul className="flex flex-wrap gap-2">{c.entities.map((e) => <li key={e.id}><Link className="chip bg-white border border-paper-3 hover:bg-paper-2" href={`/entities/${e.slug}`}>{e.display_name}</Link></li>)}</ul> : <p className="text-sm italic text-muted">None.</p>}
      </Section>
      <Section title={`Assertions citing this source (${c.assertions.length})`}>
        <ul className="space-y-2 text-sm">{c.assertions.map((a) => <li key={a.assertion_id} className="card p-3"><div className="flex flex-wrap items-center gap-2"><Link className="link" href={`/entities/${name(a.subject_id)?.slug}`}>{name(a.subject_id)?.display_name}</Link><span className="font-mono text-xs">{a.predicate}</span><Link className="link" href={`/entities/${name(a.object_id)?.slug}`}>{name(a.object_id)?.display_name}</Link><EvidenceBadge status={a.evidence_status} compact /></div><p className="mt-1 text-muted">{a.claim}</p>{a.evidence_pointer && <p className="text-xs">Pointer: {a.evidence_pointer}</p>}</li>)}</ul>
        {!c.assertions.length && <p className="text-sm italic text-muted">None.</p>}
      </Section>
      {(lessons.length > 0 || timeline.length > 0) && <Section title="Also cited in"><ul className="list-disc pl-5 text-sm">{lessons.map((l) => <li key={l.slug}>Lesson: <Link className="link" href={`/learn/lesson/${l.slug}`}>{l.title}</Link></li>)}{timeline.map((t) => <li key={t.id}>Timeline: {t.date} {t.title}</li>)}</ul></Section>}
    </div>
  );
}
