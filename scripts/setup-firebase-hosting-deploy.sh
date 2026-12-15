#!/usr/bin/env bash
set -euo pipefail

project=bremen-devils-jungle
expected_project_number=155302587517
repo_id=1497162585
owner_id=21996888
pool=bremen-github-deploy
provider=github
service_account_name=github-hosting-deploy
service_account="${service_account_name}@${project}.iam.gserviceaccount.com"
branch_ref=refs/heads/deploy/firebase-hosting
workflow_ref="giantmax0/bremen-devils-jungle/.github/workflows/firebase-hosting-deploy.yml@${branch_ref}"

project_number="$(gcloud projects describe "$project" --format='value(projectNumber)')"
if [[ "$project_number" != "$expected_project_number" ]]; then
  printf 'Unexpected project number for %s; no permissions were changed.\n' "$project" >&2
  exit 1
fi

gcloud services enable iam.googleapis.com iamcredentials.googleapis.com \
  sts.googleapis.com firebasehosting.googleapis.com --project="$project"

if ! gcloud iam service-accounts describe "$service_account" --project="$project" >/dev/null 2>&1; then
  gcloud iam service-accounts create "$service_account_name" --project="$project" \
    --display-name="Bremen GitHub Hosting deployment"
fi

if ! gcloud iam workload-identity-pools describe "$pool" --location=global --project="$project" >/dev/null 2>&1; then
  gcloud iam workload-identity-pools create "$pool" --location=global --project="$project" \
    --display-name="Bremen GitHub deployment"
fi

condition="assertion.repository_owner_id == '${owner_id}' && assertion.repository_id == '${repo_id}' && assertion.ref == '${branch_ref}' && assertion.event_name == 'push' && assertion.workflow_ref == '${workflow_ref}'"
mapping='google.subject=assertion.sub,attribute.repository_id=assertion.repository_id'

if gcloud iam workload-identity-pools providers describe "$provider" --workload-identity-pool="$pool" --location=global --project="$project" >/dev/null 2>&1; then
  gcloud iam workload-identity-pools providers update-oidc "$provider" \
    --workload-identity-pool="$pool" --location=global --project="$project" \
    --issuer-uri=https://token.actions.githubusercontent.com \
    --attribute-mapping="$mapping" --attribute-condition="$condition"
else
  gcloud iam workload-identity-pools providers create-oidc "$provider" \
    --workload-identity-pool="$pool" --location=global --project="$project" \
    --display-name="Bremen GitHub Hosting workflow" \
    --issuer-uri=https://token.actions.githubusercontent.com \
    --attribute-mapping="$mapping" --attribute-condition="$condition"
fi

principal="principalSet://iam.googleapis.com/projects/${project_number}/locations/global/workloadIdentityPools/${pool}/attribute.repository_id/${repo_id}"
gcloud iam service-accounts add-iam-policy-binding "$service_account" \
  --project="$project" --member="$principal" --role=roles/iam.workloadIdentityUser

for role in roles/firebasehosting.admin roles/serviceusage.apiKeysViewer; do
  gcloud projects add-iam-policy-binding "$project" --member="serviceAccount:${service_account}" \
    --role="$role" --condition=None
done

printf '\nBREMEN_HOSTING_AUTH_READY\n'
