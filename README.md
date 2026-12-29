# SpendWise AI

**Every Creator. Every Rupee. Backed by Intelligence.**

EnCode: Code to Innovate | UDGAM 27 | E-Cell IIT Guwahati × Live2.ai

SpendWise AI is a multi-agent creator campaign decision platform that helps brand managers translate natural-language campaign briefs into ML-forecasted, audit-screened, budget-optimized creator plans with transparent explanations and human approval workflows.

## What Runs Live Today

- **Full-Stack Web App (`server.ts` + React/Vite/Tailwind/Recharts)**: Single-command runtime serving both REST APIs and all 9 enterprise BI views.
- **Three Specialized Agent Modules (`server/agents/orchestrator.ts`)**:
  1. **Trend Scout**: 26-week topic activity smoothing, 4-week moving averages, and Holt linear exponential smoothing 6-week forecasts.
  2. **Influencer Intel**: Real supervised ML ensemble (**Depth-3 Gradient Boosted Regression Trees + Ridge Regression** in `log1p(views)` space) with **split-conformal 80% prediction intervals**, trained strictly on pre-publication features using a chronological split (Train W1–W16, Calibration W17–W19, Out-of-Time Test W20–W26).
  3. **Campaign Auditor**: Real **64-tree Isolation Forest** statistical anomaly detector paired with rule-based brand suitability and metadata completeness checks. Flags unusual patterns for human verification rather than accusing creators of being fake.
- **Central Decision Engine & Constrained Budget Optimizer**: Reconciles agent disagreements (positive forecasts never silently override audit flags), enforces budget ceilings, diminishing marginal returns per repeat post, category overlap haircut disclosure, and 7-point creator explainability.
- **Server-Side Gemini API (`server/gemini.ts`)**: Uses `@google/genai` Interactions API (`gemini-helium`) for structured brief parsing, natural-language plan modification, grounded explanations, and optional live LLM baseline testing — with seamless **Demo Mode** deterministic fallback when no API key is set.
- **Firebase Firestore Persistence (`src/lib/firebase.ts`, `src/lib/firestoreSync.ts`, `firestore.rules`)**: Provisioned Firestore database with owner-scoped security rules, Google Sign-In (no fake accounts), and cloud sync for workspaces, campaigns, allocations, audits, revisions, approvals, creators, and trends. Server runtime also keeps an atomic local JSON store (`server/db/store.ts`) for fast single-command Demo Mode execution.
- **Python ML Workspace (`ml/`)**: Standalone Pandas, NumPy, Scikit-learn (`RandomForestRegressor`, `Ridge`, `IsolationForest`), and Joblib pipeline (`prepare_data.py`, `features.py`, `train.py`, `evaluate.py`, `predict.py`) using chronological train/test splits.

## Demo Mode & ML Validation Disclosure

All creator records (`CR-101`–`CR-124`), historical posts, weekly topic series, and INR creator fees in the built-in dataset (`sw-demo-synth-v1.0`) are **synthetic development data**. They are labeled clearly throughout the UI and exported reports, and ML status is explicitly marked **`DEMO / NOT VALIDATED`** until trained on legitimate historical post data.

## Quick Start

```bash
npm install
npm run dev
```

Visit `http://localhost:3000`. Optionally set `GEMINI_API_KEY` in `.env` (server-side only; never exposed to the browser) to enable live Gemini reasoning. Sign in with Google inside Settings or the header menu to sync plans to Firebase Firestore.

## Scripts

- `npm run dev` — Starts full-stack Express + Vite dev server (`tsx server.ts`)
- `npm run build` — Builds production frontend bundle (`dist/`)
- `npm run lint` — Runs TypeScript type checking (`tsc --noEmit`)
- `npm run start` — Starts production server (`node server.ts`)

## Documentation

- `ARCHITECTURE.md` — System architecture & multi-agent orchestration flow
- `DATASET_DOCUMENTATION.md` — Synthetic dataset schema & leakage safeguards
- `MODEL_CARD.md` — Algorithm design, calibration, and limitations
- `MODEL_EVALUATION.md` — Evaluation methodology and synthetic benchmark reporting
- `API_DOCUMENTATION.md` — REST API endpoints and validation contracts
- `DEMO_SCRIPT.md` — 2-minute live walkthrough script
- `ml/README.md` — Reproducible Python Random Forest workspace guide
