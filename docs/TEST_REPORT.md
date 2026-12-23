# Test report

Measured on 2026-12-23. "Local" is a Linux cloud container with Node 22.24.0, Next.js 16.5.3, Playwright 1.66.1 and Postgres 16 with pgvector. "CI" is GitHub Actions (`ubuntu-latest`), run 51412365551 on commit `5abe408`. That commit is older than the local results: it lacks the evidence update and four of the unit tests.

| Check | Command | Local | CI |
|---|---|---|---|
| Data integrity | `npm run validate` | passed, 0 warnings | passed |
| Types and lint | `npm run typecheck`, `npm run lint` | 0 problems | 0 problems |
| Unit tests | `npm run test` | **131 passed** (12 files) | 127 passed (11 files) |
| Production build | `npm run build` | 561 static pages | passed |
| End-to-end, no configuration | `npm run test:e2e` | Chromium desktop and Pixel 7: **54 passed, 10 skipped** | plus Firefox and WebKit: **110 passed, 18 skipped** |
| Postgres | `npm run test:db` | **31 passed** | 31 passed |
| End-to-end on Postgres, with accounts and editing on | `npm run test:e2e -- --grep @configured` | **8 passed** | 16 passed |
| Container images | `docker compose … up --build` | both compose setups served pages and saved a proposal | the Postgres setup served pages |
| Source links | `npm run check:sources` | 308 checked: 295 open, 13 refuse automated checks, **0 broken** | runs weekly |

Skipped tests don't apply where they were skipped: the account tests need Postgres and run in the row for it, and some tests are for phones or desktops only. Firefox and WebKit ran only in CI, because the local container has Chromium alone.

## Dataset counts (from the validator)

| layers | domains | subdomains | modules | entities | assertions | sources | lessons | paths | quiz items | glossary | timeline | regions | statistics | compare | supply stages |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 8 | 40 | 50 | 20 | 227 | 385 | 308 | 47 | 17 | 103 | 142 | 42 | 18 | 9 | 21 | 21 |

Relationships by evidence: 345 single source, 40 unverified, 0 corroborated, 0 verified.

## What the tests cover

| Area | Where | Main checks |
|---|---|---|
| Data rules | `unit/taxonomy`, `unit/statistics` | Exact ID sets; injected defects are caught; nothing claims human review; missing statistics never become zero |
| Connectors and links | `unit/connectors`, `unit/source-checks` | Parsing of real captured responses, Retry-After, fixed query lists, blocked versus dead links |
| Editing | `unit/editorial`, `e2e/editorial` | The token never reaches the browser's storage or URLs; cross-site requests refused; every decision audited; approval only produces a valid patch |
| Data sources | `contract/*`, `db/postgres` | The same tests on seed files and Postgres; repeatable import; hostile input |
| Search | `db/postgres`, `e2e/search` | Hybrid ranking, fallback to lexical search and the message that says so |
| Accounts | `unit/progress`, `db/accounts`, `e2e/accounts` | One user cannot read or change another's data; merging loses nothing; export and deletion |
| Learning | `unit/explainers`, `unit/labs`, `e2e/learning` | Known values, units, keyboard use, data tables, print layout |
| API | `unit/api`, `unit/openapi` | Error format, limits, and that the OpenAPI document lists exactly the routes that exist |
| Journeys | `e2e/journeys` | Main tasks on desktop and phone, no sideways scrolling, automated accessibility scans |

## Real runs outside the test suite

| What | Result |
|---|---|
| OpenAlex connector | 40 records staged, after an earlier HTTP 429 |
| arXiv connector | 32 records staged |
| Hugging Face Hub connector | 32 records staged |
| Country statistics | 9 statistics, 147 values, from USGS and EIA |
| Semantic search | 514 records indexed and searched with the all-MiniLM-L6-v2 model on a local server |

## Not tested

- **SEC EDGAR connector:** never run. It needs a contact address.
- **GitHub sign-in with GitHub itself:** only with GitHub's side simulated.
- **Screen readers:** no manual pass. The automated scans cover only part of accessibility.
- **Learners and experts:** no usability study or content review.
- **Load and performance.**
- **A public deployment,** including HTTPS and a reverse proxy.

The screenshots in `docs/screenshots/` predate these changes.
