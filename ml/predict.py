"""
SpendWise AI — Joblib Model Inference Entrypoint

Loads `ml/artifacts/spendwise_rf.joblib` and outputs expected views,
80% conformal prediction interval, and expected engagement rate
for a single pre-publication post specification.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import joblib
import numpy as np
import pandas as pd


def predict_post(artifact_path: Path, payload: dict) -> dict:
    bundle = joblib.load(artifact_path)
    df = pd.DataFrame([payload])
    df["log_prior_avg_views_4"] = np.log1p(max(1.0, float(payload["prior_avg_views_4"])))
    df["log_followers_at_post"] = np.log1p(max(1.0, float(payload["followers_at_post"])))
    df["prior_views_cv_4"] = float(payload.get("prior_views_cv_4", 0.16))

    pred_log = float(bundle["rf_views"].predict(df[bundle["feature_cols"]])[0])
    eng_rate = float(np.clip(bundle["rf_eng"].predict(df[bundle["feature_cols"]])[0], 0.005, 0.25))
    expected_views = int(max(500, round(np.expm1(pred_log))))
    low_views = int(max(300, round(np.expm1(pred_log + bundle["q_low_log"]))))
    high_views = int(max(low_views + 100, round(np.expm1(pred_log + bundle["q_high_log"]))))

    return {
        "validation_status": "DEMO / NOT VALIDATED" if bundle["is_synthetic"] else "VALIDATED_CHRONOLOGICAL",
        "expected_views": expected_views,
        "interval_80_low": low_views,
        "interval_80_high": high_views,
        "expected_engagement_rate": round(eng_rate, 4),
        "expected_engagements": int(round(expected_views * eng_rate)),
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--artifact", type=Path, default=Path("ml/artifacts/spendwise_rf.joblib"))
    parser.add_argument("--input-json", type=str, required=True, help="JSON string of pre-publication features")
    args = parser.parse_args()
    print(json.dumps(predict_post(args.artifact, json.loads(args.input_json)), indent=2))
