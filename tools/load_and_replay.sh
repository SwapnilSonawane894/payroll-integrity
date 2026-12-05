#!/usr/bin/env bash
# Load the dataset into a CLEAN stack, replay it, then run both checks.
# Usage (repo root):  ./reset-db.sh && ./tools/load_and_replay.sh 2025-11
set -Eeuo pipefail
cd "$(dirname "$0")/.."
MONTH="${1:?usage: tools/load_and_replay.sh YYYY-MM}"
[[ -f .env ]] || { echo "ERROR: .env is required" >&2; exit 2; }
set -a; . ./.env; set +a
SN="${DATASET_SERIAL:-BJ2C192260757}"
ERP="http://localhost:${ERP_PORT:-8080}"
for f in data/employees_import.json data/injections.json data/truth_shifts.csv integrity-service/app/dataset_capture.jsonl; do
  [[ -f "$f" ]] || { echo "ERROR: missing $f (run tools/dataset_to_capture.py first)" >&2; exit 2; }
done
n=$(curl -fsS -u "admin:$ADMIN_PASSWORD" "$ERP/api/employees" | python3 -c 'import json,sys; print(len(json.load(sys.stdin)))')
[[ "$n" == "0" ]] || { echo "ERROR: DB is not clean ($n employees). Run ./reset-db.sh first." >&2; exit 2; }
curl -fsS -u "admin:$ADMIN_PASSWORD" -X POST "$ERP/api/devices" -H 'Content-Type: application/json' \
  -d "{\"sn\":\"$SN\",\"name\":\"Terminal\",\"location\":\"Gate\"}" >/dev/null
ADMIN_PASSWORD="$ADMIN_PASSWORD" ERP="$ERP" python3 - <<'PY'
import base64, json, os, urllib.request
auth = base64.b64encode(("admin:" + os.environ["ADMIN_PASSWORD"]).encode()).decode()
rows = json.load(open("data/employees_import.json"))
for e in rows:
    urllib.request.urlopen(urllib.request.Request(os.environ["ERP"] + "/api/employees", data=json.dumps(e).encode(),
        headers={"Content-Type": "application/json", "Authorization": "Basic " + auth})).read()
print("employees loaded:", len(rows))
PY
docker compose exec -T integrity python -m app.replay /srv/app/dataset_capture.jsonl
python3 tools/check_injections.py --log data/injections.json
python3 tools/compare_roster.py --truth data/truth_shifts.csv --month "$MONTH"
