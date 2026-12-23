import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { Pool } from "pg";
import { CONFIGURED_URL, E2E_AUTH_SECRET } from "../../playwright.config";
import { createSession } from "../setup/session";

test("accounts are off by default: no sign-in is offered and nothing is sent", async ({ page, request }) => {
  const calls: string[] = [];
  page.on("request", (r) => { if (/\/api\/(auth|v1\/me)/.test(r.url())) calls.push(r.url()); });
  await page.goto("/workspace");
  await expect(page.getByText("Accounts are not enabled on this server")).toBeVisible();
  await expect(page.getByRole("button", { name: /GitHub/ })).toHaveCount(0);
  expect(calls).toEqual([]);
  expect((await request.get("/api/v1/me/progress")).status()).toBe(501);
});

test.describe("with accounts configured @configured", () => {
  test.skip(!process.env.E2E_DATABASE_URL, "needs E2E_DATABASE_URL (see docs/DEPLOYMENT.md)");
  test.use({ baseURL: CONFIGURED_URL });
  let db: Pool;
  test.beforeAll(() => { db = new Pool({ connectionString: process.env.E2E_DATABASE_URL }); });
  test.afterAll(async () => { await db?.end(); });

  const signIn = async (context: BrowserContext, s: Awaited<ReturnType<typeof createSession>>) => context.addCookies([{ ...s.cookie, url: CONFIGURED_URL, httpOnly: true, sameSite: "Lax" }]);
  const addNote = async (page: Page, path: string, text: string) => {
    await page.getByLabel("Page path for note").fill(path);
    await page.getByLabel("Note text").fill(text);
    await page.getByRole("button", { name: "Save note" }).click();
  };

  test("a guest is offered sign-in but nothing is uploaded", async ({ page }) => {
    const writes: string[] = [];
    page.on("request", (r) => { if (r.method() !== "GET") writes.push(r.url()); });
    await page.goto("/workspace");
    await expect(page.getByRole("button", { name: "Sign in with GitHub" })).toBeVisible();
    await addNote(page, "/atlas", "guest note");
    await page.waitForTimeout(1500); // longer than the save delay
    expect(writes).toEqual([]);
  });

  test("merge, sync between two browsers, sign out and delete", async ({ page, context, browser }) => {
    const s = await createSession(db, E2E_AUTH_SECRET, "e2e-user");
    const panel = page.getByRole("region", { name: "Account" });
    await page.goto("/workspace");
    await addNote(page, "/atlas", "from laptop");
    await signIn(context, s);
    await page.reload();
    await expect(panel.getByText("Signed in as e2e-user")).toBeVisible();
    await expect(panel.getByText(/This browser:.*1 notes/)).toBeVisible();
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
    await panel.getByRole("button", { name: "Merge this browser into my account" }).click();
    await expect(panel.getByRole("status")).toContainText("now hold the same data");

    const phone = await browser.newContext({ baseURL: CONFIGURED_URL });
    await signIn(phone, s);
    const p2 = await phone.newPage();
    await p2.goto("/workspace");
    await addNote(p2, "/map", "from phone");
    await p2.getByRole("button", { name: "Merge this browser into my account" }).click();
    await expect(p2.getByText("from laptop")).toBeVisible();

    // The laptop is now one revision behind. Its next edit must not wipe the phone's note.
    await addNote(page, "/graph", "laptop again");
    await expect(panel.getByRole("status")).toContainText("Saved to your account");
    await expect(page.getByText("from phone")).toBeVisible();
    await p2.reload();
    await expect(p2.getByText("laptop again")).toBeVisible();
    // Deleting a note carries over; it is not resurrected.
    await p2.getByRole("listitem").filter({ hasText: "from phone" }).getByRole("button", { name: "Delete" }).click();
    await expect(p2.getByRole("region", { name: "Account" }).getByRole("status")).toContainText("Saved to your account");
    await page.reload();
    await expect(page.getByText("laptop again")).toBeVisible();
    await expect(page.getByText("from phone")).toHaveCount(0);
    await phone.close();

    await panel.getByRole("button", { name: "Sign out and clear this browser" }).click();
    await expect(panel.getByRole("status")).toContainText("Your account keeps its copy");
    await expect(page.getByText("laptop again")).toHaveCount(0);

    const s2 = await db.query('SELECT 1 FROM user_progress WHERE user_id = $1', [s.id]);
    expect(s2.rowCount).toBe(1);
  });

  test("deleting the account removes server data and keeps this browser's copy", async ({ page, context }) => {
    const s = await createSession(db, E2E_AUTH_SECRET, "e2e-delete");
    await signIn(context, s);
    await page.goto("/workspace");
    await addNote(page, "/atlas", "keep me here");
    await page.getByRole("button", { name: "Merge this browser into my account" }).click();
    await expect(page.getByText("now hold the same data")).toBeVisible();
    await page.getByRole("button", { name: "Delete my account…" }).click();
    await page.getByRole("button", { name: "Yes, delete my account" }).click();
    await expect(page.getByText("were deleted")).toBeVisible();
    await expect(page.getByText("keep me here")).toBeVisible();
    expect((await db.query('SELECT 1 FROM auth_users WHERE "id" = $1', [s.id])).rowCount).toBe(0);
  });
});
