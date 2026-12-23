import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const noHorizontalOverflow = async (page: Page) => {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over, "page should not scroll horizontally").toBeLessThanOrEqual(1);
};

test("first-time visitor learns from scratch, answers a quiz and keeps progress after refresh", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("AI value chain");
  await page.getByRole("link", { name: "Learn from scratch" }).first().click();
  await expect(page).toHaveURL(/journey-a-sand-to-intelligence/);
  await page.getByRole("link", { name: /Start path/ }).click();
  await expect(page.locator("h1")).toBeVisible();
  const quiz = page.locator("fieldset").first(); // first lesson's first question (order type: always submittable)
  await quiz.getByRole("button", { name: /Check answer/ }).click();
  await expect(quiz.getByRole("status")).toContainText(/Correct|Not quite/);
  await page.getByRole("button", { name: "Mark lesson complete" }).click();
  await expect(page.getByRole("button", { name: /Completed/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: /Completed/ })).toBeVisible();
  await page.goto("/");
  await expect(page.getByText("Continue learning")).toBeVisible();
  await noHorizontalOverflow(page);
});

test("atlas drilldown reaches O05/S06 lithography, an entity and a source", async ({ page }) => {
  await page.goto("/atlas");
  await page.getByRole("button", { name: /Semiconductor ecosystem/ }).click();
  await page.getByRole("link", { name: /O05\s*Semiconductor equipment/ }).click();
  await expect(page).toHaveURL(/\/domains\/O05/);
  await page.getByRole("link", { name: /S06\s*Lithography/ }).first().click();
  await expect(page).toHaveURL(/\/subdomains\/S06/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lithography");
  await page.goto("/entities/asml");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("ASML");
  await page.locator('a[href^="/sources/"]').first().click();
  await expect(page.getByText("Source record")).toBeVisible();
});

for (const q of ["ASML", "HBM", "GPS", "CUDA", "transformer"]) {
  test(`search finds ${q}`, async ({ page }) => {
    await page.goto(`/search?q=${q}`);
    await expect(page.locator(".card").first()).toBeVisible();
    const first = (await page.locator(".card").first().innerText()).toLowerCase();
    const expected = { ASML: "asml", HBM: "high bandwidth memory", GPS: "gnss", CUDA: "cuda", transformer: "transformer" }[q]!;
    expect(first).toContain(expected);
  });
}

test("command palette search is keyboard operable", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard shortcut");
  await page.goto("/");
  await page.locator("html[data-shortcuts=ready]").waitFor(); // the shortcut exists only once the page has hydrated
  await page.keyboard.press("Control+k");
  const input = page.getByRole("combobox", { name: "Search query" });
  await expect(input).toBeFocused();
  await input.fill("HBM");
  await expect(page.getByRole("option").first()).toContainText("High Bandwidth Memory");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/entities\/hbm/);
});

test("supply chain: selecting memory shows conceptual upstream/downstream", async ({ page }) => {
  await page.goto("/supply-chain");
  await page.getByRole("button", { name: /^HBM/ }).click();
  await expect(page.getByText("Upstream inputs", { exact: true })).toBeVisible();
  await expect(page.getByText("Where paths converge:")).toBeVisible();
  await page.getByRole("button", { name: /^Memory fabrication\./ }).click();
  await expect(page.getByRole("complementary").getByText(/Generic inputs/)).toBeVisible();
  await expect(page.getByText(/Conceptual dependency diagram/)).toBeVisible();
});

test("graph: select node, expand, filter, reset, table view", async ({ page }) => {
  await page.goto("/graph?focus=mem:hbm");
  await expect(page.getByRole("heading", { name: "High Bandwidth Memory" })).toBeVisible({ timeout: 15_000 });
  const before = await page.getByText(/\d+ nodes/).innerText();
  await page.getByRole("button", { name: "Expand one hop" }).click();
  await expect(page.getByRole("button", { name: "Collapse added" })).toBeVisible();
  await page.getByLabel("Edges").selectOption("sourced");
  await page.getByRole("tab", { name: /Table/ }).click();
  await expect(page.locator("table.data tbody tr").first()).toBeVisible();
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.getByText(/\d+ nodes/)).not.toHaveText(before, { timeout: 10_000 });
});

