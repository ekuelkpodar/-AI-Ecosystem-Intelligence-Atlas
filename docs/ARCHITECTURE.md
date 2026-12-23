# Architecture

## Overview

```
taxonomy/*.yaml ─┬─► loadRawDataset() ─► validateDataset() ─┬───────────────► snapshot ─► await repo() ─► pages (RSC) + /api/v1
data/seed/**     ┘        (Zod)            (integrity rules)  │  (default)      (in-memory indexes)       └─► client components
                                                              └─► Postgres ─► loadDatasetFromPostgres() ─► snapshot  (only with DATABASE_URL)
```

- **Framework:** Next.js 16 App Router, React 19, TypeScript, Tailwind v4. Server components read through the repository; interactive visuals are client components loaded lazily (`next/dynamic`, dynamic `import()` for Cytoscape and MapLibre).
- **Data contract:** `src/lib/schema.ts` (Zod, `SCHEMA_VERSION 1.1.0`) defines every record type: layers, domains, subdomains, mappings, modules, entities, assertions, sources, metrics, lessons, paths, quizzes, glossary, timeline, regions, country statistics, compare profiles and supply chain.
- **Repository interface:** `AtlasRepository` (`src/lib/data/repository.ts`) is the only way pages and routes read data. `await repo()` returns an immutable snapshot with in-memory indexes (by id, slug, alias, adjacency). See [Data access and Postgres](#data-access-and-postgres).
- **Graph queries** are bounded: depth ≤ 3, ≤ 150 nodes, and typed predicates only. User input is never interpolated into queries.
- **Search** (`src/lib/search.ts`): an in-process lexical index. Matches score exact > prefix > token, with alias awareness (HBM → High Bandwidth Memory, GPS → GNSS receiver) and a type boost. Queries are capped at 200 chars and 12 terms. `src/lib/search-service.ts` adds optional semantic search on top; see below.
- **Simulations** (`src/lib/sim/*`): pure, deterministic functions validated with Zod. They are shared by the UI and `POST /api/v1/labs/{id}/run`, so the page and the API compute identical numbers. The supply sim uses a seeded RNG (mulberry32).
- **Connectors** (`src/lib/connectors/*`): `Connector` interface (meta, fetchRaw, parse) and `fetchWithRetry` (timeout, backoff). OpenAlex, arXiv, Hugging Face Hub and SEC EDGAR each have an editorially fixed query allowlist. Runs are executed manually via `npm run ingest -- <connector>`, and each run is appended to `data/ingested/runs.json`, including failures. Ingested records are staged as unreviewed; they are never merged into the catalog automatically.
- **Editorial workflow:** enabled only when `AEIA_EDITOR_TOKEN` is set. API clients submit proposals with the token; reviewers sign in at `/editorial`, compare each change with the current record, and approve or reject it with a reason. Approval applies the change to an in-memory copy of the seed files, validates the whole dataset, and stores a git patch that a person applies and merges. The app never edits seed files. `EditorialStore` (`src/lib/editorial/store.ts`) keeps proposals, decisions and the audit log in `data/editorial/*.jsonl`, or in Postgres when `DATABASE_URL` is set.
- **Country statistics:** `scripts/update-statistics.ts` downloads two public-domain files from fixed URLs and writes `data/seed/atlas/statistics.json`; the parsers are in `src/lib/statistics.ts`. The app itself never contacts either source.
- **Guest state:** progress, quiz attempts, flashcards, bookmarks, notes and depth mode live in localStorage (`aeia:v1:guest`) through `GuestStateProvider`.
- **Accounts (optional):** Better Auth 1.7 with GitHub, on Postgres. Chosen over Auth.js because it has a stable release that supports Next.js 16, while Auth.js v5 is still in beta. `src/lib/accounts/` holds the configuration and per-user queries; `src/components/account-sync.ts` keeps a linked browser in step using a revision number.

## Data access and Postgres

**The problem.** `AtlasRepository` was synchronous and used in about 60 places. A database is asynchronous.

**The decision.** Obtaining a repository is asynchronous (`const r = await repo()`); reading from it is not. `repo()` returns a snapshot of the whole dataset, loaded from the seed files or from Postgres, and both feed the same indexes.

**Why not make every method asynchronous and run a query each time?**
- The catalog is small (under 1,000 records) and changes only when an editor merges and imports it. Pages make dozens of small lookups per render, each of which would become a round trip.
- A snapshot is consistent: one page never mixes two versions of the data.
- One set of indexes, graph and search code serves both sources, so they cannot drift apart. The same contract tests (`tests/contract/`) run against both.

**The cost.** Each server holds the catalog in memory. This stops being the right design at roughly tens of thousands of records; graph and entity queries should then move into SQL behind the same interface.

**Refresh.** With Postgres, a server compares the stored content hash at most every 15 s and reloads when it changes. Prerendered pages are rebuilt at most every 5 minutes. If the database becomes unreachable, the last snapshot keeps serving. If it is unreachable at startup, requests fail: the app does not silently fall back to seed files.

**Import.** `npm run db:setup` applies `db/migrations/*.sql` once each and imports the seed files in one transaction. Seed files stay the source of truth; repeating an import changes nothing. All statements use bound parameters.

**Semantic search.** `EmbeddingProvider` (`src/lib/embeddings/provider.ts`) turns text into vectors. The one implementation calls any server with an OpenAI-style `/embeddings` endpoint. `npm run db:embed` stores vectors in pgvector, and queries combine lexical and vector rankings by reciprocal rank fusion, keeping exact name matches first. Without a provider, a database or an index, or if the provider fails, search is lexical, and the page and the API's `mode` and `note` fields say so. The `⌘K` palette always uses lexical search, so typing never waits for a model.

## Routes

UI pages:

| Group | Pages |
|---|---|
| Home and atlas | `/`, `/atlas`, `/domains/[id]`, `/subdomains/[id]`, `/entities/[slug]` |
| Explorers | `/graph`, `/supply-chain`, `/map`, `/technology`, `/companies`, `/compare`, `/anatomy`, `/timeline` |
| Intelligence | `/intelligence`, `/intelligence/[id]` |
| Learning | `/learn`, `/learn/[path]`, `/learn/[path]/[lesson]` (standalone lessons: `/learn/lesson/[slug]`), `/learn/glossary`, `/learn/flashcards` |
| Labs | `/lab`, `/lab/[id]` |
| Sources and tools | `/sources`, `/sources/[id]`, `/workspace`, `/search`, `/editorial`, `/editorial/[id]` |

API: `/api/v1/` exposes taxonomy, domains/{id}, subdomains/{id}, entities, entities/{id}, graph/neighborhood, search, supply-chain, map/aggregates, compare, lessons, lessons/{id}, quiz/grade, labs/{id}/run, modules, glossary, timeline, sources/{id}, updates, export, editorial/session, editorial/proposals (plus {id}/decision and {id}/patch), me, me/progress and me/export (501 unless accounts are configured) and openapi (OpenAPI 3.1; a test checks it against the route files).

**Conventions** (`src/lib/api.ts`):
- Errors use `{ error: { code, message, details } }`.
- Responses carry the headers `X-AEIA-Data-Version` and `X-AEIA-Data-Mode: seed`.
- Cursor pagination uses a base64url offset (limit ≤ 200).
- JSON bodies are capped at 16 KB.
- A per-IP in-memory rate limit applies to search, graph, labs, quiz grading and editorial routes.

**Lesson quizzes are served without answers.** The client posts its answers to `/api/v1/quiz/grade`, which grades them server-side.

## Visualizations (V1–V9)

| ID | Component | Accessible alternative |
|---|---|---|
| V1 value chain | `atlas/value-chain.tsx` | buttons and text panel; Escape closes |
| V2 supply chain | `supply/supply-explorer.tsx` | text view, guided walkthrough |
| V3 knowledge graph | `graph/graph-explorer.tsx` (Cytoscape) | table view, relation lists |
| V4 map | `map/region-map.tsx` (MapLibre + SVG fallback) | tables of roles and statistics, offline SVG |
| V5 chip anatomy | `diagrams/hardware-diagrams.tsx` | labelled parts list |
| V6 infrastructure anatomy | `DatacenterAnatomy`, `CoolingCompare` | text descriptions |
| V7 algorithm explainers | `diagrams/algorithm-toys.tsx`, `diagrams/explainers.tsx` (mixture-of-experts, quantization, KV cache, lithography) | step text, values and tables, stated assumptions |
| V8 compare | `compare/compare-workspace.tsx` | native table |
| V9 timeline | `timeline/timeline-view.tsx` | list |

## Security headers

These are set in `next.config.ts`:
- A CSP with `default-src 'self'`. The only external origin allowed is `demotiles.maplibre.org` for map tiles. Workers may load from `'self'` and `blob:`.
- `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`.
- A `Permissions-Policy` that disables camera, microphone and geolocation.
- The `x-powered-by` header is disabled.

## Scaling path

1. Move graph and entity queries into SQL if the catalog outgrows an in-memory snapshot.
2. Schedule connector runs in a worker with per-source licences, and route results into the editorial queue.
