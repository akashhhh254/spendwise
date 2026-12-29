# API Documentation

Base URL: `/api` (served from the Express server on port `3000`).

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Runtime status, active model ID, Gemini configuration flag |
| `GET` | `/api/overview` | Executive dashboard summary, flagship campaign, trends, agent activity |
| `GET` | `/api/campaigns` | List all persisted campaigns |
| `GET` | `/api/campaigns/:id` | Fetch single campaign with full allocations & audit notes |
| `POST` | `/api/campaigns` | Parse brief, execute 3 agents + optimizer, persist new campaign |
| `POST` | `/api/campaigns/analyze` | Preview extracted campaign goals without saving |
| `POST` | `/api/campaigns/optimize` | Recalculate budget, weights, or preset strategy (`recommended`, `safer_verified`, `emerging_reach`) |
| `POST` | `/api/campaigns/modify` | Apply natural-language instruction (reoptimize or explain) |
| `POST` | `/api/campaigns/:id/approve` | Record human approval or change request |
| `GET` | `/api/creators` | All 24 anonymized creators with live predictions, audits, and history |
| `GET` | `/api/creators/:id/prediction` | Single creator forecast, 80% PI, features, and history |
| `GET` | `/api/trends` | 26-week topic histories and 6-week Holt forecasts |
| `GET` | `/api/audits` | Isolation Forest anomaly scores, flags, and verification checklists |
| `GET` | `/api/models/performance` | Chronological metrics, baseline comparisons, feature importance, backtest |
| `POST` | `/api/models/retrain` | Retrain GBDT + Ridge pipeline with optional hyperparameters |
| `POST` | `/api/models/llm-baseline` | Run live Gemini zero-shot prediction check on test sample (when key configured) |
| `POST` | `/api/reports/export` | Export campaign report as CSV (`format: "csv"`) or JSON (`format: "json"`) |
| `GET` | `/api/settings` | Workspace settings, dataset stats, provenance |
| `PATCH` | `/api/settings` | Update workspace name, manager profile, default INR budget & weights |

All request payloads are validated with `zod`. Errors return structured JSON `{ "error": "..." }` with appropriate HTTP status codes.
