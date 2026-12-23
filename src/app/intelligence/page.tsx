import Link from "next/link";
import { moduleCoverage } from "@/lib/modules";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Intelligence modules" };
export default async function IntelligencePage() {
  const mods = await moduleCoverage();
  return (
    <div>
      <PageHeader eyebrow="Operational intelligence" title="20 intelligence modules" lead="Each module is a lens over the same catalog and provenance model. Status is shown honestly: no module performs live monitoring. One module (Research) has a working public-data connector that must be run manually." />
      <div className="overflow-x-auto rounded-xl border border-paper-3 bg-white">
        <table className="data">
          <thead><tr><th>Module</th><th>Scope</th><th>Ingestion</th><th>Entities</th><th>With sources</th></tr></thead>
          <tbody>{mods.map((m) => (
            <tr key={m.id}>
              <td><Link className="link font-medium" href={`/intelligence/${m.id}`}>{m.id} {m.name}</Link></td>
              <td className="text-muted">{m.scope}</td>
              <td><span className={`chip ${m.ingestion === "catalog_only" ? "bg-paper-2 text-muted" : "bg-blue-soft text-blue"}`}>{m.ingestion === "catalog_only" ? "catalog only (seeded)" : m.ingestion === "fixture_connector" ? "connector (manual run)" : "live"}</span></td>
              <td>{m.coverage.entities}</td>
              <td>{m.coverage.with_sources} ({m.coverage.entities ? Math.round((m.coverage.with_sources / m.coverage.entities) * 100) : 0}%)</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted">Financial and market context is general information only — no investment recommendations.</p>
    </div>
  );
}
