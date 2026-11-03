#!/usr/bin/env bash
# Seed the demo capture on an empty ERP database and leave all review actions open.
set -Eeuo pipefail
cd "$(dirname "$0")/.."

if [[ ! -f .env ]]; then
  echo "ERROR: .env is required; copy .env.example and fill in local values." >&2
  exit 2
fi
set -a
. ./.env
set +a

: "${ADMIN_PASSWORD:?ADMIN_PASSWORD is required in .env}"
: "${SUPERVISOR_PASSWORD:?SUPERVISOR_PASSWORD is required in .env}"
: "${INTEGRITY_API_KEY:?INTEGRITY_API_KEY is required in .env}"
: "${ERP_BASE_URL:?ERP_BASE_URL is required in .env}"
: "${INTEGRITY_BASE_URL:?INTEGRITY_BASE_URL is required in .env}"
: "${TEST_SERIAL:?TEST_SERIAL is required in .env}"
: "${AUTHORIZED_SERIALS:?AUTHORIZED_SERIALS is required in .env}"
: "${TEST_EMPLOYEE_A:?TEST_EMPLOYEE_A is required in .env}"
: "${TEST_EMPLOYEE_B:?TEST_EMPLOYEE_B is required in .env}"
: "${TEST_SHADOW_PIN:?TEST_SHADOW_PIN is required in .env}"
: "${SITE_TIMEZONE:?SITE_TIMEZONE is required in .env}"
: "${SITE_UTC_OFFSET_MIN:?SITE_UTC_OFFSET_MIN is required in .env}"

if ! python3 -c 'import os,sys; sys.exit(0 if os.environ["TEST_SERIAL"].strip() in {s.strip() for s in os.environ["AUTHORIZED_SERIALS"].split(",")} else 1)'; then
  echo "ERROR: TEST_SERIAL must be listed in AUTHORIZED_SERIALS." >&2
  exit 2
fi

ADMIN_AUTH="admin:$ADMIN_PASSWORD"
SUPERVISOR_AUTH="supervisor:$SUPERVISOR_PASSWORD"
ERP_URL=${ERP_BASE_URL%/}
INTEGRITY_URL=${INTEGRITY_BASE_URL%/}
SERIAL=$TEST_SERIAL
EMPLOYEE_A=$TEST_EMPLOYEE_A
EMPLOYEE_B=$TEST_EMPLOYEE_B
SHADOW_PIN=$TEST_SHADOW_PIN
JSON='Content-Type: application/json'

wait_for_service() {
  local name="$1" url="$2" auth="${3:-}" attempt
  echo "Waiting for $name..."
  for ((attempt = 1; attempt <= 30; attempt++)); do
    if [[ -n "$auth" ]]; then
      if curl -fsS --connect-timeout 2 --max-time 2 -u "$auth" "$url" >/dev/null 2>&1; then
        echo "$name is ready."
        return 0
      fi
    elif curl -fsS --connect-timeout 2 --max-time 2 "$url" >/dev/null 2>&1; then
      echo "$name is ready."
      return 0
    fi
    sleep 2
  done
  echo "ERROR: timed out waiting for $name at $url." >&2
  return 1
}

wait_for_service "ERP service" "$ERP_URL/api/employees" "$ADMIN_AUTH"
wait_for_service "integrity service" "$INTEGRITY_URL/health"

EMPLOYEES=$(curl -fsS -u "$ADMIN_AUTH" "$ERP_URL/api/employees")
PERIODS=$(curl -fsS -u "$ADMIN_AUTH" "$ERP_URL/api/payroll/periods")
DEVICES=$(curl -fsS -u "$ADMIN_AUTH" "$ERP_URL/api/devices")
if ! printf '%s\n%s\n%s\n' "$EMPLOYEES" "$PERIODS" "$DEVICES" | python3 -c '
import json
import sys

try:
    employees, periods, devices = [json.loads(line) for line in sys.stdin]
except (json.JSONDecodeError, ValueError):
    print("ERROR: clean-DB preflight received invalid JSON.", file=sys.stderr)
    raise SystemExit(2)

