import json

import pytest

import app.ml_anomaly as ml_anomaly


@pytest.mark.skipif(not ml_anomaly.XGB_AVAILABLE, reason="XGBoost is not installed")
def test_supervisor_feedback_training_scoring_and_model_reload(monkeypatch, tmp_path):
    model_path = tmp_path / "trained-model.json"
    monkeypatch.setattr(ml_anomaly, "MODEL_PERSISTENCE_PATH", str(model_path))

    decisions = []
    for sample_index in range(24):
        rejected = sample_index >= 12
        features = {
            "total_hours": 21.0 + sample_index / 10 if rejected else 8.0 + sample_index / 20,
            "overtime_hours": 13.0 + sample_index / 10 if rejected else sample_index / 20,
            "trust_val": "RED" if rejected else "GREEN",
            "sensor_flags_count": 4 if rejected else 0,
        }
        decisions.append({
            "target_type": "OVERTIME",
            "decision": "REJECTED" if rejected else "APPROVED",
            "feature_vector_json": json.dumps(features),
        })

    model = ml_anomaly.OvertimeAnomalyModel()
    training = model.train_supervised_from_decisions(decisions)
    assert training["status"] == "SUCCESS"
    assert training["trained"] is True
    assert model_path.is_file()

    batch_rows = [
        {
            "total_hours": 8.5,
            "overtime_hours": 0.5,
            "device_trust": "GREEN",
            "sensor_flags_count": 0,
        },
        {
            "total_hours": 24.0,
            "overtime_hours": 16.0,
            "device_trust": "RED",
            "sensor_flags_count": 8,
        },
    ]
    batch_scores = model.score_batch(batch_rows)
    assert len(batch_scores) == len(batch_rows)
    assert batch_scores[1]["is_anomaly"] is True
    assert batch_scores[1]["baseline_model"] == "XGBoost_ActiveLearning"

    reloaded = ml_anomaly.OvertimeAnomalyModel()
    assert reloaded.supervised_trained is True
    assert reloaded.score_batch([batch_rows[1]])[0]["is_anomaly"] is True


def test_cold_start_scoring_stays_in_rule_fallback(monkeypatch):
    monkeypatch.setattr(ml_anomaly, "MODEL_PERSISTENCE_PATH", "")
    model = ml_anomaly.OvertimeAnomalyModel()
    result = model.score(ml_anomaly.STANDARD_SHIFT_HOURS, 0.0, "GREEN", 0)
    assert result["baseline_model"] == "COLD_START_WAITING_FOR_DATA"
    assert result["is_anomaly"] is False

def test_score_batch_empty_returns_empty_list():
    assert ml_anomaly.OvertimeAnomalyModel().score_batch([]) == []


def test_cold_start_batch_returns_one_cold_start_result_per_row(monkeypatch):
    monkeypatch.setattr(ml_anomaly, "MODEL_PERSISTENCE_PATH", "")
    rows = [{"total_hours": 9.0, "overtime_hours": 1.0, "device_trust": "GREEN", "sensor_flags_count": 0},
            {"total_hours": 20.0, "overtime_hours": 12.0, "device_trust": "RED", "sensor_flags_count": 5}]
    out = ml_anomaly.OvertimeAnomalyModel().score_batch(rows)
    assert len(out) == 2
    assert all(r["baseline_model"] == "COLD_START_WAITING_FOR_DATA" and r["is_anomaly"] is False for r in out)