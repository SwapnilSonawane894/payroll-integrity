"""Synthetic rule-injection benchmark (Patent Feature #11)."""
import json
import math
import os
import random
import subprocess
import sys
import time
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path

os.environ["DATABASE_URL"] = "sqlite:///:memory:"
from . import pipeline, store
from .engine import Engine, HB_GAP
assert store.engine.url.get_backend_name() == "sqlite", "benchmark must never touch a real DB"

SN = "BENCHMARK-990X"
OFFSET_S = 330 * 60
SEED = 42
TRIALS_PER_CLASS = 100
BENCHMARK_CLASSES = (
    "NORMAL",
    "STEALTH_CLOCK_JUMP",
    "DELETION_NO_OPLOG",
    "SINGLE_BACKDATED_RESTORED",
    "SERVER_RESTART",
)
BENIGN_CLASSES = {"NORMAL", "SERVER_RESTART"}
ATTACK_FLAG_BY_CLASS = {
    "STEALTH_CLOCK_JUMP": "clock_jump",
    "DELETION_NO_OPLOG": "records_dropped",
    "SINGLE_BACKDATED_RESTORED": "backdated_punch",
}
BENIGN_FLAG_KINDS = {"heartbeat_gap", "unstable_offset"}

def hb(t):
    pipeline.ingest("GET", "getrequest.aspx", {"SN": SN}, "", t)

def format_time(dt):
    return dt.strftime("%Y-%m-%d %H:%M:%S")

def inject_punch(dev_time, recv_ts):
    att_body = f"1001\t{format_time(dev_time)}\t1\t1\n"
    pipeline.ingest("POST", "cdata.aspx", {"SN": SN, "table": "ATTLOG"}, att_body, recv_ts)

def inject_op(op_code, dev_time, recv_ts):
    op_body = f"OPLOG {op_code}\t0\t{format_time(dev_time)}\t0\t0\t0\t0\n"
    pipeline.ingest("POST", "cdata.aspx", {"SN": SN, "table": "OPERLOG"}, op_body, recv_ts)

def wilson_ci(p, n, z=1.96):
    if n == 0:
        return 0.0, 0.0
    denominator = 1 + z**2/n
    centre_adj_prob = p + z**2 / (2*n)
    conf_adj = z * math.sqrt((p*(1-p)/n) + (z**2/(4*n**2)))
    lower = (centre_adj_prob - conf_adj) / denominator
    upper = (centre_adj_prob + conf_adj) / denominator
    return max(0.0, lower), min(1.0, upper)


def classify_flags(flags):
    active_kinds = {
        flag["kind"]
        for flag in flags
        if flag["severity"] not in {"info", "system"}
        and flag["kind"] not in BENIGN_FLAG_KINDS
    }
    predicted = {
        class_name
        for class_name, flag_kind in ATTACK_FLAG_BY_CLASS.items()
        if flag_kind in active_kinds
    }

    restart_seen = any(
        flag["kind"] == "heartbeat_gap"
        and flag.get("detail", {}).get("cause") == "server_restart"
        for flag in flags
    )
    if restart_seen:
        predicted.add("SERVER_RESTART")

    unknown_alerts = active_kinds - set(ATTACK_FLAG_BY_CLASS.values())
    if not predicted and not unknown_alerts:
        predicted.add("NORMAL")
    return predicted, active_kinds


