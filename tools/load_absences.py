#!/usr/bin/env python3
"""Load inasistencias_justificadas.csv into the ERP through POST /api/absences (stdlib only).

Needs ADMIN_PASSWORD in the environment. Skips rows that already exist (same employee, dates and type),
so it is safe to run twice. The employees must already exist (404 otherwise).
"""
from __future__ import annotations

import argparse
import base64
import csv
import json
import os
import sys
import unicodedata
import urllib.error
import urllib.request

TYPES = {
    "incapacidad medica": "MEDICAL",
    "vacaciones": "VACATION",
    "permiso personal": "PERSONAL",
    "cierre operativo programado": "OPERATIONAL_CLOSURE",
}


def norm(text):
    t = unicodedata.normalize("NFKD", text.strip().lower())
    return "".join(c for c in t if not unicodedata.combining(c))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--file", default="data/inasistencias_justificadas.csv")
    ap.add_argument("--erp", default="http://localhost:8080")
    ap.add_argument("--from", dest="d_from", default="0000-01-01", help="keep rows ending on/after this day")
    ap.add_argument("--to", dest="d_to", default="9999-12-31", help="keep rows starting on/before this day")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    pw = os.environ.get("ADMIN_PASSWORD", "")
    if not pw and not args.dry_run:
        sys.exit("set ADMIN_PASSWORD (source your .env first)")
    auth = "Basic " + base64.b64encode(("admin:" + pw).encode()).decode()

    def call(method, path, body=None):
        req = urllib.request.Request(args.erp + path, method=method,
                                     data=json.dumps(body).encode() if body is not None else None,
                                     headers={"Authorization": auth, "Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=30) as resp:
            return json.load(resp)

    rows = []
    with open(args.file, newline="", encoding="utf-8-sig") as fh:
        for r in csv.DictReader(fh):
            kind = TYPES.get(norm(r["tipo_inasistencia"]))
            if kind is None:
                sys.exit("unknown absence type: %r" % r["tipo_inasistencia"])
            if r["fecha_fin"] < args.d_from or r["fecha_inicio"] > args.d_to:
                continue
            rows.append({"empCode": str(int(r["id_empleado"])), "startDate": r["fecha_inicio"],
                         "endDate": r["fecha_fin"], "type": kind, "note": (r.get("motivo") or "")[:200]})
    print("rows to load: %d" % len(rows))
    created = skipped = failed = 0
    for row in rows:
        label = "%s %s..%s %s" % (row["empCode"], row["startDate"], row["endDate"], row["type"])
        if args.dry_run:
            print("  would post", label)
            continue
        try:
            existing = call("GET", "/api/absences?empCode=" + row["empCode"])
            if any(e["startDate"] == row["startDate"] and e["endDate"] == row["endDate"] and e["type"] == row["type"] for e in existing):
                skipped += 1
                continue
            call("POST", "/api/absences", row)
            created += 1
        except urllib.error.HTTPError as err:
            failed += 1
            print("  FAILED %s -> HTTP %d %s" % (label, err.code, err.read().decode()[:120]))
    if not args.dry_run:
        print("created=%d skipped=%d failed=%d" % (created, skipped, failed))


if __name__ == "__main__":
    main()
