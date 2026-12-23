import os from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3200);
/** Second server with the optional features on. The first has none, which is how the app ships. */
export const CONFIGURED_URL = `http://localhost:${PORT + 1}`;
export const E2E_EDITOR_TOKEN = "e2e-only-editor-token"; // not a secret: exists only for the test server
export const E2E_AUTH_SECRET = "e2e-only-auth-secret-not-used-elsewhere";

/** For machines that already have a Chromium other than the one this Playwright version downloads. */
const launchOptions = process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {};

/** Set E2E_DATABASE_URL to a database prepared with `npm run db:setup` to run the second server on Postgres with accounts on. */
const database: Record<string, string> = process.env.E2E_DATABASE_URL ? {
  DATABASE_URL: process.env.E2E_DATABASE_URL, BETTER_AUTH_URL: CONFIGURED_URL, BETTER_AUTH_SECRET: E2E_AUTH_SECRET,
  GITHUB_CLIENT_ID: "e2e-client", GITHUB_CLIENT_SECRET: "e2e-client-secret",
} : {};

const server = (port: number, env: Record<string, string>) => ({
  command: `npx next start --port ${port}`, url: `http://localhost:${port}`, reuseExistingServer: !process.env.CI, timeout: 120_000, env,
});

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 45_000,
  fullyParallel: true,
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 900 }, launchOptions } },
    { name: "mobile", use: { ...devices["Pixel 7"], launchOptions } },
    { name: "firefox", use: { ...devices["Desktop Firefox"], viewport: { width: 1366, height: 900 } } },
    { name: "webkit", use: { ...devices["Desktop Safari"], viewport: { width: 1366, height: 900 } } },
  ],
  webServer: [
    server(PORT, {}),
    server(PORT + 1, { AEIA_EDITOR_TOKEN: E2E_EDITOR_TOKEN, AEIA_EDITORIAL_DIR: path.join(os.tmpdir(), "aeia-e2e-editorial"), ...database }),
  ],
});
