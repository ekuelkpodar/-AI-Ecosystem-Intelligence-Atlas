"use client";
import { useDepth, type Depth } from "./client-state";

const LEVELS: { id: Depth; label: string }[] = [
  { id: "beginner", label: "Beginner" },
  { id: "intermediate", label: "Intermediate" },
  { id: "advanced", label: "Advanced" },
];

export function DepthSelector({ compact = false }: { compact?: boolean }) {
  const [depth, setDepth] = useDepth();
  return (
    <div role="radiogroup" aria-label="Explanation depth" className="inline-flex rounded-lg border border-paper-3 bg-white p-0.5 text-sm">
      {LEVELS.map((l) => (
        <button
          key={l.id}
          role="radio"
          aria-checked={depth === l.id}
          onClick={() => setDepth(l.id)}
          className={`rounded-md px-2.5 py-1 font-medium ${depth === l.id ? "bg-navy text-white" : "text-muted hover:text-ink"}`}
        >
          {compact ? l.label.slice(0, 3) : l.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Shows the explanation for the selected depth. Deeper levels include the shallower
 * text first (layered, one fact model). Missing levels are stated honestly.
 */
export function DepthText({ descriptions }: { descriptions: { beginner: string; intermediate: string | null; advanced: string | null } }) {
  const [depth] = useDepth();
  const show: { label: string; text: string | null; level: Depth }[] = [{ label: "In plain language", text: descriptions.beginner, level: "beginner" }];
  if (depth !== "beginner") show.push({ label: "How it works", text: descriptions.intermediate, level: "intermediate" });
  if (depth === "advanced") show.push({ label: "Technical detail", text: descriptions.advanced, level: "advanced" });
  return (
    <div className="space-y-4" aria-live="polite">
      {show.map((s) => (
        <div key={s.level}>
          <h3 className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted">{s.label}</h3>
          {s.text ? <p className="leading-relaxed">{s.text}</p> : <p className="italic text-muted">The {s.level} explanation has not been written yet (planned).</p>}
        </div>
      ))}
    </div>
  );
}

export function DepthOnly({ level, children }: { level: Depth; children: React.ReactNode }) {
  const [depth] = useDepth();
  const order = { beginner: 0, intermediate: 1, advanced: 2 };
  return order[depth] >= order[level] ? <>{children}</> : null;
}
