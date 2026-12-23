# Data sources

## Current data mode: seeded editorial draft
All catalog content is **hand-curated seed data** in `data/seed/**`, written from general, publicly documented knowledge and cited to public reference sources. It is a teaching dataset, **not** a monitored feed.

| Set | Count | File(s) |
|---|---|---|
| Sources | 155 | `data/seed/sources/{catalog,atlas,learning}-sources.json` |
| Entities | 227 | `data/seed/catalog/*.json` |
| Assertions | 385 | `data/seed/assertions/*.json` |
| Timeline events | 42 | `data/seed/atlas/timeline.json` |
| Country summaries | 18 | `data/seed/atlas/regions.json` |
| Compare profiles | 21 | `data/seed/atlas/compare.json` |
| Supply stages / edges | 21 / 34 | `data/seed/atlas/supply-chain.json` |

Source types include organization pages (official), standards bodies (JEDEC, IEEE, 3GPP…), academic references (arXiv/DOI landing pages), government and statistical agencies, and encyclopedic references for background. Links are checked with `npm run check:sources`; the result is shown in the **Link check** column on `/sources`. A failed check flags a source for review; it does not delete the source.

### What is intentionally *not* included
- No facility coordinates, fab or datacenter locations, capacity figures, supplier contracts, shipment schedules or "chokepoint" rankings.
- No market share, revenue or valuation data. Financial context, if added later, must never be investment advice.
- No copyrighted passages: descriptions are original paraphrases.

## Connectors

| Connector | Status | Licence | Notes |
|---|---|---|---|
| OpenAlex works (`src/lib/connectors/openalex.ts`) | **Implemented, not yet successfully run.** The live run on 2026-12-23 returned HTTP 429 (logged in `data/ingested/runs.json`). | Metadata CC0 | Fixed query allowlist mapped to taxonomy IDs. An optional `OPENALEX_API_KEY` can be set. Records are staged as *ingested, unreviewed*. |

Other candidate sources from the spec (USGS, EIA, IEA, Census trade, SEC EDGAR, arXiv, Hugging Face Hub, Papers with Code, standards bodies…) are listed per module as candidates only. **None is claimed as integrated.** An integration counts only after a real handshake plus an end-to-end test.

**Fixtures:** `data/fixtures/` may only contain raw payloads captured from a real run (`--save-fixture`). None exists yet.

## Adding data
1. Add the source first (`data/seed/sources`), then entities, then assertions referencing both.
2. Choose an honest `evidence_status`. Use `unverified` when you have no source.
3. Run `npm run validate`.
4. Add an entry to `data/seed/updates/changelog.json` describing the release.
