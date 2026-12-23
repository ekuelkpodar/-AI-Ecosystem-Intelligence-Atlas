import { repo } from "@/lib/data/repository";
import { Breadcrumbs, PageHeader } from "@/components/ui";
import { Flashcards } from "@/components/learn/flashcards";

export const metadata = { title: "Flashcards" };
export default async function FlashcardsPage() {
  const cards = (await repo()).glossary().map((g) => ({ slug: g.slug, term: g.term, definition: g.definition }));
  return (
    <div>
      <Breadcrumbs items={[{ href: "/learn", label: "Learn" }, { label: "Flashcards" }]} />
      <PageHeader eyebrow="Flashcards" title="Review key terms" lead="Reveal, then rate yourself. A simple Leitner schedule brings back cards you missed sooner. Stored only in your browser." />
      <Flashcards cards={cards} />
    </div>
  );
}
