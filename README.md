# AI Ecosystem Intelligence Atlas (AEIA) — by Applied Insight

A learning-first, evidence-labelled atlas of the AI value chain: from minerals and fabs to models, agents, robots and governance. 8 macro-layers, 40 domains, 50 subdomains and 20 intelligence modules, with lessons, quizzes, interactive diagrams, simulations and a typed JSON API.

> **Data mode: seeded editorial draft.** All content is curated, version-controlled seed data. Nothing in the app is live monitoring, and nothing is investment advice. Every relationship carries an evidence status (verified / corroborated / single source / disputed / unverified / synthetic) and an assertion class (conceptual / observed / inferred / scenario).

## Five-minute quickstart

Requires Node 22+.

```bash
npm install            # also copies the MapLibre worker into public/vendor
npm run validate       # data integrity: IDs, crosswalks, sources, quizzes
npm run dev            # http://localhost:3000
```

Production-style run and the full check suite:

```bash
npm run ci             # validate + typecheck + lint + unit tests + build
npm run start          # serves the build on :3000
npx playwright install chromium firefox webkit   # once
npm run test:e2e       # builds must exist; starts two servers, on :3200 and :3201
```

Or with Docker: `docker compose up --build`. See `docs/DEPLOYMENT.md`.

Where to start in the UI:

| Goal | Go to |
|---|---|
| Learn from zero | `/learn/journey-a-sand-to-intelligence` |
| See the whole chain | `/` (value chain) and `/atlas` |
| Follow chips to models | `/supply-chain`, `/graph` |
| Understand hardware | `/anatomy`, `/compare` |
| Play with mechanisms | `/lab` (energy, attention, mixture-of-experts, quantization, KV cache, lithography, fictional supply sim …) |
| Review proposed changes | `/editorial` (needs `AEIA_EDITOR_TOKEN`) |
| Check evidence | `/sources` (methodology, evidence levels, update log) |
| Use the API | `/api/v1/openapi` |

## Environment variables

All optional: with none set, the app runs offline from the seed files. `.env.example` explains each one. Only `NEXT_PUBLIC_*` values reach the browser.

| Variable | What it turns on |
|---|---|
| `AEIA_EDITOR_TOKEN` | The review screen at `/editorial` and the editorial API (16+ characters) |
| `DATABASE_URL` | Postgres with pgvector, instead of seed files. Run `npm run db:setup` first |
| `AEIA_EMBEDDINGS_URL`, `AEIA_EMBEDDINGS_MODEL`, `AEIA_EMBEDDINGS_API_KEY` | Semantic search (also needs `DATABASE_URL`). Run `npm run db:embed` |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | GitHub sign-in and progress sync (all four, and `DATABASE_URL`) |
| `AEIA_TRUSTED_PROXY_HOPS` | How many reverse proxies are in front of the app, for rate limits (default 1) |
| `OPENALEX_API_KEY` | A larger daily budget for the OpenAlex connector |
| `AEIA_SEC_USER_AGENT` | The SEC EDGAR connector. The SEC requires your organisation and a contact address |
| `NEXT_PUBLIC_AEIA_BASEMAP` | `0` removes the external map tiles. Set it before building |
| `AEIA_DATA_ROOT`, `AEIA_EDITORIAL_DIR` | Move the data folder, or the local proposal store |

## Scripts

| Script | What it does |
|---|---|
| `npm run validate` | Schema + referential integrity checks over all seed data (`--only=taxonomy` etc.) |
| `npm run test` / `test:e2e` | Vitest unit tests / Playwright journeys and axe scans (Chromium desktop and Pixel 7, Firefox, WebKit) |
| `npm run test:db` | Contract tests against Postgres. Needs `TEST_DATABASE_URL`, a throwaway database that is wiped |
| `npm run db:setup` / `db:embed` | Migrate and import the seed files / build the semantic search index |
| `npm run export:data` | Writes JSON, JSON-LD (PROV-O/SKOS) and CSV exports to `./exports` |
| `npm run ingest -- <openalex\|arxiv\|huggingface-hub\|sec-edgar>` | Runs a connector. `--save-fixture` keeps the raw response and `--fixture` replays it. Every run, including failures, is logged in `data/ingested/runs.json` |
| `npm run update:statistics` | Rebuilds the map's country statistics from USGS and EIA files |
| `npm run check:sources` | Checks that source links still open → `data/ingested/source-checks.json`. Also runs weekly in GitHub Actions |

## Repository layout

```
taxonomy/            canonical ontology (layers, domains, subdomains, mappings, modules) — YAML
data/seed/           catalog, assertions, sources, learning, atlas, updates — JSON
src/lib/             schema (Zod), loader, validator, repository, search, labs, connectors, export
src/app/             Next.js App Router pages and /api/v1 route handlers
src/components/      UI, visualizations (V1–V9), diagrams, labs
db/migrations/       Postgres schema (optional)
tests/               unit, contract, db (Postgres) and e2e
docs/                architecture, ontology, data sources, learning design, security, deployment, roadmap, test report
```

## Limitations (read these)

- **Seeded, not live.** The catalog is version-controlled editorial content. Nothing has been reviewed by a subject-matter expert.
- **Most evidence is one source deep.** 345 of 385 relationships cite one source and 40 are still `unverified`. None is `verified`, which is reserved for a named human reviewer.
- **Ingested records are unreviewed.** OpenAlex, arXiv and Hugging Face results are shown separately and never enter the catalog by themselves. The SEC EDGAR connector has not been run.
- **Country statistics cover minerals and electricity only,** for 2024. There are no market, capacity or trade figures, facility locations or chokepoint scores, by design (see `docs/SECURITY_AND_PRIVACY.md`).
- **Accounts are untested against the real GitHub.** The sign-in flow is tested with GitHub's side simulated.
- **Search is lexical** unless you configure an embeddings server. The page says which one you are getting.
- **Simulations are teaching models.** The supply-disruption lab uses a fictional four-stage network and is labelled synthetic.
- **External basemap.** `/map` loads tiles from demotiles.maplibre.org and falls back to an offline locator and a table.

See `docs/IMPLEMENTATION_ROADMAP.md` for the backlog and `docs/TEST_REPORT.md` for measured results.
