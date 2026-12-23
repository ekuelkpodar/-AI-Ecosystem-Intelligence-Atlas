import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { CONFIGURED_URL, E2E_EDITOR_TOKEN } from "../../playwright.config";

test("editorial review is off by default", async ({ page }) => {
  await page.goto("/editorial");
  await expect(page.getByText("Editorial review is turned off on this server")).toBeVisible();
  await expect(page.getByLabel("Editor token")).toHaveCount(0);
});

test.describe("with an editor token configured @configured", () => {
  test.use({ baseURL: CONFIGURED_URL });

  test("an editor signs in, compares, approves and gets a patch; the token stays out of the browser", async ({ page, request, context }, info) => {
    const marker = `Synthetic e2e text ${info.project.name} ${Date.now()}`;
    const created = await request.post("/api/v1/editorial/proposals", {
      headers: { authorization: `Bearer ${E2E_EDITOR_TOKEN}` },
      data: { kind: "edit_entity", target_id: "org:asml", summary: `${marker} <script>alert(1)</script>`, patch: { why_it_matters: marker } },
    });
    const { proposal } = await created.json();

    await page.goto(`/editorial/${proposal.id}`); // signed out: sent to sign-in
    await expect(page).toHaveURL(/\/editorial$/);
    await page.getByLabel("Your name").fill("E2E Reviewer");
    await page.getByLabel("Editor token").fill("wrong-token");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "not valid" })).toBeVisible();
    await page.getByLabel("Your name").fill("E2E Reviewer");
    await page.getByLabel("Editor token").fill(E2E_EDITOR_TOKEN);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Signed in as E2E Reviewer")).toBeVisible();

    const cookie = (await context.cookies()).find((c) => c.name === "aeia_editor")!;
    expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Strict" });
    expect(await page.evaluate(() => JSON.stringify([document.cookie, { ...localStorage }, { ...sessionStorage }]))).not.toContain("aeia_editor");
    expect(await page.content()).not.toContain(E2E_EDITOR_TOKEN);

    await page.goto(`/editorial/${proposal.id}`);
    await expect(page.getByRole("row", { name: /why_it_matters/ })).toContainText(marker);
    await expect(page.getByRole("row", { name: /review_status/ })).toContainText("editorial_draft");
    const approve = page.getByRole("button", { name: "Approve and create patch" });
    await expect(approve).toBeDisabled(); // a reason is required
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
    await page.getByLabel("Reason").fill("Synthetic approval in an automated test");
    await approve.click();
    await expect(page.getByText(/approved by E2E Reviewer/i)).toBeVisible();
    await expect(page.getByText("Not published yet.")).toBeVisible();
    const patch = await (await page.request.get(`/api/v1/editorial/proposals/${proposal.id}/patch`)).text();
    expect(patch).toContain(`+    "why_it_matters": "${marker}"`);
    expect((await (await request.get("/api/v1/entities/org:asml")).json()).entity?.why_it_matters).not.toBe(marker);

    await page.goto("/editorial");
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByLabel("Editor token")).toBeVisible();
  });
});
