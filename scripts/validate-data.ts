import { loadRawDataset } from "../src/lib/data/load";
import { validateDataset } from "../src/lib/data/validate";

const args = process.argv.slice(2);
const only = args.find((a) => a.startsWith("--only="))?.slice(7); // e.g. --only=taxonomy (filters error output by substring)
const report = validateDataset(loadRawDataset());
const errors = only ? report.errors.filter((e) => e.includes(only)) : report.errors;

console.log("AEIA data validation");
console.table(report.counts);
if (report.warnings.length) {
  console.log(`\n${report.warnings.length} warning(s):`);
  for (const w of report.warnings.slice(0, args.includes("--all") ? undefined : 40)) console.log("  ⚠ " + w);
}
if (errors.length) {
  console.error(`\n${errors.length} error(s):`);
  for (const e of errors.slice(0, args.includes("--all") ? undefined : 200)) console.error("  ✗ " + e);
  process.exit(1);
}
console.log("\n✓ all integrity checks passed");
