from datetime import date, datetime, timedelta, timezone
import json
import os
from pathlib import Path
import random
import subprocess
import sys
import time
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app import config, ml_anomaly, parse, pipeline, store
from app.engine import Engine
from app.main import app


def test_test_serial_is_authorized():
    serial = os.environ["TEST_SERIAL"].strip()
    authorized = {
        value.strip()
        for value in os.environ["AUTHORIZED_SERIALS"].split(",")
        if value.strip()
    }
    assert serial in authorized


def test_heartbeat_gap_state_is_restored_after_engine_recreation():
    serial = os.environ["TEST_SERIAL"].strip()
    gap_duration = (
        max(config.HEARTBEAT_GAP_S, config.LATE_SUSPECT_S) * 2
        + config.CLOCK_TOLERANCE_NOISE_S
        + 1
    )
    first = time.time() - gap_duration * 2
    second = first + config.HEARTBEAT_GAP_S + config.CLOCK_TOLERANCE_NOISE_S + 1

    def local_device_time(epoch_seconds):
        return datetime.fromtimestamp(
            epoch_seconds + pipeline.OFFSET_S, timezone.utc
        ).replace(tzinfo=None)

    # Persist a trustworthy clock-offset sample so the restarted engine can
    # hydrate the witness baseline rather than relying on a test-only seed.
    store.add_att(
        serial,
        [
            {
                "pin": os.environ["TEST_EMPLOYEE_A"],
                "dev_time": local_device_time(first - 60),
                "status": 0,
                "verify": 1,
                "corr_time": first - 120,
                "idem": "restart-clock-baseline-a",
            },
            {
                "pin": os.environ["TEST_EMPLOYEE_B"],
                "dev_time": local_device_time(first - 60),
                "status": 0,
                "verify": 1,
                "corr_time": first - 60,
                "idem": "restart-clock-baseline-b",
            },
        ],
        first - 60,
    )

    pipeline.E = Engine(pipeline.OFFSET_S, first - 1)
    pipeline._hydrated.clear()

    pipeline.ingest("GET", "getrequest.aspx", {"SN": serial}, "", first)
    gap_end = first + gap_duration
    gap_flags = pipeline.ingest("GET", "getrequest.aspx", {"SN": serial}, "", gap_end)
    persisted_gaps = store.recent_gaps(serial)
    assert persisted_gaps
    assert any(flag["kind"] == "heartbeat_gap" for flag in gap_flags)

    restarted_at = gap_end + 1
    pipeline.E = Engine(pipeline.OFFSET_S, restarted_at)
    pipeline._hydrated.clear()
    pipeline._hydrate(serial)
    assert list(pipeline.E.gaps[serial]) == persisted_gaps

    after_restart = gap_end + config.HEARTBEAT_GAP_S + config.CLOCK_TOLERANCE_NOISE_S + 2
    restart_flags = pipeline.ingest(
        "GET", "getrequest.aspx", {"SN": serial}, "", after_restart
    )
    heartbeat_gap = next(flag for flag in restart_flags if flag["kind"] == "heartbeat_gap")
    assert heartbeat_gap["detail"]["cause"] == "server_restart"

    # A delayed punch whose original time falls inside the persisted device
    # outage is classified as late delivery, not a backdated event.
    late_receive = after_restart + config.CLOCK_TOLERANCE_NOISE_S + 1
    original_event_time = (first + gap_end) / 2
    late_device_time = local_device_time(original_event_time).strftime("%Y-%m-%d %H:%M:%S")
    normal_device_time = local_device_time(
        late_receive + config.CLOCK_TOLERANCE_NOISE_S + 1
    ).strftime("%Y-%m-%d %H:%M:%S")
    late_flags = pipeline.ingest(
        "POST",
        "cdata.aspx",
        {"SN": serial, "table": "ATTLOG"},
        f"{os.environ['TEST_EMPLOYEE_A']}\t{late_device_time}\t0\t1",
        late_receive,
    )
    confirming_flags = pipeline.ingest(
        "POST",
        "cdata.aspx",
        {"SN": serial, "table": "ATTLOG"},
        f"{os.environ['TEST_EMPLOYEE_A']}\t{normal_device_time}\t1\t1",
        late_receive + config.CLOCK_TOLERANCE_NOISE_S + 1,
    )
    delivery_flags = late_flags + confirming_flags
    late_delivery = next(flag for flag in delivery_flags if flag["kind"] == "late_delivery")
    assert late_delivery["detail"]["covered"] is True
    assert not any(flag["kind"] == "backdated_punch" for flag in delivery_flags)


