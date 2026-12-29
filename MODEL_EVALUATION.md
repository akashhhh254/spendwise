# Model Evaluation Report — SpendWise AI

## Validation Status

**`DEMO / NOT VALIDATED`** (synthetic dataset `sw-demo-synth-v1.0`).

Real-world validation requires replacing synthetic development records with legally permitted historical social media post exports and executing `ml/train.py`.

## Live In-App Chronological Benchmark (Synthetic Demo Only)

- **Total rows**: 424 chronological posts across 24 anonymized creators (`W1–W26`)
- **Train split**: Weeks 1–16 (260 rows)
- **Conformal calibration split**: Weeks 17–19 (48 rows)
- **Out-of-time test split**: Weeks 20–26 (116 rows)
- **Feature leakage policy**: Post-publication fields (`views`, `likes`, `comments`, `shares`, `engagementRate`) are excluded from all input feature vectors.

### Observed Synthetic Holdout Results

| Model | MAE (Views) | R² | 80% Interval Coverage |
| --- | --- | --- | --- |
| SpendWise GBDT + Ridge Ensemble | 13,817 | 0.728 | 76.7% |
| Ridge Regression (Log-Views) | 13,810 | 0.757 | — |
| Creator Recent Average (4-Post) | 16,883 | 0.698 | — |
| LLM Zero-Shot Baseline (Demo Heuristic) | 21,565 | 0.642 | — |

### Synthetic Allocation Backtest (₹10,00,000, W20–W26)

| Strategy | Creators | Spend (INR) | Realized Views | Realized Eng. | CPV (₹/1K) |
| --- | --- | --- | --- | --- | --- |
| SpendWise Optimized | 15 | ₹9,54,000 | 9,58,561 | 66,742 | ₹995.24 |
| Most-Followed Baseline | 3 | ₹9,95,000 | 6,37,226 | 23,993 | ₹1,561.46 |

## Limitations & Failure Modes

1. Synthetic metrics verify pipeline correctness only; they do **not** validate real Indian creator performance.
2. Extreme outlier spikes (>3σ) exceed the 80% conformal prediction band.
3. Audience overlap is approximated with a category-level haircut because native follower-overlap matrices are unavailable.
4. Creator pricing (INR) is simulated for budgeting demonstrations.
