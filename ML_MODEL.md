# SpendWise AI — ML Model Documentation (`ML_MODEL.md`)

**Validation Status:** `DEMO / NOT VALIDATED` on real-world creator data.

All live metrics inside the hackathon application are computed on the deterministic synthetic dataset (`sw-demo-synth-v1.0`, seed `20270127`, 424 chronological posts across W1–W26).

## Two Model Implementations

### 1. Live In-App Engine (`server/ml/engine.ts`)
Runs automatically inside the Node.js Express server with zero external setup:
- **Influencer Intel (Primary Predictor):** Depth-3 Gradient Boosted Regression Trees + Ridge Regression ensemble in `log1p(views)` space.
- **Uncertainty Calibration:** Split-conformal 80% prediction intervals calibrated on W17–W19 (48 posts) and evaluated strictly out-of-time on W20–W26 (116 posts).
- **Campaign Auditor:** 64-tree Isolation Forest anomaly detector combined with engagement consistency, comment-to-like ratio, view-to-follower ratio, and metadata completeness rules.
- **Trend Scout:** 4-week moving average and Holt linear exponential smoothing 6-week forecasts.

### 2. Reproducible Python Workspace (`ml/`)
Located in `/ml/` for training on legitimate exported public creator CSVs:
- `prepare_data.py` — schema checks and chronological split (`train` / `calibration` / `test`)
- `features.py` — strictly pre-publication feature engineering (no target leakage)
- `train.py` — Scikit-learn `RandomForestRegressor`, `Ridge`, and `IsolationForest`, persisted via `joblib`
- `evaluate.py` — MAE, RMSE, R², MAPE, 80% interval coverage, and creator recent-average baseline comparison
- `predict.py` — CLI inference wrapper

## Leakage Safeguards

Excluded from input features (targets only):
- `views`, `likes`, `comments`, `shares`, `engagementRate` of the predicted post.

Included strictly pre-publication features:
- Historical follower count at post time, days since last post, prior 4-post mean/std views, prior 4-post engagement rate, posting frequency, category, format, and topic momentum prior to publishing.

## Limitations

- Synthetic metrics cannot establish empirical marketing ROI.
- Audience overlap discounts and INR creator fees are modeled assumptions disclosed throughout the UI and reports.
- Anomaly flags highlight statistical patterns requiring human verification — never proof of fraud.
