"""MySQL storage. raw_request is append-only; events carry a unique idempotency key (#12)."""
import json
import os
import time
from datetime import datetime, timedelta
from sqlalchemy import (Column, DateTime, Float, Integer, MetaData, String, Table, Text,
                        create_engine, func, insert, select, update)
from sqlalchemy.dialects.mysql import DOUBLE, MEDIUMTEXT
from sqlalchemy.exc import IntegrityError, OperationalError

URL = os.getenv("DATABASE_URL", "sqlite:///:memory:")
engine = create_engine(URL, pool_pre_ping=True)
md = MetaData()
BIG = Text().with_variant(MEDIUMTEXT(), "mysql")
TS = Float(53).with_variant(DOUBLE(asdecimal=False), "mysql")

raw_request = Table("raw_request", md,
    Column("id", Integer, primary_key=True), Column("recv_ts", TS, index=True),
    Column("method", String(8)), Column("path", String(64)), Column("query", Text), Column("body", BIG))

att_event = Table("att_event", md,
    Column("id", Integer, primary_key=True), Column("sn", String(32), index=True),
    Column("pin", String(24)), Column("dev_time", DateTime), Column("status", Integer),
    Column("verify", Integer), Column("recv_ts", TS, index=True), 
    Column("corr_time", TS), Column("channel", String(8)),
    Column("idem", String(64), unique=True))

op_event = Table("op_event", md,
    Column("id", Integer, primary_key=True), Column("sn", String(32), index=True),
    Column("op", Integer), Column("adm", Integer), Column("dev_time", DateTime),
    Column("o1", Integer), Column("o2", Integer), Column("o3", Integer), Column("o4", Integer),
    Column("recv_ts", TS, index=True), Column("corr_time", TS), Column("idem", String(64), unique=True))

heartbeat = Table("heartbeat", md,
    Column("id", Integer, primary_key=True), Column("sn", String(32), index=True), Column("recv_ts", TS))

snapshot = Table("snapshot", md,
    Column("id", Integer, primary_key=True), Column("sn", String(32), index=True), Column("recv_ts", TS),
    Column("ver", String(40)), Column("users", Integer), Column("fps", Integer),
    Column("records", Integer), Column("ip", String(40)), Column("att_count", Integer))

flag = Table("flag", md,
    Column("id", Integer, primary_key=True), Column("sn", String(32), index=True),
    Column("ts", TS, index=True), Column("kind", String(40)), Column("severity", String(8)),
    Column("detail", Text))

device_cmd = Table("device_cmd", md,
    Column("id", Integer, primary_key=True, autoincrement=True),
    Column("sn", String(32), index=True),
    Column("cmd_string", Text),
    Column("status", String(16), default="PENDING", index=True),
    Column("created_ts", TS),
    Column("executed_ts", TS, nullable=True))

audit_decision = Table("audit_decision", md,
    Column("id", Integer, primary_key=True, autoincrement=True),
    Column("target_type", String(32), nullable=False),
    Column("target_id", String(64), nullable=False),
    Column("decision", String(32), nullable=False),
    Column("supervisor_id", String(64), nullable=False),
    Column("resolution_note", Text),
    Column("feature_vector_json", Text),
    Column("decided_at", DateTime, nullable=False))

def init():
    for _ in range(20):
        try:
            md.create_all(engine)
            return
        except OperationalError:
            time.sleep(2)
    md.create_all(engine)

def add_raw(recv_ts, method, path, q, body):
    with engine.begin() as c:
        c.execute(insert(raw_request).values(recv_ts=recv_ts, method=method, path=path,
                                             query=json.dumps(q), body=body))

def _add_rows(table, sn, rows, recv_ts, cols, extra=None):
    new = []
    for r in rows:
        vals = {k: r[k] for k in cols}
        try:
            with engine.begin() as c:
                c.execute(insert(table).values(sn=sn, recv_ts=recv_ts, idem=r["idem"], **(extra or {}), **vals))
            new.append(r)
        except IntegrityError:
            pass
    return new

def add_att(sn, rows, recv_ts, channel="push"):
    return _add_rows(att_event, sn, rows, recv_ts, ("pin", "dev_time", "status", "verify", "corr_time"), {"channel": channel})

def add_op(sn, rows, recv_ts):
    return _add_rows(op_event, sn, rows, recv_ts, ("op", "adm", "dev_time", "o1", "o2", "o3", "o4", "corr_time"))

def att_count(sn):
    with engine.connect() as c:
        return c.execute(select(func.count()).select_from(att_event).where(att_event.c.sn == sn)).scalar() or 0

def add_heartbeat(sn, ts):
    with engine.begin() as c:
        c.execute(insert(heartbeat).values(sn=sn, recv_ts=ts))

def last_heartbeat(sn):
    with engine.connect() as c:
        return c.execute(select(func.max(heartbeat.c.recv_ts)).where(heartbeat.c.sn == sn)).scalar()

def add_snapshot(sn, ts, info, att_n):
    with engine.begin() as c:
        c.execute(insert(snapshot).values(sn=sn, recv_ts=ts, ver=info["ver"], users=info["users"],
                                          fps=info["fps"], records=info["records"], ip=info["ip"], att_count=att_n))

