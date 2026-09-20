# Common tasks. On Windows use Git Bash, or run the commands inside each target directly.
.PHONY: help install train api web mock test lint format e2e export

help:            ## List targets
	@grep -E '^[a-z-]+:.*##' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  %-10s %s\n", $$1, $$2}'

install:         ## Install backend and web dependencies
	cd backend && pip install -r requirements-dev.txt
	cd web && npm install

train:           ## Retrain the model and refresh mock data
	cd backend && python -m app.ml.train && python -m app.export_mock

api:             ## Run the API on :8000
	cd backend && uvicorn app.main:app --reload --port 8000

web:             ## Run the web app on :3000 (live API)
	cd web && npm run dev

mock:            ## Run the web app on :3000 with no backend
	cd web && NEXT_PUBLIC_DATA_SOURCE=mock npm run dev

test:            ## Backend and web unit tests
	cd backend && pytest -q
	cd web && npm test

lint:            ## Lint and type-check everything
	cd backend && ruff check app tests && ruff format --check app tests
	cd web && npm run lint

format:          ## Auto-format the backend
	cd backend && ruff format app tests && ruff check app tests --fix

e2e:             ## Browser smoke tests (mock mode)
	cd web && npm run e2e
