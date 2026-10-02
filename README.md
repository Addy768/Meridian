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
| `/discover` | Where can we afford? Prices your household in all 160 cities against a budget, an income or local salaries |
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

- **`api`** (default) talks to the FastAPI backend. The HUD shows **Live**.
- **`mock`** runs entirely in the browser for offline UI work. City prices and model output are real (exported from the trained backend into `web/public/mock`), discover and look-alike results match the API exactly, and weather, news, chat and exchange rates are simulated. The HUD shows **Sim feed**.

Regenerate mock data after retraining: `npm run mock:export` (from `web/`).

Viewer preferences (currency and household) are saved in the browser and follow you across pages.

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

The web app uses the API by default (`NEXT_PUBLIC_DATA_SOURCE=api` in `web/.env.local`). Or run both with `docker compose up --build`.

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

Interactive docs at `http://localhost:8000/docs`. Money is USD unless `?currency=` is given.

| Method | Path | |
|---|---|---|
| GET | `/api/health` · `/api/ready` | Status / readiness (model loaded, store writable) |
| GET | `/api/cities` | `q, tier, country, max_monthly, sort, order, limit, offset, currency` |
| GET | `/api/city/{name}` | Snapshot: costs, model output, `index`, weather, news. `live=false` skips signals |
| GET | `/api/city/{name}/household` | `adults, kids, young_kids, cars, earners, housing, area, down_payment, mortgage_years` |
| GET | `/api/city/{name}/similar` | Look-alike cities by cost profile; `k`, `cheaper` |
| GET | `/api/discover` | Cities that fit a household `budget` or `income` (≤70% rule) |
| GET | `/api/compare?a=&b=` | Two snapshots |
| GET | `/api/currencies` | Supported currency codes |
| GET | `/api/model` | Training metrics, feature importance |
| POST · DELETE | `/api/chat` · `/api/chat/{session}` | Guide message / reset a session |

Errors are JSON: `{"code": "not_found" | "bad_request" | "rate_limited" | "fx_unavailable" | ..., "detail": "..."}`.

## Backend design

```
backend/app/
  main.py            app factory, lifespan, middleware
  core/              config (pydantic-settings), retrying HTTP client, SQLite store,
                     single-flight cache with stale fallback, rate limiter, errors, request tracing
  domain/            engine (data + model), index blend, household model, discovery
  services/          geo, weather, news, fx, assistant (Gemini)
  api/routes/        meta, cities, guide
  schemas.py         every request/response model
```

- **Caching** — weather/news per city 30 min, FX 12 h, geocodes forever, AI estimates 7 days. All in SQLite (`backend/.data/`), single-flight, and the last good value is served if an upstream fails.
- **Weather** — comfort blends 40% now with 60% of the 5-day forecast; air quality uses EPA PM2.5 breakpoints.
- **News** — only headlines naming the city, deduplicated, scored with VADER plus a cost-of-living lexicon, recency-weighted (5-day half-life) and shrunk toward neutral when evidence is thin.
- **Household** — bedrooms from family size, rent interpolated between 1- and 3-bed prices, amortised mortgage + upkeep, OECD equivalence scale for food, childcare only for under-sixes, cars replace transit passes.
- **Guide** — sessions persist 7 days, 20 messages/min per IP, Gemini structured output; off-atlas estimates must geocode to a real place and pass plausibility checks anchored to the country's charted prices.

Quality gates: `ruff check app tests`, `ruff format --check app tests`, `pytest` (550 tests including budget invariants across every city, no network needed). CI runs these plus the web typecheck and build.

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

More: [Architecture](docs/ARCHITECTURE.md) · [Deploy](docs/DEPLOY.md) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md)

Figures are planning estimates from crowd-sourced prices, not quotes.

## Deploy

API on Cloud Run (`deploy/cloudrun.sh`), web on Vercel. Full guide: [docs/DEPLOY.md](docs/DEPLOY.md).
