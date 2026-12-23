import { repo } from "@/lib/data/repository";
import { PageHeader } from "@/components/ui";
import { Workspace } from "@/components/workspace";
import { accountsEnabled } from "@/lib/accounts/auth";

export const metadata = { title: "My workspace" };
export const dynamic = "force-dynamic"; // whether accounts are on is decided when the server runs, not at build

export default async function WorkspacePage() {
  const titles = Object.fromEntries((await repo()).lessons().map((l) => [l.slug, l.title]));
  return (
    <div>
      <PageHeader eyebrow="Research workspace" title="Bookmarks, notes, saved views and progress" lead="Personal and private by default: stored in this browser. Export or delete it any time." />
      <Workspace lessonTitles={titles} accounts={accountsEnabled()} />
    </div>
  );
}
