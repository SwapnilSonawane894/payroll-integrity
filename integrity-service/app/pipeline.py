import os
import time
from datetime import datetime, timezone
from . import parse, store
from .engine import Engine

OFFSET_S = int(os.getenv("SITE_UTC_OFFSET_MIN", "330")) * 60
E = Engine(OFFSET_S, time.time())
_hydrated = set()
IS_REPLAY_MODE = False

def _hydrate(sn):
    if sn in _hydrated:
        return
    _hydrated.add(sn)
    E.hydrate(sn, store.last_heartbeat(sn), store.last_snapshot(sn), store.recent_offsets(sn, OFFSET_S))
    E.gaps[sn].extend(store.recent_gaps(sn))

def _get_corr_time(sn, dev_time, recv_ts):
    base = E.cw[sn].base
    dev_epoch = (dev_time - datetime(1970, 1, 1)).total_seconds() - OFFSET_S
    if base is not None:
        return dev_epoch - base
    return recv_ts

def ingest(method, path, q, body, recv_ts):
    store.add_raw(recv_ts, method, path, q, body)
    name, sn = path.split(".")[0], q.get("SN", "")
    if not sn:
        return []
    _hydrate(sn)
    flags = []

    if name == "getrequest":
        hb_flags = E.heartbeat(sn, recv_ts)
        flags += hb_flags
        store.add_heartbeat(sn, recv_ts)

        if not IS_REPLAY_MODE:
            for f in hb_flags:
                if f.get("kind") == "heartbeat_gap" and f.get("detail", {}).get("cause") != "server_restart":
                    gap_seconds = f.get("detail", {}).get("gap_s", 60.0)
                    t_end_dt = datetime.fromtimestamp(recv_ts + OFFSET_S, tz=timezone.utc)
                    t_start_dt = datetime.fromtimestamp(recv_ts - gap_seconds + OFFSET_S, tz=timezone.utc)
                    cmd = f"DATA QUERY ATTLOG StartTime={t_start_dt.strftime('%Y-%m-%d %H:%M:%S')}\tEndTime={t_end_dt.strftime('%Y-%m-%d %H:%M:%S')}"
                    store.enqueue_device_cmd(sn, cmd, recv_ts)

        if q.get("INFO"):
            info = parse.parse_info(q["INFO"])
            if info:
                n = store.att_count(sn)
                flags += E.info(sn, info, recv_ts, n)
                store.add_snapshot(sn, recv_ts, info, n)

    elif name == "cdata" and method == "POST":
        table = q.get("table")
        if table == "ATTLOG":
            parsed = parse.parse_attlog(sn, body)
            for r in parsed:
                r["corr_time"] = _get_corr_time(sn, r["dev_time"], recv_ts)
            flags += E.att(sn, store.add_att(sn, parsed, recv_ts, channel="push"), recv_ts)
        elif table == "OPERLOG":
            parsed = parse.parse_oplog(sn, body)
            for r in parsed:
                r["corr_time"] = _get_corr_time(sn, r["dev_time"], recv_ts)
            flags += E.op(sn, store.add_op(sn, parsed, recv_ts), recv_ts)

    clean_flags = []
    for f in flags:
        if f.get("kind") == "retroactive_correction":
            d = f["detail"]
            store.retroactive_corr_time_update(sn, d["start_ts"], d["base"], OFFSET_S)
        else:
            clean_flags.append(f)

    for f in clean_flags:  # after the retroactive updates, so they cannot overwrite it
        d = f.get("detail", {})
        if f.get("kind") == "backdated_punch" and "punch_recv_ts" in d:
            store.quarantine_backdated_punch(sn, d["punch_recv_ts"], d["punch_dev_epoch"], OFFSET_S)

    store.add_flags(sn, clean_flags)
    return clean_flags

def get_pending_command(sn, ts):
    return store.fetch_and_claim_pending_cmd(sn, ts)

def flush():
    out = E.flush()
    clean_flags = []
    for sn, f in out:
        if f.get("kind") == "retroactive_correction":
            d = f["detail"]
            store.retroactive_corr_time_update(sn, d["start_ts"], d["base"], OFFSET_S)
        else:
            clean_flags.append(f)
            store.add_flags(sn, [f])
    return out