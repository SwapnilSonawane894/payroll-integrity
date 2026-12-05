#!/usr/bin/env python3
"""Make a punch that raised `backdated_punch` use its ARRIVAL time instead of its claimed device time.

Run from the repo root. Idempotent; stops without writing if an expected line is not found.
Edits integrity-service/app/{engine,store,pipeline}.py and appends one entry to docs/ENGINEERING_LOG.md.
"""
import datetime
import pathlib
import subprocess
import sys

ROOT = pathlib.Path.cwd()
APP = ROOT / "integrity-service" / "app"


def edit(path, pairs, append=None):
    text = path.read_text()
    if "punch_recv_ts" in text or "quarantine_backdated_punch" in text:
        print("already applied:", path.name)
        return None
    for old, new in pairs:
        if text.count(old) != 1:
            sys.exit("ERROR: expected exactly one match in %s for:\n%s" % (path, old))
        text = text.replace(old, new)
    if append:
        text = text.rstrip("\n") + "\n" + append
    return text


engine = edit(APP / "engine.py", [(
    'out.append(("late_delivery" if covered else "backdated_punch", {"delay_s": delay, "covered": covered}))',
    'out.append(("late_delivery" if covered else "backdated_punch", {"delay_s": delay, "covered": covered, '
    '"punch_recv_ts": prts, "punch_dev_epoch": po + prts}))')])

store = edit(APP / "store.py", [("from datetime import datetime\n", "from datetime import datetime, timedelta\n")], append='''

def quarantine_backdated_punch(sn, punch_recv_ts, punch_dev_epoch, off_s):
    """A backdated punch keeps the time it ARRIVED, not the time the device claimed."""
    dev_dt = datetime(1970, 1, 1) + timedelta(seconds=round(punch_dev_epoch + off_s))
    with engine.begin() as c:
        c.execute(update(att_event)
                  .where(att_event.c.sn == sn, att_event.c.recv_ts == punch_recv_ts, att_event.c.dev_time == dev_dt)
                  .values(corr_time=punch_recv_ts))
''')

pipeline = edit(APP / "pipeline.py", [(
    "    store.add_flags(sn, clean_flags)\n    return clean_flags",
    '''    for f in clean_flags:  # after the retroactive updates, so they cannot overwrite it
        d = f.get("detail", {})
        if f.get("kind") == "backdated_punch" and "punch_recv_ts" in d:
            store.quarantine_backdated_punch(sn, d["punch_recv_ts"], d["punch_dev_epoch"], OFFSET_S)

    store.add_flags(sn, clean_flags)
    return clean_flags''')])

for path, text in ((APP / "engine.py", engine), (APP / "store.py", store), (APP / "pipeline.py", pipeline)):
    if text is not None:
        path.write_text(text)
        print("patched:", path.relative_to(ROOT))

log = ROOT / "docs" / "ENGINEERING_LOG.md"
if log.exists() and "quarantine_backdated_punch" not in log.read_text():
    try:
        head = subprocess.run(["git", "rev-parse", "HEAD"], capture_output=True, text=True).stdout.strip() or "unknown"
    except Exception:
        head = "unknown"
    with log.open("a") as fh:
        fh.write("\n## %s Backdated punch quarantine\nSTART_HASH: %s\n"
                 "- engine.py: backdated_punch detail carries punch_recv_ts and punch_dev_epoch.\n"
                 "- store.py: quarantine_backdated_punch sets corr_time to the arrival time.\n"
                 "- pipeline.py: applied after retroactive corrections.\n"
                 "- Why: the dataset replay showed 4 timesheet differences, all on the 3 injected backdated punches; "
                 "the flag fired but the claimed time was still used for hours.\n"
                 "- Verification by the author: none run. Expected: compare_roster.py shows no differences.\n"
                 "- Open risk: a later retroactive correction that starts before this punch can overwrite it.\n"
                 % (datetime.date.today().isoformat(), head))
    print("log entry appended")