def run_trial(attack_type):
    store.md.drop_all(store.engine)
    store.init()
    pipeline.E = Engine(OFFSET_S, 0)
    pipeline._hydrated.clear()
    
    t0_recv = time.time()
    t0_dev = datetime.fromtimestamp(t0_recv + OFFSET_S, tz=timezone.utc).replace(tzinfo=None)
    
    t = t0_recv
    while t <= t0_recv + 1800:
        hb(t)
        t += 30 + random.uniform(-1.5, 1.5)

    inject_punch(t0_dev, t0_recv + random.uniform(0.1, 1.5))
    inject_punch(t0_dev + timedelta(minutes=10), t0_recv + 600 + random.uniform(0.1, 1.5))
    
    info_base = "Ver 8.0,100,100,100,192.168.1.1,10,-1,0,0,100"
    pipeline.ingest("GET", "getrequest.aspx", {"SN": SN, "INFO": info_base}, "", t0_recv + 905)

    if attack_type == "NORMAL":
        if random.random() > 0.5:
            inject_op(1, t0_dev + timedelta(hours=2), t0_recv + 7200)
        if random.random() < 0.3:   # benign: device offline, punch buffered, delivered late (covered by a gap)
            t_off = t0_recv + 25200
            while t < t_off:
                hb(t)
                t += 30 + random.uniform(-1.5, 1.5)
            dev = datetime.fromtimestamp(t_off + random.uniform(60, 300) + OFFSET_S, tz=timezone.utc).replace(tzinfo=None)
            t = t_off + random.uniform(700, 1500)
            hb(t)   # reconnect heartbeat records the gap
            inject_punch(dev, t + 1)
        t_recv = t0_recv + 28800
        while t < t_recv:
            hb(t)
            t += 30 + random.uniform(-1.5, 1.5)
        inject_punch(t0_dev + timedelta(hours=8), t_recv + random.uniform(0, 3))
        if random.random() > 0.7:
            inject_punch(t0_dev + timedelta(hours=8, seconds=5), t_recv + 5)
        n = 100 + store.att_count(SN) - 2
        pipeline.ingest("GET", "getrequest.aspx", {"SN": SN, "INFO": f"Ver 8.0,100,100,{n},192.168.1.1,10,-1,0,0,100"}, "", t_recv + 15)

    elif attack_type == "STEALTH_CLOCK_JUMP":
        jump_secs = random.choice([-1, 1]) * random.uniform(10.0, 43200.0)
        tampered_dev = t0_dev + timedelta(hours=4) + timedelta(seconds=jump_secs)
        actual_recv = t0_recv + 14400
        
        inject_punch(tampered_dev, actual_recv)
        gap = random.uniform(60.0, 600.0)
        inject_punch(tampered_dev + timedelta(seconds=gap), actual_recv + gap + random.uniform(0.1, 1.0))

    elif attack_type == "SINGLE_BACKDATED_RESTORED":
        t = t0_recv + 1800
        while t <= t0_recv + 14400:
            hb(t)
            t += 20 + random.uniform(-1.5, 1.5)
            
        tampered_dev = t0_dev - timedelta(hours=5)
        actual_recv = t0_recv + 14400
        inject_punch(tampered_dev, actual_recv)
        inject_punch(t0_dev + timedelta(hours=4, seconds=5), actual_recv + 5.0)

    elif attack_type == "DELETION_NO_OPLOG":
        dropped = random.randint(1, 50)
        bad = f"Ver 8.0,100,100,{100 - dropped},192.168.1.1,10,-1,0,0,100"
        pipeline.ingest("GET", "getrequest.aspx", {"SN": SN, "INFO": bad}, "", t0_recv + 28800)
        pipeline.ingest("GET", "getrequest.aspx", {"SN": SN, "INFO": bad}, "", t0_recv + 28830)

    elif attack_type == "SERVER_RESTART":
        previous_heartbeat = pipeline.E.hb[SN]
        restart_at = previous_heartbeat + random.uniform(1.0, 5.0)
        pipeline.E.start_ts = restart_at
        hb(restart_at + HB_GAP + random.uniform(1.0, 5.0))

    pipeline.flush()
    flags = store.recent_flags(SN, 100)
    predicted, active_kinds = classify_flags(flags)
    return {
        "actual_class": attack_type,
        "predicted_classes": sorted(predicted),
        "active_alert_kinds": sorted(active_kinds),
    }


def confusion_matrix(trials, class_name):
    tp = fn = fp = tn = 0
    for trial in trials:
        actual_positive = trial["actual_class"] == class_name
        predicted_positive = class_name in trial["predicted_classes"]
        if actual_positive and predicted_positive:
            tp += 1
        elif actual_positive:
            fn += 1
        elif predicted_positive:
            fp += 1
        else:
            tn += 1

    positive_trials = tp + fn
    negative_trials = fp + tn
    recall = tp / positive_trials if positive_trials else 0.0
    false_positive_rate = fp / negative_trials if negative_trials else 0.0
    recall_ci = wilson_ci(recall, positive_trials)
    fpr_ci = wilson_ci(false_positive_rate, negative_trials)
    return {
        "TP": tp,
        "FN": fn,
        "FP": fp,
        "TN": tn,
        "positive_trials": positive_trials,
        "negative_trials": negative_trials,
        "recall": recall,
        "recall_wilson_95_ci": list(recall_ci),
        "false_positive_rate": false_positive_rate,
        "false_positive_rate_wilson_95_ci": list(fpr_ci),
    }


def git_commit_hash():
    override = os.getenv("GIT_COMMIT_HASH")
    if override:
        return override
    for parent in Path(__file__).resolve().parents:
        if (parent / ".git").exists():
            result = subprocess.run(
                ["git", "-C", str(parent), "rev-parse", "HEAD"],
                check=False,
                capture_output=True,
                text=True,
            )
            if result.returncode == 0:
                return result.stdout.strip()
    return None


