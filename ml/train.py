"""
SpendWise AI — Reproducible Random Forest Training Pipeline

Uses strict chronological splitting:
  - Train: first 70% of chronological dates
  - Conformal calibration: next 10% (computes 80% empirical interval quantiles)
  - Out-of-time test: final 20%

Saves trained Joblib artifacts and honest evaluation metadata.
Marks results as `DEMO / NOT VALIDATED` whenever `is_synthetic` is true.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import IsolationForest, RandomForestRegressor
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from features import CATEGORICAL_FEATURES, NUMERIC_FEATURES, build_pre_publication_features


def train_pipeline(data_path: Path, artifacts_dir: Path) -> None:
    raw = pd.read_csv(data_path)
    raw["published_date"] = pd.to_datetime(raw["published_date"])
    is_synthetic = bool(raw.get("is_synthetic", pd.Series([False])).any())

    feat_df = build_pre_publication_features(raw)
    feature_cols = NUMERIC_FEATURES + CATEGORICAL_FEATURES

    n = len(feat_df)
    train_end = int(n * 0.70)
    calib_end = int(n * 0.80)

    train_df = feat_df.iloc[:train_end]
    calib_df = feat_df.iloc[train_end:calib_end]
    test_df = feat_df.iloc[calib_end:]

    preprocessor = ColumnTransformer(
        transformers=[
            ("num", StandardScaler(), NUMERIC_FEATURES),
            ("cat", OneHotEncoder(handle_unknown="ignore"), CATEGORICAL_FEATURES),
        ]
    )

    rf_views = Pipeline([
        ("prep", preprocessor),
        ("model", RandomForestRegressor(n_estimators=200, max_depth=8, min_samples_leaf=3, random_state=42)),
    ])
    ridge_views = Pipeline([
        ("prep", preprocessor),
        ("model", Ridge(alpha=1.5)),
    ])
    rf_eng = Pipeline([
        ("prep", preprocessor),
        ("model", RandomForestRegressor(n_estimators=150, max_depth=7, min_samples_leaf=3, random_state=42)),
    ])

    y_train_log = np.log1p(train_df["views"].to_numpy())
    rf_views.fit(train_df[feature_cols], y_train_log)
    ridge_views.fit(train_df[feature_cols], y_train_log)
    rf_eng.fit(train_df[feature_cols], train_df["engagement_rate"].to_numpy())

    # Conformal 80% residuals on calibration slice
    calib_pred_log = rf_views.predict(calib_df[feature_cols])
    calib_resid = np.log1p(calib_df["views"].to_numpy()) - calib_pred_log
    q_low = float(np.quantile(calib_resid, 0.10))
    q_high = float(np.quantile(calib_resid, 0.90))

    # Out-of-time evaluation
    y_test = test_df["views"].to_numpy()
    rf_pred_log = rf_views.predict(test_df[feature_cols])
    rf_pred = np.expm1(rf_pred_log)
    rf_low = np.expm1(rf_pred_log + q_low)
    rf_high = np.expm1(rf_pred_log + q_high)
    ridge_pred = np.expm1(ridge_views.predict(test_df[feature_cols]))
    recent_avg_pred = test_df["prior_avg_views_4"].to_numpy()

    coverage_80 = float(np.mean((y_test >= rf_low) & (y_test <= rf_high)) * 100.0)

    # Fit Isolation Forest for creator anomaly screening (unsupervised)
    creator_stats = (
        feat_df.groupby("creator_id")
        .agg(
            eng_mean=("engagement_rate", "mean"),
            eng_std=("engagement_rate", "std"),
            views_mean=("views", "mean"),
            followers_mean=("followers_at_post", "mean"),
            comments_sum=("comments", "sum"),
            likes_sum=("likes", "sum"),
        )
        .fillna(0.0)
    )
    creator_stats["eng_cv"] = creator_stats["eng_std"] / creator_stats["eng_mean"].clip(lower=1e-4)
    creator_stats["view_to_follower"] = creator_stats["views_mean"] / creator_stats["followers_mean"].clip(lower=1)
    creator_stats["comment_to_like"] = creator_stats["comments_sum"] / creator_stats["likes_sum"].clip(lower=1)

    iso = IsolationForest(n_estimators=100, contamination=0.15, random_state=42)
    iso.fit(creator_stats[["eng_cv", "view_to_follower", "comment_to_like"]])

    artifacts_dir.mkdir(parents=True, exist_ok=True)
    joblib.dump(
        {
            "rf_views": rf_views,
            "ridge_views": ridge_views,
            "rf_eng": rf_eng,
            "isolation_forest": iso,
            "q_low_log": q_low,
            "q_high_log": q_high,
            "feature_cols": feature_cols,
            "is_synthetic": is_synthetic,
        },
        artifacts_dir / "spendwise_rf.joblib",
    )

    metrics = {
        "validation_status": "DEMO / NOT VALIDATED" if is_synthetic else "VALIDATED_CHRONOLOGICAL",
        "is_synthetic": is_synthetic,
        "total_rows": n,
        "train_rows": len(train_df),
        "calibration_rows": len(calib_df),
        "test_rows": len(test_df),
        "models": {
            "random_forest_views": {
                "mae": round(float(mean_absolute_error(y_test, rf_pred)), 1),
                "rmse": round(float(np.sqrt(mean_squared_error(y_test, rf_pred))), 1),
                "r2": round(float(r2_score(y_test, rf_pred)), 3),
                "interval_coverage_80_pct": round(coverage_80, 1),
            },
            "ridge_views": {
                "mae": round(float(mean_absolute_error(y_test, ridge_pred)), 1),
                "rmse": round(float(np.sqrt(mean_squared_error(y_test, ridge_pred))), 1),
                "r2": round(float(r2_score(y_test, ridge_pred)), 3),
            },
            "recent_average_baseline": {
                "mae": round(float(mean_absolute_error(y_test, recent_avg_pred)), 1),
                "rmse": round(float(np.sqrt(mean_squared_error(y_test, recent_avg_pred))), 1),
                "r2": round(float(r2_score(y_test, recent_avg_pred)), 3),
            },
        },
    }

    (artifacts_dir / "metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    print(json.dumps(metrics, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", type=Path, default=Path("ml/data/prepared_posts.csv"))
    parser.add_argument("--artifacts", type=Path, default=Path("ml/artifacts"))
    args = parser.parse_args()
    train_pipeline(args.data, args.artifacts)
