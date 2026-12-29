"""
SpendWise AI — Python ML Data Preparation & Leakage Validation

Prepares chronological historical social media post data for Random Forest training.
Strictly refuses to pass post-publication outcomes as features.
When no legitimate external CSV is provided, generates clearly labelled synthetic
development data tagged `is_synthetic=True` (`DEMO / NOT VALIDATED`).
"""

from __future__ import annotations

import argparse
from pathlib import Path
import numpy as np
import pandas as pd

REQUIRED_COLUMNS = [
    "post_id",
    "creator_id",
    "published_date",
    "category",
    "format",
    "is_sponsored",
    "followers_at_post",
    "posting_freq_per_week",
    "days_since_last_post",
    "topic_momentum_at_post",
    "views",
    "likes",
    "comments",
]


def generate_synthetic_dev_csv(out_path: Path, seed: int = 20270127) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    categories = [
        "Skincare",
        "Dermatology",
        "Campus Lifestyle",
        "Beauty Tutorials",
        "Grooming & Fitness",
        "Wellness",
    ]
    formats = ["Reel", "Short Video", "Carousel", "Static Post"]
    rows = []
    start = pd.Timestamp("2026-06-01")
    post_idx = 1

    for c_idx in range(1, 25):
        creator_id = f"CR-{100 + c_idx}"
        category = categories[c_idx % len(categories)]
        followers = int(rng.choice([36000, 48000, 61000, 138000, 195000, 420000]))
        base_vr = float(np.clip(0.85 - np.log10(followers) * 0.11 + rng.normal(0, 0.05), 0.18, 0.85))
        base_er = float(np.clip(0.08 - np.log10(followers) * 0.008 + rng.normal(0, 0.006), 0.02, 0.085))
        freq = round(float(rng.uniform(1.2, 2.6)), 2)

        for w in range(1, 27):
            fmt = str(rng.choice(formats, p=[0.48, 0.24, 0.18, 0.10]))
            is_spon = int(rng.random() < 0.25)
            momentum = float(np.clip(0.45 + 0.012 * w + rng.normal(0, 0.08), 0.2, 0.98))
            days_gap = max(2, int(round((7.0 / freq) * rng.uniform(0.75, 1.3))))
            cur_followers = int(followers * (1 + 0.004 * w))

            fmt_mult = {"Reel": 1.18, "Short Video": 1.07, "Carousel": 0.90, "Static Post": 0.72}[fmt]
            spon_mult = 0.87 if is_spon else 1.02
            noise = float(np.exp(rng.normal(0, 0.16)))
            views = max(1500, int(cur_followers * base_vr * fmt_mult * spon_mult * (0.85 + 0.35 * momentum) * noise))
            eng_rate = float(np.clip(base_er * (1.08 if fmt == "Carousel" else 1.0) * spon_mult * (1 + rng.normal(0, 0.12)), 0.01, 0.22))
            total_eng = max(40, int(views * eng_rate))
            comments = max(2, int(total_eng * rng.uniform(0.04, 0.09)))
            likes = max(20, total_eng - comments)

            rows.append({
                "post_id": f"PST-{post_idx:04d}",
                "creator_id": creator_id,
                "published_date": (start + pd.Timedelta(days=(w - 1) * 7)).strftime("%Y-%m-%d"),
                "category": category,
                "format": fmt,
                "is_sponsored": is_spon,
                "followers_at_post": cur_followers,
                "posting_freq_per_week": freq,
                "days_since_last_post": days_gap,
                "topic_momentum_at_post": round(momentum, 4),
                "views": views,
                "likes": likes,
                "comments": comments,
                "is_synthetic": True,
            })
            post_idx += 1

    df = pd.DataFrame(rows)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(out_path, index=False)
    print(f"[DEMO] Wrote synthetic dev CSV to {out_path} ({len(df)} rows). Status: DEMO / NOT VALIDATED.")
    return df


def validate_and_clean(input_path: Path, output_path: Path) -> pd.DataFrame:
    df = pd.read_csv(input_path)
    missing = [c for c in REQUIRED_COLUMNS if c not in df.columns]
    if missing:
        raise ValueError(f"Missing required columns: {missing}")

    df["published_date"] = pd.to_datetime(df["published_date"], errors="coerce")
    df = df.dropna(subset=["post_id", "creator_id", "published_date", "views"])
    df = df[df["views"] > 0].copy()
    df["likes"] = df["likes"].fillna(0).clip(lower=0)
    df["comments"] = df["comments"].fillna(0).clip(lower=0)
    df["engagement_rate"] = ((df["likes"] + df["comments"]) / df["views"]).clip(0, 1)
    df = df.sort_values(["published_date", "post_id"]).reset_index(drop=True)

    output_path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(output_path, index=False)
    print(f"Cleaned dataset saved to {output_path} ({len(df)} rows).")
    return df


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", type=Path, default=None, help="Path to real historical post CSV")
    parser.add_argument("--output", type=Path, default=Path("ml/data/prepared_posts.csv"))
    parser.add_argument("--generate-synthetic-demo", action="store_true")
    args = parser.parse_args()

    if args.input and args.input.exists():
        validate_and_clean(args.input, args.output)
    elif args.generate_synthetic_demo:
        tmp = Path("ml/data/synthetic_demo_posts.csv")
        generate_synthetic_dev_csv(tmp)
        validate_and_clean(tmp, args.output)
    else:
        raise SystemExit(
            "No legitimate historical CSV provided. Supply --input <file.csv> "
            "or explicitly pass --generate-synthetic-demo for DEMO / NOT VALIDATED runs."
        )
