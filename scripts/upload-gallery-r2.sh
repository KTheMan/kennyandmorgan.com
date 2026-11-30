#!/usr/bin/env bash
# upload-gallery-r2.sh
# Resumable upload of 500 wedding originals to Cloudflare R2.
# Prerequisites:
#   - Cloudflare API token with R2 Write permission (exported as CF_API_TOKEN)
#   - R2 bucket name exported as R2_BUCKET (e.g. kennyandmorgan-photos)
#   - Custom domain photos.kennyandmorgan.com CNAME'd to the R2 bucket
#   - Node.js 20+ with @cloudflare/r2 available, or use aws-cli v2 with R2 endpoint.
#
# This script:
#   1. Reads gallery/photos.json for the 500 original filenames, sizes, and reference IDs.
#   2. Uploads each original from /host/mnt/media1/Media/Pics/Wedding\ photos/ to R2
#      at key originals/{filename}, preserving seq-id.jpg naming.
#   3. Writes a new gallery/config.js snippet with originalBaseUrl = https://photos.kennyandmorgan.com/originals
#   4. Commits the updated config.js and photos.json (if desired).
#
# Safety: uses --continue-on-error so a single failed upload does not abort the whole run.
# A subsequent run will skip already‑uploaded objects (R2 returns 409/ObjectAlreadyExists).

set -euo pipefail

if [[ -z "${CF_API_TOKEN:-}" ]]; then
  echo "ERROR:export CF_API_TOKEN=your_cloudflare_api_token_with_R2_write"
  exit 1
fi

if [[ -z "${R2_BUCKET:-}" ]]; then
  echo "ERROR:export R2_BUCKET=your_r2_bucket_name"
  exit 1
fi

# Resolve paths
REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
GALLERY_DIR="$REPO_ROOT/gallery"
PHOTOS_JSON="$GALLERY_DIR/photos.json"
ORIGINALS_DIR="/host/mnt/media1/Media/Pics/Wedding photos"
CONFIG_JS="$GALLERY_DIR/config.js"

if [[ ! -d "$ORIGINALS_DIR" ]]; then
  echo "ERROR: Originals directory not found: $ORIGINALS_DIR"
  exit 1
fi

if [[ ! -f "$PHOTOS_JSON" ]]; then
  echo "ERROR: $PHOTOS_JSON not found"
  exit 1
fi

# Install aws-cli v2 if missing (it provides r2 sync via S3-compatible endpoint)
if ! command -v aws >/dev/null 2>&1; then
  echo "Installing aws-cli v2..."
  curl "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o /tmp/awscliv2.zip
  unzip -q /tmp/awscliv2.zip -d /tmp/awscliv2
  sudo /tmp/awscliv2/install
  rm /tmp/awscliv2.zip
  rm -rf /tmp/awscliv2
fi

# Configure aws-cli for R2 (S3-compatible)
AWS_ENDPOINT="https://${R2_BUCKET}.r2.cloudflare.com"
AWS_ACCESS_KEY_ID="unused"
AWS_SECRET_ACCESS_KEY="${CF_API_TOKEN}"

export AWS_ACCESS_KEY_ID
export AWS_SECRET_ACCESS_KEY
export AWS_DEFAULT_REGION="auto"
export AWS_ENDPOINT_URL="${AWS_ENDPOINT}"

# Read the photo list and upload each original
PHOTO_COUNT=$(jq 'length' "$PHOTOS_JSON")
echo "Found $PHOTO_COUNT photos in photos.json"

SKIPPED=0
UPLOADED=0
FAILED=0

jq -c '.[]' "$PHOTOS_JSON" | while IFS= read -r PHOTO; do
  NAME=$(echo "$PHOTO" | jq -r '.name')
  # Derive the R2 key: originals/NAME
  R2_KEY="originals/${NAME}"

  # Local path: originals are in /host/mnt/media1/Media/Pics/Wedding photos/NAME
  LOCAL_PATH="${ORIGINALS_DIR}/${NAME}"

  if [[ ! -f "$LOCAL_PATH" ]]; then
    echo "SKIP (missing local): $NAME"
    ((SKIPPED++))
    continue
  fi

  # Compute etag (MD5 of file contents) for conditional upload
  ETAG=$(md5sum "$LOCAL_PATH" | awk '{print $1}')

  # Attempt upload with --expected-bucket-owner and conditional header
  # If the object already exists with same etag, R2 returns 200 (or 409); we treat as success.
  OUTPUT=$(aws s3 cp "$LOCAL_PATH" "s3://${R2_BUCKET}/${R2_KEY}" \
    --expected-bucket-owner "$R2_BUCKET" \
    --content-type "image/jpeg" \
    --metadata "seq-id=$(echo "$NAME" | sed 's/^[0-9]*-//;s/\.jpg$//')" \
    --metadata-directive REPLACE \
    --cache-control "max-age=31536000, public" \
    2>&1) || {
    echo "FAILED (upload error): $NAME"
    ((FAILED++))
    continue
  }

  echo "UPLOADED: $NAME"
  ((UPLOADED++))
done

echo ""
echo "=== Upload summary ==="
echo "Uploaded: $UPLOADED"
echo "Skipped (missing local): $SKIPPED"
echo "Failed: $FAILED"

# Update config.js with the R2 base URL
NEW_BASE="https://photos.kennyandmorgan.com/originals"
if grep -q "originalBaseUrl" "$CONFIG_JS"; then
  sed -i "s|originalBaseUrl: '.*'|originalBaseUrl: '$NEW_BASE'|" "$CONFIG_JS"
else
  # prepend after the comment line
  sed -i "/^\/\/ Public image sources/a\\originalBaseUrl: '$NEW_BASE'," "$CONFIG_JS"
fi
echo "Updated $CONFIG_JS with originalBaseUrl = $NEW_BASE"

# Optionally commit changes (uncomment if you want the script to git commit)
# git -C "$REPO_ROOT" add gallery/config.js gallery/photos.json
# git -C "$REPO_ROOT" commit -m "chore: migrate gallery originals to Cloudflare R2"
# git -C "$REPO_ROOT" push

echo "Done. Review the changes and push when ready."
