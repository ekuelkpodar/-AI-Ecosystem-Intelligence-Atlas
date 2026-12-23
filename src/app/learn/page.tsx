import Link from "next/link";
import { repo } from "@/lib/data/repository";
import { PageHeader, Section } from "@/components/ui";
import { LessonStatusDot } from "@/components/learn/lesson-progress";
import { ResumeLearning } from "@/components/learn/resume";

export const metadata = { title: "Learn" };
export default async function LearnPage() {
  const r = await repo();
  const paths = r.paths();
  const journeys = paths.filter((p) => p.journey).sort((a, b) => (a.journey! < b.journey! ? -1 : 1));
  const layerPaths = paths.filter((p) => p.layer).sort((a, b) => (a.layer! < b.layer! ? -1 : 1));
  const other = paths.filter((p) => !p.journey && !p.layer);
  const titles = Object.fromEntries(r.lessons().map((l) => [l.slug, l.title]));
  const layerColor = Object.fromEntries(r.layers().map((l) => [l.id, l.color]));
  const card = (p: (typeof paths)[number]) => (
    <Link key={p.slug} href={`/learn/${p.slug}`} className="card block p-4 hover:border-navy/30" style={p.layer ? { borderTop: `4px solid ${layerColor[p.layer]}` } : undefined}>
      <div className="text-xs font-semibold text-teal">{p.journey ? `Journey ${p.journey}` : p.layer ? `Layer ${p.layer}` : "Journey"} · {p.lesson_slugs.length} lessons · {p.audience}</div>
      <div className="mt-1 font-serif text-lg font-semibold text-navy">{p.title}</div>
      <p className="mt-1 text-sm text-muted line-clamp-3">{p.summary}</p>
    </Link>
  );
  return (
    <div>
      <PageHeader eyebrow="Learn" title="Learning paths, lessons and practice" lead="Short lessons with hooks, worked examples, diagrams, interactions and quizzes. No sign-up and nothing is locked; prerequisites are recommendations." >
        <Link className="btn btn-ghost text-sm" href="/learn/glossary">Glossary</Link>
        <Link className="btn btn-ghost text-sm" href="/learn/flashcards">Flashcards</Link>
      </PageHeader>
      <div className="mb-8"><ResumeLearning lessonTitles={titles} /></div>
      <Section title="Guided journeys"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[...journeys, ...other].map(card)}</div></Section>
      <Section title="One path per layer"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{layerPaths.map(card)}</div></Section>
      <Section title={`All lessons (${r.lessons().length})`}>
        <div className="overflow-x-auto rounded-xl border border-paper-3 bg-white" tabIndex={0} role="region" aria-label="Lesson table">
          <table className="data">
            <thead><tr><th scope="col"><span className="sr-only">Done</span></th><th>Lesson</th><th>Domain</th><th>Level</th><th>Est. time*</th></tr></thead>
            <tbody>{r.lessons().map((l) => (
              <tr key={l.slug}><td><LessonStatusDot slug={l.slug} /></td><td><Link className="link" href={`/learn/lesson/${l.slug}`}>{l.title}</Link></td><td><Link className="link" href={`/domains/${l.domain_id}`}>{l.domain_id}</Link> {r.domain(l.domain_id)?.name}</td><td>{l.level}</td><td>{l.estimated_minutes} min</td></tr>
            ))}</tbody>
          </table>
        </div>
        <p className="mt-1 text-xs text-muted">*Estimated reading time is an editorial estimate.</p>
      </Section>
    </div>
  );
}
