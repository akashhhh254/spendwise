"""
SpendWise AI — Evaluation & Allocation Backtest Report Generator
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path


def summarize(metrics_path: Path) -> None:
    if not metrics_path.exists():
        raise SystemExit(f"Metrics file not found: {metrics_path}. Run ml/train.py first.")
    m = json.loads(metrics_path.read_text(encoding="utf-8"))
    print(f"Validation Status : {m['validation_status']}")
    print(f"Data Split        : Train={m['train_rows']}, Calib={m['calibration_rows']}, Test={m['test_rows']}")
    for name, vals in m["models"].items():
        cov = f", 80% Cov={vals['interval_coverage_80_pct']}%" if "interval_coverage_80_pct" in vals else ""
        print(f"  - {name}: MAE={vals['mae']}, RMSE={vals['rmse']}, R2={vals['r2']}{cov}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--metrics", type=Path, default=Path("ml/artifacts/metrics.json"))
    args = parser.parse_args()
    summarize(args.metrics)
