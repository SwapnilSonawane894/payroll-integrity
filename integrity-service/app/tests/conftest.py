import os
from pathlib import Path
import tempfile

from dotenv import load_dotenv
import pytest


PROJECT_ROOT = Path(__file__).resolve().parents[2]
load_dotenv(PROJECT_ROOT / ".env")

TEST_SERIAL = (os.environ.get("TEST_SERIAL") or "").strip()
AUTHORIZED_SERIALS = {
    serial.strip()
    for serial in (os.environ.get("AUTHORIZED_SERIALS") or "").split(",")
    if serial.strip()
}
if not TEST_SERIAL or TEST_SERIAL not in AUTHORIZED_SERIALS:
    raise RuntimeError("Set TEST_SERIAL in .env and include it in AUTHORIZED_SERIALS.")
if not (os.environ.get("INTEGRITY_API_KEY") or "").strip():
    raise RuntimeError("Set INTEGRITY_API_KEY in .env before running pytest.")

TEST_DIR = Path(tempfile.mkdtemp(prefix="payroll-integrity-pytest-"))
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DIR / 'integrity.sqlite'}"
os.environ["RAW_LOG_PATH"] = str(TEST_DIR / "raw_requests.jsonl")
os.environ["MODEL_PERSISTENCE_PATH"] = str(TEST_DIR / "xgboost_model.json")


@pytest.fixture(autouse=True)
def clean_integrity_state():
    from app import pipeline, store
    from app.engine import Engine
    from app.config import SITE_UTC_OFFSET_MIN
    import time

    store.md.drop_all(store.engine)
    store.init()
    pipeline._hydrated.clear()
    pipeline.E = Engine(SITE_UTC_OFFSET_MIN * 60, time.time())
    yield
