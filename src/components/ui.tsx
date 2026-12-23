import Link from "next/link";
import type { ReactNode } from "react";

const EVIDENCE_STYLE: Record<string, { cls: string; label: string; hint: string }> = {
  verified: { cls: "bg-teal-soft text-teal", label: "Verified", hint: "Checked against the cited primary source by a reviewer" },
  corroborated: { cls: "bg-teal-soft text-teal", label: "Corroborated", hint: "Two or more independent sources agree" },
  single_source: { cls: "bg-blue-soft text-blue", label: "Single source", hint: "One cited source; not independently corroborated or reviewer-verified" },
  disputed: { cls: "bg-rose-soft text-rose", label: "Disputed", hint: "Sources disagree" },
  unverified: { cls: "bg-amber-soft text-amber", label: "Unverified", hint: "Editorial or conceptual statement without a checked citation" },
  synthetic: { cls: "bg-paper-3 text-ink", label: "Synthetic", hint: "Fictional or illustrative data for teaching" },
};

export function EvidenceBadge({ status, compact = false }: { status: string; compact?: boolean }) {
  const s = EVIDENCE_STYLE[status] ?? { cls: "bg-paper-2 text-muted", label: status, hint: "" };
  return (
    <span className={`chip ${s.cls}`} title={s.hint}>
      <span aria-hidden>{status === "unverified" ? "◌" : status === "synthetic" ? "◇" : status === "disputed" ? "!" : "●"}</span>
      {compact ? s.label : <>Evidence: {s.label}</>}
    </span>
  );
}

export function ReviewBadge({ status }: { status: string }) {
  const label = status === "editorial_draft" ? "Editorial draft" : status === "reviewed" ? "Reviewed" : status === "planned" ? "Planned" : status === "published_draft" ? "Draft lesson" : status.replace(/_/g, " ");
  return <span className="chip bg-paper-2 text-muted" title="Editorial workflow state">{label}</span>;
}

export function KindBadge({ kind }: { kind: string }) {
  return <span className="chip bg-navy/5 text-navy">{kind.replace(/([a-z])([A-Z])/g, "$1 $2")}</span>;
}

export function LayerDot({ color, label }: { color: string; label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: color }} />
      {label && <span>{label}</span>}
    </span>
  );
}

export function Breadcrumbs({ items }: { items: { href?: string; label: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted">
      <ol className="flex flex-wrap items-center gap-1">
        {items.map((it, i) => (
          <li key={i} className="flex items-center gap-1">
            {i > 0 && <span aria-hidden>›</span>}
            {it.href && i < items.length - 1 ? <Link className="hover:text-ink hover:underline" href={it.href}>{it.label}</Link> : <span aria-current={i === items.length - 1 ? "page" : undefined} className={i === items.length - 1 ? "text-ink font-medium" : ""}>{it.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function PageHeader({ eyebrow, title, lead, children }: { eyebrow?: ReactNode; title: string; lead?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-6">
      {eyebrow && <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-teal">{eyebrow}</div>}
      <h1 className="text-3xl font-semibold text-navy sm:text-4xl">{title}</h1>
      {lead && <p className="mt-2 max-w-3xl text-lg text-muted">{lead}</p>}
      {children && <div className="mt-3 flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

export function Section({ title, id, children, aside }: { title: string; id?: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section aria-labelledby={id ? `${id}-h` : undefined} id={id} className="mb-8">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id={id ? `${id}-h` : undefined} className="text-xl font-semibold text-navy">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-paper-3 bg-paper/60 p-4 text-sm text-muted">
      <div className="font-semibold text-ink">{title}</div>
      {children && <div className="mt-1">{children}</div>}
    </div>
  );
}

export function NotResearched({ what }: { what: string }) {
  return <span className="italic text-muted">Not yet researched: {what}.</span>;
}

export function Illustrative({ children = "Simplified, illustrative diagram — not a production schematic." }: { children?: ReactNode }) {
  return <p className="mt-2 text-xs text-muted"><span className="chip bg-paper-2 text-muted mr-1">Illustrative</span>{children}</p>;
}
