# Architecture

## Overview

```
taxonomy/*.yaml ─┐
data/seed/**     ├─► loadRawDataset() ─► validateDataset() ─► FixtureRepository ─► pages (RSC) + /api/v1
data/ingested/** ┘        (Zod)            (integrity rules)     (in-memory indexes)     └─► client components
```

- **Framework:** Next.js 16 App Router, React 19, TypeScript, Tailwind v4. Server components read through the repository; interactive visuals are client components loaded lazily (`next/dynamic`, dynamic `import()` for Cytoscape and MapLibre).
- **Data contract:** `src/lib/schema.ts` (Zod, `SCHEMA_VERSION 1.0.0`) defines every record type: layers, domains, subdomains, mappings, modules, entities, assertions, sources, metrics, lessons, paths, quizzes, glossary, timeline, regions, compare profiles and supply chain.
- **Repository interface:** `AtlasRepository` (`src/lib/data/repository.ts`) is the only way pages and routes read data. `FixtureRepository` builds in-memory indexes (by id, slug, alias, adjacency) from the validated dataset. The singleton rebuilds every 5 s in development and is built once in production. A Postgres/pgvector or Neo4j adapter can implement the same interface without UI changes.
- **Graph queries** are bounded: depth ≤ 3, ≤ 150 nodes, and typed predicates only. User input is never interpolated into queries.
- **Search** (`src/lib/search.ts`): an in-process lexical index. Matches score exact > prefix > token, with alias awareness (HBM → High Bandwidth Memory, GPS → GNSS receiver) and a type boost. Queries are capped at 200 chars and 12 terms.
- **Simulations** (`src/lib/sim/*`): pure, deterministic functions validated with Zod. They are shared by the UI and `POST /api/v1/labs/{id}/run`, so the page and the API compute identical numbers. The supply sim uses a seeded RNG (mulberry32).
- **Connectors** (`src/lib/connectors/*`): `Connector` interface (meta, fetchRaw, parse) and `fetchWithRetry` (timeout, backoff). OpenAlex is implemented with an editorially fixed query allowlist. Runs are executed manually via `npm run ingest`, and each run is appended to `data/ingested/runs.json`, including failures. Ingested records are staged as unreviewed; they are never merged into the catalog automatically.
- **Editorial workflow:** `POST /api/v1/editorial/proposals` is enabled only when `AEIA_EDITOR_TOKEN` is set. It compares the token with `timingSafeEqual`, appends to `data/editorial/proposals.jsonl` and audits every attempt in `audit.log.jsonl`. Proposals stay `pending_review`; nothing is published automatically.
- **Guest state:** progress, quiz attempts, flashcards, bookmarks, notes and depth mode live in localStorage (`aeia:v1:guest`) through `GuestStateProvider`. No server accounts.

## Routes

UI pages:

| Group | Pages |
|---|---|
| Home and atlas | `/`, `/atlas`, `/domains/[id]`, `/subdomains/[id]`, `/entities/[slug]` |
| Explorers | `/graph`, `/supply-chain`, `/map`, `/technology`, `/companies`, `/compare`, `/anatomy`, `/timeline` |
| Intelligence | `/intelligence`, `/intelligence/[id]` |
| Learning | `/learn`, `/learn/[path]`, `/learn/[path]/[lesson]` (standalone lessons: `/learn/lesson/[slug]`), `/learn/glossary`, `/learn/flashcards` |
| Labs | `/lab`, `/lab/[id]` |
| Sources and tools | `/sources`, `/sources/[id]`, `/workspace`, `/search` |

API: `/api/v1/` exposes taxonomy, domains/{id}, subdomains/{id}, entities, entities/{id}, graph/neighborhood, search, supply-chain, map/aggregates, compare, lessons, lessons/{id}, quiz/grade, labs/{id}/run, modules, glossary, timeline, sources/{id}, updates, export, editorial/proposals, me/progress (501) and openapi (OpenAPI 3.1).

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
| V4 map | `map/region-map.tsx` (MapLibre + SVG fallback) | table, offline SVG |
| V5 chip anatomy | `diagrams/hardware-diagrams.tsx` | labelled parts list |
| V6 infrastructure anatomy | `DatacenterAnatomy`, `CoolingCompare` | text descriptions |
| V7 algorithm explainers | `diagrams/algorithm-toys.tsx` | step text, values shown |
| V8 compare | `compare/compare-workspace.tsx` | native table |
| V9 timeline | `timeline/timeline-view.tsx` | list |

## Security headers

These are set in `next.config.ts`:
- A CSP with `default-src 'self'`. The only external origin allowed is `demotiles.maplibre.org` for map tiles. Workers may load from `'self'` and `blob:`.
- `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`.
- A `Permissions-Policy` that disables camera, microphone and geolocation.
- The `x-powered-by` header is disabled.

## Scaling path

1. Swap `FixtureRepository` for a Postgres adapter: entities and assertions as tables, pgvector for semantic search, a materialized adjacency table.
2. Add an auth provider and implement `/api/v1/me/progress` to merge guest state.
3. Schedule connector runs in a worker with per-source licences, and route results into the editorial queue.
