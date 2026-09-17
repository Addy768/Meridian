# Deploying Meridian

The API runs on **Google Cloud Run**, the web app on **Vercel**. Both have free tiers that cover a portfolio project.

## 1. API on Cloud Run

Prerequisites: a Google Cloud project with billing enabled and the `gcloud` CLI.

```bash
gcloud auth login
gcloud config set project YOUR_PROJECT_ID
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com

# Optional keys, stored as secrets (skip any you don't have)
printf '%s' "YOUR_GEMINI_KEY" | gcloud secrets create gemini-api-key --data-file=-

# Deploy (WEB_ORIGIN is your Vercel URL; you can redeploy once you know it)
PROJECT_ID=YOUR_PROJECT_ID WEB_ORIGIN=https://meridian.vercel.app ./deploy/cloudrun.sh
```

On Windows, run the script from Git Bash or WSL.

The script prints the service URL, e.g. `https://meridian-api-xxxxx.a.run.app`. Check it:

```bash
curl https://meridian-api-xxxxx.a.run.app/api/ready
```

Notes
- The image retrains the model during the build, so artifacts always match the installed libraries.
- Cloud Run's disk is ephemeral: the SQLite cache (weather, news, FX, chat sessions) resets on a cold start. That's fine for a cache; set `--min-instances 1` if you want sessions to persist longer.
- Region defaults to `northamerica-northeast2` (Toronto). Override with `REGION=...`.
- If the service account lacks secret access: `gcloud secrets add-iam-policy-binding gemini-api-key --member serviceAccount:PROJECT_NUMBER-compute@developer.gserviceaccount.com --role roles/secretmanager.secretAccessor`.

### Deploy from GitHub (optional)

`.github/workflows/deploy-api.yml` deploys on demand (Actions → Deploy API → Run workflow) using Workload Identity Federation, so no JSON keys are stored. Add secrets `GCP_PROJECT_ID`, `GCP_WORKLOAD_IDENTITY_PROVIDER`, `GCP_SERVICE_ACCOUNT` and a variable `WEB_ORIGIN`.

## 2. Web app on Vercel

1. Import the GitHub repo at vercel.com/new.
2. Set **Root Directory** to `web` (framework is detected as Next.js).
3. Environment variables:

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_DATA_SOURCE` | `api` |
   | `NEXT_PUBLIC_API_URL` | your Cloud Run URL |
   | `NEXT_PUBLIC_SITE_URL` | your Vercel URL (for share previews) |

4. Deploy. Then rerun `deploy/cloudrun.sh` with `WEB_ORIGIN` set to the final Vercel URL so CORS allows it.

Tip: a second Vercel project (or preview env) with `NEXT_PUBLIC_DATA_SOURCE=mock` gives a demo that never needs the backend.

## 3. Custom domain

- Vercel: Project → Settings → Domains → add `meridian.yourdomain.com`.
- Add the domain to `WEB_ORIGIN` (comma-separate several) and redeploy the API.
