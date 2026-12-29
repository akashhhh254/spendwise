# SpendWise AI Architecture

## Runtime Stack (Implemented)

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Recharts, Lucide Icons
- **Backend**: Node.js + Express (`server.ts`) with Zod request validation
- **ML & Audit Engine (`server/ml/engine.ts`)**:
  - Ridge Regression (exact closed-form normal equations via Gaussian elimination)
  - Gradient Boosted Decision Tree Ensemble (squared-error gain splitting)
  - Split-Conformal 80% Prediction Interval Calibration
  - 64-Tree Isolation Forest Anomaly Detector
  - Holt Linear Exponential Smoothing Trend Forecaster
- **LLM Integration (`server/gemini.ts`)**: Server-side `@google/genai` Interactions API (`gemini-helium`) with strict numeric-grounding prompts and deterministic offline fallback.
- **Firebase Firestore Persistence (`src/lib/firebase.ts`, `src/lib/firestoreSync.ts`, `firestore.rules`)**: Provisioned Firestore database with Google Sign-In (`email_verified == true`, zero fake accounts), owner-scoped `workspaces` and `campaigns`, subcollections (`allocations`, `audits`, `revisions`, `approvals`), immutable audit history, and terminal `Approved` state locks.
- **Local Server Store (`server/db/store.ts`)**: Atomic JSON store (`data/spendwise_store.json`) with empty `users: []` supporting offline Demo Mode and local API execution.
- **Python ML Workspace (`ml/`)**: Standalone reproducible Random Forest / Ridge / Isolation Forest pipeline with Joblib artifacts and chronological splitting (ML status displayed as `DEMO / NOT VALIDATED` on synthetic data).

## Multi-Agent Decision Flow

```
Natural-Language Brief
  -> Goal Extraction (Gemini structured JSON or deterministic parser)
  -> Agent 1: Trend Scout (26W topic smoothing + 6W forecast)
  -> Agent 2: Influencer Intel (GBDT+Ridge pre-pub predictions + 80% PI)
  -> Agent 3: Campaign Auditor (Isolation Forest + rule checks)
  -> Central Decision Engine (explicitly reconciles disagreements)
  -> Constrained Budget Optimizer (diminishing returns + overlap haircut)
  -> 7-Point Explainability + Manager Review & Approval
```

## Strict Numerical Separation

The LLM never invents creator metrics, budgets, forecasts, or evaluation scores. It parses user intent into validated JSON constraints (`budget`, `weights`, `excludeElevatedRisk`), and all numerical results are computed deterministically by the ML engine and allocator before being summarized back to the manager.

## Future External Deployment Notes

For production migration to Python/FastAPI + PostgreSQL/SQLAlchemy, see `requirements.txt` for the equivalent Python scientific stack dependencies (`fastapi`, `uvicorn`, `pandas`, `numpy`, `scikit-learn`, `sqlalchemy`, `psycopg2-binary`).
