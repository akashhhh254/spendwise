# Dataset Documentation (`sw-demo-synth-v1.0`)

## Provenance & Demo Disclosure

- **Type**: Synthetic development dataset generated deterministically by `server/data/seedDataset.ts` (seeded Mulberry32 PRNG, seed `20270127`).
- **Real-world status**: **Synthetic**. Not scraped from Instagram/YouTube APIs and must not be cited as real creator research.
- **Anonymization**: All creators use anonymized IDs (`CR-101` through `CR-124`) with non-identifying regional/niche cohort descriptions.

## Entities

- **Creators (`24`)**: Spanning 8 categories (`Skincare`, `Dermatology`, `Campus Lifestyle`, `Beauty Tutorials`, `Grooming & Fitness`, `Wellness`, `Minimalist Fashion`, `Sustainable Living`) and 3 tiers (`Emerging`, `Mid-Tier`, `Macro`).
- **Historical Posts (`~420` rows across 26 chronological weeks)**: `2026-06-01` to `2026-11-23`.
- **Simulated Fees**: `simulatedFeePerPost` (INR) reflects benchmark ranges for demo budgeting (`₹29,000`–`₹4,10,000`). Clearly tagged `isFeeSimulated: true`.
- **Topic Series (`8`)**: 26 weekly observations each for skincare, sunscreen, campus, and control topics.

## Anti-Leakage Feature Separation

Only **pre-publication** fields enter training or inference:
- `priorAvgViews4`, `priorStdViews4`, `priorAvgEngRate4` (computed strictly from prior posts only)
- `followersAtPost`, `postingFreqPerWeek`, `daysSinceLastPost`, `topicMomentumAtPost`, `isSponsored`, `format`, `category`

Post-publication outcomes (`views`, `likes`, `comments`, `shares`, `engagementRate`) are excluded from all input feature vectors.

## Injected Audit Scenarios

Four synthetic profiles contain realistic anomaly signatures to validate Agent 3 (Campaign Auditor):
- `CR-107`: Sudden burst in likes with flat comment volume
- `CR-113`: Abnormally low engagement variance across consecutive posts
- `CR-118`: Severe follower-to-view reach compression with isolated surge
- `CR-122`: Incomplete metadata and off-category sponsored drift
