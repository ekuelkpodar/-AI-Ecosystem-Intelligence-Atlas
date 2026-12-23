import type { Statistic } from "./schema";

/** Marker radius whose area is proportional to the value. Zero and missing values get no marker. */
export function markerRadius(value: number | null, max: number): number | null {
  return value && max > 0 ? 4 + 22 * Math.sqrt(value / max) : null;
}
export function formatValue(v: Statistic["values"][number]): string {
  if (v.status === "withheld") return "Withheld by the source";
  if (v.value === null) return "Not available";
  return v.value.toLocaleString("en-US", { maximumFractionDigits: 1 });
}
