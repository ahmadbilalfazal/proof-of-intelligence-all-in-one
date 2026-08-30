# syntax=docker/dockerfile:1.7

# Offline, reproducible runtime layer. The dependency archive is generated from
# package-lock.json on Linux and checked into the local release bundle, so Docker
# never invokes a package manager or contacts a package registry.
FROM node:22-bookworm-slim AS server-base
WORKDIR /app
ENV NODE_ENV=production \
    NPM_CONFIG_AUDIT=false \
    NPM_CONFIG_FUND=false \
    NPM_CONFIG_UPDATE_NOTIFIER=false
ADD vendor/server-node_modules.tgz /app/
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY apps/sandbox/package.json apps/sandbox/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/shared/package.json packages/shared/package.json
COPY apps/api/dist apps/api/dist
COPY apps/worker/dist apps/worker/dist
COPY apps/sandbox/dist apps/sandbox/dist
COPY packages/db/dist packages/db/dist
COPY packages/db/init.sql packages/db/init.sql
COPY packages/db/prisma packages/db/prisma
COPY packages/shared/dist packages/shared/dist
RUN test -f /app/node_modules/.prisma/client/index.js \
    && test -f /app/apps/api/dist/server.js \
    && test -f /app/packages/db/dist/bootstrap.js

FROM server-base AS api
EXPOSE 4000
CMD ["node", "apps/api/dist/server.js"]

FROM server-base AS worker
CMD ["node", "apps/worker/dist/index.js"]

FROM server-base AS sandbox
EXPOSE 4002
CMD ["node", "apps/sandbox/dist/index.js"]

FROM node:22-bookworm-slim AS web
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0
# The standalone runtime is archived because Docker ignore rules intentionally
# exclude nested node_modules directories. ADD extracts it without filtering.
ADD vendor/web-standalone.tgz /app/
COPY apps/web/.next/static ./apps/web/.next/static
COPY apps/web/public ./apps/web/public
RUN test -f /app/apps/web/server.js \
    && test -f /app/node_modules/next/package.json \
    && node -e "require.resolve('next'); require.resolve('next/dist/server/lib/start-server')"
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
