"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { CompareProfile } from "@/lib/schema";

const GROUP_LABEL: Record<string, string> = { hardware: "Hardware classes", cooling: "Cooling technologies", process: "Semiconductor process categories", architecture: "AI model architectures" };
const human = (k: string) => k.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

export function CompareWorkspace({ profiles, entitySlugs }: { profiles: CompareProfile[]; entitySlugs: Record<string, string> }) {
  const sp = useSearchParams();
  const router = useRouter();
  const ids = (sp.get("ids") ?? "cmp:cpu,cmp:gpu,cmp:tpu").split(",").filter((id) => profiles.some((p) => p.id === id)).slice(0, 4);
  const chosen = ids.map((id) => profiles.find((p) => p.id === id)!);
  const group = chosen[0]?.group ?? "hardware";
  const set = (next: string[]) => router.replace(`/compare?ids=${next.join(",")}`, { scroll: false });
  const toggle = (id: string) => {
    const p = profiles.find((x) => x.id === id)!;
    if (ids.includes(id)) set(ids.filter((x) => x !== id));
    else if (p.group !== group || !ids.length) set([id]);
    else if (ids.length < 4) set([...ids, id]);
  };
  const fields = [...new Set(chosen.flatMap((c) => Object.keys(c.fields)))];

  return (
    <div>
      <div className="mb-4 space-y-2">
        {Object.entries(GROUP_LABEL).map(([g, label]) => (
          <div key={g} className="flex flex-wrap items-center gap-1.5 text-sm">
            <span className="w-56 shrink-0 font-semibold text-navy">{label}</span>
            {profiles.filter((p) => p.group === g).map((p) => {
              const on = ids.includes(p.id);
              const disabled = !on && g === group && ids.length >= 4;
              return <button key={p.id} disabled={disabled} aria-pressed={on} onClick={() => toggle(p.id)} className={`chip px-3 py-1 ${on ? "bg-navy text-white" : "bg-white border border-paper-3"} disabled:opacity-40`}>{p.name}</button>;
            })}
          </div>
        ))}
        <p className="text-xs text-muted">Choose 2–4 items from one group. Selecting an item from another group starts a new comparison, because fields from different groups are not comparable.</p>
      </div>
      {chosen.length < 2 ? <p className="rounded-lg border border-dashed border-paper-3 p-4 text-sm text-muted">Select at least two items to compare.</p> : (
        <div className="overflow-x-auto rounded-xl border border-paper-3 bg-white" tabIndex={0} role="region" aria-label="Comparison table">
          <table className="data min-w-[640px]">
            <caption className="p-3 text-left text-sm font-semibold text-navy">How do these {GROUP_LABEL[group].toLowerCase()} differ? <span className="font-normal text-muted">Qualitative, sourced where marked. No single performance score is computed.</span></caption>
            <thead><tr><th scope="col" className="w-44">Field</th>{chosen.map((c) => <th scope="col" key={c.id}>{c.entity_id && entitySlugs[c.entity_id] ? <Link className="link" href={`/entities/${entitySlugs[c.entity_id]}`}>{c.name}</Link> : c.name}</th>)}</tr></thead>
            <tbody>
              {fields.map((f) => (
                <tr key={f}>
                  <th scope="row" className="!bg-white font-medium">{human(f)}</th>
                  {chosen.map((c) => {
                    const v = c.fields[f];
                    return <td key={c.id}>{!v || v.value === null ? <span className="italic text-muted">Not yet researched</span> : <>{v.value}{!v.comparable && <div className="mt-1 text-xs text-amber">⚠ Not comparable across items{v.note ? `: ${v.note}` : ""}</div>}{v.comparable && v.note && <div className="mt-1 text-xs text-muted">{v.note}</div>}</>}</td>;
                  })}
                </tr>
              ))}
              <tr><th scope="row" className="!bg-white font-medium">Evidence</th>{chosen.map((c) => <td key={c.id}>{c.evidence_status.replace("_", " ")}{c.source_ids.map((s) => <Link key={s} className="link ml-1 text-xs" href={`/sources/${s.slice(4)}`}>{s.slice(4)}</Link>)}</td>)}</tr>
              <tr><th scope="row" className="!bg-white font-medium">Last reviewed</th>{chosen.map((c) => <td key={c.id}>{c.last_reviewed ?? "Not yet reviewed"}</td>)}</tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
