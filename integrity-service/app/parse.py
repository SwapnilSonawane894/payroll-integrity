"""Parsers for the ADMS push payloads (idea #12: idempotency keys)."""
import hashlib
from datetime import datetime

FMT = "%Y-%m-%d %H:%M:%S"


def _dt(s):
    return datetime.strptime(s.strip(), FMT)


def _int(s, default=0):
    try:
        return int(s)
    except (TypeError, ValueError):
        return default


def idem_key(*parts):
    return hashlib.sha256("|".join(str(p) for p in parts).encode()).hexdigest()


def parse_attlog(sn, body):
    """PIN <tab> time <tab> status <tab> verify ..."""
    out = []
    for line in body.splitlines():
        f = line.split("\t")
        if len(f) < 4 or not f[0].strip():
            continue
        try:
            t = _dt(f[1])
        except ValueError:
            continue
        pin, st, vf = f[0].strip(), _int(f[2]), _int(f[3])
        out.append(dict(pin=pin, dev_time=t, status=st, verify=vf,
                        idem=idem_key(sn, pin, t.isoformat(), st, vf)))
    return out


def parse_oplog(sn, body):
    """OPLOG <op> <tab> <adm> <tab> time <tab> obj1..obj4"""
    out = []
    for line in body.splitlines():
        if not line.startswith("OPLOG"):
            continue
        f = line.split("\t")
        head = f[0].split()
        if len(head) < 2 or len(f) < 3:
            continue
        try:
            t = _dt(f[2])
        except ValueError:
            continue
        op, adm = _int(head[1]), _int(f[1])
        o = ([_int(x) for x in f[3:7]] + [0, 0, 0, 0])[:4]
        out.append(dict(op=op, adm=adm, dev_time=t, o1=o[0], o2=o[1], o3=o[2], o4=o[3],
                        idem=idem_key(sn, op, adm, t.isoformat(), *o)))
    return out


def parse_info(s):
    """Ver x,<users?>,<fingerprints?>,<records>,<ip>,... (field meaning partly unverified)."""
    f = s.split(",")
    if len(f) < 5:
        return None
    return dict(ver=f[0].replace("Ver", "").strip(), users=_int(f[1]), fps=_int(f[2]),
                records=_int(f[3]), ip=f[4].strip())
