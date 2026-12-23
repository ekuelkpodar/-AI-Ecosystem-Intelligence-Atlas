import Link from "next/link";
import { PageHeader, Section } from "@/components/ui";
import { LAB_PAGES } from "@/lib/lab-pages";

export const metadata = { title: "Lab" };
export default function LabPage() {
  const group = (k: string) => LAB_PAGES.filter((l) => l.kind === k);
  const grid = (items: typeof LAB_PAGES) => (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((l) => <Link key={l.id} href={`/lab/${l.id}`} className="card block p-4 hover:border-navy/30"><div className="font-semibold text-navy">{l.title}</div><p className="mt-1 text-sm text-muted">{l.question}</p></Link>)}
    </div>
  );
  return (
    <div>
      <PageHeader eyebrow="Interactive lab" title="Safe, transparent educational simulations" lead="Every simulation shows its equation, units, assumptions and limitations. Inputs are bounded and results are reproducible; synthetic scenarios are labeled. Nothing here is a forecast or a benchmark." />
      <Section title="Classrooms (simulations)">{grid(group("lab"))}</Section>
      <Section title="Algorithm and model explainers">{grid(group("explainer"))}</Section>
      <p className="text-sm text-muted">Developers: every classroom also runs server-side via <code className="rounded bg-paper-2 px-1">POST /api/v1/labs/&lt;id&gt;/run</code> with validated parameters (ids: energy, compute, supply, adoption, throughput, network).</p>
    </div>
  );
}