def test_malformed_device_payload_fuzz_does_not_raise():
    generator = random.Random(config.BENCHMARK_SEED)
    alphabet = "abcdefghijklmnopqrstuvwxyz0123456789\t ,.-"
    payloads = [
        "",
        "\t\t\t",
        "PIN\tinvalid-time\tbad\tverify",
        "OPLOG\tbroken",
    ]
    payloads.extend(
        "".join(generator.choice(alphabet) for _ in range(generator.randint(1, 120)))
        for _ in range(config.BENCHMARK_TRIALS_PER_CLASS)
    )
    for payload in payloads:
        assert isinstance(parse.parse_attlog(os.environ["TEST_SERIAL"], payload), list)
        assert isinstance(parse.parse_oplog(os.environ["TEST_SERIAL"], payload), list)
        assert parse.parse_info(payload) is None or isinstance(parse.parse_info(payload), dict)


def test_api_auth_public_routes_batch_scoring_and_body_limit():
    serial = os.environ["TEST_SERIAL"].strip()
    key = os.environ["INTEGRITY_API_KEY"]
    shift_date = date.today().isoformat()
    request = {
        "sn": serial,
        "emp_code": os.environ["TEST_EMPLOYEE_A"],
        "shift_date": shift_date,
        "total_hours": config.STANDARD_SHIFT_HOURS,
        "overtime_hours": 0,
        "device_trust_state": "GREEN",
        "sensor_flags_count": 0,
    }

    with TestClient(app) as client:
        assert client.get("/health").status_code == 200
        public_device_response = client.get(f"/iclock/cdata.aspx?SN={serial}")
        assert public_device_response.status_code == 200
        assert f"ErrorDelay={config.DEVICE_ERROR_DELAY}" in public_device_response.text
        assert client.get("/ml/status").status_code == 401
        assert client.get("/flags/" + serial).status_code == 401
        assert client.get("/docs").status_code == 401
        assert client.get("/openapi.json").status_code == 401

        batch = client.post(
            "/ml/score-overtime/batch",
            headers={"X-API-Key": key},
            json=[request, {**request, "emp_code": os.environ["TEST_EMPLOYEE_B"]}],
        )
        assert batch.status_code == 200
        assert len(batch.json()) == 2
        assert all("baseline_model" in row for row in batch.json())

        too_large = client.post(
            f"/iclock/cdata.aspx?SN={serial}&table=ATTLOG",
            content=b"x" * (config.MAX_REQUEST_BODY_BYTES + 1),
        )
        assert too_large.status_code == 413


def test_invalid_python_post_bodies_never_return_server_errors_or_crash_ingestion():
    serial = os.environ["TEST_SERIAL"].strip()
    key = os.environ["INTEGRITY_API_KEY"]
    headers = {"X-API-Key": key, "Content-Type": "application/json"}
    malformed_bodies = [
        b"",
        b"{",
        b"null",
        b'{"total_hours": NaN}',
        b'{"total_hours": -1, "overtime_hours": -1}',
        b'{"total_hours": "eight", "overtime_hours": []}',
        b'{"emp_code": "\\u2603\\u062a\\u062c\\u0631\\u0628\\u0629"}',
    ]
    routes = (
        "/ml/score-overtime",
        "/ml/score-overtime/batch",
        "/cmd/enqueue/" + serial,
    )

    with TestClient(app) as client:
        for route in routes:
            for body in malformed_bodies:
                response = client.post(route, headers=headers, content=body)
                assert response.status_code < 500, (route, body[:80], response.text[:200])

        garbage = client.post(
            f"/iclock/cdata.aspx?SN={serial}&table=ATTLOG",
            content="not an ATTLOG line\n\t\t\nPIN\tbroken-time\tbad\tfields",
        )
        assert garbage.status_code == 200


def test_replaying_same_attendance_capture_does_not_duplicate_event_rows():
    serial = os.environ["TEST_SERIAL"].strip()
    local_time = datetime.now(ZoneInfo(config.SITE_TIMEZONE)).replace(
        second=0, microsecond=0
    )
    receive_time = local_time.timestamp()
    device_time = local_time.strftime("%Y-%m-%d %H:%M:%S")
    body = f"{os.environ['TEST_EMPLOYEE_A']}\t{device_time}\t0\t1"
    query = {"SN": serial, "table": "ATTLOG"}

    pipeline.ingest("POST", "cdata.aspx", query, body, receive_time)
    count_after_first = store.att_count(serial)
    pipeline.ingest("POST", "cdata.aspx", query, body, receive_time)
    count_after_replay = store.att_count(serial)

    assert count_after_first == 1
    assert count_after_replay == count_after_first


