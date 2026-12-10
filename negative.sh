#!/usr/bin/env bash
set -u
cd "$(dirname "$0")" || exit 1
if [[ ! -f .env ]]; then
  echo "ERROR: .env is required; copy docs/env.template and fill in local values." >&2
  exit 2
fi
set -a; . ./.env; set +a
if [[ -z "${ADMIN_PASSWORD:-}" || -z "${SUPERVISOR_PASSWORD:-}" || -z "${INTEGRITY_API_KEY:-}" ]]; then
  echo "ERROR: ADMIN_PASSWORD, SUPERVISOR_PASSWORD, and INTEGRITY_API_KEY must be set in .env." >&2
  exit 2
fi
KEY="$INTEGRITY_API_KEY"
A="admin:$ADMIN_PASSWORD"; S="supervisor:$SUPERVISOR_PASSWORD"
J='Content-Type: application/json'
H=http://localhost:${ERP_PORT:-8080}
P=http://localhost:${INTEGRITY_PORT:-8081}
PASS=0; FAIL=0

t() {
  local exp="$1" want="$2" out code body
  shift 2
  if out=$(curl -sS -w $'\n%{http_code}' "$@" 2>/dev/null); then
    code=${out##*$'\n'}
    body=${out%$'\n'*}
  else
    code=000
    body=''
  fi

  if [[ "$code" == "$exp" && "$body" == *"$want"* ]]; then
    PASS=$((PASS + 1))
    echo "PASS $exp $want"
  else
    FAIL=$((FAIL + 1))
    echo "FAIL expected HTTP $exp containing '$want'; got HTTP $code"
  fi
}

echo "--- Running Negative Edge-Case Validation ---"

t 404 "NOT_FOUND" -u "$A" "$H/api/nope"
t 405 "METHOD_NOT_ALLOWED" -u "$A" -X PUT "$H/api/devices" -H "$J" -d '{}'
t 415 "Unsupported Media Type" -u "$A" -X POST "$H/api/devices" -H 'Content-Type: text/plain' -d x
t 400 "VALIDATION_FAILED" -u "$A" -X POST "$H/api/devices" -H "$J" -d '{}'
t 400 "BAD_REQUEST" -u "$A" -X POST "$H/api/devices" -H "$J" -d '{bad'
t 400 "BAD_REQUEST" -u "$A" -X POST "$H/api/payroll/periods" -H "$J" -d '{"periodCode":"X","startDate":"2026-99-99","endDate":"2026-10-31"}'
t 400 "BAD_REQUEST" -u "$A" -X POST "$H/api/payroll/periods" -H "$J" -d '{"periodCode":"X","startDate":"2026-10-31","endDate":"2026-10-01"}'
t 404 "NOT_FOUND" -u "$A" -X POST "$H/api/payroll/periods/99999/close"
t 403 "Forbidden" -u "$S" "$H/api/payroll/adjustments"
t 401 "" "$H/api/timesheets"
t 400 "BAD_REQUEST" -u "$S" -X POST "$H/api/audit/decisions" -H "$J" -d '{"targetType":"TIMESHEET","targetId":"1:2026-10-04","decision":"APPROVED"}'
t 404 "NOT_FOUND" -u "$S" -X POST "$H/api/audit/decisions" -H "$J" -d '{"targetType":"OVERTIME","targetId":"999:2026-01-01","decision":"REJECTED"}'
t 400 "VALIDATION_FAILED" -u "$S" -X POST "$H/api/timesheets/resolve" -H "$J" -d '{"empCode":"1","shiftDate":"2026-10-04","decision":"DISAPPROVED","approvedHours":5}'
t 401 "Unauthorized API Key" "$P/flags/BJ2C192260757"
t 422 "Invalid date format" "$P/trust/BJ2C192260757/bad" -H "X-API-Key: $KEY"

echo "PASS=$PASS FAIL=$FAIL"
[[ "$FAIL" -eq 0 ]]