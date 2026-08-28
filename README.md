# Avocado 🥑 — plan your next move

Affordability intelligence for 160 major cities. Avocado rolls rent, groceries, dining, transit, utilities, live weather and local news sentiment into the **AvoScore**, a 0–10 index of how financially livable a city is.

| AvoScore | Meaning |
|---|---|
| 0 – 3.9 | Low cost |
| 4 – 7.4 | Mid cost |
| 7.5 – 10 | Expensive |

## Features

- **City search** with autocomplete across 160 cities, plus Gemini estimates for cities outside the dataset
- **City dashboard**: AvoScore gauge, rank, purchasing power, news mood
- **Household budget calculator**: adults, kids, cars, rent vs. buy, downtown vs. suburbs, % of local take-home pay
- **Why this score**: per-feature SHAP contributions from the XGBoost model
- **Live signals**: weather + 5-day forecast + air quality, categorised news (safety, housing & economy, transit, events) with VADER sentiment
- **Compare** any two cities side by side
- **Ask Avocado** chat: understands "2 adults, a kid, buying in the suburbs, compare to Berlin" and updates the calculator
- **How it works** page with live model metrics

## Stack

| Layer | Tech |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Backend | FastAPI, Python 3.11+ |
| ML | XGBoost regressor, scikit-learn logistic regression, pandas |
| Signals | WeatherAPI.com / Open-Meteo, NewsData.io / Google News RSS, VADER |
| AI | Google Gemini (`google-genai`) |

Every API key is optional: without keys Avocado uses Open-Meteo and Google News RSS, and the chat answers with a data-driven template instead of Gemini.

## AvoScore model

1. **Features** (`backend/app/ml/features.py`): 55 raw prices are rolled up into monthly single-adult spend per category, then into 8 indices: rent, price-to-income, groceries, dining, transit, utilities, lifestyle, purchasing power. Indices are log-scaled and min-max normalised.
2. **Target**: percentile blend of absolute monthly cost (65%) and cost burden vs. local salary (35%), scaled to 0–10.
3. **XGBoost regressor** predicts the continuous score; **logistic regression** independently predicts the Low / Medium / High tier.
4. **Weighted ensemble**:

```
AvoScore = 0.70·XGBoost + 0.15·news_sentiment + 0.10·weather_comfort + 0.05·purchasing_power
```

Each live signal is expressed on the model's 0–10 scale as the model score nudged by that signal, so neutral conditions leave the score unchanged. Missing signals are dropped and the weights re-normalised.

Retrain with `python -m app.ml.train`. This writes `artifacts/avoscore.joblib` and `artifacts/metrics.json`. Held-out performance at last training: R² 0.86, MAE 0.76, tier accuracy 88%.

## Run locally

### Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate          # macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
copy .env.example .env          # macOS/Linux: cp — keys are optional
python -m app.ml.train          # regenerate artifacts for your library versions
uvicorn app.main:app --reload --port 8000
```

API docs: http://localhost:8000/docs · Tests: `pytest`

### Frontend

```bash
cd frontend
npm install
copy .env.local.example .env.local
npm run dev
```

Open http://localhost:3000.

### Docker

```bash
docker compose up --build
```

## API

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | Status and active data sources |
| GET | `/api/cities` | All cities with base score, tier and monthly cost |
| GET | `/api/city/{name}` | Full snapshot: costs, model output, AvoScore, weather, news |
| GET | `/api/city/{name}/household?adults=&kids=&cars=&housing=rent\|buy&area=centre\|outside` | Household budget |
| GET | `/api/compare?a=&b=` | Two snapshots |
| GET | `/api/model` | Training metrics and feature importance |
| POST | `/api/chat` | `{session_id, message, city?}` → reply, detected city, household estimate |

## Deploy

- **Backend → Cloud Run**: `gcloud run deploy avocado-api --source backend --set-env-vars CORS_ORIGINS=https://your-site.vercel.app,GEMINI_API_KEY=...`
- **Frontend → Vercel**: root directory `frontend`, env `NEXT_PUBLIC_API_URL=https://<cloud-run-url>`

## Project structure

```
backend/
  app/
    main.py              FastAPI routes
    engine.py            data, inference, ensemble, household estimates
    config.py            env settings
    ml/features.py       feature engineering
    ml/train.py          training script
    services/weather.py  WeatherAPI / Open-Meteo + comfort score
    services/news.py     NewsData / Google News + VADER
    services/assistant.py Gemini chat, intent extraction, city estimation
  data/cities.csv        160 cities × 55 prices (USD)
  artifacts/             trained model + metrics
  tests/
frontend/src/
  app/                   /, /city/[slug], /compare, /method
  components/            AvoScoreRing, HouseholdCalculator, ScoreDrivers, NewsFeed, ChatPanel, …
  lib/api.ts             typed API client
```

Figures are planning estimates from crowd-sourced data, not quotes.
