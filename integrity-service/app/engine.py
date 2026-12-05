"""Trust engine: pure logic, no DB."""
import json
import os
import statistics
from collections import defaultdict, deque
from datetime import datetime

EPOCH = datetime(1970, 1, 1)
TOL = float(os.getenv("CLOCK_TOLERANCE_NOISE_S", "5.0"))
HB_GAP = float(os.getenv("HEARTBEAT_GAP_S", "60.0"))
GRACE = float(os.getenv("RECORD_COUNT_GRACE_S", "20.0"))
MIN_INTER_PUNCH_INTERVAL_S = float(os.getenv("MIN_INTER_PUNCH_INTERVAL_S", "0.8"))
MIN_CADENCE_VARIANCE = float(os.getenv("MIN_CADENCE_VARIANCE", "0.05"))
LATE_SUSPECT_S = float(os.getenv("LATE_SUSPECT_S", "300.0"))

DEFAULT_OP_FLAGS = {
    0: ("device_start", "info"), 1: ("device_shutdown", "info"),
    9: ("user_deleted", "medium"), 13: ("device_data_cleared", "high"),
    21: ("device_time_set", "medium"), 23: ("entry_exit_records_cleared", "high"),
    24: ("admin_privilege_cleared", "high"),
}

_custom_op = os.getenv("CUSTOM_OP_FLAGS_JSON")
if _custom_op:
    try:
        OP_FLAGS = {int(k): tuple(v) for k, v in json.loads(_custom_op).items()}
    except Exception:
        OP_FLAGS = DEFAULT_OP_FLAGS
else:
    OP_FLAGS = DEFAULT_OP_FLAGS

def F(kind, sev, ts, **detail):
    return {"kind": kind, "severity": sev, "ts": ts, "detail": detail}

class ClockWitness:
    def __init__(self):
        self.base = None
        self.recent = deque(maxlen=7)
        self.pending = None
        self.boot = []

    def seed(self, offsets):
        if offsets:
            self.recent.extend(offsets)
            self.base = statistics.median(self.recent)

    def _accept(self, o):
        self.recent.append(o)
        self.base = statistics.median(self.recent)

    def feed(self, recv_ts, dev_epoch, gaps):
        o = dev_epoch - recv_ts
        out = []
        if self.base is None:
            if self.boot and abs(o - self.boot[-1]) <= TOL:
                self.recent.extend([self.boot[-1], o])
                self.base = statistics.median(self.recent)
                for b in self.boot[:-1]:
                    d = b - self.base
                    if d < -TOL:
                        out.append(("late_delivery", {"delay_s": round(-d, 1)}))
                    elif d > TOL:
                        out.append(("future_stamp", {"delta_s": round(d, 1)}))
                self.boot = []
            else:
                self.boot = (self.boot + [o])[-20:]
            return out
            
        p = self.pending
        if p:
            po, prts, pd = p
            if abs(recv_ts - prts) <= 0.5 and abs(o - self.base) > TOL:
                return out
            if abs(o - self.base) <= TOL:
                delay = round(-pd, 1)
                if delay > LATE_SUSPECT_S:
                    covered = any(gs - TOL <= prts + pd <= ge + TOL for gs, ge in gaps)
                    out.append(("late_delivery" if covered else "backdated_punch", {"delay_s": delay, "covered": covered, "punch_recv_ts": prts, "punch_dev_epoch": po + prts}))
                else:
                    out.append(("late_delivery" if pd < 0 else "future_stamp", {"delta_s": round(pd, 1)}))
                    
                out.append(("retroactive_correction", {"start_ts": prts, "base": self.base}))
                self.pending = None
                self._accept(o)
                return out
                
            if abs(o - po) <= TOL:
                out.append(("clock_jump", {"delta_s": round(po - self.base, 1)}))
                self.recent.clear()
                self.recent.extend([po, o])
                self.base = statistics.median(self.recent)
                out.append(("retroactive_correction", {"start_ts": prts, "base": self.base}))
                self.pending = None
                return out
                
            out.append(("unstable_offset", {"delta_s": round(pd, 1)}))
            self.pending = None
            
        d = o - self.base
        if abs(d) <= TOL:
            self._accept(o)
        else:
            self.pending = (o, recv_ts, d)
        return out

class ProvenanceTracker:
    def __init__(self):
        self.hb_deltas = deque(maxlen=10)
        self.last_punch_time = None

    def record_heartbeat(self, delta_s):
        if delta_s > 0:
            self.hb_deltas.append(delta_s)

    def evaluate_cadence(self):
        if len(self.hb_deltas) >= 5:
            variance = statistics.pvariance(self.hb_deltas)
            if variance < MIN_CADENCE_VARIANCE:
                return True, round(variance, 4)
        return False, 0.0

    def evaluate_punch_feasibility(self, dev_time):
        flags = []
        if self.last_punch_time is not None:
            diff = (dev_time - self.last_punch_time).total_seconds()
            if 0.0 <= diff < MIN_INTER_PUNCH_INTERVAL_S:
                flags.append(("impossible_throughput", {"interval_s": round(diff, 3)}))
        self.last_punch_time = dev_time
        return flags

