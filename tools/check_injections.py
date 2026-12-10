#!/usr/bin/env python3
"""Compare the flags the integrity service raised with the injection log (stdlib only).

Needs INTEGRITY_API_KEY in the environment. Uses GET /trust/{sn}/{day}, which returns every flag
for a site-local day, so nothing is cut off by the /flags limit.
Result is an injection-based check on synthetic traffic, not a field accuracy figure.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.request
from datetime import datetime, timedelta

WINDOW_S = {"clock_jump": 6 * 3600, "backdated": 6 * 3600, "deletion": 2 * 3600}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--log", required=True, help="injections .json from dataset_to_capture.py")
    ap.add_argument("--base-url", default="http://localhost:8081")
    args = ap.parse_args()
    key = os.environ.get("INTEGRITY_API_KEY", "").strip()
    if not key:
        sys.exit("set INTEGRITY_API_KEY (source your .env first)")
    meta = json.load(open(args.log))
    sn = meta["serial"]
    day = datetime.strptime(meta["from"], "%Y-%m-%d")
    last = datetime.strptime(meta["to"], "%Y-%m-%d")
    flags = []
    while day <= last + timedelta(days=1):
        req = urllib.request.Request("%s/trust/%s/%s" % (args.base_url, sn, day.strftime("%Y-%m-%d")), headers={"X-API-Key": key})
        with urllib.request.urlopen(req, timeout=30) as resp:
            flags.extend(json.load(resp)["flags"])
        day += timedelta(days=1)
    attack_kinds = {"clock_jump", "backdated_punch", "records_dropped"}
    matched_ids, per_type = set(), {}
    print("%-11s %-19s %-9s %s" % ("type", "local time", "detected", "flag time offset (s)"))
    for inj in meta["injections"]:
        lo, hi = inj["t"] - 5, inj["t"] + WINDOW_S[inj["type"]]
        hits = [f for f in flags if f["kind"] == inj["expected_flag"] and lo <= f["ts"] <= hi]
        for f in hits:
            matched_ids.add(id(f))
        ok = bool(hits)
        per_type.setdefault(inj["type"], [0, 0])
        per_type[inj["type"]][0] += 1
        per_type[inj["type"]][1] += int(ok)
        print("%-11s %-19s %-9s %s" % (inj["type"], inj["local"], "yes" if ok else "NO",
                                       round(min(f["ts"] for f in hits) - inj["t"], 1) if hits else "-"))
    # The "return" flag of a clock jump (device clock back to normal) only fires after two normal
    # punches, which can be many hours later. Attribute it by its size: |delta| equals the injected shift.
    for inj in meta["injections"]:
        if inj["type"] != "clock_jump":
            continue
        target = abs(inj["shift_hours"]) * 3600
        for f in flags:
            d = f["detail"].get("delta_s") if isinstance(f.get("detail"), dict) else None
            if (f["kind"] == "clock_jump" and d is not None and abs(abs(d) - target) <= 300
                    and inj["t"] <= f["ts"] <= inj["t"] + 24 * 3600):
                matched_ids.add(id(f))
    unmatched = [f for f in flags if f["kind"] in attack_kinds and id(f) not in matched_ids]
    print("\nSummary (injected / detected):")
    for k, (n, ok) in per_type.items():
        print("  %-11s %d / %d" % (k, n, ok))
    print("Attack-kind flags not explained by an injection: %d" % len(unmatched))
    for f in unmatched[:20]:
        print("  ", f["kind"], datetime.utcfromtimestamp(f["ts"]).isoformat(), json.dumps(f["detail"])[:100])
    other = {}
    for f in flags:
        if f["kind"] not in attack_kinds:
            other[f["kind"]] = other.get(f["kind"], 0) + 1
    print("Other flag kinds seen:", other or "none")
    print("\nNote: each clock jump raises two flags (jump and return); the return flag is attributed by its size within 24 h.")


if __name__ == "__main__":
    main()
