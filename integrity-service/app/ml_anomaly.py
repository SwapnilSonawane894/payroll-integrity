"""
AI/ML Overtime Anomaly Scoring & Active Learning Engine.
Hyperparameters are configured via environment.
"""
import os
import json
from typing import Dict, Any, List

MIN_SUPERVISOR_SAMPLES = int(os.getenv("MIN_SUPERVISOR_SAMPLES", "5"))
XGB_LEARNING_RATE = float(os.getenv("XGB_LEARNING_RATE", "0.1"))
XGB_MAX_DEPTH = int(os.getenv("XGB_MAX_DEPTH", "3"))
MODEL_PERSISTENCE_PATH = os.getenv("MODEL_PERSISTENCE_PATH", "/data/xgboost_model.json")
STANDARD_SHIFT_HOURS = float(os.getenv("STANDARD_SHIFT_HOURS", "8.0"))
ML_ANOMALY_THRESHOLD = float(os.getenv("ML_ANOMALY_THRESHOLD", "0.50"))
OVERTIME_ATTRIBUTION_SHIFT_FACTOR = float(os.getenv("OVERTIME_ATTRIBUTION_SHIFT_FACTOR", "0.25"))

try:
    import numpy as np
    import xgboost as xgb
    XGB_AVAILABLE = True
except ImportError:
    XGB_AVAILABLE = False

_TRUST_MAP = {"GREEN": 1.0, "AMBER": 0.5, "RED": 0.0}


def _features(total_hours, overtime_hours, device_trust, sensor_flags_count) -> List[float]:
    return [
        float(total_hours),
        float(overtime_hours),
        float(_TRUST_MAP.get(str(device_trust).upper(), 0.0)),
        float(sensor_flags_count),
    ]


class OvertimeAnomalyModel:
    def __init__(self):
        self.supervised_model = None
        self.supervised_trained = False

        if XGB_AVAILABLE and os.path.exists(MODEL_PERSISTENCE_PATH):
            try:
                self.supervised_model = xgb.XGBClassifier()
                self.supervised_model.load_model(MODEL_PERSISTENCE_PATH)
                self.supervised_trained = True
            except Exception:
                self.supervised_trained = False

    def train_supervised_from_decisions(self, decisions: List[Dict[str, Any]]) -> Dict[str, Any]:
        """Trains solely on authentic features extracted from the database."""
        if not XGB_AVAILABLE:
            return {"status": "XGBOOST_UNAVAILABLE", "trained": False}

        if not decisions:
            return {"status": "NO_DATA", "trained": False}

        X, y = [], []
        for d in decisions:
            if str(d.get("target_type", "")).upper() != "OVERTIME":
                continue

            label = 1 if "REJECTED" in str(d.get("decision", "")).upper() else 0
            try:
                feats = json.loads(d.get("feature_vector_json", "{}"))
                if "total_hours" in feats:
                    trust_val = _TRUST_MAP.get(str(feats.get("trust_val", "RED")).upper(), 0.0)
                    X.append([
                        float(feats["total_hours"]),
                        float(feats.get("overtime_hours", 0.0)),
                        trust_val,
                        float(feats.get("sensor_flags_count", 0.0)),
                    ])
                    y.append(label)
            except Exception:
                pass

        if len(X) < MIN_SUPERVISOR_SAMPLES:
            return {"status": "INSUFFICIENT_SAMPLES", "count": len(X), "required": MIN_SUPERVISOR_SAMPLES}

        if len(set(y)) < 2:
            return {"status": "UNIPOLAR_DATA_WAITING_FOR_OPPOSITE_CLASS", "count": len(X)}

        X_arr, y_arr = np.array(X), np.array(y)
        self.supervised_model = xgb.XGBClassifier(
            max_depth=XGB_MAX_DEPTH,
            learning_rate=XGB_LEARNING_RATE,
            random_state=42,
        )
        self.supervised_model.fit(X_arr, y_arr)
        self.supervised_model.save_model(MODEL_PERSISTENCE_PATH)
        self.supervised_trained = True

        return {"status": "SUCCESS", "trained": True, "samples": len(X)}

    def _ready(self) -> bool:
        return XGB_AVAILABLE and self.supervised_trained and self.supervised_model is not None

    @staticmethod
    def _cold_start_result() -> Dict[str, Any]:
        return {
            "anomaly_score": 0.0,
            "is_anomaly": False,
            "baseline_model": "COLD_START_WAITING_FOR_DATA",
            "explainability": {"primary_reason_code": "BENIGN_OPERATION", "feature_breakdown": {}},
        }

    def _score_matrix(self, matrix: List[List[float]]) -> List[Dict[str, Any]]:
        """Single shared scoring path used by score() and score_batch()."""
        if not matrix:
            return []
        if not self._ready():
            return [self._cold_start_result() for _ in matrix]

        probs = self.supervised_model.predict_proba(np.array(matrix))[:, 1]  # one call for all rows
        results = []
        for feats, p in zip(matrix, probs):
            prob = round(float(p), 4)
            is_anomaly = prob >= ML_ANOMALY_THRESHOLD
            results.append({
                "anomaly_score": prob,
                "is_anomaly": is_anomaly,
                "baseline_model": "XGBoost_ActiveLearning",
                "explainability": self._compute_attribution(feats) if is_anomaly
                else {"primary_reason_code": "BENIGN_OPERATION", "feature_breakdown": {}},
            })
        return results

    def score(self, total_hours: float, overtime_hours: float, device_trust: str,
              sensor_flags_count: int) -> Dict[str, Any]:
        return self._score_matrix(
            [_features(total_hours, overtime_hours, device_trust, sensor_flags_count)]
        )[0]

    def score_batch(self, rows: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        if not rows:
            return []
        return self._score_matrix([
            _features(
                r.get("total_hours", 0.0),
                r.get("overtime_hours", 0.0),
                r.get("device_trust", r.get("device_trust_state", "RED")),
                r.get("sensor_flags_count", 0),
            )
            for r in rows
        ])

    def _compute_attribution(self, features: List[float]) -> Dict[str, Any]:
        total_hours, ot_hours, trust_val, flag_count = features
        attributions = {}
        if trust_val < 1.0:
            attributions["HARDWARE_TAMPER_WEIGHT"] = f"Terminal trust degradation ({round((1.0 - trust_val) * 100)}% risk factor)"
        if ot_hours > (STANDARD_SHIFT_HOURS * OVERTIME_ATTRIBUTION_SHIFT_FACTOR):
            attributions["OVERTIME_VOLUME_WEIGHT"] = f"Excessive overtime duration ({ot_hours} hours above baseline)"
        if flag_count > 0:
            attributions["SENSOR_FAULT_WEIGHT"] = f"Correlated hardware integrity flags ({int(flag_count)} anomalies on date)"

        primary = "CORRUPTED_TERMINAL_EVIDENCE" if "HARDWARE_TAMPER_WEIGHT" in attributions else ("UNUSUAL_DURATION_SPIKE" if "OVERTIME_VOLUME_WEIGHT" in attributions else "HARDWARE_TRANSMISSION_ANOMALY")
        return {"primary_reason_code": primary, "feature_breakdown": attributions}


ai_overtime_scorer = OvertimeAnomalyModel()
