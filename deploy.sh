#!/bin/bash
# ====================================================================
# SKILLSCATALYST - Google Cloud Run Deployment Script
# Run from the project root: GCP_PROJECT_ID=... bash deploy.sh
# Requirements: gcloud CLI installed and authenticated; required secrets in env
# ====================================================================

set -euo pipefail

# ─── CONFIGURATION ────────────────────────────────────────────────────────────
PROJECT_ID="${GCP_PROJECT_ID:?GCP_PROJECT_ID environment variable is required}"
REGION="${GCP_REGION:-asia-south1}"
BACKEND_SERVICE="${BACKEND_SERVICE:-skillscatalyst-backend}"
FRONTEND_SERVICE="${FRONTEND_SERVICE:-skillscatalyst-frontend}"
REPO="${ARTIFACT_REPO:-skillscatalyst}"
IMAGE_TAG="${IMAGE_TAG:-$(git rev-parse --short HEAD 2>/dev/null || date +%Y%m%d%H%M%S)}"
# ──────────────────────────────────────────────────────────────────────────────

for var in \
  SUPABASE_URL \
  SUPABASE_ANON_KEY \
  SUPABASE_SERVICE_KEY \
  SUPABASE_JWT_SECRET \
  SECRET_KEY \
  GROQ_API_KEY \
  REDIS_URL \
  METRICS_SECRET_KEY; do
  if [ -z "${!var:-}" ]; then
    echo "ERROR: Required production environment variable '$var' is unset or empty." >&2
    exit 1
  fi
done

echo "Starting SkillsCatalyst deployment to Google Cloud Run..."
echo "   Project: $PROJECT_ID | Region: $REGION | Tag: $IMAGE_TAG"

gcloud config set project "$PROJECT_ID"

echo "Ensuring Artifact Registry repo exists..."
gcloud artifacts repositories create "$REPO" \
  --repository-format=docker \
  --location="$REGION" \
  --description="SkillsCatalyst Docker images" \
  2>/dev/null || echo "   Repo already exists, continuing..."

REGISTRY="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPO}"
BACKEND_IMAGE="${REGISTRY}/${BACKEND_SERVICE}:${IMAGE_TAG}"
FRONTEND_IMAGE="${REGISTRY}/${FRONTEND_SERVICE}:${IMAGE_TAG}"

# ── Build & Push Backend ──────────────────────────────────────────────────────
echo ""
echo "Building FastAPI Backend Docker image ($BACKEND_IMAGE)..."
gcloud builds submit \
  --tag "$BACKEND_IMAGE" \
  --file Dockerfile.backend \
  .

echo "Deploying Backend to Cloud Run..."
gcloud run deploy "$BACKEND_SERVICE" \
  --image "$BACKEND_IMAGE" \
  --region "$REGION" \
  --platform managed \
  --allow-unauthenticated \
  --memory 1Gi \
  --cpu 1 \
  --min-instances 0 \
  --max-instances 5 \
  --port 8080 \
  --set-env-vars "ENVIRONMENT=production" \
  --set-env-vars "SUPABASE_URL=${SUPABASE_URL}" \
  --set-env-vars "SUPABASE_ANON_KEY=${SUPABASE_ANON_KEY}" \
  --set-env-vars "SUPABASE_SERVICE_KEY=${SUPABASE_SERVICE_KEY}" \
  --set-env-vars "SUPABASE_JWT_SECRET=${SUPABASE_JWT_SECRET}" \
  --set-env-vars "SECRET_KEY=${SECRET_KEY}" \
  --set-env-vars "GROQ_API_KEY=${GROQ_API_KEY}" \
  --set-env-vars "NVIDIA_API_KEY=${NVIDIA_API_KEY:-}" \
  --set-env-vars "YOUTUBE_API_KEY=${YOUTUBE_API_KEY:-}" \
  --set-env-vars "REDIS_URL=${REDIS_URL}" \
  --set-env-vars "RESEND_API_KEY=${RESEND_API_KEY:-}" \
  --set-env-vars "PHONEPE_ENV=${PHONEPE_ENV:-PRODUCTION}" \
  --set-env-vars "PHONEPE_CLIENT_ID=${PHONEPE_CLIENT_ID:-}" \
  --set-env-vars "PHONEPE_CLIENT_SECRET=${PHONEPE_CLIENT_SECRET:-}" \
  --set-env-vars "PHONEPE_WEBHOOK_USERNAME=${PHONEPE_WEBHOOK_USERNAME:-}" \
  --set-env-vars "PHONEPE_WEBHOOK_PASSWORD=${PHONEPE_WEBHOOK_PASSWORD:-}" \
  --set-env-vars "PHONEPE_WEBHOOK_SECRET=${PHONEPE_WEBHOOK_SECRET:-}" \
  --set-env-vars "MUX_TOKEN_ID=${MUX_TOKEN_ID:-}" \
  --set-env-vars "MUX_TOKEN_SECRET=${MUX_TOKEN_SECRET:-}" \
  --set-env-vars "MUX_WEBHOOK_SECRET=${MUX_WEBHOOK_SECRET:-}" \
  --set-env-vars "METRICS_SECRET_KEY=${METRICS_SECRET_KEY}" \
  --set-env-vars "FRONTEND_URL=${FRONTEND_URL:-https://skillscatalyst.in}" \
  --set-env-vars "ALLOWED_ORIGINS=${ALLOWED_ORIGINS:-https://skillscatalyst.in,https://www.skillscatalyst.in}"

BACKEND_URL=$(gcloud run services describe "$BACKEND_SERVICE" --region "$REGION" --format "value(status.url)")
echo "Backend deployed at: $BACKEND_URL"

# ── Build & Push Frontend ─────────────────────────────────────────────────────
echo ""
echo "Building Next.js Frontend Docker image ($FRONTEND_IMAGE)..."
gcloud builds submit \
  --tag "$FRONTEND_IMAGE" \
  --file Dockerfile.frontend \
  --substitutions "_NEXT_PUBLIC_API_URL=${BACKEND_URL},_NEXT_PUBLIC_SUPABASE_URL=${SUPABASE_URL},_NEXT_PUBLIC_SUPABASE_ANON_KEY=${SUPABASE_ANON_KEY}" \
  .

echo "Deploying Frontend to Cloud Run..."
gcloud run deploy "$FRONTEND_SERVICE" \
  --image "$FRONTEND_IMAGE" \
  --region "$REGION" \
  --platform managed \
  --allow-unauthenticated \
  --memory 512Mi \
  --cpu 1 \
  --min-instances 0 \
  --max-instances 5 \
  --port 8080 \
  --set-env-vars "NEXT_PUBLIC_API_URL=${BACKEND_URL}" \
  --set-env-vars "NEXT_PUBLIC_SUPABASE_URL=${SUPABASE_URL}" \
  --set-env-vars "NEXT_PUBLIC_SUPABASE_ANON_KEY=${SUPABASE_ANON_KEY}"

FRONTEND_URL=$(gcloud run services describe "$FRONTEND_SERVICE" --region "$REGION" --format "value(status.url)")
echo "Frontend deployed at: $FRONTEND_URL"

echo ""
echo "======================================================================"
echo "DEPLOYMENT COMPLETE ($IMAGE_TAG)"
echo "======================================================================"
echo "   Backend API  : $BACKEND_URL"
echo "   Frontend App : $FRONTEND_URL"
echo "   Ensure ALLOWED_ORIGINS and FRONTEND_URL include: $FRONTEND_URL"
echo "======================================================================"
