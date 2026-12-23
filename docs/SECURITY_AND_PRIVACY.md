# Security and privacy

## Sensitive-information policy
AEIA explains **how** the AI value chain works. It is not a targeting aid. The dataset and UI deliberately exclude:
- Facility-level locations or coordinates of fabs, datacenters, substations, cables or other critical infrastructure. The map works at country level and uses *basis* labels (headquarters, production, research, consumption).
- Non-public supplier relationships, contracts, volumes and operational schedules.
- Exploitable dependency paths, single-point-of-failure lists or "weakness" or "chokepoint" rankings.

The supply-chain explorer shows **generic, conceptual** stages ("Generic inputs …"). The disruption simulator runs only on a **fictional** four-stage network and is labelled *synthetic*. The network-centrality lab uses abstract graphs.

## Application security

**Secrets and transport**
- No secrets in the client bundle. Server-only environment variables: `AEIA_EDITOR_TOKEN`, `OPENALEX_API_KEY`.
- CSP and other security headers are set in `next.config.ts`. The MapLibre worker is served same-origin (`/vendor/maplibre`), so `worker-src 'self'` holds.

**Input handling**
- Every API input is validated with Zod.
- Numeric bounds (graph depth ≤ 3, ≤ 150 nodes, page limit ≤ 200, lab parameters bounded) and body size caps (16 KB) apply.
- Search, graph, lab, quiz-grading and editorial routes have a per-IP in-memory rate limit.
- No arbitrary code execution, and no fetching of user-supplied URLs. Connectors use fixed, allowlisted query sets.
- No SQL or Cypher is built; when a database adapter is added, it must use parameterized queries.

**Editorial integrity**
- Editorial writes require a bearer token of at least 16 characters, compared with `timingSafeEqual`.
- Writes are disabled entirely when the token is unset.
- Every attempt, allowed or denied, is audited to `data/editorial/audit.log.jsonl`.
- AI-drafted proposals must carry sources and always enter as `pending_review`. Human approval is mandatory before publication.
- Ingested and external text is treated as untrusted data. It is rendered as text (React escaping) and never executed or followed as instructions.

**Quizzes:** answers are graded server-side and are not included in the page payload.

## Privacy
- No accounts, analytics or third-party trackers.
- Guest progress, notes and bookmarks stay in the visitor's own browser under the localStorage key `aeia:v1:guest`. The workspace page can export or clear them.
- The only third-party request is for map tiles from demotiles.maplibre.org on `/map`. Set `NEXT_PUBLIC_AEIA_BASEMAP=0` to disable it.

## Content and legal
- No scraping of paywalled or restricted sites. Sources are linked, not copied, and descriptions are original paraphrases.
- No investment advice. Company pages describe roles, not valuations.
- Synthetic, scenario and unverified content is always labelled as such.

## Reporting
Open an issue marked *security*. Do not include exploit details in public issues.
