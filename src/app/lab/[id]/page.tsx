import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs, PageHeader } from "@/components/ui";
import { DiagramSlot } from "@/components/diagrams/registry";
import { LAB_PAGES } from "@/lib/lab-pages";
import { repo } from "@/lib/data/repository";

export async function generateStaticParams() { return LAB_PAGES.map((l) => ({ id: l.id })); }
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return { title: LAB_PAGES.find((l) => l.id === id)?.title ?? "Lab" };
}
export default async function LabItem({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const l = LAB_PAGES.find((x) => x.id === id);
  if (!l) notFound();
  const lessons = (await repo()).lessons().filter((x) => x.interaction === id || x.diagram === id || x.slug === l.lesson);
  return (
    <div>
      <Breadcrumbs items={[{ href: "/lab", label: "Lab" }, { label: l.title }]} />
      <PageHeader eyebrow={l.kind === "lab" ? "Classroom simulation" : "Explainer"} title={l.title} lead={l.question} />
      <DiagramSlot id={id} />
      {lessons.length > 0 && <p className="mt-4 text-sm">Related lessons: {lessons.map((x, i) => <span key={x.slug}>{i > 0 && ", "}<Link className="link" href={`/learn/lesson/${x.slug}`}>{x.title}</Link></span>)}</p>}
    </div>
  );
}