def last_snapshot(sn):
    with engine.connect() as c:
        r = c.execute(select(snapshot).where(snapshot.c.sn == sn).order_by(snapshot.c.id.desc()).limit(1)).first()
    return None if r is None else dict(records=r.records, users=r.users, fps=r.fps, att_count=r.att_count)

def recent_offsets(sn, off_s, n=7):
    rows = []
    with engine.connect() as c:
        for t in (att_event, op_event):
            rows += c.execute(select(t.c.dev_time, t.c.recv_ts).where(t.c.sn == sn)
                              .order_by(t.c.id.desc()).limit(n)).all()
    rows.sort(key=lambda r: r.recv_ts, reverse=True)
    return [(r.dev_time - datetime(1970, 1, 1)).total_seconds() - off_s - r.recv_ts
            for r in rows[:n]]

def add_flags(sn, flags):
    if not flags:
        return
    with engine.begin() as c:
        for f in flags:
            c.execute(insert(flag).values(sn=sn, ts=f["ts"], kind=f["kind"], severity=f["severity"],
                                          detail=json.dumps(f["detail"])))

def flags_between(sn, t0, t1):
    with engine.connect() as c:
        rows = c.execute(select(flag).where(flag.c.sn == sn, flag.c.ts >= t0, flag.c.ts < t1)
                         .order_by(flag.c.ts)).all()
    return [dict(kind=r.kind, severity=r.severity, ts=r.ts, detail=json.loads(r.detail)) for r in rows]

def recent_flags(sn, limit=50):
    with engine.connect() as c:
        rows = c.execute(select(flag).where(flag.c.sn == sn).order_by(flag.c.id.desc()).limit(limit)).all()
    return [dict(kind=r.kind, severity=r.severity, ts=r.ts, detail=json.loads(r.detail)) for r in rows]

def enqueue_device_cmd(sn, cmd_str, ts):
    with engine.begin() as c:
        c.execute(insert(device_cmd).values(sn=sn, cmd_string=cmd_str, status="PENDING", created_ts=ts))

def fetch_and_claim_pending_cmd(sn, ts):
    with engine.begin() as c:
        cmd = c.execute(
            select(device_cmd)
            .where(device_cmd.c.sn == sn, device_cmd.c.status == "PENDING")
            .order_by(device_cmd.c.id.asc())
            .limit(1)
        ).first()

        if cmd:
            c.execute(
                update(device_cmd)
                .where(device_cmd.c.id == cmd.id)
                .values(status="SENT", executed_ts=ts)
            )
            return cmd.id, cmd.cmd_string
    return None, None

def update_cmd_result(cmd_id, return_code, ts):
    status = "COMPLETED" if str(return_code).strip() == "0" else "FAILED"
    with engine.begin() as c:
        c.execute(
            update(device_cmd)
            .where(device_cmd.c.id == cmd_id)
            .values(status=status, executed_ts=ts)
        )

def fetch_supervisor_audit_decisions():
    with engine.connect() as c:
        try:
            # P0-2 Fix: Select only the latest row per target to prevent duplicate/conflicting labels
            subq = select(func.max(audit_decision.c.id)).group_by(audit_decision.c.target_type, audit_decision.c.target_id)
            res = c.execute(select(audit_decision).where(audit_decision.c.id.in_(subq))).all()
            return [
                dict(
                    id=r.id, target_type=r.target_type, target_id=r.target_id,
                    decision=r.decision, feature_vector_json=r.feature_vector_json, decided_at=r.decided_at
                )
                for r in res
            ]
        except Exception:
            return []

def retroactive_corr_time_update(sn, start_recv_ts, base, off_s):
    with engine.connect() as c:
        atts = c.execute(select(att_event.c.id, att_event.c.dev_time).where(att_event.c.sn == sn, att_event.c.recv_ts >= start_recv_ts)).all()
        ops = c.execute(select(op_event.c.id, op_event.c.dev_time).where(op_event.c.sn == sn, op_event.c.recv_ts >= start_recv_ts)).all()
    with engine.begin() as c:
        for r in atts:
            ct = (r.dev_time - datetime(1970, 1, 1)).total_seconds() - off_s - base
            c.execute(update(att_event).where(att_event.c.id == r.id).values(corr_time=ct))
        for r in ops:
            ct = (r.dev_time - datetime(1970, 1, 1)).total_seconds() - off_s - base
            c.execute(update(op_event).where(op_event.c.id == r.id).values(corr_time=ct))

def recent_gaps(sn, n=500):
    with engine.connect() as c:
        rows = c.execute(select(flag.c.detail).where(flag.c.sn == sn, flag.c.kind == "heartbeat_gap")
                         .order_by(flag.c.id.desc()).limit(n)).all()
    out = []
    for (d,) in rows:
        try:
            j = json.loads(d)
            out.append((j["interval_start"], j["interval_end"]))
        except Exception:
            pass
    return out[::-1]


def quarantine_backdated_punch(sn, punch_recv_ts, punch_dev_epoch, off_s):
    """A backdated punch keeps the time it ARRIVED, not the time the device claimed."""
    dev_dt = datetime(1970, 1, 1) + timedelta(seconds=round(punch_dev_epoch + off_s))
    with engine.begin() as c:
        c.execute(update(att_event)
                  .where(att_event.c.sn == sn, att_event.c.recv_ts == punch_recv_ts, att_event.c.dev_time == dev_dt)
                  .values(corr_time=punch_recv_ts))
