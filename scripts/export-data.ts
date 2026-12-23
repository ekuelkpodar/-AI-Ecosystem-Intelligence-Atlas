/** Writes catalog exports to ./exports (JSON, CSV, JSON-LD). */
import fs from "node:fs";
import { exportCsv, exportJson, exportJsonLd } from "../src/lib/export";

fs.mkdirSync("exports", { recursive: true });
fs.writeFileSync("exports/aeia-catalog.json", JSON.stringify(exportJson(), null, 2));
fs.writeFileSync("exports/aeia-catalog.jsonld", JSON.stringify(exportJsonLd(), null, 2));
for (const k of ["entities", "assertions", "taxonomy"] as const) fs.writeFileSync(`exports/aeia-${k}.csv`, exportCsv(k));
console.log("wrote exports/aeia-catalog.{json,jsonld} and exports/aeia-{entities,assertions,taxonomy}.csv");
