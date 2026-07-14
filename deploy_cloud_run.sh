#!/bin/bash
set -e

PROJECT_ID="expanse-dashboard-502406"
SERVICE_NAME="finsphere-expense-dashboard"
REGION="us-central1"
BUCKET_NAME="${PROJECT_ID}-data-storage"

echo "=========================================================="
echo "Deploying FinSphere Expense Dashboard to Google Cloud Run"
echo "Project: $PROJECT_ID | Service: $SERVICE_NAME"
echo "=========================================================="

# 1. Set Google Cloud Project
gcloud config set project "$PROJECT_ID"

# 2. Enable necessary Google Cloud APIs
echo "Enabling Cloud Run, Cloud Build, and Cloud Storage APIs..."
gcloud services enable run.googleapis.com cloudbuild.googleapis.com storage.googleapis.com

# 3. Create persistent Google Cloud Storage bucket for expenses.json if it doesn't exist
echo "Setting up persistent data bucket gs://${BUCKET_NAME}..."
if ! gcloud storage buckets describe "gs://${BUCKET_NAME}" >/dev/null 2>&1; then
  gcloud storage buckets create "gs://${BUCKET_NAME}" --location="$REGION"
  echo "Bucket created successfully!"
else
  echo "Bucket already exists."
fi

# 4. Upload initial expenses.json if bucket is empty
if ! gcloud storage ls "gs://${BUCKET_NAME}/expenses.json" >/dev/null 2>&1; then
  if [ -f "./data/expenses.json" ]; then
    echo "Uploading existing financial records to Cloud Storage..."
    gcloud storage cp ./data/expenses.json "gs://${BUCKET_NAME}/expenses.json"
  fi
fi

# 5. Deploy to Google Cloud Run with Cloud Storage volume mount
echo "Building and deploying to Google Cloud Run..."
gcloud run deploy "$SERVICE_NAME" \
  --source . \
  --project "$PROJECT_ID" \
  --region "$REGION" \
  --allow-unauthenticated \
  --execution-environment=gen2 \
  --add-volume=name=data-vol,type=cloud-storage,bucket="$BUCKET_NAME" \
  --add-volume-mount=volume=data-vol,mount-path=/app/data

echo "=========================================================="
echo "DEPLOYMENT COMPLETE! Your dashboard is now live over HTTPS."
echo "=========================================================="
