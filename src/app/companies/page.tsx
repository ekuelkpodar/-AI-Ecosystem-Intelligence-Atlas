import { Suspense } from "react";
import Link from "next/link";
import { repo } from "@/lib/data/repository";
import { allEntities, ORG_GROUPS, orgGroup, toBrowse } from "@/lib/directory";
import { EntityBrowser } from "@/components/directory/entity-browser";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Company directory" };
export default async function CompaniesPage() {
  const r = await repo();
  const items = (await allEntities()).filter((e) => e.kind === "Organization" || e.kind === "ResearchInstitution").map((e) => toBrowse(r, e, orgGroup(e)));
  const groups = [...ORG_GROUPS.map((g) => g.name), "Other organizations"];
  return (
    <div>
      <PageHeader eyebrow="Company directory" title="Organizations by supply-chain role" lead="Organizations are grouped by what they do in the value chain, not listed alphabetically. A company is not a technology: ASML builds lithography systems; TSMC manufactures chips designed by others; NVIDIA designs accelerators; SK hynix makes memory; cloud providers rent computing; model developers train models.">
        <Link className="link text-sm" href="/learn/lesson/company-roles-explained">Lesson: company roles explained →</Link>
      </PageHeader>
      <p className="mb-4 rounded-lg bg-paper-2 p-3 text-sm text-muted">Profiles describe publicly documented industrial roles and product categories. They do not state market shares, contracts or financial advice. HQ country is where a firm is headquartered, not where it manufactures.</p>
      <Suspense><EntityBrowser base="/companies" items={items} groups={groups} layers={r.layers().map((l) => ({ id: l.id, name: l.name, color: l.color }))} domains={r.domains().map((d) => ({ id: d.id, name: d.name }))} /></Suspense>
    </div>
  );
}
