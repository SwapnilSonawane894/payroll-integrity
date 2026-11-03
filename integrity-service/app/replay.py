"""python -m app.replay /data/raw_requests.jsonl  -> feed captured requests through the same pipeline."""
import json
import sys
from . import pipeline, store

store.init()
pipeline.E.start_ts = 0
pipeline.IS_REPLAY_MODE = True  # FIX: Prevent replays from queueing commands
n = 0
for line in open(sys.argv[1]):
    r = json.loads(line)
    pipeline.ingest(r["m"], r["path"], r["q"], r["body"], r["t"])
    n += 1
pipeline.flush()
print("replayed", n, "requests")