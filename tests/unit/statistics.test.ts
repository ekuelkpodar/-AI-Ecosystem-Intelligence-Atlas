import { describe, expect, it } from "vitest";
import { loadRawDataset } from "@/lib/data/load";
import { validateDataset } from "@/lib/data/validate";
import { eiaValues, parseCsv, usgsValue, usgsValues } from "@/lib/statistics";
import { formatValue, markerRadius } from "@/lib/statistics-format";

const ds = loadRawDataset();
// Synthetic rows in the shape of the official files.
const row = (Country: string, Value: string, Notes = "") => ({ Section: "World Production", Commodity: "Testium", Statistics: "Production", Statistics_detail: "Mine", Year: "2024", Unit: "metric tons", Country, Value, Notes });
const q = { commodity: "Testium", detail: "Mine", unit: "metric tons", year: "2024" };

describe("USGS parsing", () => {
  it("reads quoted CSV fields", () => {
    expect(parseCsv('a,b\r\n"1,000","say ""hi"""\r\nx,\r\n')).toEqual([{ a: "1,000", b: 'say "hi"' }, { a: "x", b: "" }]);
  });
  it("keeps zero, withheld and not available apart, and refuses anything unknown", () => {
    expect(usgsValue("—")).toEqual({ value: 0, status: "reported" });
    expect(usgsValue("W")).toEqual({ value: null, status: "withheld" });
    expect(usgsValue("NA")).toEqual({ value: null, status: "not_available" });
    expect(usgsValue("839,000").value).toBe(839000);
    for (const bad of ["", ">5", "1,00", "12e"]) expect(() => usgsValue(bad)).toThrow(/unexpected/);
  });
  it("lists every country alphabetically with its status and note", () => {
    const v = usgsValues([row("Other countries", "5"), row("Peru", "9", "Estimated. -- Quota."), row("Korea, Republic of", "—")], q, ds.regions);
    expect(v).toEqual([
      { iso2: null, name: "Peru", value: 9, status: "estimated", note: "Quota." },
      { iso2: "KR", name: "South Korea", value: 0, status: "reported" },
      { iso2: null, name: "Other countries", value: 5, status: "reported" },
    ]);
  });
  it("stops when the unit or table changes", () => {
    expect(() => usgsValues([{ ...row("Peru", "9"), Unit: "kilograms" }], q, ds.regions)).toThrow(/expected metric tons/);
    expect(() => usgsValues([], q, ds.regions)).toThrow(/no USGS rows/);
  });
});

describe("EIA parsing", () => {
  const line = (units: string, data: unknown) => JSON.stringify({ series_id: "INTL.2-12-JPN-BKWH.A", units, data });
  const jp = ds.regions.filter((r) => r.iso2 === "JP");
  const e = { series: "2-12", unitCode: "BKWH", unit: "billion kilowatthours", year: "2024" };
  it("reads the requested year and treats a non-number as not available", () => {
    expect(eiaValues(line(e.unit, [["2025", 1], ["2024", 2]]), e, jp)[0]).toMatchObject({ iso2: "JP", value: 2, status: "reported" });
    expect(eiaValues(line(e.unit, [["2024", "NA"]]), e, jp)[0]).toMatchObject({ value: null, status: "not_available" });
  });
  it("stops on a changed unit or missing series", () => {
    expect(() => eiaValues(line("terajoules", []), e, jp)).toThrow(/expected billion/);
    expect(() => eiaValues("", e, jp)).toThrow(/not found/);
  });
});

describe("statistics in the seed", () => {
  it("records unit, period, source and licence, and only uses open licences", () => {
    expect(ds.statistics.length).toBeGreaterThan(0);
    for (const s of ds.statistics) {
      expect(ds.sources.some((x) => x.id === s.source_id)).toBe(true);
      expect(s.license).toMatch(/public domain/i);
      expect(s.unit && s.period && s.locator && s.retrieved_at).toBeTruthy();
    }
  });
  it("is rejected when a missing value is passed off as a number", () => {
    const bad = structuredClone(ds);
    bad.statistics[0].values[0] = { iso2: null, name: "Nowhere", value: 0, status: "withheld" };
    expect(validateDataset(bad).errors.join()).toMatch(/Nowhere has status withheld/);
  });
});

describe("display", () => {
  it("scales marker area, not radius, and draws nothing for zero or missing", () => {
    expect((markerRadius(25, 100)! - 4) * 2).toBeCloseTo(markerRadius(100, 100)! - 4);
    expect(markerRadius(0, 100)).toBeNull(); expect(markerRadius(null, 100)).toBeNull();
  });
  it("says why a value is missing", () => {
    expect(formatValue({ iso2: null, name: "X", value: null, status: "withheld" })).toBe("Withheld by the source");
    expect(formatValue({ iso2: null, name: "X", value: 1234.56, status: "reported" })).toBe("1,234.6");
  });
});
