import Link from "next/link";
import { notFound } from "next/navigation";
import { repo } from "@/lib/data/repository";
import { Breadcrumbs, EvidenceBadge, ReviewBadge, Section } from "@/components/ui";
import { Quiz } from "@/components/learn/quiz";
import { CompleteButton, TrackLesson } from "@/components/learn/lesson-progress";
import { publicQuiz } from "@/lib/public-quiz";
import { DiagramSlot } from "@/components/diagrams/registry";
import { BookmarkButton } from "@/components/bookmark";
import { PrintButton } from "@/components/learn/print-button";
import { PrintQuestions } from "@/components/learn/print-questions";

export async function generateStaticParams() {
  const r = await repo();
  return [...r.lessons().map((l) => ({ pathSlug: "lesson", lessonSlug: l.slug })), ...r.paths().flatMap((p) => p.lesson_slugs.map((s) => ({ pathSlug: p.slug, lessonSlug: s })))];
}
export async function generateMetadata({ params }: { params: Promise<{ lessonSlug: string }> }) {
  return { title: (await repo()).lesson((await params).lessonSlug)?.title ?? "Lesson" };
}

export default async function LessonPage({ params }: { params: Promise<{ pathSlug: string; lessonSlug: string }> }) {
  const { pathSlug, lessonSlug } = await params;
  const r = await repo();
  const l = r.lesson(lessonSlug);
  if (!l) notFound();
  const path = pathSlug === "lesson" ? undefined : r.path(pathSlug);
  if (pathSlug !== "lesson" && !path) notFound();
  const domain = r.domain(l.domain_id)!;
  const idx = path ? path.lesson_slugs.indexOf(l.slug) : -1;
  const nextSlug = path && idx >= 0 ? path.lesson_slugs[idx + 1] : undefined;
  const next = nextSlug ? r.lesson(nextSlug) : undefined;
  const prereqs = l.prerequisites.map((s) => r.lesson(s)).filter(Boolean);
  const glossary = r.glossary().filter((g) => l.glossary_terms.includes(g.slug));
  const quiz = r.quizzesFor(l.slug).map(publicQuiz);
  const entityIds = new Set(l.related_entity_ids);
  const related = [...(l.related_entity_ids.map((id) => r.entity(id)).filter(Boolean) as NonNullable<ReturnType<typeof r.entity>>[]), ...r.entitiesFor(l.domain_id).filter((e) => !entityIds.has(e.id))].slice(0, 8);
  const srcIds = [...new Set([...l.source_ids, ...related.flatMap((e) => e.source_ids)])].slice(0, 8);
  const pathKey = path?.slug ?? "lesson";

  return (
    <article>
      <TrackLesson path={pathKey} lesson={l.slug} />
      <p className="mb-4 hidden border-b border-paper-3 pb-2 text-xs print:block">AEIA · AI Ecosystem Intelligence Atlas · Editorial draft for learning, not professional advice · /learn/lesson/{l.slug}</p>
      <div className="print:hidden"><Breadcrumbs items={[{ href: "/learn", label: "Learn" }, ...(path ? [{ href: `/learn/${path.slug}`, label: path.title }] : []), { label: l.title }]} /></div>
      <header className="mb-6">
        <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-teal">{path ? `Lesson ${idx + 1} of ${path.lesson_slugs.length}` : "Lesson"} · <Link className="hover:underline" href={`/domains/${domain.id}`}>{domain.id} {domain.name}</Link></div>
        <h1 className="font-serif text-3xl font-semibold text-navy sm:text-4xl">{l.title}</h1>
        <p className="mt-3 max-w-3xl text-lg">{l.hook}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="chip bg-paper-2 text-muted">{l.level}</span>
          <span className="chip bg-paper-2 text-muted">≈ {l.estimated_minutes} min (estimate)</span>
          <ReviewBadge status={l.status} />
          <span className="contents print:hidden"><BookmarkButton href={`/learn/lesson/${l.slug}`} title={`Lesson: ${l.title}`} /><PrintButton /></span>
        </div>
        {prereqs.length > 0 && <p className="mt-3 text-sm text-muted">Recommended first (optional): {prereqs.map((p, i) => <span key={p!.slug}>{i > 0 && ", "}<Link className="link" href={`/learn/${pathKey}/${p!.slug}`}>{p!.title}</Link></span>)}</p>}
      </header>

      <div className="grid gap-8 lg:grid-cols-[1fr_17rem] print:block">
        <div className="min-w-0">
          <Section title="What you'll learn"><ul className="list-disc space-y-1 pl-5">{l.objectives.map((o) => <li key={o}>{o}</li>)}</ul></Section>
          <Section title="Explanation"><div className="prose-atlas max-w-prose">{l.explanation.map((p, i) => <p key={i}>{p}</p>)}</div></Section>
          {l.diagram && <Section title="Diagram"><DiagramSlot id={l.diagram} /></Section>}
          <Section title={`Worked example: ${l.worked_example.title}`}><div className="rounded-xl border-l-4 border-teal bg-white p-4 whitespace-pre-line leading-relaxed">{l.worked_example.body}</div></Section>
          {l.interaction && <div className="print:hidden"><Section title="Try it"><DiagramSlot id={l.interaction} /></Section></div>}
          {l.interaction && <p className="hidden text-sm print:block">This lesson has an interactive exercise online at /lab/{l.interaction}.</p>}
          <Section title="Recap"><ul className="list-disc space-y-1 pl-5">{l.recap.map((x) => <li key={x}>{x}</li>)}</ul></Section>
          <Section title="Check your understanding"><div className="print:hidden"><Quiz items={quiz} lessonSlug={l.slug} /></div><PrintQuestions items={quiz} /></Section>
          <div className="mt-8 border-t border-paper-3 pt-6 print:hidden"><CompleteButton lesson={l.slug} next={next ? { href: `/learn/${pathKey}/${next.slug}`, title: next.title } : undefined} /></div>
        </div>
        <aside className="space-y-5 text-sm">
          {glossary.length > 0 && (
            <div className="card p-4"><h2 className="mb-2 font-semibold text-navy">Glossary</h2>
              <dl className="space-y-2">{glossary.map((g) => <div key={g.slug}><dt className="font-semibold">{g.term}</dt><dd className="text-muted">{g.definition}</dd></div>)}</dl></div>
          )}
          <div className="card p-4"><h2 className="mb-2 font-semibold text-navy">Explore further</h2>
            <ul className="space-y-1.5">{related.map((e) => <li key={e.id} className="flex items-center justify-between gap-2"><Link className="link" href={`/entities/${e.slug}`}>{e.display_name}</Link><EvidenceBadge status={e.evidence_status} compact /></li>)}</ul>
            <div className="mt-2 flex flex-wrap gap-1">{l.subdomain_ids.map((s) => <Link key={s} href={`/subdomains/${s}`} className="chip bg-paper-2 hover:bg-paper-3">{s}</Link>)}</div>
          </div>
          <div className="card p-4"><h2 className="mb-2 font-semibold text-navy">Evidence</h2>
            {srcIds.length ? <ul className="space-y-1">{srcIds.map((s) => { const src = r.source(s); return src ? <li key={s}><Link className="link" href={`/sources/${s.slice(4)}`}>{src.title}</Link> <span className="text-xs text-muted">· {src.publisher}</span><span className="hidden break-all text-xs print:block">{src.uri}</span></li> : null; })}</ul> : <p className="italic text-muted">No sources linked yet.</p>}
            <p className="mt-2 text-xs text-muted">Lesson text is an editorial draft explaining well-established concepts; factual claims about specific organizations are cited on their entity pages.</p>
          </div>
        </aside>
      </div>
    </article>
  );
}
