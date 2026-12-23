import path from "node:path";
import { defineConfig } from "vitest/config";

// Tests that need a real Postgres with pgvector. Point TEST_DATABASE_URL at a throwaway database: it is wiped.
export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: { include: ["tests/db/**/*.test.ts"], environment: "node", fileParallelism: false, setupFiles: ["tests/setup/db.ts"] },
});