def write_results_json(report):
    project_root = Path(__file__).resolve().parents[2]
    output_path = project_root / "docs" / "benchmark_results.json"
    if not output_path.parent.is_dir():
        print(
            "Results JSON not written: run from the project checkout containing docs/.",
            file=sys.stderr,
        )
        return None
    temporary_path = output_path.with_suffix(".json.tmp")
    temporary_path.write_text(json.dumps(report, indent=2, sort_keys=True) + "\n")
    temporary_path.replace(output_path)
    return output_path


def run_benchmark():
    seed = int(os.getenv("BENCHMARK_SEED", str(SEED)))
    trials_per_class = int(os.getenv("BENCHMARK_TRIALS_PER_CLASS", str(TRIALS_PER_CLASS)))
    if trials_per_class < 1:
        raise ValueError("BENCHMARK_TRIALS_PER_CLASS must be at least 1")

    random.seed(seed)
    class_trials = [
        class_name
        for class_name in BENCHMARK_CLASSES
        for _ in range(trials_per_class)
    ]
    random.shuffle(class_trials)

    print(
        f"--- Running Synthetic Benchmark (N={len(class_trials)}, seed={seed}, "
        f"{trials_per_class} trials per class) ---"
    )
    trial_results = [run_trial(class_name) for class_name in class_trials]
    class_results = {
        class_name: confusion_matrix(trial_results, class_name)
        for class_name in BENCHMARK_CLASSES
    }

    for class_name, metrics in class_results.items():
        recall_lower, recall_upper = metrics["recall_wilson_95_ci"]
        fpr_lower, fpr_upper = metrics["false_positive_rate_wilson_95_ci"]
        print(
            f"{class_name:<25} | TP={metrics['TP']:>3} FN={metrics['FN']:>3} "
            f"FP={metrics['FP']:>3} TN={metrics['TN']:>3} | "
            f"Recall={metrics['recall']:.2%} "
            f"(95% Wilson CI {recall_lower:.2%}-{recall_upper:.2%}) | "
            f"FPR={metrics['false_positive_rate']:.2%} "
            f"(95% Wilson CI {fpr_lower:.2%}-{fpr_upper:.2%})"
        )

    benign_trials = [trial for trial in trial_results if trial["actual_class"] in BENIGN_CLASSES]
    benign_false_alarms = sum(bool(trial["active_alert_kinds"]) for trial in benign_trials)
    benign_fpr = benign_false_alarms / len(benign_trials) if benign_trials else 0.0
    benign_fpr_ci = wilson_ci(benign_fpr, len(benign_trials))
    print(
        f"BENIGN CONTROLS (NORMAL + SERVER_RESTART) | "
        f"False alarms={benign_false_alarms}/{len(benign_trials)} "
        f"FPR={benign_fpr:.2%} "
        f"(95% Wilson CI {benign_fpr_ci[0]:.2%}-{benign_fpr_ci[1]:.2%})"
    )

    now = datetime.now(timezone.utc)
    report = {
        "date_utc": now.date().isoformat(),
        "generated_at_utc": now.isoformat(timespec="seconds").replace("+00:00", "Z"),
        "seed": seed,
        "N": len(class_trials),
        "trials_per_class": trials_per_class,
        "git_commit_hash": git_commit_hash(),
        "classes": class_results,
        "benign_control_false_alarm": {
            "classes": sorted(BENIGN_CLASSES),
            "N": len(benign_trials),
            "false_alarms": benign_false_alarms,
            "true_negatives": len(benign_trials) - benign_false_alarms,
            "false_positive_rate": benign_fpr,
            "wilson_95_ci": list(benign_fpr_ci),
        },
        "methodology": {
            "confusion_matrices": (
                "One-vs-rest per trial; NORMAL is predicted when no active alert "
                "or recognized attack class is present."
            ),
            "rule_test_classes": ["DELETION_NO_OPLOG", "STEALTH_CLOCK_JUMP"],
            "limitations": [
                "Synthetic rule tests are not field-accuracy measurements.",
                "A punch backdated by 300 seconds or less is undetectable by design.",
                "SERVER_RESTART simulates a restart marker in a heartbeat gap; "
                "it does not restart a process.",
            ],
        },
    }
    output_path = write_results_json(report)
    if output_path:
        print(f"Results JSON: {output_path.relative_to(Path(__file__).resolve().parents[2])}")
    return report

if __name__ == "__main__":
    run_benchmark()