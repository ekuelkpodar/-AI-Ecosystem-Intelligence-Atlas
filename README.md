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
npx playwright install chromium   # once
npm run test:e2e       # builds must exist; starts `next start` on :3200
```

Where to start in the UI:

| Goal | Go to |
|---|---|
| Learn from zero | `/learn/journey-a-sand-to-intelligence` |
| See the whole chain | `/` (value chain) and `/atlas` |
| Follow chips to models | `/supply-chain`, `/graph` |
| Understand hardware | `/anatomy`, `/compare` |
| Play with mechanisms | `/lab` (energy, roofline, attention, gradient descent, fictional supply sim …) |
| Check evidence | `/sources` (methodology, evidence levels, update log) |
| Use the API | `/api/v1/openapi` |

## Environment variables

All optional. See `.env.example`. None are exposed to the browser except those prefixed `NEXT_PUBLIC_`.

| Variable | Purpose | Default |
|---|---|---|
| `AEIA_EDITOR_TOKEN` | Bearer token (≥16 chars) enabling `POST /api/v1/editorial/proposals`. Unset → editorial writes disabled (403). | unset |
| `NEXT_PUBLIC_AEIA_BASEMAP` | `0` disables the external MapLibre demo basemap and uses the offline SVG locator only. | `1` |
| `OPENALEX_API_KEY` | Optional key for the OpenAlex ingestion connector. | unset |
| `AEIA_DATA_ROOT` | Override the directory that contains `taxonomy/` and `data/`. | cwd |

## Scripts

| Script | What it does |
|---|---|
| `npm run validate` | Schema + referential integrity checks over all seed data (`--only=taxonomy` etc.) |
| `npm run test` / `test:e2e` | Vitest unit tests / Playwright journeys + axe scans (desktop and Pixel 7) |
| `npm run export:data` | Writes JSON, JSON-LD (PROV-O/SKOS) and CSV exports to `./exports` |
| `npm run ingest -- openalex [--fixture] [--save-fixture]` | Runs the OpenAlex connector over an allowlisted query set; every run (including failures) is logged to `data/ingested/runs.json` |
| `npm run check:sources` | HEAD/GET link check of source URLs → `data/ingested/source-checks.json` |

## Repository layout

```
taxonomy/            canonical ontology (layers, domains, subdomains, mappings, modules) — YAML
data/seed/           catalog, assertions, sources, learning, atlas, updates — JSON
src/lib/             schema (Zod), loader, validator, repository, search, labs, connectors, export
src/app/             Next.js App Router pages and /api/v1 route handlers
src/components/      UI, visualizations (V1–V9), diagrams, labs
tests/unit, tests/e2e
docs/                architecture, ontology, data sources, learning design, security, roadmap, test report
```

## Limitations (read these)

- **Seeded, not live.** Counts and relationships reflect editorial seed data dated in `data/seed/updates/changelog.json`. Most content is `editorial_draft` and many assertions are `single_source` or `unverified`; badges say so.
- **No quantitative market, capacity or trade data** is loaded. Map overlays are country-level role summaries only; there are no facility locations, capacity rankings or chokepoint scores by design (see `docs/SECURITY_AND_PRIVACY.md`).
- **Live ingestion is not yet demonstrated.** The OpenAlex connector is implemented but the only live run so far was rate-limited (HTTP 429, logged). No fixture is shipped because none has been captured from a real response; fixture mode will report this.
- **No accounts.** Progress, bookmarks and notes are stored in this browser (localStorage). `/api/v1/me/progress` returns 501.
- **Search is lexical** (exact/prefix/token/alias), not semantic.
- **Simulations are teaching models.** The supply-disruption lab uses a fictional four-stage network and is labelled synthetic.
- **External basemap.** `/map` loads tiles from demotiles.maplibre.org; when unavailable it falls back to an offline SVG locator and a table.

See `docs/IMPLEMENTATION_ROADMAP.md` for the backlog and `docs/TEST_REPORT.md` for measured results.
