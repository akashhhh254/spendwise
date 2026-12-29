"""
SpendWise AI — Strictly Pre-Publication Feature Engineering

All rolling creator aggregates use `.shift(1)` so post-publication outcomes
from the target post can NEVER leak into training or evaluation features.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

NUMERIC_FEATURES = [
    "log_prior_avg_views_4",
    "log_followers_at_post",
    "prior_avg_eng_rate_4",
    "prior_views_cv_4",
    "posting_freq_per_week",
    "days_since_last_post",
    "topic_momentum_at_post",
    "is_sponsored",
]

CATEGORICAL_FEATURES = ["category", "format"]

FORBIDDEN_TARGET_COLUMNS = {"views", "likes", "comments", "shares", "engagement_rate"}


def build_pre_publication_features(df: pd.DataFrame) -> pd.DataFrame:
    out = df.sort_values(["creator_id", "published_date", "post_id"]).copy()

    # Strictly shifted trailing 4-post statistics per creator
    out["prior_avg_views_4"] = (
        out.groupby("creator_id")["views"]
        .transform(lambda s: s.shift(1).rolling(4, min_periods=1).mean())
    )
    out["prior_std_views_4"] = (
        out.groupby("creator_id")["views"]
        .transform(lambda s: s.shift(1).rolling(4, min_periods=2).std())
        .fillna(0.0)
    )
    out["prior_avg_eng_rate_4"] = (
        out.groupby("creator_id")["engagement_rate"]
        .transform(lambda s: s.shift(1).rolling(4, min_periods=1).mean())
    )

    # Drop each creator's very first post where no prior history exists
    out = out.dropna(subset=["prior_avg_views_4", "prior_avg_eng_rate_4"]).copy()

    out["log_prior_avg_views_4"] = np.log1p(out["prior_avg_views_4"].clip(lower=1))
    out["log_followers_at_post"] = np.log1p(out["followers_at_post"].clip(lower=1))
    out["prior_views_cv_4"] = (out["prior_std_views_4"] / out["prior_avg_views_4"].clip(lower=1)).clip(0, 2.0)

    out = out.sort_values(["published_date", "post_id"]).reset_index(drop=True)
    return out
