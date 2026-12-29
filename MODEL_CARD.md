# Model Card — SpendWise GBDT + Ridge Ensemble

## Intended Use

Forecast expected post views, engagement rates, and 80% prediction intervals for creator campaign budgeting and comparative scenario planning. Designed to assist human brand managers, never to replace final human approval or make automated accusations against creators.

## Architecture

- **Primary Views Model**: 70% Gradient Boosted Regression Trees (depth 3, squared-error split gain) + 30% L2-regularized Ridge Regression in `log1p(views)` space.
- **Primary Engagement Model**: 65% GBDT + 35% Ridge Regression predicting bounded engagement rate.
- **Uncertainty Quantification**: Split-conformal prediction intervals calibrated on Weeks 17–19 (10th and 90th empirical log-residuals) for an 80% target coverage interval.
- **Anomaly Detection (Campaign Auditor)**: 64-tree Isolation Forest over 7 standardized behavioral indicators.

## Validation Strategy

Strict chronological out-of-time evaluation (zero random shuffling):
- **Train**: Weeks 1–16
- **Conformal Calibration**: Weeks 17–19
- **Out-of-Time Test**: Weeks 20–26

Live computed metrics (MAE, RMSE, R², MAPE, empirical 80% interval coverage, per-category error, and ₹10,00,000 allocation backtest vs most-followed-creators baseline) are rendered directly in **Model Performance** and exported reports.

## Key Limitations

1. Trained on synthetic demo data (`sw-demo-synth-v1.0`); retrain on legally permitted historical exports before production spend decisions.
2. Audience overlap between creators is approximated with a category-based haircut because follower-level overlap matrices are unavailable.
3. Extreme viral outliers (>3σ) and platform algorithm changes fall outside conformal assumptions.
4. Simulated INR creator pricing does not reflect negotiated rate cards or bundle discounts.
