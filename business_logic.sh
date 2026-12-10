#!/usr/bin/env bash
# Run only against an empty employee/period database. Use ./reset-db.sh to reset it.
cd "$(dirname "$0")" || exit 1
set -o pipefail
trap 'echo "STATE: clean DB required for every run"' EXIT

if [[ ! -f .env ]]; then
  echo "ERROR: .env is required; copy docs/env.template and fill in local values." >&2
  exit 2
fi
set -a; . ./.env; set +a
if [[ -z "${ADMIN_PASSWORD:-}" || -z "${SUPERVISOR_PASSWORD:-}" ]]; then
  echo "ERROR: ADMIN_PASSWORD and SUPERVISOR_PASSWORD must be set in .env." >&2
  exit 2
fi
A="admin:$ADMIN_PASSWORD"; S="supervisor:$SUPERVISOR_PASSWORD"
H=http://localhost:${ERP_PORT:-8080}; P=http://localhost:${INTEGRITY_PORT:-8081}
J='Content-Type: application/json'; SN=BENCHMARK-990X
PASS=0; FAIL=0
eq(){ if [ "$2" = "$3" ]; then PASS=$((PASS+1)); echo "PASS $1"; else FAIL=$((FAIL+1)); echo "FAIL $1 :: want [$2] got [$3]"; fi; }
py(){ python3 -c "import sys,json; d=json.load(sys.stdin); print($1)"; }
code(){ curl -s -o /dev/null -w '%{http_code}' "$@"; }
post(){ curl -s -u "$1" -X POST "$H$2" -H "$J" -d "$3"; }
adj(){ curl -s -u "$A" "$H/api/payroll/adjustments" | py "sum(x['$2'] for x in d if x['empCode']=='$1')"; }