class Engine:
    def __init__(self, site_off_s, start_ts):
        self.off = site_off_s
        self.start_ts = start_ts
        self.cw = defaultdict(ClockWitness)
        self.prov = defaultdict(ProvenanceTracker)
        self.hb = {}
        self.gaps = defaultdict(lambda: deque(maxlen=500))
        self.snap = {}
        self.snap_pending = {}
        self.ops = defaultdict(lambda: deque(maxlen=100))

    def hydrate(self, sn, last_hb, last_snap, offsets):
        if last_hb:
            self.hb[sn] = last_hb
        if last_snap:
            self.snap[sn] = last_snap
        self.cw[sn].seed(offsets)

    def _clock(self, sn, dev_time, recv_ts):
        dev_epoch = (dev_time - EPOCH).total_seconds() - self.off
        flags = []
        for kind, d in self.cw[sn].feed(recv_ts, dev_epoch, self.gaps[sn]):
            if kind == "clock_jump":
                d["op21_nearby"] = any(op == 21 and 0 <= recv_ts - ts <= 120 for op, ts in self.ops[sn])
                flags.append(F(kind, "high", recv_ts, **d))
            elif kind == "backdated_punch":
                flags.append(F(kind, "high", recv_ts, **d))
            elif kind == "late_delivery":
                flags.append(F(kind, "info", recv_ts, **d))
            elif kind == "retroactive_correction":
                flags.append(F(kind, "system", recv_ts, **d))
            else:
                flags.append(F(kind, "medium", recv_ts, **d))
        return flags

    def att(self, sn, rows, recv_ts):
        flags = []
        for r in sorted(rows, key=lambda r: r["dev_time"]):
            feasibility_alerts = self.prov[sn].evaluate_punch_feasibility(r["dev_time"])
            for kind, detail in feasibility_alerts:
                flags.append(F(kind, "high", recv_ts, pin=r["pin"], **detail))
            flags += self._clock(sn, r["dev_time"], recv_ts)
        return flags

    def op(self, sn, rows, recv_ts):
        flags = []
        for r in sorted(rows, key=lambda r: r["dev_time"]):
            self.ops[sn].append((r["op"], recv_ts))
            if r["op"] in OP_FLAGS:
                kind, sev = OP_FLAGS[r["op"]]
                flags.append(F(kind, sev, recv_ts, op=r["op"], adm=r["adm"], dev_time=str(r["dev_time"])))
            flags += self._clock(sn, r["dev_time"], recv_ts)
        return flags

    def heartbeat(self, sn, recv_ts):
        prev = self.hb.get(sn)
        self.hb[sn] = recv_ts
        flags = []
        if prev is not None:
            delta = recv_ts - prev
            self.prov[sn].record_heartbeat(delta)
            synthetic_detected, variance = self.prov[sn].evaluate_cadence()
            if synthetic_detected:
                flags.append(F("synthetic_cadence_detected", "info", recv_ts, variance=variance))
            if delta > HB_GAP:
                self.gaps[sn].append((prev, recv_ts))
                cause = "server_restart" if prev < self.start_ts <= recv_ts else "device_or_network_offline"
                flags.append(F("heartbeat_gap", "info" if cause == "server_restart" else "medium", recv_ts,
                               gap_s=round(delta, 1), cause=cause, interval_start=prev, interval_end=recv_ts))
        return flags

    def _recent_op(self, sn, ops, recv_ts, window=300):
        return any(op in ops and 0 <= recv_ts - ts <= window for op, ts in self.ops[sn])

    def info(self, sn, info, recv_ts, att_count):
        flags = []
        cur = dict(records=info["records"], users=info["users"], fps=info["fps"], att_count=att_count)
        b = self.snap.get(sn)
        if b is None:
            self.snap[sn] = cur
            return flags
        
        if info["users"] < b["users"] or info["fps"] < b["fps"]:
            explained = self._recent_op(sn, (9, 10), recv_ts)
            flags.append(F("users_decreased", "medium" if explained else "high", recv_ts,
                           users=[b["users"], info["users"]], fps=[b["fps"], info["fps"]], explained=explained))
        if info["users"] > b["users"] or info["fps"] > b["fps"]:
            explained = self._recent_op(sn, (6, 7, 8, 30), recv_ts)
            flags.append(F("users_increased", "info" if explained else "medium", recv_ts,
                           users=[b["users"], info["users"]], fps=[b["fps"], info["fps"]], explained=explained))
                           
        b = dict(b, users=cur["users"], fps=cur["fps"])
        expected = b["records"] + (att_count - b["att_count"])
        obs = info["records"]
        
        if obs == expected:
            self.snap_pending.pop(sn, None)
            self.snap[sn] = cur
        else:
            p = self.snap_pending.get(sn)
            if p is None:
                self.snap_pending[sn] = recv_ts
                self.snap[sn] = b
            elif recv_ts - p > GRACE:
                dropped = obs < expected
                flags.append(F("records_dropped" if dropped else "unseen_records",
                               "high" if dropped else "medium", recv_ts,
                               expected=expected, observed=obs, gap=obs - expected,
                               explained=self._recent_op(sn, (13, 23), recv_ts)))
                self.snap_pending.pop(sn, None)
                self.snap[sn] = cur
            else:
                self.snap[sn] = b
        return flags

    def flush(self):
        out = []
        for sn, cw in self.cw.items():
            if cw.pending:
                out.append((sn, F("unconfirmed_jump", "info", cw.pending[1], delta_s=round(cw.pending[2], 1))))
                cw.pending = None
        return out