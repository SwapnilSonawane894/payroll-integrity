#!/usr/bin/env bash
set -Eeuo pipefail
cd "$(dirname "$0")"

if [[ ! -f .env ]]; then
  echo "ERROR: .env is required; copy docs/env.template and fill in local values." >&2
  exit 2
fi
set -a
. ./.env
set +a
if [[ -z "${ADMIN_PASSWORD:-}" ]]; then
  echo "ERROR: ADMIN_PASSWORD must be set in .env." >&2
  exit 2
fi

ERP_URL="http://localhost:${ERP_PORT:-8080}"
ADMIN_AUTH="admin:$ADMIN_PASSWORD"

echo "Stopping Compose services without removing volumes..."
docker compose down

DB_VOLUME=$(
  docker compose config --format json |
    python3 -c 'import json,sys; print(json.load(sys.stdin)["volumes"]["dbdata"]["name"])'
)
if [[ -z "$DB_VOLUME" ]]; then
  echo "ERROR: could not resolve the Compose dbdata volume; refusing to remove anything." >&2
  exit 1
fi

if docker volume inspect "$DB_VOLUME" >/dev/null 2>&1; then
  VOLUME_KIND=$(docker volume inspect --format '{{ index .Labels "com.docker.compose.volume" }}' "$DB_VOLUME")
  if [[ "$VOLUME_KIND" != "dbdata" ]]; then
    echo "ERROR: resolved volume is not labelled as the Compose dbdata volume; refusing to remove it." >&2
    exit 1
  fi
  docker volume rm "$DB_VOLUME" >/dev/null
  echo "Removed only the Compose dbdata volume; the Maven cache was not removed."
else
  echo "No existing Compose dbdata volume to remove."
fi

docker compose up -d
echo "Waiting for the ERP service..."
for ((attempt=1; attempt<=60; attempt++)); do
  if curl -fsS --connect-timeout 2 --max-time 2 -u "$ADMIN_AUTH" \
    "$ERP_URL/api/employees" >/dev/null 2>&1; then
    echo "ERP service answered."
    exit 0
  fi
  sleep 2
done

echo "ERROR: ERP did not answer within 120 seconds after reset." >&2
exit 1
