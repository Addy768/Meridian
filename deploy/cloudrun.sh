#!/usr/bin/env bash
# Deploy the Meridian API to Google Cloud Run from source.
#
#   PROJECT_ID=my-project WEB_ORIGIN=https://meridian.vercel.app ./deploy/cloudrun.sh
#
# Secrets (create once):
#   printf '%s' "$GEMINI_API_KEY" | gcloud secrets create gemini-api-key --data-file=-
set -euo pipefail

: "${PROJECT_ID:?set PROJECT_ID}"
: "${WEB_ORIGIN:?set WEB_ORIGIN, e.g. https://meridian.vercel.app}"
REGION="${REGION:-northamerica-northeast2}"   # Toronto
SERVICE="${SERVICE:-meridian-api}"

secrets=()
for pair in GEMINI_API_KEY=gemini-api-key WEATHERAPI_KEY=weatherapi-key NEWSDATA_API_KEY=newsdata-api-key; do
  name="${pair#*=}"
  if gcloud secrets describe "$name" --project "$PROJECT_ID" >/dev/null 2>&1; then
    secrets+=("${pair%%=*}=${name}:latest")
  fi
done

args=(
  run deploy "$SERVICE"
  --project "$PROJECT_ID"
  --region "$REGION"
  --source backend
  --allow-unauthenticated
  --memory 1Gi
  --cpu 1
  --min-instances 0
  --max-instances 4
  --concurrency 40
  --set-env-vars "CORS_ORIGINS=${WEB_ORIGIN},LOG_LEVEL=INFO"
)
if ((${#secrets[@]})); then
  args+=(--set-secrets "$(IFS=,; echo "${secrets[*]}")")
fi

gcloud "${args[@]}"
gcloud run services describe "$SERVICE" --project "$PROJECT_ID" --region "$REGION" --format 'value(status.url)'