wait_for_service() {
  local name="$1" url="$2" auth="${3:-}" attempt
  echo "Waiting for $name..."
  for ((attempt=1; attempt<=30; attempt++)); do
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

wait_for_service "ERP service" "$H/api/employees" "$A" || exit 2
wait_for_service "integrity service" "$P/health" || exit 2

EMPLOYEE_JSON=$(curl -fsS -u "$A" "$H/api/employees") || {
  echo "ERROR: could not inspect employees; refusing to run." >&2
  exit 2
}
PERIOD_JSON=$(curl -fsS -u "$A" "$H/api/payroll/periods") || {
  echo "ERROR: could not inspect payroll periods; refusing to run." >&2
  exit 2
}
if ! printf '%s\n%s\n' "$EMPLOYEE_JSON" "$PERIOD_JSON" | python3 -c '
import json
import sys

try:
    employees = json.loads(sys.stdin.readline())
    periods = json.loads(sys.stdin.readline())
except json.JSONDecodeError:
    print("ERROR: clean-DB preflight received invalid JSON.", file=sys.stderr)
    raise SystemExit(2)

if not isinstance(employees, list) or not isinstance(periods, list):
    print("ERROR: clean-DB preflight expected list responses.", file=sys.stderr)
    raise SystemExit(2)

if employees or periods:
    print(
        "ERROR: business_logic.sh requires an empty DB; "
        f"found employees={len(employees)} periods={len(periods)}. "
        "Run ./reset-db.sh, then retry.",
        file=sys.stderr,
    )
    raise SystemExit(2)

print("Preflight PASS: employees=0 periods=0")
'; then
  exit 2
fi

post "$A" /api/devices "{\"sn\":\"$SN\",\"name\":\"Gate\",\"location\":\"HQ\"}" >/dev/null
post "$A" /api/employees '{"empCode":"10","fullName":"Alice","department":"IT"}' >/dev/null
post "$A" /api/employees '{"empCode":"20","fullName":"Bob","department":"HR"}' >/dev/null

# History must go through replay: the engine ignores device time and uses witness-corrected arrival time.
python3 - > integrity-service/app/biz_capture.jsonl <<'PY'
import json
from datetime import datetime
SN="BENCHMARK-990X"; OFF=19800; rows=[]
def t(s): return (datetime.strptime(s,"%Y-%m-%d %H:%M:%S")-datetime(1970,1,1)).total_seconds()-OFF
def att(pin,ts,st): rows.append((t(ts),"ATTLOG",f"{pin}\t{ts}\t{st}\t1"))
def op(code,ts): rows.append((t(ts),"OPERLOG",f"OPLOG {code}\t0\t{ts}\t0\t0\t0\t0"))
att(10,"2026-10-01 08:00:00",0); att(99,"2026-10-01 08:00:30",0); att(99,"2026-10-01 16:00:30",1); att(10,"2026-10-01 20:00:00",1)
att(10,"2026-10-02 09:00:00",0); att(10,"2026-10-02 09:00:05",0); att(20,"2026-10-02 09:01:00",0); att(10,"2026-10-02 17:00:00",1)
att(20,"2026-10-03 08:00:00",0); op(13,"2026-10-03 12:00:00"); att(20,"2026-10-03 20:00:00",1)
for ts,tab,body in sorted(rows):
    print(json.dumps({"t":ts,"m":"POST","path":"cdata.aspx","q":{"SN":SN,"table":tab},"body":body}))
PY
R=$(docker compose exec -T integrity python -m app.replay /srv/app/biz_capture.jsonl 2>&1 | tail -1)
eq "replay ingested capture" "replayed 11 requests" "$R"

NOW=$(TZ=Asia/Kolkata date +'%Y-%m-%d %H:%M:%S')   # live punch -> IN_PROGRESS shift
curl -s -X POST "$P/iclock/cdata.aspx?SN=$SN&table=ATTLOG" -d "$(printf '10\t%s\t0\t1' "$NOW")" >/dev/null
sleep 2

TS=$(curl -s -u "$S" "$H/api/timesheets")
ts(){ echo "$TS" | py "[x['$3'] for x in d if x['empCode']=='$1' and x['shiftDate']=='$2'][0]"; }
eq "Alice 10-01 hours"                12.0 "$(ts 10 2026-10-01 totalHours)"
eq "double-tap merged (Alice 10-02)"   8.0 "$(ts 10 2026-10-02 totalHours)"
eq "Bob 10-02 pending"                 PENDING_SUPERVISOR_APPROVAL "$(ts 20 2026-10-02 approvalStatus)"
eq "Bob 10-02 tamper-suspected"        SUSPECTED_TAMPERING "$(ts 20 2026-10-02 attribution)"
eq "one IN_PROGRESS shift"             1 "$(echo "$TS" | py "len([x for x in d if x['approvalStatus']=='IN_PROGRESS'])")"
OT=$(curl -s -u "$S" "$H/api/overtime/analysis")
ot(){ echo "$OT" | py "[x['overtimeStatus'] for x in d if x['empCode']=='$1' and x['shiftDate']=='$2'][0]"; }
eq "Alice 12h GREEN auto-approved"     TRUSTED_AUTO_APPROVED "$(ot 10 2026-10-01)"
eq "Bob 12h RED held"                  SUSPICIOUS_CLOCK_TAMPERING_HELD "$(ot 20 2026-10-03)"

TOM=$(TZ=Asia/Kolkata date -v+1d +%F 2>/dev/null || TZ=Asia/Kolkata date -d tomorrow +%F)
P1=$(post "$A" /api/payroll/periods '{"periodCode":"P1","startDate":"2026-10-01","endDate":"2026-10-07"}' | py "d['id']")
P2=$(post "$A" /api/payroll/periods "{\"periodCode\":\"P2\",\"startDate\":\"2026-10-08\",\"endDate\":\"$TOM\"}" | py "d['id']")
eq "overlapping period rejected"       409 "$(code -u "$A" -X POST "$H/api/payroll/periods" -H "$J" -d '{"periodCode":"P3","startDate":"2026-10-05","endDate":"2026-10-10"}')"
eq "close blocked: IN_PROGRESS"        409 "$(code -u "$A" -X POST "$H/api/payroll/periods/$P2/close")"
eq "close blocked: PENDING"            409 "$(code -u "$A" -X POST "$H/api/payroll/periods/$P1/close")"

RES='{"empCode":"20","shiftDate":"2026-10-02","decision":"APPROVED","approvedHours":2.5}'
eq "resolve pending shift"             200 "$(code -u "$S" -X POST "$H/api/timesheets/resolve" -H "$J" -d "$RES")"
eq "resolve twice rejected"            409 "$(code -u "$S" -X POST "$H/api/timesheets/resolve" -H "$J" -d "$RES")"
eq "close P1"                          CLOSED "$(post "$A" /api/payroll/periods/$P1/close | py "d['status']")"
eq "Alice regular min"                 960 "$(adj 10 regularDeltaMinutes)"
eq "Alice OT min"                      240 "$(adj 10 otDeltaMinutes)"
eq "Bob regular min (480+150)"         630 "$(adj 20 regularDeltaMinutes)"
eq "Bob OT held at close"                0 "$(adj 20 otDeltaMinutes)"
eq "shadow PIN not paid"                 0 "$(adj 99 regularDeltaMinutes)"
eq "reconcile idempotent"                0 "$(post "$A" /api/payroll/adjustments/reconcile '' | py 'len(d)')"

DEC='{"targetType":"OVERTIME","targetId":"20:2026-10-03","decision":"%s"}'
row(){ py "'%s %s %s'%(d[0]['empCode'],d[0]['regularDeltaMinutes'],d[0]['otDeltaMinutes']) if len(d)==1 else 'rows=%d'%len(d)"; }
eq "approve held OT"                   200 "$(code -u "$S" -X POST "$H/api/audit/decisions" -H "$J" -d "$(printf "$DEC" APPROVED)")"
eq "approve -> +240 OT"                "20 0 240"  "$(post "$A" /api/payroll/adjustments/reconcile '' | row)"
eq "reject after approve"              200 "$(code -u "$S" -X POST "$H/api/audit/decisions" -H "$J" -d "$(printf "$DEC" REJECTED)")"
eq "reject -> clawback -240 OT"        "20 0 -240" "$(post "$A" /api/payroll/adjustments/reconcile '' | row)"
eq "reconcile idempotent again"          0 "$(post "$A" /api/payroll/adjustments/reconcile '' | py 'len(d)')"

PS=$(curl -s -u "$A" "$H/api/payroll/payslips/generate/P1")   # assumes defaults 500/1.5/PT 10000,200
slip(){ echo "$PS" | py "[x['$2'] for x in d if x['empCode']=='$1'][0]"; }
eq "Alice gross"  11000.0 "$(slip 10 grossSalary)"
eq "Alice net"     9397.0 "$(slip 10 netSalary)"
eq "Bob net"       4581.0 "$(slip 20 netSalary)"
eq "no shadow payslip" 0 "$(echo "$PS" | py "len([x for x in d if x['empCode']=='99'])")"
echo "PASS=$PASS FAIL=$FAIL"; [ "$FAIL" -eq 0 ]