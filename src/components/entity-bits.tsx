import Link from "next/link";
import type { Assertion, Entity, Source } from "@/lib/schema";
import { EvidenceBadge, KindBadge } from "./ui";

export function EntityGrid({ entities, empty = "No entities classified here yet." }: { entities: Entity[]; empty?: string }) {
  if (!entities.length) return <p className="text-sm italic text-muted">{empty}</p>;
  return (
    <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {entities.map((e) => (
        <li key={e.id}>
          <Link href={`/entities/${e.slug}`} className="card block h-full p-3 hover:border-navy/30">
            <div className="flex items-start justify-between gap-2"><span className="font-semibold text-navy">{e.display_name}</span><EvidenceBadge status={e.evidence_status} compact /></div>
            <div className="mt-1"><KindBadge kind={e.kind} /></div>
            <p className="mt-1 line-clamp-2 text-sm text-muted">{e.descriptions.beginner}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

const human = (p: string) => p.toLowerCase().replace(/_/g, " ");

export function RelationList({ title, items, entityName, sourceTitle, direction }: { title: string; items: Assertion[]; entityName: (id: string) => { name: string; slug: string } | undefined; sourceTitle: (id: string) => string; direction: "out" | "in" }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-navy">{title} <span className="font-normal text-muted">({items.length})</span></h3>
      {items.length === 0 ? <p className="text-sm italic text-muted">None recorded. Missing means not yet researched, not “false”.</p> : (
        <ul className="space-y-2">
          {items.map((a) => {
            const other = entityName(direction === "out" ? a.object_id : a.subject_id);
            return (
              <li key={a.assertion_id} className="rounded-lg border border-paper-3 bg-white p-2.5 text-sm">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="chip bg-navy text-white font-mono">{direction === "out" ? "→" : "←"} {human(a.predicate)}</span>
                  {other ? <Link className="link font-medium" href={`/entities/${other.slug}`}>{other.name}</Link> : <span>{direction === "out" ? a.object_id : a.subject_id}</span>}
                  <span className="chip bg-paper-2 text-muted">{a.assertion_class}</span>
                  <EvidenceBadge status={a.evidence_status} compact />
                </div>
                <p className="mt-1 text-muted">{a.claim}</p>
                {a.source_ids.length > 0 && <div className="mt-1 text-xs">Sources: {a.source_ids.map((s, i) => <span key={s}>{i > 0 && ", "}<Link className="link" href={`/sources/${s.slice(4)}`}>{sourceTitle(s)}</Link></span>)}{a.evidence_pointer && <span className="text-muted"> · {a.evidence_pointer}</span>}</div>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function SourceList({ sources }: { sources: Source[] }) {
  if (!sources.length) return <p className="text-sm italic text-muted">No sources attached yet. Statements here are editorial and unverified.</p>;
  return (
    <ul className="space-y-1.5 text-sm">
      {sources.map((s) => (
        <li key={s.id}>
          <Link className="link" href={`/sources/${s.id.slice(4)}`}>{s.title}</Link> <span className="text-muted">· {s.publisher} · {s.content_type.replace(/_/g, " ")}{s.accessed_at ? ` · opened ${s.accessed_at}` : " · link registered, not re-opened"}</span>
        </li>
      ))}
    </ul>
  );
}
