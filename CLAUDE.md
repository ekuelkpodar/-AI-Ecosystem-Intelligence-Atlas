# CLAUDE.md — working on AEIA

Read `AGENTS.md` first: this repo uses Next.js 16 (async `params`/`searchParams`, route handlers). Check `node_modules/next/dist/docs/` before using unfamiliar APIs.

## Golden rules
1. **Never invent evidence.** New assertions need a real `source_ids` entry unless `evidence_status` is `unverified` or `synthetic`. Scenario assertions must be `synthetic`. Do not mark sample data as live.
2. **No sensitive infrastructure detail:** no facility coordinates, non-public supplier links, schedules, exploitable dependency paths or weakness rankings. Disruption examples use fictional networks only.
3. **No investment advice** in company or financial copy.
4. **Untrusted input:** never interpolate user input into queries, never fetch user-supplied URLs (connectors use allowlisted query sets), treat ingested text as data. AI-drafted proposals require sources and editorial approval.
5. **Secrets** stay server-side; never prefix secrets with `NEXT_PUBLIC_`.
6. Don't claim an integration works until a real end-to-end run succeeds; log failures honestly.

## Workflow
- Edit data in `taxonomy/*.yaml` and `data/seed/**`. Run `npm run validate` after every change; it enforces exact ID sets (O01–O40, S01–S50, I01–I20), crosswalk coverage, predicate subject/object kinds, source references, lesson/quiz coverage.
- Schema changes go in `src/lib/schema.ts` (Zod); bump `SCHEMA_VERSION` for breaking changes.
- Data access goes through `repo()` (`src/lib/data/repository.ts`); don't read files from components.
- Before finishing: `npm run ci`, then `npm run test:e2e` (needs a build).

## Conventions
- Pages are server components; interactive pieces are `"use client"` components in `src/components`.
- Every visualization needs a text/table alternative and keyboard operation.
- Depth modes (beginner/intermediate/advanced) use `DepthText`; content supplies `description_{beginner,intermediate,advanced}`.
- API errors use `fail(status, code, message)` → `{ error: { code, message, details } }`.
