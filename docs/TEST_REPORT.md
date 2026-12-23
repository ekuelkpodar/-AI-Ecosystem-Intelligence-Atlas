# Test report

All results below were measured on 2026-12-23 on macOS (Apple Silicon) with Node 22.22.3, Next.js 16.5.3 and Chromium headless shell 161 (Playwright 1.66.1).

| Check | Command | Result |
|---|---|---|
| Data integrity | `npm run validate` | ✓ all integrity checks passed, 0 warnings |
| Types | `npm run typecheck` | ✓ 0 errors |
| Lint | `npm run lint` | ✓ 0 problems |
| Unit tests | `npm run test` | ✓ 4 files, **48/48 passed** |
| Production build | `npm run build` | ✓ 555 static pages generated, 0 build warnings |
| End-to-end + accessibility | `npm run test:e2e` | ✓ **32 passed, 4 skipped** in two consecutive full runs |
| Aggregate | `npm run ci` | ✓ exit 0 |

The 4 skips are viewport-specific tests that don't apply to the other project: the mobile-only overflow and drawer test is skipped on desktop, and the keyboard-shortcut, keyboard-only and axe-scan tests are skipped on mobile.

## Verified dataset counts (from the validator)
| layers | domains | subdomains | modules | entities | assertions | sources | lessons | paths | quiz items | glossary | timeline | regions | compare | supply stages |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 8 | 40 | 50 | 20 | 227 | 385 | 155 | 47 | 17 | 103 | 142 | 42 | 18 | 21 | 21 |

## Unit tests (`tests/unit`)

**`taxonomy.test.ts`**
- Full integrity validation passes.
- Exact ID sets O01–O40 and S01–S50; spec labels preserved for anchor IDs.
- Overlapping subdomains map to several domains without duplication.
- The validator *detects* injected defects: a missing domain, a duplicate subdomain, dangling crosswalk and assertion references, predicate subject/object violations, sourced evidence without a source, an unclassified subdomain.
- Honesty rules: no reviewer-verified evidence claimed in the seed release; metrics only with sources.
- Catalog coverage targets met.

**`labs.test.ts`**
- Energy known value (1 MW × 24 h × PUE 1.5 = 36 MWh), load factor, and out-of-range rejection.
- Roofline FLOP count and matrix-vector multiply classified as memory-bound.
- Supply sim: deterministic for a seed; disruption lowers fill rate and substitution recovers some of it; oversized parameters rejected.
- Logistic adoption (K/2 at midpoint); throughput and latency both rise with batch size.
- Network: removing the bridge splits the two clusters. Every lab has a validated parameter schema.
- Toys: matmul and softmax correct; gradient descent converges for a small learning rate and diverges for a large one; inverse-variance sensor fusion; deterministic tokenizer; value iteration reaches the goal.

**`repository.test.ts`**
- Search is alias-aware (ASML, HBM, GPS → GNSS, CUDA, transformer) and safe on empty or hostile input.
- Graph: bounded curated overview, depth and node caps, empty result for unknown entities.
- Cursor pagination and domain filter.
- Every seeded quiz item grades correctly against its own key and rejects a wrong answer; public payloads never leak answer keys; the documented mastery rule holds.

**`api.test.ts`**
- Taxonomy returns 8/40/50.
- Invalid graph parameters get the stable error model.
- Quiz grading validates its input.
- Labs run with bounded parameters and refuse oversized input (200/422/413/404).
- Guests cannot write editorial proposals (403).

## End-to-end journeys (`tests/e2e/journeys.spec.ts`, desktop 1366×900 + Pixel 7)

1. **First-time learner:** home → "Learn from scratch" → path → lesson → answer a quiz item → mark complete → reload (progress persists) → home shows "Continue learning". Also checks for no horizontal overflow.
2. **Atlas drilldown:** L2 → O05 Semiconductor equipment → S06 Lithography → entity ASML → source record.
3. **Search** for each of ASML, HBM, GPS, CUDA and transformer returns the expected first result.
4. **Command palette:** Ctrl+K, type, arrow, Enter navigates.
5. **Supply chain:** the HBM category shows upstream inputs and convergence; stage detail is generic and labelled conceptual.
6. **Graph:** focus node, expand one hop, collapse available, edge filter, table view, reset.
7. **Compare** CPU/GPU/TPU: a table with "Not comparable across items" and no composite score.
8. **Map:** overlay and basis filters, Taiwan detail with a coverage note, and an honest empty state.
9. **Energy lab:** entering 1000 kW / 1 / 24 h / 1.5 shows 36,000 kWh and 36 MWh.
10. **Fictional supply sim:** labelled synthetic; disruption changes output; restoring parameters reproduces the original output exactly (deterministic).
11. **Mobile:** nine key pages have no horizontal overflow; the drawer navigation works; the layer panel opens and closes.
12. **Keyboard only:** the value-chain panel opens with Enter, closes with Escape; quiz order controls are reachable.
13. **Abuse cases:** guest editorial POST → 403, graph depth 9 → 400, absurd lab parameters → 422, `/me/progress` → 501.
14. **axe-core** (WCAG 2.0/2.1/2.2 A+AA tags) on 8 key pages: 0 serious or critical violations.

## Defects found by testing and fixed
- `nested-interactive` (axe, serious) on the domain mini-map: an SVG `role="img"` contained links. Changed to `role="group"`.
- Horizontal overflow on mobile `/supply-chain` and `/graph`: grid children lacked `min-w-0`, so wide lanes stretched the page.
- MapLibre worker failed to load in production ("Worker failed to load"), so the map silently used its fallback. The worker is now vendored to `/vendor/maplibre` and set via `setWorkerUrl`; verified rendering a WebGL canvas.
- Lint issues: setState called synchronously in effects, components created during render, refs read during render, and a raw `<a>` used for internal navigation.
- Turbopack was tracing the whole project because of the dynamic `ROOT` path. Fixed with `turbopackIgnore`; data is still traced via `outputFileTracingIncludes` (production API verified).
- `npm run ingest -- openalex --fixture` lost taxonomy tags. Fixed.

## Not tested / known gaps
- `npm run check:sources` (live link check of 155 URLs) was **not run** in this session.
- Live OpenAlex ingestion: the run was attempted and **failed with HTTP 429** (rate limited). This is recorded in `data/ingested/runs.json`. There is no successful end-to-end ingestion yet.
- No screen-reader (VoiceOver/NVDA) manual pass; axe covers automated rules only.
- Browsers other than Chromium were not run (the Playwright config has Chromium projects only).
- No load or performance testing beyond build output.

Screenshots (desktop and mobile) are in `docs/screenshots/`.
