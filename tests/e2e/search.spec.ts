import { expect, test } from "@playwright/test";

test("search says it is lexical when semantic search is not configured", async ({ page, request }) => {
  await page.goto("/search?q=HBM");
  await expect(page.getByText("Search by meaning is not set up on this server.")).toBeVisible();
  const body = await (await request.get("/api/v1/search?q=HBM&mode=hybrid")).json();
  expect(body.mode).toBe("lexical");
  expect(body.results.every((r: { matched_by: string }) => r.matched_by === "words")).toBe(true);
  expect((await request.get("/api/v1/search?q=HBM&mode=magic")).status()).toBe(400);
});