test("compare GPU/CPU/TPU without fabricated scores", async ({ page }) => {
  await page.goto("/compare?ids=cmp:cpu,cmp:gpu,cmp:tpu");
  const table = page.locator("table.data");
  await expect(table.getByRole("columnheader", { name: "GPU" })).toBeVisible();
  await expect(table.getByText("Not comparable across items").first()).toBeVisible();
  await expect(table.locator("caption")).toContainText("No single performance score is computed");
  await expect(table).not.toContainText(/TFLOP|\bwatts?\b/i);
});

test("map filters and region detail with honest coverage", async ({ page }) => {
  await page.goto("/map");
  await page.getByLabel("Overlay").selectOption("semiconductor");
  await page.getByRole("button", { name: "Taiwan" }).first().click();
  await expect(page.getByText("Coverage:")).toBeVisible();
  await page.getByLabel("Overlay").selectOption("materials");
  await page.getByLabel("Geography basis").selectOption("consumption");
  await expect(page.getByText(/not yet researched|No region summaries/i).first()).toBeVisible();
});

test("map statistics show unit, year, source, licence and missing values, by keyboard", async ({ page }) => {
  await page.goto("/map?stat=silicon-metal-production");
  const main = page.locator("#main");
  const table = main.getByRole("table", { name: /Silicon metal produced, 2024/ });
  await expect(table.getByRole("columnheader", { name: /thousand metric tons, silicon content/ })).toBeVisible();
  await expect(table.getByRole("row", { name: /United States/ })).toContainText("Withheld by the source");
  await expect(table.getByRole("row", { name: /Norway/ })).toContainText("Estimated by the source");
  await expect(main.getByText(/Licence: CC0 1.0/)).toBeVisible();
  await expect(main.getByText(/the map alone is incomplete/)).toBeVisible();
  const select = main.getByLabel("Public statistic");
  await select.focus();
  await select.selectOption("nuclear-generation");
  await expect(page).toHaveURL(/stat=nuclear-generation/);
  await main.getByRole("button", { name: "France", exact: true }).press("Enter");
  await expect(main.getByRole("complementary").getByText(/billion kilowatt-hours/).first()).toBeVisible();
  await expect(main.getByRole("complementary").getByText(/withheld/i)).toHaveCount(0);
  await main.getByLabel("Public statistic").selectOption("");
  await expect(main.getByLabel("Overlay")).toBeVisible();
});

test("energy lab recalculates with units", async ({ page }) => {
  await page.goto("/lab/energy-calculator");
  const lab = page.getByTestId("energy-lab");
  await lab.getByRole("spinbutton", { name: "Rated IT equipment power exact value" }).fill("1000");
  await lab.getByRole("spinbutton", { name: "Average load factor exact value" }).fill("1");
  await lab.getByRole("spinbutton", { name: "Duration exact value" }).fill("24");
  await lab.getByRole("spinbutton", { name: "PUE (power usage effectiveness) exact value" }).fill("1.5");
  await expect(lab.getByText("36,000").first()).toBeVisible();
  await expect(lab.getByText("kWh").first()).toBeVisible();
  await expect(lab.getByText(/^36\s*MWh$/)).toBeVisible();
});

test("fictional supply simulation is deterministic and labeled synthetic", async ({ page }) => {
  await page.goto("/lab/supply-sim");
  await page.waitForLoadState("networkidle");
  const lab = page.getByTestId("supply-lab");
  await expect(lab.getByText("Synthetic scenario.", { exact: true }).first()).toBeVisible();
  await lab.getByRole("spinbutton", { name: "Initial buffer inventory per stage exact value" }).fill("0");
  const read = () => lab.locator("text=Fill rate").locator("..").innerText();
  const a = await read();
  await lab.getByRole("spinbutton", { name: "Capacity lost during disruption exact value" }).fill("1");
  const b = await read();
  expect(b).not.toEqual(a);
  await lab.getByRole("spinbutton", { name: "Capacity lost during disruption exact value" }).fill("0.6");
  expect(await read()).toEqual(a);
});

