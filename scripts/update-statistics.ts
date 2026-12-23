/**
 * Rebuild data/seed/atlas/statistics.json from the official files: `npm run update:statistics`.
 * The URLs are fixed. A changed unit, a missing series or an unknown code stops the script rather than guessing.
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { loadRawDataset, ROOT } from "../src/lib/data/load";
import { Statistic } from "../src/lib/schema";
import { eiaValues, parseCsv, usgsValues } from "../src/lib/statistics";

const USGS = "https://www.sciencebase.gov/catalog/file/get/696a75d5d4be0228872d3bf8?f=__disk__eb%2F4d%2Fd1%2Feb4dd129d4f08cfba010a8b11cbbd2d88bbefdcb"; // MCS2026_Commodities_Data.csv
const EIA = "https://www.eia.gov/opendata/bulk/INTL.zip";
const YEAR = "2024"; // the latest year that is not a current-year estimate in both sources

async function get(url: string) {
  // EIA refuses clients that do not say what they are, so identify this one as the connectors do.
  const res = await fetch(url, { headers: { "User-Agent": "AEIA-educational-atlas/0.1" }, signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}
/** Unpack the first file of a zip archive. */
function unzipFirst(b: Buffer) {
  if (b.readUInt32LE(0) !== 0x04034b50 || b.readUInt16LE(8) !== 8) throw new Error("not a deflated zip file");
  return zlib.inflateRawSync(b.subarray(30 + b.readUInt16LE(26) + b.readUInt16LE(28))).toString("utf8");
}

async function main() {
  const { regions } = loadRawDataset();
  const [csv, zip] = await Promise.all([get(USGS), get(EIA)]);
  const rows = parseCsv(new TextDecoder("windows-1252").decode(csv));
  const intl = unzipFirst(zip);
  const today = new Date().toISOString().slice(0, 10);

  const mineral = (id: string, label: string, commodity: string, detail: string, unit: string, basis: string, caveat: string) => Statistic.parse({
    id: `stat:${id}`, label, topic: "materials", unit: `${unit}${basis}`, period: YEAR, source_id: "src:usgs-mcs-2026-data", license: "CC0 1.0 (public domain)",
    locator: `MCS2026_Commodities_Data.csv: ${commodity}, ${detail}, ${YEAR}`, retrieved_at: today, caveat,
    values: usgsValues(rows, { commodity, detail, unit, year: YEAR }, regions),
  });
  const power = (id: string, label: string, series: string, caveat: string) => Statistic.parse({
    id: `stat:${id}`, label, topic: "energy", unit: "billion kilowatt-hours", period: YEAR, source_id: "src:eia-international", license: "Public domain (US Gov)",
    locator: `INTL bulk file: series INTL.${series}-<country>-BKWH.A, ${YEAR}`, retrieved_at: today, caveat,
    values: eiaValues(intl, { series, unitCode: "BKWH", unit: "billion kilowatthours", year: YEAR }, regions),
  });
  const atlasOnly = "Covers only the countries in this atlas. It is whole-economy electricity, not electricity used by data centers or chip fabs.";
  const all = [
    mineral("copper-mine-production", "Copper mined", "Copper", "Mine production", "thousand metric tons", ", copper content", "Where ore is mined, which often differs from where copper is refined. Copper has many uses beyond AI hardware."),
    mineral("copper-refinery-production", "Copper refined", "Copper", "Refinery production", "thousand metric tons", ", copper content", "Where copper is refined, whatever country the ore came from. Copper has many uses beyond AI hardware."),
    mineral("gallium-primary-production", "Gallium produced (primary, low purity)", "Gallium", "Primary production", "kilograms", ", gallium content", "Low-purity gallium only. It must be purified further before it is used in semiconductors."),
    mineral("rare-earths-mine-production", "Rare earths mined", "Rare Earths", "Mine production", "metric tons", ", rare-earth-oxide equivalent", "Mining only. It does not show where rare earths are separated or made into magnets."),
    mineral("silicon-metal-production", "Silicon metal produced", "Silicon", "Silicon metal", "thousand metric tons", ", silicon content", "All grades and uses. USGS names aluminum alloys and chemicals as the main U.S. uses; only part is purified further for chips and solar cells."),
    power("electricity-generation", "Electricity generated", "2-12", atlasOnly),
    power("electricity-consumption", "Electricity consumed", "2-2", atlasOnly),
    power("renewable-generation", "Electricity generated from renewables", "29-12", atlasOnly),
    power("nuclear-generation", "Electricity generated from nuclear", "27-12", atlasOnly),
  ];
  fs.writeFileSync(path.join(ROOT, "data/seed/atlas/statistics.json"), JSON.stringify(all, null, 2) + "\n");
  console.log(`✓ ${all.length} statistics, ${all.reduce((n, s) => n + s.values.length, 0)} values, period ${YEAR}`);
}
main().catch((e) => { console.error(`✗ ${(e as Error).message}`); process.exit(1); });
