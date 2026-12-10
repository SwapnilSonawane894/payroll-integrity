#!/usr/bin/env python3
"""Summarise a live terminal run from the integrity service's raw request log (stdlib only).

The raw log (one JSON object per request) is written by the live /iclock endpoint, lives in the ./data
volume and survives ./reset-db.sh. Pass the log and any rotated copies; they are merged by time.
Usage:  python3 tools/soak_report.py data/raw_requests.jsonl*  [--utc-offset-min 330] [--gap-s 60]
"""
from __future__ import annotations

import argparse
import json
import statistics
import sys
from collections import Counter
from datetime import datetime, timedelta, timezone

FMT = "%Y-%m-%d %H:%M:%S"
EPOCH = datetime(1970, 1, 1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("files", nargs="+")
    ap.add_argument("--utc-offset-min", type=int, default=330)
    ap.add_argument("--gap-s", type=float, default=60.0, help="heartbeat gap threshold")
    ap.add_argument("--serial", help="only this terminal serial")
    args = ap.parse_args()
    off_s = args.utc_offset_min * 60
    rows, bad = [], 0
    for path in args.files:
        with open(path, encoding="utf-8", errors="replace") as fh:
            for line in fh:
                line = line.strip()
                if not line:
                    continue
                try:
                    r = json.loads(line)
                    float(r["t"])
                    rows.append(r)
                except Exception:
                    bad += 1
    if not rows:
        sys.exit("no readable records")
    if args.serial:
        rows = [r for r in rows if r.get("q", {}).get("SN") == args.serial]
    rows.sort(key=lambda r: r["t"])
    site = timezone(timedelta(seconds=off_s))

    def local(t):
        return datetime.fromtimestamp(t, site).strftime(FMT)

    t0, t1 = rows[0]["t"], rows[-1]["t"]
    print("records: %d (unreadable lines: %d)" % (len(rows), bad))
    print("serials:", dict(Counter(r.get("q", {}).get("SN", "?") for r in rows)))
    print("span: %s -> %s  (%.2f h)" % (local(t0), local(t1), (t1 - t0) / 3600))
    kinds = Counter()
    for r in rows:
        name = r["path"].split(".")[0]
        tab = r.get("q", {}).get("table")
        kinds["%s %s%s" % (r["m"], name, "/" + tab if tab else "")] += 1
    print("requests by kind:", dict(kinds))

    hb = [r["t"] for r in rows if r["path"].startswith("getrequest")]
    if len(hb) > 1:
        d = [b - a for a, b in zip(hb, hb[1:])]
        gaps = [(hb[i], d[i]) for i in range(len(d)) if d[i] > args.gap_s]
        srt = sorted(d)
        print("heartbeats: %d | interval median %.1f s, p99 %.1f s, max %.1f s" % (
            len(hb), statistics.median(d), srt[int(0.99 * (len(srt) - 1))], srt[-1]))
        print("heartbeat gaps > %.0f s: %d (total %.0f s)" % (args.gap_s, len(gaps), sum(g for _, g in gaps)))
        for start, g in sorted(gaps, key=lambda x: -x[1])[:5]:
            print("   longest: %s for %.0f s" % (local(start), g))

    punches, pins, offsets, parse_fail = 0, Counter(), [], 0
    for r in rows:
        if r["path"].startswith("cdata") and r.get("q", {}).get("table") == "ATTLOG":
            for line in (r.get("body") or "").splitlines():
                f = line.split("\t")
                if len(f) < 4 or not f[0].strip():
                    continue
                try:
                    dev = datetime.strptime(f[1].strip(), FMT)
                except ValueError:
                    parse_fail += 1
                    continue
                punches += 1
                pins[f[0].strip()] += 1
                offsets.append((dev - EPOCH).total_seconds() - off_s - r["t"])
    print("punches: %d from %d distinct PINs (unparsable lines: %d)" % (punches, len(pins), parse_fail))
    if offsets:
        med = statistics.median(offsets)
        dev = [abs(o - med) for o in offsets]
        print("device clock minus server clock (s): median %.1f, max deviation from median %.1f, over 300 s: %d" % (
            med, max(dev), sum(1 for x in dev if x > 300)))
    ops = Counter()
    for r in rows:
        if r["path"].startswith("cdata") and r.get("q", {}).get("table") == "OPERLOG":
            for line in (r.get("body") or "").splitlines():
                if line.startswith("OPLOG"):
                    try:
                        ops[int(line.split("\t")[0].split()[1])] += 1
                    except (IndexError, ValueError):
                        pass
    print("operation log codes (code: count):", dict(sorted(ops.items())))
    for tag, code in (("clock set (21)", 21), ("user deleted (9)", 9), ("data cleared (13)", 13), ("shutdown (1)", 1), ("start (0)", 0)):
        if ops.get(code):
            print("   %s: %d" % (tag, ops[code]))
    info = [r for r in rows if r.get("q", {}).get("INFO")]
    if info:
        def rec(r):
            try:
                return int(r["q"]["INFO"].split(",")[3])
            except Exception:
                return None
        a, b = rec(info[0]), rec(info[-1])
        print("INFO snapshots: %d | record count %s -> %s" % (len(info), a, b))
    print("\nThis describes traffic only. Flags come from the integrity service (replay this log to see them).")


if __name__ == "__main__":
    main()
