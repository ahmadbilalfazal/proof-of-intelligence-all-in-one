#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")/.."
export DATABASE_URL="postgresql://poi:poi@127.0.0.1:5432/poi?schema=public"
export REDIS_URL="redis://127.0.0.1:6379"
export NODE_ENV=test
npm ci
npm run typecheck
npm run lint
npm test
npm audit --omit=dev
echo "Static checks, tests, and production dependency audit passed."
