import "./env";

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error("Set TEST_DATABASE_URL to a throwaway Postgres database with pgvector. These tests wipe it.");
if (!/test/i.test(new URL(url).pathname)) throw new Error("Refusing to run: the TEST_DATABASE_URL database name must contain “test”, because these tests wipe it.");
