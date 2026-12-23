# AEIA. Runs from seed data with no configuration. See docs/DEPLOYMENT.md.
FROM node:22-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
COPY scripts/copy-vendor.mjs scripts/
RUN npm ci
COPY . .
# NEXT_PUBLIC_ values are compiled into the pages, so they are build arguments, not runtime settings.
ARG NEXT_PUBLIC_AEIA_BASEMAP=1
ENV NEXT_PUBLIC_AEIA_BASEMAP=$NEXT_PUBLIC_AEIA_BASEMAP
RUN npm run validate && npm run build && rm -rf .next/cache

# Database tasks (npm run db:setup, npm run db:embed) need the development tools, so they use this stage.
FROM build AS tools
USER node
CMD ["npm", "run", "db:setup"]

FROM build AS runtime-modules
RUN npm prune --omit=dev --ignore-scripts

FROM node:22-slim AS app
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
COPY package.json next.config.ts ./
COPY --from=runtime-modules /app/node_modules node_modules
COPY taxonomy taxonomy
COPY data data
COPY --from=build /app/public public
COPY --from=build --chown=node:node /app/.next .next
# The only other place the app writes: the editorial queue when it is not in Postgres.
RUN mkdir -p data/editorial && chown node:node data/editorial
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/v1/taxonomy').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node_modules/.bin/next", "start", "--port", "3000"]
