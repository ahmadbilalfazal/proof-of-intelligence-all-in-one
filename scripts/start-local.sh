#!/usr/bin/env bash
set -Eeuo pipefail
cd "$(dirname "$0")/.."

required=(
  vendor/server-node_modules.tgz
  vendor/server-node_modules.tgz.sha256
  apps/api/dist/server.js
  apps/worker/dist/index.js
  apps/sandbox/dist/index.js
  packages/db/dist/bootstrap.js
  packages/db/init.sql
  apps/web/.next/standalone/apps/web/server.js
)
for file in "${required[@]}"; do
  [[ -f "$file" ]] || { echo "Missing release file: $file" >&2; exit 1; }
done

command -v docker >/dev/null || { echo "Docker is required." >&2; exit 1; }
docker info >/dev/null
sha256sum -c <(printf '%s  %s\n' "$(cat vendor/server-node_modules.tgz.sha256)" vendor/server-node_modules.tgz)

if [[ ! -f .env ]]; then
  cp .env.example .env
  random_secret() { openssl rand -base64 48 | tr -d '\n'; }
  python3 - "$PWD/.env" "$(random_secret)" "$(random_secret)" "$(random_secret)" "$(random_secret)" "$(random_secret)" "$(random_secret)" <<'PY'
from pathlib import Path
import sys
path=Path(sys.argv[1]); text=path.read_text()
for old,new in zip([
  'replace-with-at-least-32-random-characters',
  'replace-with-another-at-least-32-random-secret',
  'replace-with-cookie-secret',
  'replace-with-32-byte-base64-key',
  'replace-me-too','replace-me'
],sys.argv[2:]): text=text.replace(old,new)
path.write_text(text)
PY
fi


docker compose down --remove-orphans
docker compose config --quiet
docker compose --parallel 1 build --pull api worker sandbox web
docker compose up -d --no-build

wait_one_shot() {
  service="$1"; timeout="$2"; elapsed=0
  while [ "$elapsed" -lt "$timeout" ]; do
    container_id="$(docker compose ps -a -q "$service")"
    if [ -n "$container_id" ]; then
      state="$(docker inspect --format '{{.State.Status}}|{{.State.ExitCode}}' "$container_id")"
      status="${state%%|*}"; exit_code="${state##*|}"
      if [ "$status" = exited ]; then
        if [ "$exit_code" = 0 ]; then return 0; fi
        docker compose logs --tail 250 "$service"
        return "$exit_code"
      fi
    fi
    sleep 2; elapsed=$((elapsed+2))
  done
  docker compose logs --tail 250 "$service"
  return 124
}

wait_one_shot db-init 240
wait_one_shot minio-init 180

for _ in $(seq 1 120); do
  if curl -fsS http://localhost:4000/health >/dev/null && curl -fsS http://localhost:3000 >/dev/null; then
    echo "PoI is running at http://localhost:3000"
    exit 0
  fi
  sleep 2
done

docker compose ps -a
docker compose logs --tail 250 db-init minio-init postgres redis minio sandbox api worker web
exit 1