if not all(isinstance(value, list) for value in (employees, periods, devices)):
    print("ERROR: clean-DB preflight expected list responses.", file=sys.stderr)
    raise SystemExit(2)

if employees or periods or devices:
    print(
        "ERROR: demo seed requires an empty employee, period, and device database; "
        f"found employees={len(employees)} periods={len(periods)} devices={len(devices)}. "
        "No data was changed. Review the database and reset it only if appropriate.",
        file=sys.stderr,
    )
    raise SystemExit(2)

print("Preflight PASS: employees=0 periods=0 devices=0")
'; then
  exit 2
fi

readarray -t DATES < <(python3 - <<'PY'
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
import os

today = datetime.now(ZoneInfo(os.environ["SITE_TIMEZONE"])).date()
day_one = today - timedelta(days=7)
for value in (day_one, day_one + timedelta(days=1), day_one + timedelta(days=2), day_one + timedelta(days=6)):
    print(value.isoformat())
PY
)
DAY_ONE=${DATES[0]}
DAY_TWO=${DATES[1]}
DAY_THREE=${DATES[2]}
PERIOD_END=${DATES[3]}

post_json() {
  local auth="$1" path="$2" body="$3"
  curl -fsS -u "$auth" -X POST "$ERP_URL$path" -H "$JSON" -d "$body"
}

post_json "$ADMIN_AUTH" /api/devices \
  "{\"sn\":\"$SERIAL\",\"name\":\"Gate\",\"location\":\"HQ\"}" >/dev/null
post_json "$ADMIN_AUTH" /api/employees \
  "{\"empCode\":\"$EMPLOYEE_A\",\"fullName\":\"Alice\",\"department\":\"IT\"}" >/dev/null
post_json "$ADMIN_AUTH" /api/employees \
  "{\"empCode\":\"$EMPLOYEE_B\",\"fullName\":\"Bob\",\"department\":\"HR\"}" >/dev/null

# Keep source attendance in the replay-capture path used by business_logic.sh.
REPLAY_RESULT=$(
  SITE_UTC_OFFSET_MIN="$SITE_UTC_OFFSET_MIN" TEST_SERIAL="$SERIAL" \
    EMPLOYEE_A="$EMPLOYEE_A" EMPLOYEE_B="$EMPLOYEE_B" SHADOW_PIN="$SHADOW_PIN" \
    DAY1="$DAY_ONE" DAY2="$DAY_TWO" DAY3="$DAY_THREE" \
    python3 - <<'PY' | docker compose exec -T integrity python -m app.replay /dev/stdin 2>&1 | tail -1
import json
from datetime import date, datetime
import os

serial = os.environ["TEST_SERIAL"]
offset = int(os.environ["SITE_UTC_OFFSET_MIN"]) * 60
rows = []

def epoch(local_time):
    value = datetime.strptime(local_time, "%Y-%m-%d %H:%M:%S")
    return (value - datetime(1970, 1, 1)).total_seconds() - offset

def attendance(pin, local_time, status):
    rows.append((epoch(local_time), "ATTLOG", f"{pin}\t{local_time}\t{status}\t1"))

def operation(code, local_time):
    rows.append((epoch(local_time), "OPERLOG", f"OPLOG {code}\t0\t{local_time}\t0\t0\t0\t0"))

day1 = date.fromisoformat(os.environ["DAY1"])
day2 = date.fromisoformat(os.environ["DAY2"])
day3 = date.fromisoformat(os.environ["DAY3"])
employee_a = os.environ["EMPLOYEE_A"]
employee_b = os.environ["EMPLOYEE_B"]
shadow = os.environ["SHADOW_PIN"]

attendance(employee_a, f"{day1} 08:00:00", 0)
attendance(shadow, f"{day1} 08:00:30", 0)
attendance(shadow, f"{day1} 16:00:30", 1)
attendance(employee_a, f"{day1} 20:00:00", 1)
attendance(employee_a, f"{day2} 09:00:00", 0)
attendance(employee_a, f"{day2} 09:00:05", 0)
attendance(employee_b, f"{day2} 09:01:00", 0)
attendance(employee_a, f"{day2} 17:00:00", 1)
attendance(employee_b, f"{day3} 08:00:00", 0)
operation(13, f"{day3} 12:00:00")
attendance(employee_b, f"{day3} 20:00:00", 1)

for timestamp, table, body in sorted(rows):
    print(json.dumps({
        "t": timestamp,
        "m": "POST",
        "path": "cdata.aspx",
        "q": {"SN": serial, "table": table},
        "body": body,
    }))
PY
)
if [[ "$REPLAY_RESULT" != "replayed 11 requests" ]]; then
  echo "ERROR: expected the replay service to ingest 11 capture requests; got: $REPLAY_RESULT" >&2
  exit 2
