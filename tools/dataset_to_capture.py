#!/usr/bin/env python3
"""Convert the Kaggle "Employee Time Clock Data for HR Analytics" CSV into a replay capture.

Output lines have the same shape as integrity-service/app/sample_capture.jsonl, so they can be
fed through the real pipeline:  docker compose exec integrity python -m app.replay /srv/app/<file>

Honest scope: the dataset has punches only. Heartbeats, INFO record counts, outages and attacks
are SYNTHESISED here (seeded, logged). Results are injection-based, not field accuracy.
Only the Python standard library is used.
"""
from __future__ import annotations

import argparse
import csv
import json
import os
import random
import sys
from datetime import datetime, timedelta

EPOCH = datetime(1970, 1, 1)
FMT = "%Y-%m-%d %H:%M:%S"
DEPT_EN = {
    "Producción": "Production",
    "Ingeniería y Calidad": "Engineering and Quality",
    "Administración": "Administration",
    "Dirección": "Management",
    "Operaciones": "Operations",
}
STATUS = {"entrada": 0, "salida": 1}
BASE_RECORDS = 1000
ATTACK_KIND = {"clock_jump": "clock_jump", "backdated": "backdated_punch", "deletion": "records_dropped"}


def parse_dt(text):
    return datetime.strptime(text.strip()[:19], FMT)


def to_epoch(local_dt, off_s):
    return (local_dt - EPOCH).total_seconds() - off_s


def parse_inject(spec):
    out = {}
    for part in filter(None, (spec or "").split(",")):
        name, _, count = part.partition("=")
        name = name.strip()
        if name not in ATTACK_KIND:
            sys.exit("unknown injection type: %s (use clock_jump, backdated, deletion)" % name)
        out[name] = int(count or 1)
    return out


def parse_outages(values):
    res = []
    for v in values or []:
        a, _, b = v.partition("/")
        start, end = parse_dt(a.replace("T", " ")), parse_dt(b.replace("T", " "))
        if end <= start:
            sys.exit("outage end must be after start: %s" % v)
        res.append((start, end))
    return res