test("mobile navigation, drawers and no horizontal overflow", async ({ page, isMobile }) => {
  test.skip(!isMobile, "mobile only");
  for (const p of ["/", "/atlas", "/supply-chain", "/graph", "/map", "/learn", "/compare", "/lab/energy-calculator", "/entities/tsmc", "/learn/lesson/company-roles-explained"]) {
    await page.goto(p);
    await noHorizontalOverflow(page);
    // Fallback fonts differ by platform; DejaVu Sans is among the widest and is what CI renders with.
    await page.evaluate(() => document.documentElement.style.setProperty("--font-sans", '"DejaVu Sans", Verdana, sans-serif'));
    await noHorizontalOverflow(page);
  }
  await page.goto("/");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.locator("#mobile-nav").getByRole("link", { name: "Learn", exact: true }).click();
  await expect(page).toHaveURL(/\/learn$/);
  await page.goto("/");
  await page.getByRole("button", { name: /Semiconductor ecosystem/ }).click();
  await expect(page.getByRole("region", { name: /Semiconductor ecosystem details/ })).toBeVisible();
  await page.getByRole("button", { name: "Close layer details" }).click();
  await expect(page.getByRole("region", { name: /details/ })).toHaveCount(0);
});

test("keyboard-only: value chain, Escape closes, quiz order controls", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard");
  await page.goto("/");
  const l1 = page.getByRole("button", { name: /Physical foundations/ }).first();
  await l1.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("region", { name: /Physical foundations details/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("region", { name: /details/ })).toHaveCount(0);
  await page.goto("/learn/lesson/chip-fabrication");
  const up = page.getByRole("button", { name: /Move .* up/ }).nth(1);
  if (await up.count()) { await up.focus(); await page.keyboard.press("Enter"); }
});

test("guests cannot write editorial content; oversized parameters fail safely", async ({ request }) => {
  expect((await request.post("/api/v1/editorial/proposals", { data: { kind: "new_entity", summary: "x".repeat(20) } })).status()).toBe(403);
  expect((await request.get("/api/v1/graph/neighborhood?depth=9")).status()).toBe(400);
  expect((await request.post("/api/v1/labs/supply/run", { data: { weeks: 1e9 } })).status()).toBe(422);
  expect((await request.get("/api/v1/me/progress")).status()).toBe(501);
});

test("automated accessibility scan on key pages (serious/critical)", async ({ page, isMobile }) => {
  test.skip(isMobile, "desktop scan");
  const results: Record<string, string[]> = {};
  for (const p of ["/", "/atlas", "/domains/O05", "/entities/asml", "/learn/lesson/company-roles-explained", "/compare", "/lab/energy-calculator", "/sources", "/intelligence/I19"]) {
    await page.goto(p);
    await page.waitForLoadState("networkidle");
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).disableRules(["region"]).analyze();
    const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    if (bad.length) results[p] = bad.map((v) => `${v.id} (${v.nodes.length})`);
  }
  expect(results, JSON.stringify(results)).toEqual({});
});

test("I19 shows ingested records as unreviewed, with their retrieval date", async ({ page }) => {
  await page.goto("/intelligence/I19");
  const box = page.getByTestId("staged-openalex");
  await expect(box.getByText("Ingested, unreviewed")).toBeVisible();
  await expect(box.locator("time")).toHaveText(/^\d{4}-\d{2}-\d{2}$/);
  expect(await box.locator("tbody tr").count()).toBeGreaterThan(10);
  await noHorizontalOverflow(page);
});
