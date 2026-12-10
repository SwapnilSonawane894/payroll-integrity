#!/usr/bin/env bash
# Find the Kaggle files in ~/Downloads (or ~/Downloads/archive), copy them to data/, and build the replay capture.
# Usage (repo root):  ./tools/prepare_data.sh [FROM] [TO]        defaults: 2025-11-01 2025-11-30
# Optional env: ARCHIVE_DIR=/other/folder  DATASET_SERIAL=...  INJECT="clock_jump=3,backdated=3,deletion=3"  SEED=42
set -Eeuo pipefail
cd "$(dirname "$0")/.."
FROM="${1:-2025-11-01}"; TO="${2:-2025-11-30}"
ARCHIVE="${ARCHIVE_DIR:-$HOME/Downloads/archive}"
SN="${DATASET_SERIAL:-BJ2C192260757}"
INJECT="${INJECT:-clock_jump=3,backdated=3,deletion=3}"
SEED="${SEED:-42}"

find_file() {  # find_file name...  -> first match in the archive dir, Downloads, or data/
  local d n
  for d in "$ARCHIVE" "$HOME/Downloads" "$PWD/data"; do
    for n in "$@"; do [[ -f "$d/$n" ]] && { echo "$d/$n"; return 0; }; done
  done
  return 1
}

PUNCHES=$(find_file marcajes_el_trazo_maestro_nov_mar.csv marcajes_el_trazo_maestro_nov_mar.xls marcajes.csv) || {
  echo "ERROR: marcajes_el_trazo_maestro_nov_mar.csv not found in $ARCHIVE, ~/Downloads or ./data" >&2; exit 2; }
mkdir -p data
[[ "$PUNCHES" -ef data/marcajes.csv ]] || cp "$PUNCHES" data/marcajes.csv
echo "punches : $PUNCHES -> data/marcajes.csv"

if ABS=$(find_file inasistencias_justificadas.csv); then
  [[ "$ABS" -ef data/inasistencias_justificadas.csv ]] || cp "$ABS" data/inasistencias_justificadas.csv
  echo "absences: $ABS -> data/inasistencias_justificadas.csv (copied; not used by the converter yet)"
else
  echo "absences: inasistencias_justificadas.csv not found (optional)"
fi

python3 - <<'PY'
import csv, sys
need = {"id_empleado", "nombre", "depto", "marca", "etiqueta"}
with open("data/marcajes.csv", newline="", encoding="utf-8-sig") as fh:
    got = set(csv.DictReader(fh).fieldnames or [])
missing = need - got
if missing:
    sys.exit("ERROR: data/marcajes.csv is missing columns: %s (found: %s)" % (sorted(missing), sorted(got)))
print("columns ok:", sorted(need))
PY

OUTAGE=()
if [[ "$FROM" < "2025-11-10" || "$FROM" == "2025-11-10" ]] && [[ "$TO" > "2025-11-10" || "$TO" == "2025-11-10" ]]; then
  OUTAGE=(--outage 2025-11-10T12:00:00/2025-11-10T12:20:00)
fi
python3 tools/dataset_to_capture.py --input data/marcajes.csv --serial "$SN" --from "$FROM" --to "$TO" \
  --out integrity-service/app/dataset_capture.jsonl --employees-out data/employees_import.json \
  --truth-out data/truth_shifts.csv --injections-out data/injections.json \
  --inject "$INJECT" --seed "$SEED" ${OUTAGE[@]+"${OUTAGE[@]}"}
echo
echo "Next:  ./reset-db.sh && ./tools/load_and_replay.sh ${FROM:0:7}"
