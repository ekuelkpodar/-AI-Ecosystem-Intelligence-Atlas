# Deployment guide

AEIA is one Node.js server. With no configuration it serves the seed data, works offline and keeps all visitor data in the browser. Nothing here has been deployed; this guide covers what was built and tested locally and in CI.

## Run it locally

| Way | Command |
|---|---|
| Node 22 | `npm ci && npm run build && npm start` |
| Docker | `docker compose up --build` |
| Docker with Postgres | `docker compose -f compose.yaml -f compose.postgres.yaml up --build` |

All serve http://localhost:3000. The compose files are for local use: they bind to localhost, and the Postgres password is fixed. `docker compose down -v` deletes their data.

## Settings

Every variable is optional. `.env.example` describes each one.

| To turn on | Set | Also do |
|---|---|---|
| Editorial review (`/editorial`) | `AEIA_EDITOR_TOKEN` (16+ random characters) | Give the token to editors only |
| Postgres | `DATABASE_URL` | `npm run db:setup` (needs the pgvector extension) |
| Semantic search | `DATABASE_URL`, `AEIA_EMBEDDINGS_URL`, `AEIA_EMBEDDINGS_MODEL`, optionally `AEIA_EMBEDDINGS_API_KEY` | `npm run db:embed` after every import |
| Accounts | `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Create a GitHub OAuth app with callback `<BETTER_AUTH_URL>/api/auth/callback/github` |

Build-time only: `NEXT_PUBLIC_AEIA_BASEMAP=0` removes the third-party map tiles. In Docker, pass it as a build argument.

## Putting it on the internet

1. **Terminate HTTPS in a reverse proxy.** Session cookies are marked Secure away from localhost, so sign-in does not work over plain HTTP.
2. **Make sure the proxy sets `X-Forwarded-For`,** and set `AEIA_TRUSTED_PROXY_HOPS` to the number of proxies you run. Rate limits depend on it. Do not expose the Node port directly.
3. **Keep secrets in the host's secret store,** not in the image or the repository.
4. **Persist what matters.** Without Postgres, proposals and the audit log live in `data/editorial` (a volume in the compose file; `AEIA_EDITORIAL_DIR` moves it) and only one server may write to it. With Postgres, back up the database.
5. **Rate limits are per process.** With several servers, add a limit at the proxy.
6. **Before turning accounts on,** read the privacy section of `SECURITY_AND_PRIVACY.md` and publish your own privacy notice.

The image runs as a non-root user and includes a health check on `/api/v1/taxonomy`.

## Updating

- **Content:** merge the change, rebuild and restart. With Postgres, run `npm run db:setup`; running servers pick the import up within 15 seconds and prerendered pages within about 5 minutes. Then run `npm run db:embed` if you use semantic search.
- **Code:** run `npm run db:setup` before starting the new version. Migrations only go forward, so take a backup first.
- In Docker, build the `tools` stage for these tasks: `docker build --target tools -t aeia-tools .`

## Running the tests

| Command | Needs |
|---|---|
| `npm run ci` | nothing |
| `npm run test:e2e` | `npx playwright install chromium firefox webkit`, and a build |
| `npm run test:db` | `TEST_DATABASE_URL`: a throwaway database whose name contains "test". **It is wiped.** |
| `npm run test:e2e -- --grep @configured` | `E2E_DATABASE_URL`: a throwaway database prepared with `db:setup` |
