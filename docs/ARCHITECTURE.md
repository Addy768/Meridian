# Architecture

```
                 ┌──────────────────────────── web (Next.js 16, Vercel) ─────────────────────────────┐
                 │  pages: / · atlas · discover · city/[slug] · compare · method                     │
                 │  components ──► lib/data.ts ──┬─► live: fetch /api/*            (default)          │
                 │                                └─► mock: public/mock + lib/mock.ts (offline, same maths)
                 │  lib/prefs.ts (currency, household, shortlist in localStorage)                     │
                 └───────────────────────────────────────────┬───────────────────────────────────────┘
                                                             │ HTTPS, JSON
┌──────────────────────────────────────── api (FastAPI, Cloud Run) ─────────────────────────────────────────┐
│ api/routes      meta · cities · guide            caching.py (Cache-Control)    middleware (request id)   │
│ api/snapshots   profile + live signals + index blend                                                        │
│ domain          engine (data + XGBoost/LogReg, SHAP)  household  discovery  equivalence  index  numbers    │
│ services        geo · weather · news · fx · assistant (Gemini)                                             │
│ core            config · http (retries) · store (SQLite) · cache (single-flight, stale fallback) · ratelimit│
└───────────────┬───────────────────────────────┬───────────────────────────────┬──────────────────────────┘
                │                               │                               │
        Open-Meteo / WeatherAPI         Google News RSS / NewsData        Frankfurter (ECB)   Gemini
```

## Request flow: a city page

1. `GET /api/city/toronto?currency=CAD`
2. `snapshots.resolve_profile` finds the city in the engine (precomputed profile with model score, tier
   probabilities and SHAP contributions). Unknown names are geocoded, then estimated by Gemini and checked
   against the atlas before scoring.
3. `cached("signals:toronto-canada")` returns weather + news from SQLite, or fetches both concurrently. Concurrent
   requests for the same city share one fetch; if the upstream fails, the last good copy is served.
4. `index.meridian_index` blends the model score with news mood, weather comfort and purchasing power.
5. `fx.convert_profile` converts money fields; the response is cached by clients for 5 minutes.

## Design decisions

| Decision | Why |
|---|---|
| Model artifacts trained at image build | Pickled XGBoost/sklearn objects must match installed library versions |
| All profiles precomputed at startup | Batch inference (~2 s once) makes discover/similar ~35 ms |
| SQLite instead of Redis | Zero infrastructure; adequate for one instance; the cache is disposable |
| Single-flight + stale-on-error cache | Free upstreams are flaky; a blank panel is worse than slightly old data |
| Signals nudge the model score | Neutral conditions leave the index unchanged; missing signals drop out cleanly |
| Mock mode mirrors the API's maths | UI work without a backend; a parity fixture + vitest keep both in lock-step |
| Half-up rounding everywhere | Python's banker's rounding disagreed with JavaScript by a dollar |
| LLM output validated, never trusted | Estimates must geocode and sit inside atlas ranges, anchored to the country |

## Testing

| Layer | Tool | What |
|---|---|---|
| API | pytest (70 tests) | domain maths, caching, retries, every endpoint, fake upstreams and a fake Gemini |
| Web unit | vitest | mock/API parity fixture, currency, parsing, CSV, formatting |
| End to end | Playwright | 9 journeys on desktop and mobile against a mock-mode build |
| CI | GitHub Actions | lint, format, train, tests, stale-fixture check, build, e2e |
