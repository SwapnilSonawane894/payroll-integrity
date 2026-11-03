from collections import Counter
from datetime import datetime


def trust_state(flags):
    sev = {f["severity"] for f in flags}
    state = "red" if "high" in sev else "amber" if "medium" in sev else "green"
    reasons = Counter(f["kind"] for f in flags if f["severity"] in ("high", "medium"))
    return {"state": state, "reasons": dict(reasons)}


def day_bounds(day, off_s):
    """Site-local YYYY-MM-DD -> (start_epoch, end_epoch)."""
    d = datetime.strptime(day, "%Y-%m-%d")
    t0 = (d - datetime(1970, 1, 1)).total_seconds() - off_s
    return t0, t0 + 86400
