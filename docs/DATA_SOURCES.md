# Data sources

## Current data mode: seeded editorial draft
All catalog content is **hand-curated seed data** in `data/seed/**`, written from general, publicly documented knowledge and cited to public reference sources. It is a teaching dataset, **not** a monitored feed.

| Set | Count | File(s) |
|---|---|---|
| Sources | 308 | `data/seed/sources/*.json` |
| Entities | 227 | `data/seed/catalog/*.json` |
| Assertions | 385 | `data/seed/assertions/*.json` |
| Timeline events | 42 | `data/seed/atlas/timeline.json` |
| Country summaries | 18 | `data/seed/atlas/regions.json` |
| Country statistics | 9 (147 values) | `data/seed/atlas/statistics.json` |
| Compare profiles | 21 | `data/seed/atlas/compare.json` |
| Supply stages / edges | 21 / 34 | `data/seed/atlas/supply-chain.json` |

Source types include organization pages (official), standards bodies (JEDEC, IEEE, 3GPP…), academic references (arXiv/DOI landing pages), government and statistical agencies, and encyclopedic references for background. Links are checked with `npm run check:sources`; the result is shown in the **Link check** column on `/sources`. A failed check flags a source for review; it does not delete the source.

### Evidence for relationships
345 of the 385 relationships are `single_source` and 40 are `unverified`. In December 2026, 192 moved from `unverified` to `single_source`: an AI assistant found a public page, a second script downloaded it again to confirm that the exact passage is there, and the assistant judged the passage against the whole claim. Sources that covered only part of a claim, or only one product, were dropped. `evidence_pointer` says where on the page to look, and `confidence_basis` says what the passage leaves out. No person has checked them, so none is `verified`.

### Country statistics

| Statistics (2024) | Source | Licence |
|---|---|---|
| Copper mined and refined, primary gallium, rare earths mined, silicon metal | USGS Mineral Commodity Summaries 2026 data release, doi:10.5066/P1WKQ63T | CC0 1.0 |
| Electricity generated, consumed, from renewables, from nuclear | EIA international energy data, bulk file | Public domain |

- `npm run update:statistics` rebuilds the file from both sources. It stops if a unit, table or code is not what it expects.
- Zero, *withheld* and *not available* are kept apart. Values the source calls estimates are labelled.
- USGS rows for countries outside the atlas appear in the table but not on the map. Tables are alphabetical, not ranked.
- 2024 is used because the 2025 figures are still first estimates in the USGS release.

### What is intentionally *not* included
- No facility coordinates, fab or datacenter locations, capacity figures of companies or sites, supplier contracts, shipment schedules or "chokepoint" rankings.
- No market share, revenue or valuation data. Financial context, if added later, must never be investment advice.
- No copyrighted passages: descriptions are original paraphrases.

## Connectors

Each connector has a fixed list of queries. Results are staged in `data/ingested/staged/`, shown on module pages as *ingested, unreviewed*, and never enter the catalog by themselves. Every run is logged in `data/ingested/runs.json`.

| Connector | Status | Licence |
|---|---|---|
| `openalex` | **Working.** 40 records on 2026-12-23, after an earlier run failed with HTTP 429 | CC0 1.0 |
| `arxiv` | **Working.** 32 records on 2026-12-23 | Metadata CC0 1.0. Papers are not copied |
| `huggingface-hub` | **Working.** 32 records on 2026-12-23 | No open licence for listings: only facts such as id, task and licence tag are kept |
| `sec-edgar` | **Never run.** Needs `AEIA_SEC_USER_AGENT` with a contact address | Public filings |

Other sources named on module pages are candidates, not integrations.

**Fixtures** in `data/fixtures/` are raw responses saved from real runs with `--save-fixture`. They are never written by hand.

## Adding data
1. Add the source first (`data/seed/sources`), then entities, then assertions referencing both.
2. Choose an honest `evidence_status`. Use `unverified` when you have no source.
3. Run `npm run validate`.
4. Add an entry to `data/seed/updates/changelog.json` describing the release.
