# Security and privacy

## Sensitive-information policy
AEIA explains **how** the AI value chain works. It is not a targeting aid. The dataset and UI deliberately exclude:
- Facility-level locations or coordinates of fabs, datacenters, substations, cables or other critical infrastructure. The map works at country level and uses *basis* labels (headquarters, production, research, consumption).
- Non-public supplier relationships, contracts, volumes and operational schedules.
- Exploitable dependency paths, single-point-of-failure lists or "weakness" or "chokepoint" rankings.

The supply-chain explorer shows **generic, conceptual** stages ("Generic inputs …"). The disruption simulator runs only on a **fictional** four-stage network and is labelled *synthetic*. The network-centrality lab uses abstract graphs.

## Application security

**Secrets and transport**
- No secrets in the client bundle. Server-only environment variables: `AEIA_EDITOR_TOKEN`, `OPENALEX_API_KEY`, `AEIA_SEC_USER_AGENT`, `DATABASE_URL`, `AEIA_EMBEDDINGS_API_KEY`, `BETTER_AUTH_SECRET`, `GITHUB_CLIENT_SECRET`.
- CSP and other security headers are set in `next.config.ts`. The MapLibre worker is served same-origin (`/vendor/maplibre`), so `worker-src 'self'` holds.

**Input handling**
- Every API input is validated with Zod.
- Numeric bounds (graph depth ≤ 3, ≤ 150 nodes, page limit ≤ 200, lab parameters bounded) and body size caps apply (16 KB; 32 KB for proposals; 1 MB for saved progress).
- Search, graph, lab, quiz-grading and editorial routes have a per-address, in-memory rate limit, applied per server process. The address is the `X-Forwarded-For` entry added by the outermost trusted proxy; set `AEIA_TRUSTED_PROXY_HOPS` to the number of proxies in front of the app (default 1). Entries further left are written by the client and are ignored. With no proxy in front, the header is client-controlled and the limit can be evaded.
- No arbitrary code execution, and no fetching of user-supplied URLs. Connectors use fixed, allowlisted query sets.
- SQL text is fixed; every value is a bound parameter. The only names placed into SQL are literals in `src/lib/db/dataset.ts`.

**Editorial integrity**
- API clients send `AEIA_EDITOR_TOKEN` (16+ characters, compared with `timingSafeEqual`) as a bearer token.
- Reviewers exchange it once at `/editorial` for an 8-hour signed cookie: HttpOnly, SameSite=Strict, Secure except on localhost. The token never enters a page, URL or browser storage. Changing it ends all sessions.
- Cookie-authenticated writes need a CSRF token and are refused when the browser reports another origin.
- A decision needs a signed-in reviewer and a reason, and is final. **All editors share one token, so the reviewer name is self-declared**; the pull request that merges the patch is the stronger record.
- Approval stores a patch. It never changes published data.
- Writes are disabled entirely when the token is unset.
- Every attempt, allowed or denied, is audited to `data/editorial/audit.log.jsonl`, or to the `editorial_audit` table with Postgres.
- AI-drafted proposals must carry sources and always enter as `pending_review`. Human approval is mandatory before publication.
- Ingested and external text is treated as untrusted data. It is rendered as text (React escaping) and never executed or followed as instructions.

**Quizzes:** answers are graded server-side and are not included in the page payload.

## Privacy
- No analytics or third-party trackers. Accounts are off unless the operator configures them.
- Guest progress, notes and bookmarks stay in the visitor's own browser under the localStorage key `aeia:v1:guest`. The workspace page can export or clear them.
- With semantic search configured, the text of a search on `/search` is sent to the operator's embedding server.
- The only third-party request a visitor's browser makes is for map tiles from demotiles.maplibre.org on `/map`. Set `NEXT_PUBLIC_AEIA_BASEMAP=0` to disable it.

### Accounts (optional)

Guest mode stays the default: signing in is offered only on `/workspace`, and nothing is uploaded until the visitor presses **Merge this browser into my account**.

| Stored | Not stored |
|---|---|
| GitHub account number and username | Email address (never requested), real name, avatar |
| Session creation and expiry times, and a random session token | IP address, browser details |
| Progress, quiz results, flashcards, bookmarks, notes and saved views the user merged | GitHub access tokens (discarded after sign-in) |

- **Sign-in** uses Better Auth with GitHub. No OAuth scopes are requested, so GitHub shares public profile data only. The email column the library requires holds a placeholder at the reserved `users.invalid` domain.
- **Authorization:** the user always comes from the session cookie (HttpOnly, SameSite=Lax, Secure over HTTPS), never from a request field. Writes from other sites are refused. Only sign-in, callback and sign-out are exposed from the library.
- **Merging** loses nothing from either side; see `src/lib/progress.ts` for the rule where both hold a value. Later edits replace the saved copy only if no other device saved in between, and otherwise merge. In that case an item deleted on one device can reappear from the other.
- **Notes are readable by whoever operates the database.** They are not end-to-end encrypted.
- **Export** (`GET /api/v1/me/export`) returns everything held about the user except session tokens.
- **Deletion** (`DELETE /api/v1/me`) removes the user, sessions, sign-in link and progress at once. Database backups are the operator's responsibility. The copy in the browser stays until cleared.
- An operator who turns accounts on becomes responsible for this personal data and should publish their own privacy notice.

## Content and legal
- No scraping of paywalled or restricted sites. Sources are linked, not copied, and descriptions are original paraphrases.
- No investment advice. Company pages describe roles, not valuations.
- Synthetic, scenario and unverified content is always labelled as such.

## Reporting
Open an issue marked *security*. Do not include exploit details in public issues.