def in_outage(dt, outages):
    return any(a <= dt <= b for a, b in outages)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--input", required=True, help="dataset CSV (the .xls file is plain CSV text)")
    ap.add_argument("--serial", required=True, help="terminal serial; must be in AUTHORIZED_SERIALS for live use")
    ap.add_argument("--from", dest="date_from", required=True, help="first day, YYYY-MM-DD")
    ap.add_argument("--to", dest="date_to", required=True, help="last day inclusive, YYYY-MM-DD")
    ap.add_argument("--out", required=True, help="capture .jsonl to write")
    ap.add_argument("--employees-out", help="employee list .json to write")
    ap.add_argument("--truth-out", help="reference shifts .csv (window rule) to write")
    ap.add_argument("--injections-out", help="injection log .json (written when --inject is used)")
    ap.add_argument("--inject", default="", help="e.g. clock_jump=3,backdated=3,deletion=3")
    ap.add_argument("--outage", action="append", help="START/END local, e.g. 2025-11-10T12:00:00/2025-11-10T12:20:00 (repeatable)")
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--utc-offset-min", type=int, default=int(os.getenv("SITE_UTC_OFFSET_MIN", "330")))
    ap.add_argument("--heartbeat-interval", type=float, default=30.0)
    ap.add_argument("--info-interval", type=float, default=900.0)
    ap.add_argument("--min-spacing-s", type=float, default=1.0, help="min seconds between consecutive punches (dataset has 30 that are closer than 0.8s)")
    ap.add_argument("--shift-window-hours", type=float, default=14.0, help="reference shift grouping window for --truth-out")
    args = ap.parse_args()

    rnd = random.Random(args.seed)
    off_s = args.utc_offset_min * 60
    d0 = datetime.strptime(args.date_from, "%Y-%m-%d")
    d1 = datetime.strptime(args.date_to, "%Y-%m-%d") + timedelta(days=1)
    outages = parse_outages(args.outage)
    inject = parse_inject(args.inject)

    # ---- read punches ------------------------------------------------------------------
    employees, punches = {}, []
    with open(args.input, newline="", encoding="utf-8-sig") as fh:
        for row in csv.DictReader(fh):
            dt = parse_dt(row["marca"])
            pin = str(int(row["id_empleado"]))
            employees.setdefault(pin, {"empCode": pin, "fullName": row["nombre"].strip(),
                                       "department": DEPT_EN.get(row["depto"].strip(), row["depto"].strip())})
            if d0 <= dt < d1:
                label = row["etiqueta"].strip()
                punches.append({"pin": pin, "true": dt, "dev": dt, "status": STATUS.get(label, 0), "label": label})
    if not punches:
        sys.exit("no punches in the requested range")
    punches.sort(key=lambda p: (p["true"], p["pin"]))
    # a terminal cannot register two punches within ~1 s: nudge later ones forward
    for prev, cur in zip(punches, punches[1:]):
        gap = (cur["true"] - prev["true"]).total_seconds()
        if gap < args.min_spacing_s:
            cur["true"] = prev["true"] + timedelta(seconds=args.min_spacing_s)
            cur["dev"] = cur["true"]

    # ---- receive time (late delivery for punches made during an outage) ---------------
    late_counter = {}
    for p in punches:
        p["recv"] = to_epoch(p["true"], off_s) + rnd.uniform(0.1, 1.5)
        for a, b in outages:
            if a <= p["true"] <= b:
                n = late_counter.get(b, 0)
                late_counter[b] = n + 1
                p["recv"] = to_epoch(b, off_s) + 2.0 + n * 1.2
                p["late"] = True
                break
    punches.sort(key=lambda p: p["recv"])

    # ---- attack injection ---------------------------------------------------------------
    log, used_days = [], set()
    deletions = []  # (recv_epoch, dropped)

    def pick(min_tail):
        for _ in range(200):
            i = rnd.randrange(0, max(1, len(punches) - min_tail))
            p = punches[i]
            day = p["true"].date()
            if any(abs((day - u).days) < 2 for u in used_days):
                continue
            window = punches[i:i + min_tail + 1]
            if any(w.get("late") or in_outage(w["true"], outages) or w.get("inj") for w in window):
                continue
            if i + min_tail >= len(punches):
                continue
            used_days.add(day)
            return i
        sys.exit("could not place an injection; use a longer date range or fewer injections")

    for kind, count in inject.items():
        for _ in range(count):
            if kind == "clock_jump":
                i = pick(6)
                shift_s = rnd.choice([-1, 1]) * rnd.uniform(3600, 11 * 3600)
                for k in range(3):
                    punches[i + k]["dev"] = punches[i + k]["true"] + timedelta(seconds=shift_s)
                    punches[i + k]["inj"] = kind
                log.append({"type": kind, "expected_flag": ATTACK_KIND[kind], "t": punches[i]["recv"],
                            "local": punches[i]["true"].strftime(FMT), "shift_hours": round(shift_s / 3600, 2),
                            "affected_punches": 3, "pins": sorted({punches[i + k]["pin"] for k in range(3)})})
            elif kind == "backdated":
                i = pick(6)
                for _try in range(50):
                    h = rnd.uniform(1.0, 8.0) * 3600
                    lo = punches[i]["true"] - timedelta(seconds=h)
                    if not any(a <= punches[i]["true"] and b >= lo for a, b in outages):
                        break
                punches[i]["dev"] = punches[i]["true"] - timedelta(seconds=h)
                punches[i]["inj"] = kind
                log.append({"type": kind, "expected_flag": ATTACK_KIND[kind], "t": punches[i]["recv"],
                            "local": punches[i]["true"].strftime(FMT), "backdated_hours": round(h / 3600, 2),
                            "pins": [punches[i]["pin"]], "punch_status": punches[i]["status"]})
            else:  # deletion
                i = pick(2)
                dropped = rnd.randint(1, 20)
                punches[i]["inj"] = kind
                deletions.append((punches[i]["recv"], dropped))
                log.append({"type": kind, "expected_flag": ATTACK_KIND[kind], "t": punches[i]["recv"],
                            "local": punches[i]["true"].strftime(FMT), "records_dropped": dropped})

    # ---- build event stream -----------------------------------------------------------
    events = []  # (t, priority, kind, payload)
    for p in punches:
        body = "%s\t%s\t%d\t1\n" % (p["pin"], p["dev"].strftime(FMT), p["status"])
        events.append((p["recv"], 0, "att", body))
    t, end_t = to_epoch(d0, off_s), to_epoch(d1, off_s)
    out_epochs = [(to_epoch(a, off_s), to_epoch(b, off_s)) for a, b in outages]
    last_resume = None
    while t < end_t:
        silent = any(a <= t <= b for a, b in out_epochs)
        if not silent:
            events.append((t, 1, "hb", None))
        t += args.heartbeat_interval + rnd.uniform(-1.5, 1.5)
    for a, b in out_epochs:  # reconnect heartbeat so the gap is recorded
        events.append((b + 1.0, 1, "hb", None))
    t = to_epoch(d0, off_s) + 5
    while t < end_t:
        if not any(a <= t <= b for a, b in out_epochs):
            events.append((t, 2, "info", None))
        t += args.info_interval
    events.sort(key=lambda e: (e[0], e[1]))

    users = len(employees)
    count, lines = 0, []
    for t, _prio, kind, payload in events:
        if kind == "att":
            count += 1
            lines.append({"t": round(t, 6), "m": "POST", "path": "cdata.aspx",
                          "q": {"SN": args.serial, "table": "ATTLOG", "Stamp": "9999"}, "body": payload})
        elif kind == "hb":
            lines.append({"t": round(t, 6), "m": "GET", "path": "getrequest.aspx", "q": {"SN": args.serial}, "body": ""})
        else:
            dropped = sum(d for dt_, d in deletions if t >= dt_)
            info = "Ver 8.0.4.3-20190123,%d,%d,%d,192.168.1.201,10,-1,0,0,100" % (users, users, BASE_RECORDS + count - dropped)
            lines.append({"t": round(t, 6), "m": "GET", "path": "getrequest.aspx", "q": {"SN": args.serial, "INFO": info}, "body": ""})

    with open(args.out, "w", encoding="utf-8") as fh:
        for ln in lines:
            fh.write(json.dumps(ln, ensure_ascii=False) + "\n")

    if args.employees_out:
        with open(args.employees_out, "w", encoding="utf-8") as fh:
            json.dump(sorted(employees.values(), key=lambda e: int(e["empCode"])), fh, ensure_ascii=False, indent=2)

    if args.truth_out:  # reference shifts from the dataset's TRUE times (window rule)
        window = timedelta(hours=args.shift_window_hours)
        by_pin = {}
        for p in sorted(punches, key=lambda x: x["true"]):
            by_pin.setdefault(p["pin"], []).append(p["true"])
        with open(args.truth_out, "w", newline="", encoding="utf-8") as fh:
            w = csv.writer(fh)
            w.writerow(["empCode", "shiftDate", "firstIn", "lastOut", "hours", "missingOut"])
            for pin, ts in sorted(by_pin.items(), key=lambda kv: int(kv[0])):
                i = 0
                while i < len(ts):
                    j = i
                    while j + 1 < len(ts) and ts[j + 1] - ts[i] <= window:
                        j += 1
                    first, last = ts[i], ts[j]
                    w.writerow([pin, first.date().isoformat(), first.strftime(FMT),
                                last.strftime(FMT) if j > i else "", round((last - first).total_seconds() / 3600, 2) if j > i else 0,
                                "false" if j > i else "true"])
                    i = j + 1

    if inject and args.injections_out:
        meta = {"serial": args.serial, "seed": args.seed, "utc_offset_min": args.utc_offset_min,
                "from": args.date_from, "to": args.date_to, "injections": log}
        with open(args.injections_out, "w", encoding="utf-8") as fh:
            json.dump(meta, fh, indent=2)

    print("punches=%d heartbeats=%d info=%d lines=%d injections=%d outages=%d late_punches=%d" % (
        len(punches), sum(1 for e in events if e[2] == "hb"), sum(1 for e in events if e[2] == "info"),
        len(lines), len(log), len(outages), sum(1 for p in punches if p.get("late"))))


if __name__ == "__main__":
    main()
