import Link from "next/link";
import { repo } from "@/lib/data/repository";
import { Breadcrumbs, PageHeader } from "@/components/ui";

export const metadata = { title: "Glossary" };
export default async function GlossaryPage() {
  const g = (await repo()).glossary();
  const letters = [...new Set(g.map((t) => t.term[0].toUpperCase()))];
  return (
    <div>
      <Breadcrumbs items={[{ href: "/learn", label: "Learn" }, { label: "Glossary" }]} />
      <PageHeader eyebrow="Glossary" title={`${g.length} terms and abbreviations`} lead="Plain-language definitions of the abbreviations used across the atlas." />
      <nav aria-label="Jump to letter" className="mb-4 flex flex-wrap gap-1">{letters.map((l) => <a key={l} href={`#letter-${l}`} className="chip bg-white border border-paper-3 hover:bg-paper-2">{l}</a>)}</nav>
      <dl className="grid gap-3 md:grid-cols-2">
        {g.map((t, i) => (
          <div key={t.slug} id={t.slug} className="card scroll-mt-28 p-4">
            {(i === 0 || g[i - 1].term[0].toUpperCase() !== t.term[0].toUpperCase()) && <span id={`letter-${t.term[0].toUpperCase()}`} className="scroll-mt-28" />}
            <dt className="font-semibold text-navy">{t.term}{t.aliases.length > 0 && <span className="ml-2 text-xs font-normal text-muted">({t.aliases.join(", ")})</span>}</dt>
            <dd className="mt-1 text-sm">{t.definition}</dd>
            {t.related.length > 0 && <dd className="mt-2 flex flex-wrap gap-1">{t.related.map((r) => <Link key={r} href={r.startsWith("O") ? `/domains/${r}` : `/subdomains/${r}`} className="chip bg-paper-2 hover:bg-paper-3">{r}</Link>)}</dd>}
          </div>
        ))}
      </dl>
    </div>
  );
}
