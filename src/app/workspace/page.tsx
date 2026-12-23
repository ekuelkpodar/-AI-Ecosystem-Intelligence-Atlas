import { repo } from "@/lib/data/repository";
import { PageHeader } from "@/components/ui";
import { Workspace } from "@/components/workspace";

export const metadata = { title: "My workspace" };
export default async function WorkspacePage() {
  const titles = Object.fromEntries((await repo()).lessons().map((l) => [l.slug, l.title]));
  return (
    <div>
      <PageHeader eyebrow="Research workspace" title="Bookmarks, notes, saved views and progress" lead="Personal and private by default: stored in this browser only. Export or delete it any time." />
      <Workspace lessonTitles={titles} />
    </div>
  );
}
