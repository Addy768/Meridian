# Contributing

## Setup

```bash
make install        # backend (pip) + web (npm) dependencies
make train          # train the model and refresh web/public/mock
make api            # http://localhost:8000/docs
make web            # http://localhost:3000 (needs the API)
make mock           # http://localhost:3000 without the API
```

## Before you push

```bash
make lint           # ruff + tsc
make test           # pytest + vitest
make e2e            # Playwright, optional locally; CI runs it
```

## Conventions

- **Commits** follow [Conventional Commits](https://www.conventionalcommits.org): `feat(web): ...`, `fix(api): ...`,
  `test: ...`, `docs: ...`, `chore: ...`. The body says *why*, not just what.
- **Money** is USD internally and rounded half-up (`domain/numbers.half_up`, `Math.round` on the web).
- **New maths** goes in `backend/app/domain`. If the web needs it offline, port it to `web/src/lib/mock.ts`, add a
  case to `PARITY_CASES` in `export_mock.py`, and run `make train` so the parity test covers it.
- **Outside services** go through `core/http` (retries) and `core/cache.cached` (single-flight + stale fallback),
  and get a test with `tests/helpers.FakeUpstream`.
- **API changes** need a schema in `schemas.py`; the web types in `web/src/lib/types.ts` must match.
