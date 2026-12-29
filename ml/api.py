"""
SpendWise AI — Internal FastAPI ML Inference Service (`ml/api.py`)

Deployed on Vercel as an internal service (`ml`) and called only by the
`app` service through the injected `ML_URL` service binding.

Note: Does not fabricate predictions. When `artifacts/spendwise_rf.joblib`
has not been trained yet, `/predict` returns HTTP 503 honestly.
"""

from __future__ import annotations

from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

try:
    from .predict import predict_post
except ImportError:
    from predict import predict_post

ARTIFACT_PATH = Path(__file__).resolve().parent / "artifacts" / "spendwise_rf.joblib"

app = FastAPI(
    title="SpendWise AI ML Service",
    description="Internal pre-publication prediction service for SpendWise AI.",
    version="1.0.0",
)


class PredictRequest(BaseModel):
    category: str = Field(..., min_length=2, max_length=64)
    format: Literal["Reel", "Short Video", "Carousel", "Static Post"]
    is_sponsored: int = Field(1, ge=0, le=1)
    followers_at_post: float = Field(..., gt=0, le=100_000_000)
    prior_avg_views_4: float = Field(..., gt=0, le=100_000_000)
    prior_avg_eng_rate_4: float = Field(..., gt=0, le=1.0)
    prior_views_cv_4: float = Field(0.16, ge=0, le=5.0)
    posting_freq_per_week: float = Field(..., gt=0, le=50.0)
    days_since_last_post: float = Field(..., ge=0, le=365.0)
    topic_momentum_at_post: float = Field(..., ge=0, le=1.0)


@app.get("/health")
def health() -> dict:
    artifact_ready = ARTIFACT_PATH.exists()
    return {
        "status": "ok",
        "service": "ml",
        "artifact_ready": artifact_ready,
        "validation_status": "PENDING_REAL_DATA" if artifact_ready else "DEMO / NOT VALIDATED",
    }


@app.post("/predict")
def predict(body: PredictRequest) -> dict:
    if not ARTIFACT_PATH.exists():
        raise HTTPException(
            status_code=503,
            detail=(
                "Trained model artifact (ml/artifacts/spendwise_rf.joblib) is not present yet. "
                "Run ml/prepare_data.py and ml/train.py on legitimate historical post data first. "
                "Current status: DEMO / NOT VALIDATED."
            ),
        )
    try:
        return predict_post(ARTIFACT_PATH, body.model_dump())
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Model inference failed: {exc}") from exc
