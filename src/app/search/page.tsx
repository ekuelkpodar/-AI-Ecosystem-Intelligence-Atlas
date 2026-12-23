import Link from "next/link";
import { searchAtlas } from "@/lib/search-service";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Search" };
const TYPES = ["entity", "domain", "subdomain", "layer", "lesson", "glossary"];

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string; type?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").slice(0, 200);
  const type = TYPES.includes(sp.type ?? "") ? sp.type : undefined;
  const { results: hits, note } = await searchAtlas(q, { type, limit: 60 });
  return (
    <div>
      <PageHeader eyebrow="Search" title={q ? `Results for “${q}”` : "Search the atlas"} />
      <form action="/search" className="mb-4 flex flex-wrap gap-2" role="search">
        <label htmlFor="sq" className="sr-only">Search</label>
        <input id="sq" name="q" defaultValue={q} className="w-full max-w-md rounded-md border border-paper-3 bg-white px-3 py-2" placeholder="ASML, HBM, GPS, CUDA, transformer…" />
        <select name="type" defaultValue={type ?? ""} aria-label="Result type" className="rounded-md border border-paper-3 bg-white px-2"><option value="">All types</option>{TYPES.map((t) => <option key={t} value={t}>{t}</option>)}</select>
        <button className="btn btn-primary">Search</button>
      </form>
      {q && <p className="mb-3 text-sm text-muted">{hits.length} result{hits.length === 1 ? "" : "s"}. {note}</p>}
      <ul className="space-y-2">
        {hits.map((h) => (
          <li key={h.type + h.id} className="card p-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2"><Link className="link font-semibold" href={h.href}>{h.title}</Link><span className="text-xs text-muted">{h.subtitle}</span></div>
            {h.matched_by === "meaning" && <div className="text-xs text-teal">Similar meaning; your words do not appear in it</div>}
            {h.matched_alias && <div className="text-xs text-teal">Matched alias “{h.matched_alias}”</div>}
            <p className="text-sm text-muted">{h.snippet}</p>
          </li>
        ))}
      </ul>
      {q && !hits.length && <p className="text-muted">No results. Try a different spelling or browse the <Link className="link" href="/atlas">atlas</Link>.</p>}
    </div>
  );
}
