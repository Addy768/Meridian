# Meridian

**Find where life fits.** Meridian charts the true cost of living in 160 cities — rent, groceries, dining, transit, utilities, live weather and the local news mood — into one 0–10 score: the **Meridian Index**.

| Index | Tier |
|---|---|
| 0.0 – 3.9 | Accessible |
| 4.0 – 7.4 | Balanced |
| 7.5 – 10 | Premium |

## Experience

| Route | What it is |
|---|---|
| `/` | Scroll journey through a WebGL tunnel: six chapters explaining cost, the index, live signals, households and the atlas |
| `/atlas` | Star map of every city (monthly cost × purchasing power) plus a sortable, filterable index |
| `/city/[slug]` | Observatory view: index dial with radiating cost spokes, household budget console, index drivers, signal composition, tier confidence, live conditions, local news channels |
| `/compare` | Two dials on one line, mirrored category spend, household presets across both cities, pay and conditions |
| `/method` | Pipeline, blend formula, feature importance, held-out metrics, sources |
| Guide (`Ctrl K`) | Command bar on every page; understands "2 adults and a kid buying in the suburbs, compare to Toronto" and drives the budget console |

## Stack

| Layer | Tech |
|---|---|
| Web | Next.js 16, React 19, TypeScript, Tailwind CSS 4, three.js (custom shaders), Space Grotesk / Space Mono |
| API | FastAPI, Python 3.11+ |
| ML | XGBoost regressor + logistic-regression tier classifier, pandas, scikit-learn |
| Signals | WeatherAPI.com / Open-Meteo, NewsData.io / Google News RSS, VADER sentiment |
| AI | Google Gemini |

## Data modes

The web app reads through one layer (`web/src/lib/data.ts`), switched by `NEXT_PUBLIC_DATA_SOURCE`:

- **`mock`** (default) — runs entirely in the browser. City prices and model output are real, exported from the trained backend into `web/public/mock`. Weather, news and chat are deterministic simulations, and the HUD shows **Sim feed**.
- **`api`** — talks to the FastAPI backend with the same response shapes. The HUD shows **Live**.

Regenerate mock data after retraining: `npm run mock:export` (from `web/`).

## Run

```bash
# Web (mock mode — no backend needed)
cd web
npm install
copy .env.example .env.local      # macOS/Linux: cp
npm run dev                        # http://localhost:3000

# API (for live mode)
cd backend
python -m venv .venv && .venv\Scripts\activate
pip install -r requirements-dev.txt
copy .env.example .env             # keys optional
python -m app.ml.train
uvicorn app.main:app --reload --port 8000
```

Then set `NEXT_PUBLIC_DATA_SOURCE=api` in `web/.env.local`. Or run both with `docker compose up --build`.

## The Meridian Index

1. 55 prices per city roll up into a single-adult monthly basket across six categories.
2. Eight log-scaled features: rent, price-to-income, groceries, dining, transit, utilities, lifestyle, purchasing power.
3. XGBoost predicts a 0–10 cost score (held-out R² 0.86, MAE 0.76); a logistic classifier independently predicts the tier (88% accuracy).
4. Live signals nudge the score:

```
index = 0.70·cost_model + 0.15·news_mood + 0.10·weather_comfort + 0.05·purchasing_power
```

Each signal is expressed on the model's scale, so neutral conditions leave the score unchanged; missing signals drop out and weights re-normalise.

## API

| Method | Path | |
|---|---|---|
| GET | `/api/health` | Status and active sources |
| GET | `/api/cities` | All cities: score, tier, monthly cost, salary |
| GET | `/api/city/{name}` | Snapshot: costs, model output, `index`, weather, news |
| GET | `/api/city/{name}/household` | `adults, kids, cars, housing=rent\|buy, area=centre\|outside` |
| GET | `/api/compare?a=&b=` | Two snapshots |
| GET | `/api/model` | Training metrics, feature importance |
| POST | `/api/chat` | `{session_id, message, city?}` → reply, city, household |

## Structure

```
web/
  src/app/            /, /atlas, /city/[slug], /compare, /method
  src/gl/Tunnel.tsx   three.js tunnel: star dust, circuit strands, pulses, core
  src/components/     Hud, CommandBar, CitySearch, IndexRing, Panel, Reveal, city/*, atlas/*
  src/lib/            data layer, mock simulation, types, store, formatting
  public/mock/        exported model output (160 cities)
backend/
  app/                FastAPI, engine, ML, weather/news/assistant services, export_mock
  data/cities.csv     160 cities × 55 prices (USD)
  artifacts/          trained model + metrics
```

Figures are planning estimates from crowd-sourced prices, not quotes.
