import Link from "next/link";
import { cookies } from "next/headers";
import { SignInForm, SignOutButton } from "@/components/editorial/forms";
import { PageHeader, Section } from "@/components/ui";
import { csrfToken, editorialEnabled, readSession, SESSION_COOKIE } from "@/lib/editorial/auth";
import { editorialStore } from "@/lib/editorial/store";

export const metadata = { title: "Editorial review", robots: { index: false } };
export const dynamic = "force-dynamic";

const GROUPS = [["pending_review", "Waiting for review"], ["approved", "Approved"], ["rejected", "Rejected"]] as const;

export default async function EditorialPage() {
  const session = readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) return (
    <div>
      <PageHeader eyebrow="Editors only" title="Editorial review" lead="Review proposed changes to the atlas. Approving creates a patch for a person to merge; it never publishes directly." />
      {editorialEnabled() ? <SignInForm /> : <p className="card max-w-xl p-4 text-sm">Editorial review is turned off on this server. To turn it on, set <code>AEIA_EDITOR_TOKEN</code> to a secret of at least 16 characters.</p>}
    </div>
  );
  const all = await editorialStore().list();
  return (
    <div>
      <PageHeader eyebrow="Editors only" title="Editorial review" lead="Approving creates a patch for a person to merge; it never publishes directly."><p className="flex flex-wrap items-center gap-3 text-sm">Signed in as {session.reviewer} <SignOutButton csrf={csrfToken(session)} /></p></PageHeader>
      {GROUPS.map(([status, label]) => {
        const items = all.filter((p) => p.status === status);
        return (
          <Section key={status} title={`${label} (${items.length})`}>
            {items.length ? <ul className="space-y-2">{items.map((p) => (
              <li key={p.id} className="card p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2"><Link className="link font-semibold" href={`/editorial/${p.id}`}>{p.kind.replace(/_/g, " ")}: {p.target_id ?? String(p.patch?.id ?? p.patch?.assertion_id ?? "new record")}</Link>{p.drafted_by_llm && <span className="chip bg-amber-soft text-amber">AI-drafted</span>}<span className="text-xs text-muted">{p.created_at.slice(0, 10)}</span></div>
                <p className="mt-1 line-clamp-2 break-words text-muted">{p.summary}</p>
              </li>
            ))}</ul> : <p className="text-sm italic text-muted">None.</p>}
          </Section>
        );
      })}
    </div>
  );
}
