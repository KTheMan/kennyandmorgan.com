#!/usr/bin/env bash
# Publish the untouched originals without putting 1.9 GB into GitHub Pages.
# Required: GITHUB_TOKEN with contents:write on KTheMan/kennyandmorgan.com.
set -euo pipefail
PHOTO_DIR="${1:?Usage: scripts/upload-gallery-release.sh /path/to/originals}"
REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
python3 "$REPO_ROOT/scripts/upload-gallery-release.py" \
  "$PHOTO_DIR" --checksum-output "$REPO_ROOT/gallery/originals-sha256.txt"
