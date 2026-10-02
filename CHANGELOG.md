# Changelog

## 1.2.0: 2026-10-02

### Added
- Salary equivalence: what take-home pay keeps the same lifestyle or savings rate in another city (`/api/equivalent`, Compare page)
- Shortlist: save cities, filter the atlas to them, pick them on Compare
- Country overview (`/api/countries`) and an atlas country filter with medians
- Atlas CSV export, share button, compare swap, keyboard shortcuts (`/`, `g a|d|c|m`)
- Web app manifest, home-screen icon, robots.txt and a sitemap of all city pages; print-friendly city pages
- Health endpoint reports uptime and cache contents; Cache-Control on cacheable endpoints
- Deployment: Cloud Run script, on-demand GitHub deploy workflow, `docs/DEPLOY.md`
- Tests: vitest parity suite (mock mode vs API), Playwright smoke tests on desktop and mobile, budget invariants across all cities

### Changed
- three.js scene loads after first render
- Money rounds half-up in the API so it matches the web exactly

### Fixed
- The guide's household survives navigation to a city page
- Visible keyboard focus on the dark theme

## 1.1.0

### Added
- Discover: where a household can afford to live, by budget, income or local salaries
- Currency picker with ECB rates; look-alike cities; household fine-tuning (under-sixes, earners, deposit, mortgage)
- Live data layer with error codes, USD fallback when rates are down, toasts, retry, error boundary
- Per-page metadata and a generated share image

### Changed
- Backend split into core / domain / services / routes with typed schemas
- Persistent SQLite cache with single-flight fetches and stale fallback; retrying HTTP client
- Weather comfort blends the forecast; EPA air quality; state-aware geocoding
- News filtered to the city, deduplicated, recency-weighted and shrunk by evidence
- Household model: bedroom sizing, ownership costs, OECD scale, under-six childcare, car vs transit pass
- Model inference batched at startup (discover ~35 ms)

## 1.0.0

- Meridian: immersive WebGL interface (landing journey, atlas star map, observatory city view, compare, method, guide)
- Meridian Index: XGBoost cost model + logistic tier classifier blended with weather, news and purchasing power
