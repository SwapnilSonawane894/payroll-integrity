#!/usr/bin/env python3
"""Compare the ERP timesheets with the reference shifts written by dataset_to_capture.py (stdlib only).

Needs ADMIN_PASSWORD in the environment (source your .env). Reads GET /api/timesheets.
The reference uses a 14 h grouping window on the dataset's TRUE times, so a difference means the ERP
grouped or corrected the punches differently. It is a consistency check, not an accuracy figure.
"""
from __future__ import annotations

import argparse
import base64
import csv
import json
import os
import sys
import urllib.request


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--truth", required=True)
    ap.add_argument("--erp", default="http://localhost:8080")
    ap.add_argument("--month", required=True, help="YYYY-MM to compare")
    ap.add_argument("--tolerance-h", type=float, default=0.05)
    ap.add_argument("--show", type=int, default=15)
    args = ap.parse_args()
    pw = os.environ.get("ADMIN_PASSWORD", "")
    if not pw:
        sys.exit("set ADMIN_PASSWORD (source your .env first)")
    req = urllib.request.Request(args.erp + "/api/timesheets", headers={
        "Authorization": "Basic " + base64.b64encode(("admin:" + pw).encode()).decode()})
    erp = json.load(urllib.request.urlopen(req, timeout=120))
    e = {(r["empCode"], r["shiftDate"]): r for r in erp if r["shiftDate"].startswith(args.month)}
    t = {}
    with open(args.truth, newline="", encoding="utf-8") as fh:
        for r in csv.DictReader(fh):
            if r["shiftDate"].startswith(args.month):
                t[(r["empCode"], r["shiftDate"])] = r
    same, diff_hours, missing, extra = 0, [], [], []
    for k, r in t.items():
        if k not in e:
            missing.append(k)
            continue
        eh = float(e[k].get("totalHours") or 0)
        if abs(eh - float(r["hours"])) <= args.tolerance_h and bool(e[k].get("missingOutPunch")) == (r["missingOut"] == "true"):
            same += 1
        else:
            diff_hours.append((k, float(r["hours"]), eh, r["missingOut"], e[k].get("missingOutPunch")))
    extra = [k for k in e if k not in t]
    n = len(t)
    print("reference shifts: %d | ERP shifts: %d" % (n, len(e)))
    print("matching (hours within %.2f h and same missing-out state): %d (%.1f%%)" % (args.tolerance_h, same, 100.0 * same / n if n else 0))
    print("hours or missing-out differ: %d | in reference only: %d | in ERP only: %d" % (len(diff_hours), len(missing), len(extra)))
    for k, th, eh, tm, em in diff_hours[:args.show]:
        print("  differ  %s %s  reference %.2f h (missingOut=%s)  ERP %.2f h (missingOut=%s)" % (k[0], k[1], th, tm, eh, em))
    for k in missing[:args.show]:
        print("  only in reference:", k)
    for k in extra[:args.show]:
        print("  only in ERP:", k)


if __name__ == "__main__":
    main()
