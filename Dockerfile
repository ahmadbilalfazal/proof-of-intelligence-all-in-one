# syntax=docker/dockerfile:1.7

FROM node:22-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 \
    NPM_CONFIG_AUDIT=false \
    NPM_CONFIG_FUND=false \
    NPM_CONFIG_UPDATE_NOTIFIER=false

RUN apt-get update -y \
    && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json tsconfig.base.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY apps/sandbox/package.json apps/sandbox/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/shared/package.json packages/shared/package.json

RUN --mount=type=cache,target=/root/.npm \
    npm ci --include=dev --no-audit --no-fund

COPY apps ./apps
COPY packages ./packages

RUN npm run build

FROM node:22-bookworm-slim AS server-runtime
WORKDIR /app
ENV NODE_ENV=production \
    NPM_CONFIG_AUDIT=false \
    NPM_CONFIG_FUND=false \
    NPM_CONFIG_UPDATE_NOTIFIER=false

RUN apt-get update -y \
    && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY apps/sandbox/package.json apps/sandbox/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/shared/package.json packages/shared/package.json
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/apps/api/dist apps/api/dist
COPY --from=build /app/apps/worker/dist apps/worker/dist
COPY --from=build /app/apps/sandbox/dist apps/sandbox/dist
COPY --from=build /app/packages/db/dist packages/db/dist
COPY --from=build /app/packages/shared/dist packages/shared/dist
COPY packages/db/init.sql packages/db/init.sql
COPY packages/db/prisma packages/db/prisma

RUN test -f /app/apps/api/dist/server.js \
    && test -f /app/apps/worker/dist/index.js \
    && test -f /app/apps/sandbox/dist/index.js \
    && test -f /app/packages/db/dist/bootstrap.js \
    && test -f /app/node_modules/.prisma/client/index.js

FROM server-runtime AS api
EXPOSE 4000
CMD ["node", "apps/api/dist/server.js"]

FROM server-runtime AS worker
CMD ["node", "apps/worker/dist/index.js"]

FROM server-runtime AS sandbox
EXPOSE 4002
CMD ["node", "apps/sandbox/dist/index.js"]

FROM node:22-bookworm-slim AS web
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    NEXT_TELEMETRY_DISABLED=1

COPY --from=build /app/apps/web/.next/standalone ./
COPY --from=build /app/apps/web/.next/static ./apps/web/.next/static

RUN test -f /app/apps/web/server.js \
    && test -f /app/node_modules/next/package.json \
    && node -e "require.resolve('next'); require.resolve('next/dist/server/lib/start-server')"

EXPOSE 3000
CMD ["node", "apps/web/server.js"]
