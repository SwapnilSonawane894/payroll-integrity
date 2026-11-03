"""python -m app.selftest  -> replay the bundled capture through the full pipeline (sqlite in memory)."""
import json
import os
import sys
from collections import Counter

os.environ["DATABASE_URL"] = "sqlite:///:memory:"
from . import pipeline, rules, store  # noqa: E402
from .engine import Engine  # noqa: E402

store.init()
pipeline.E = Engine(pipeline.OFFSET_S, 0)
SN = "BJ2C192260757"
path = os.path.join(os.path.dirname(__file__), "sample_capture.jsonl")
for line in open(path):
    r = json.loads(line)
    pipeline.ingest(r["m"], r["path"], r["q"], r["body"], r["t"])
pipeline.flush()
fl = store.recent_flags(SN, 500)[::-1]
for f in fl:
    print(f["severity"].ljust(6), f["kind"].ljust(20), f["detail"])
c = Counter(f["kind"] for f in fl)
t0, t1 = rules.day_bounds("2026-10-04", pipeline.OFFSET_S)
state = rules.trust_state(store.flags_between(SN, t0, t1))
print("trust 2026-10-04:", state)
expect = {"clock_jump": 3, "device_time_set": 2, "user_deleted": 1, "users_decreased": 1,
          "users_increased": 1, "heartbeat_gap": 3, "device_shutdown": 1, "late_delivery": 1,
          "unstable_offset": 2}
ok = all(c.get(k) == v for k, v in expect.items()) and state["state"] == "red"
print("SELFTEST", "PASS" if ok else "FAIL", dict(c))
sys.exit(0 if ok else 1)
