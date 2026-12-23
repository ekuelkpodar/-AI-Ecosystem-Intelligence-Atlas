import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const EXPLAINERS = [
  { id: "moe-router", slider: "Experts used per token (k)", key: "ArrowRight", stat: "Parameters used per token", before: "400", after: "500" },
  { id: "quantization", slider: "Bits per weight", key: "ArrowRight", stat: "Available levels", before: "15", after: "31" },
  { id: "kv-cache", slider: "Sequences served at once", key: "ArrowRight", stat: "All sequences", before: "17.2", after: "18.3" },
  { id: "lithography-resolution", slider: "Numerical aperture (NA)", key: "ArrowRight", stat: "Half-pitch (one line)", before: "16.4", after: "15.9" },
];

for (const x of EXPLAINERS) {
  test(`explainer ${x.id}: keyboard control, units, assumptions, table and accessibility`, async ({ page }) => {
    await page.goto(`/lab/${x.id}`);
    const main = page.locator("#main"); // while React streams a page in, a second hidden copy can exist outside main
    const stat = main.getByText(x.stat, { exact: true }).locator("..");
    await expect(stat).toContainText(x.before);
    await main.getByLabel(x.slider, { exact: false }).first().focus();
    await page.keyboard.press(x.key);
    await expect(stat).toContainText(x.after);
    await expect(main.getByText("Assumptions & limitations")).toBeVisible();
    const details = main.getByText(/^Data table/).first();
    if (await details.count()) await details.click();
    await expect(main.getByRole("table").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0].target}`)).toEqual([]);
  });
}

test("lessons print as a clean document with paper questions and source addresses", async ({ page }) => {
  await page.goto("/learn/lesson/semiconductor-equipment");
  await expect(page.getByRole("button", { name: "Print lesson" })).toBeVisible();
  await expect(page.getByText("Check your answers on the online version")).toBeHidden();
  await page.emulateMedia({ media: "print" });
  for (const gone of [page.getByRole("banner"), page.getByRole("navigation", { name: "Main" }), page.getByRole("button", { name: "Print lesson" }), page.getByRole("button", { name: "Check answer" }).first(), page.getByRole("button", { name: /complete/i })]) await expect(gone).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("Check your answers on the online version")).toBeVisible();
  await expect(page.getByText(/^https?:\/\//).first()).toBeVisible();
  // A4 width at 96 dpi less margins: nothing may be cut off at the right edge.
  await page.setViewportSize({ width: 672, height: 1000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
});