fi

# Add one current-day punch to preserve the active-shift demo state.
NOW=$(TZ="$SITE_TIMEZONE" date +'%Y-%m-%d %H:%M:%S')
curl -fsS -X POST "$INTEGRITY_URL/iclock/cdata.aspx?SN=$SERIAL&table=ATTLOG" \
  --data "$(printf '10\t%s\t0\t1' "$NOW")" >/dev/null
sleep 2

TIMESHEETS=$(curl -fsS -u "$SUPERVISOR_AUTH" "$ERP_URL/api/timesheets")
OVERTIME=$(curl -fsS -u "$SUPERVISOR_AUTH" "$ERP_URL/api/overtime/analysis")
python3 - "$TIMESHEETS" "$OVERTIME" "$EMPLOYEE_A" "$EMPLOYEE_B" "$DAY_ONE" "$DAY_TWO" "$DAY_THREE" <<'PY'
import json
import sys

timesheets, overtime = json.loads(sys.argv[1]), json.loads(sys.argv[2])
employee_a, employee_b, day_one, day_two, day_three = sys.argv[3:]

def find(rows, employee, date):
    return next(row for row in rows if row["empCode"] == employee and row["shiftDate"] == date)

checks = [
    ("Alice 12-hour shift", find(timesheets, employee_a, day_one)["totalHours"] == 12.0),
    ("Bob pending shift", find(timesheets, employee_b, day_two)["approvalStatus"] == "PENDING_SUPERVISOR_APPROVAL"),
    ("Bob suspected-tampering attribution", find(timesheets, employee_b, day_two)["attribution"] == "SUSPECTED_TAMPERING"),
    ("Alice green auto-approved overtime", (
        find(overtime, employee_a, day_one)["totalHoursWorked"] == 12.0
        and find(overtime, employee_a, day_one)["overtimeHours"] == 4.0
        and find(overtime, employee_a, day_one)["deviceTrustState"] == "GREEN"
        and find(overtime, employee_a, day_one)["overtimeStatus"] == "TRUSTED_AUTO_APPROVED"
    )),
    ("Bob red held overtime", (
        find(overtime, employee_b, day_three)["totalHoursWorked"] == 12.0
        and find(overtime, employee_b, day_three)["overtimeHours"] == 4.0
        and find(overtime, employee_b, day_three)["deviceTrustState"] == "RED"
        and find(overtime, employee_b, day_three)["overtimeStatus"] == "SUSPICIOUS_CLOCK_TAMPERING_HELD"
    )),
]
failed = [name for name, passed in checks if not passed]
for name, passed in checks:
    print(f"{'PASS' if passed else 'FAIL'} {name}")
if failed:
    raise SystemExit(1)
PY

post_json "$ADMIN_AUTH" /api/payroll/periods \
  "{\"periodCode\":\"P1\",\"startDate\":\"$DAY_ONE\",\"endDate\":\"$PERIOD_END\"}" >/dev/null

printf '\nDemo data is ready. No resolve, approve, reject, reconcile, or close action was performed.\n'
printf 'Alice 12-hour shift: %s\n' "$DAY_ONE"
printf 'Bob suspected-tampering shift: %s\n' "$DAY_TWO"
printf 'Bob red held overtime: %s\n' "$DAY_THREE"
printf 'Open payroll period P1: %s through %s\n' "$DAY_ONE" "$PERIOD_END"
printf 'Use the frontend for the live review and payroll actions.\n'
