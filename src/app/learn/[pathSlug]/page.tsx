import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { repo } from "@/lib/data/repository";
import { Breadcrumbs, PageHeader } from "@/components/ui";
import { LessonStatusDot, PathProgress } from "@/components/learn/lesson-progress";

export async function generateStaticParams() { return (await repo()).paths().map((p) => ({ pathSlug: p.slug })); }
export async function generateMetadata({ params }: { params: Promise<{ pathSlug: string }> }) {
  return { title: (await repo()).path((await params).pathSlug)?.title ?? "Learning path" };
}

export default async function PathPage({ params }: { params: Promise<{ pathSlug: string }> }) {
  const { pathSlug } = await params;
  if (pathSlug === "lesson") redirect("/learn");
  const r = await repo();
  const p = r.path(pathSlug);
  if (!p) notFound();
  const lessons = p.lesson_slugs.map((s) => r.lesson(s)).filter(Boolean) as NonNullable<ReturnType<typeof r.lesson>>[];
  const total = lessons.reduce((a, l) => a + l.estimated_minutes, 0);
  return (
    <div>
      <Breadcrumbs items={[{ href: "/learn", label: "Learn" }, { label: p.title }]} />
      <PageHeader eyebrow={p.journey ? `Guided journey ${p.journey}` : p.layer ? `Layer path · ${p.layer}` : "Learning path"} title={p.title} lead={p.summary}>
        <span className="chip bg-paper-2 text-muted">{lessons.length} lessons · about {total} min (estimate)</span>
      </PageHeader>
      <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
        <div>
          <h2 className="mb-2 text-lg font-semibold text-navy">You will be able to…</h2>
          <ul className="mb-6 list-disc space-y-1 pl-5">{p.outcomes.map((o) => <li key={o}>{o}</li>)}</ul>
          <ol className="space-y-2">
            {lessons.map((l, i) => (
              <li key={l.slug}>
                <Link href={`/learn/${p.slug}/${l.slug}`} className="card flex items-start gap-3 p-3 hover:border-navy/30">
                  <span className="mt-0.5 w-6 text-center font-mono text-sm text-muted">{i + 1}</span>
                  <span className="flex-1"><span className="font-semibold text-navy">{l.title}</span><span className="block text-sm text-muted line-clamp-2">{l.hook}</span><span className="text-xs text-muted">{l.domain_id} · {l.level} · {l.estimated_minutes} min</span></span>
                  <LessonStatusDot slug={l.slug} />
                </Link>
              </li>
            ))}
          </ol>
        </div>
        <aside><PathProgress slugs={lessons.map((l) => l.slug)} path={p.slug} /></aside>
      </div>
    </div>
  );
}
