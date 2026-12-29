# SpendWise AI — Python ML Workspace (`ml/`)

Separate reproducible machine learning pipeline built with **Pandas**, **NumPy**, **Scikit-learn** (`RandomForestRegressor`, `Ridge`, `IsolationForest`), and **Joblib**.

> **Status Warning**: No external real-world creator CSV is bundled. When run with `--generate-synthetic-demo`, all metrics and saved artifacts are explicitly tagged **`DEMO / NOT VALIDATED`**.

## Reproducible Workflow

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r ml/requirements.txt

# Option A: Real legally permitted historical post CSV
python3 ml/prepare_data.py --input path/to/real_posts.csv --output ml/data/prepared_posts.csv

# Option B: Explicitly synthetic development data (DEMO / NOT VALIDATED)
python3 ml/prepare_data.py --generate-synthetic-demo

# Train Random Forest + Ridge + Isolation Forest (strict chronological split)
python3 ml/train.py --data ml/data/prepared_posts.csv --artifacts ml/artifacts

# Inspect metrics summary
python3 ml/evaluate.py --metrics ml/artifacts/metrics.json

# Run inference from saved Joblib artifact
python3 ml/predict.py --artifact ml/artifacts/spendwise_rf.joblib \
  --input-json '{"category":"Skincare","format":"Reel","is_sponsored":1,"followers_at_post":45000,"prior_avg_views_4":29000,"prior_avg_eng_rate_4":0.065,"prior_views_cv_4":0.16,"posting_freq_per_week":2.0,"days_since_last_post":4,"topic_momentum_at_post":0.74}'
```

## Integrating Trained Artifacts with the Web App

Once real historical data succeeds in `ml/train.py`, expose `ml/predict.py` behind a Python inference microservice (e.g., FastAPI) and point the Node.js backend's prediction client to it. Until then, SpendWise AI displays **`DEMO / NOT VALIDATED`** across the interface and reports.
