# SpendWise AI — Data Sources (`DATA_SOURCES.md`)

## Current Active Dataset (`sw-demo-synth-v1.0`)

**Status:** Synthetic demonstration dataset (Demo Mode).

- **24 Anonymized Creator Profiles (`CR-101`–`CR-124`):** Non-identifying cohorts across skincare, dermatology, campus lifestyle, beauty tutorials, grooming & fitness, wellness, minimalist fashion, and sustainable living in India.
- **424 Chronological Historical Posts (W1–W26):** Generated deterministically with seed `20270127` for reproducible testing. Four anomaly profiles (`CR-107`, `CR-113`, `CR-118`, `CR-122`) are injected to verify the Campaign Auditor.
- **8 Topic Trend Series:** 26-week synthetic topic interest curves used by Trend Scout for Holt smoothing forecasts.
- **Simulated INR Fees:** Placeholder per-post collaboration costs labeled explicitly as simulated (`isFeeSimulated: true`).

## Privacy & Ethics

- Zero real influencer names, handles, or private personal data are used.
- Zero fake user accounts or placeholder emails exist. Real authentication uses Google Sign-In via Firebase Auth.

## Bringing Real Public Data

When replacing Demo Mode with legally accessible public datasets (e.g., YouTube Data API public metrics or properly licensed Kaggle social media research datasets):
1. Respect platform API terms and licensing conditions.
2. Anonymize creator IDs for hackathon submissions.
3. Supply strictly chronological historical posts into `ml/prepare_data.py` before removing the `DEMO / NOT VALIDATED` label.