def test_clock_witness_corrects_ahead_and_behind_device_jumps():
    serial = os.environ["TEST_SERIAL"].strip()
    employee = os.environ["TEST_EMPLOYEE_A"]
    site_zone = ZoneInfo(config.SITE_TIMEZONE)
    start = datetime.now(site_zone).replace(
        hour=8, minute=0, second=0, microsecond=0
    ) - timedelta(days=1)
    true_times = [
        start,
        start + timedelta(minutes=5),
        start + timedelta(hours=9),
        start + timedelta(hours=9, minutes=10),
        start + timedelta(hours=10),
        start + timedelta(hours=10, minutes=10),
    ]
    device_offsets = [0, 0, 4 * 3600, 4 * 3600, -3 * 3600, -3 * 3600]

    pipeline.E = Engine(pipeline.OFFSET_S, true_times[0].timestamp())
    pipeline._hydrated.clear()
    jump_flags = []
    for index, (true_time, device_offset) in enumerate(zip(true_times, device_offsets)):
        device_time = (true_time + timedelta(seconds=device_offset)).strftime(
            "%Y-%m-%d %H:%M:%S"
        )
        flags = pipeline.ingest(
            "POST",
            "cdata.aspx",
            {"SN": serial, "table": "ATTLOG"},
            f"{employee}\t{device_time}\t{index % 2}\t1",
            true_time.timestamp(),
        )
        jump_flags.extend(flag for flag in flags if flag["kind"] == "clock_jump")

    with store.engine.connect() as connection:
        corrected_epochs = connection.execute(
            select(store.att_event.c.corr_time).where(store.att_event.c.sn == serial)
            .order_by(store.att_event.c.id)
        ).scalars().all()

    assert len(jump_flags) == 2
    assert all(flag["detail"]["op21_nearby"] is False for flag in jump_flags)
    assert len(corrected_epochs) == len(true_times)
    assert all(
        abs(corrected - true.timestamp()) <= 1
        for corrected, true in zip(corrected_epochs, true_times)
    )
    true_duration_hours = (corrected_epochs[-1] - corrected_epochs[0]) / 3600
    assert round(true_duration_hours, 2) == 10.17


def test_missing_required_configuration_fails_fast():
    environment = os.environ.copy()
    environment["SITE_UTC_OFFSET_MIN"] = ""
    python_path = str(Path(__file__).resolve().parents[1])
    environment["PYTHONPATH"] = python_path
    result = subprocess.run(
        [sys.executable, "-c", "from app import config"],
        env=environment,
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode != 0
    assert "SITE_UTC_OFFSET_MIN" in result.stderr


@pytest.mark.skipif(not ml_anomaly.XGB_AVAILABLE, reason="XGBoost is not installed")
def test_score_batch_respects_configured_anomaly_threshold(monkeypatch, tmp_path):
    monkeypatch.setattr(ml_anomaly, "MODEL_PERSISTENCE_PATH", str(tmp_path / "threshold-model.json"))

    decisions = []
    for sample_index in range(24):
        rejected = sample_index >= 12
        decisions.append({
            "target_type": "OVERTIME",
            "decision": "REJECTED" if rejected else "APPROVED",
            "feature_vector_json": json.dumps({
                "total_hours": 21.0 + sample_index / 10 if rejected else 8.0 + sample_index / 20,
                "overtime_hours": 13.0 + sample_index / 10 if rejected else sample_index / 20,
                "trust_val": "RED" if rejected else "GREEN",
                "sensor_flags_count": 4 if rejected else 0,
            }),
        })

    model = ml_anomaly.OvertimeAnomalyModel()
    assert model.train_supervised_from_decisions(decisions)["trained"] is True

    rows = [{
        "total_hours": 24.0,
        "overtime_hours": 16.0,
        "device_trust": "RED",
        "sensor_flags_count": 8,
    }]

    monkeypatch.setattr(ml_anomaly, "ML_ANOMALY_THRESHOLD", 0.0)
    below = model.score_batch(rows)[0]
    monkeypatch.setattr(ml_anomaly, "ML_ANOMALY_THRESHOLD", 1.01)
    above = model.score_batch(rows)[0]

    assert below["is_anomaly"] is True
    assert above["is_anomaly"] is False
    assert below["anomaly_score"] == above["anomaly_score"]

    # The comparison is >= against the rounded score, so the boundary is exact.
    score = below["anomaly_score"]
    monkeypatch.setattr(ml_anomaly, "ML_ANOMALY_THRESHOLD", score)
    assert model.score_batch(rows)[0]["is_anomaly"] is True
    monkeypatch.setattr(ml_anomaly, "ML_ANOMALY_THRESHOLD", score + 0.0001)
    assert model.score_batch(rows)[0]["is_anomaly"] is False
