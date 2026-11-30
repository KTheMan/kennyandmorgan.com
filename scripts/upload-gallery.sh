#!/usr/bin/env bash
# Uploads wedding gallery photos to the private Supabase Storage bucket
# `gallery`, keeping the highest-resolution originals.
#
# Usage:
#   SUPABASE_URL=https://<ref>.supabase.co \
#   SUPABASE_SERVICE_ROLE_KEY=<service-role-key> \
#   ./scripts/upload-gallery.sh <photo-dir>
#
# - Uploads every supported image file in <photo-dir> (uploads use
#   x-upsert, so re-running replaces same-named photos).
# - If <photo-dir>/captions.json exists, it is uploaded too.
# - Never commit the service role key: it grants full read/write access
#   to the private bucket (see SECURITY.md).
#
# Filename ordering: zero-padded names like 001-first-look.jpg control the
# order photos appear in on the site (natural, numeric-aware sort).

set -u

BUCKET_ID="gallery"
CAPTIONS_FILE="captions.json"
MAX_FILE_SIZE_BYTES=52428800 # 50MB, matches the bucket's file_size_limit

# Extensions the gallery displays; must stay in sync with the migration and
# the bucket's allowed_mime_types.
SUPPORTED_EXTENSIONS="jpg jpeg png webp avif heic heif"

fail() {
    echo "upload-gallery: $1" >&2
    exit 1
}

content_type_for_extension() {
    case "$1" in
        jpg|jpeg) echo "image/jpeg" ;;
        png)      echo "image/png" ;;
        webp)     echo "image/webp" ;;
        avif)     echo "image/avif" ;;
        heic)     echo "image/heic" ;;
        heif)     echo "image/heif" ;;
        *)        echo "" ;;
    esac
}

is_supported_extension() {
    local candidate
    for candidate in $SUPPORTED_EXTENSIONS; do
        if [ "$1" = "$candidate" ]; then
            return 0
        fi
    done
    return 1
}

upload_object() {
    # $1: local file path; $2: object name in the bucket
    local file_path="$1"
    local object_name="$2"
    local extension="${object_name##*.}"
    extension=$(printf '%s' "$extension" | tr '[:upper:]' '[:lower:]')

    local content_type
    content_type=$(content_type_for_extension "$extension")
    if [ -z "$content_type" ]; then
        echo "  SKIPPED $object_name (unsupported type)"
        return 0
    fi

    # --fail-with-body exits non-zero on any HTTP >= 400 (and dumps the
    # response body to stderr) so per-file failures propagate to our exit
    # code instead of being silently swallowed.
    if curl --silent --show-error --fail-with-body \
        -X POST \
        --header "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY" \
        --header "apikey: $SUPABASE_SERVICE_ROLE_KEY" \
        --header "x-upsert: true" \
        --header "Content-Type: $content_type" \
        --data-binary "@$file_path" \
        "$SUPABASE_URL/storage/v1/object/$BUCKET_ID/$object_name" \
        >/dev/null
    then
        echo "  UPLOADED $object_name"
        return 0
    else
        echo "  FAILED  $object_name" >&2
        return 1
    fi
}

# ------------------------------------------------------------
# Validate environment and arguments
# ------------------------------------------------------------
if [ -z "${SUPABASE_URL:-}" ]; then
    fail "SUPABASE_URL is not set (e.g. https://<ref>.supabase.co)"
fi
if [ -z "${SUPABASE_SERVICE_ROLE_KEY:-}" ]; then
    fail "SUPABASE_SERVICE_ROLE_KEY is not set (Supabase dashboard: Settings -> API -> service_role)"
fi
if [ "$#" -ne 1 ]; then
    fail "usage: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... $0 <photo-dir>"
fi

photo_dir="$1"
if [ ! -d "$photo_dir" ]; then
    fail "photo directory not found: $photo_dir"
fi

# ------------------------------------------------------------
# Upload photos
# ------------------------------------------------------------
uploaded=0
failed=0

for file_path in "$photo_dir"/*; do
    [ -e "$file_path" ] || continue # glob matched nothing

    base_name=$(basename "$file_path")
    if [ "$base_name" = "$CAPTIONS_FILE" ]; then
        # Handled separately below, after the photos.
        continue
    fi

    extension="${base_name##*.}"
    extension=$(printf '%s' "$extension" | tr '[:upper:]' '[:lower:]')
    if ! is_supported_extension "$extension"; then
        echo "  SKIPPED $base_name (not a supported photo)"
        continue
    fi

    file_size=$(wc -c < "$file_path" 2>/dev/null | tr -d ' ')
    if [ -z "$file_size" ] || [ "$file_size" -gt "$MAX_FILE_SIZE_BYTES" ]; then
        echo "  FAILED  $base_name (size $file_size exceeds the 50MB bucket limit)" >&2
        failed=$((failed + 1))
        continue
    fi

    if upload_object "$file_path" "$base_name"; then
        uploaded=$((uploaded + 1))
    else
        failed=$((failed + 1))
    fi
done

# ------------------------------------------------------------
# Upload captions.json if present
# ------------------------------------------------------------
if [ -f "$photo_dir/$CAPTIONS_FILE" ]; then
    echo "Uploading $CAPTIONS_FILE"
    if curl --silent --show-error --fail-with-body \
        -X POST \
        --header "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY" \
        --header "apikey: $SUPABASE_SERVICE_ROLE_KEY" \
        --header "x-upsert: true" \
        --header "Content-Type: application/json" \
        --data-binary "@$photo_dir/$CAPTIONS_FILE" \
        "$SUPABASE_URL/storage/v1/object/$BUCKET_ID/$CAPTIONS_FILE" \
        >/dev/null
    then
        echo "  UPLOADED $CAPTIONS_FILE"
    else
        echo "  FAILED  $CAPTIONS_FILE" >&2
        failed=$((failed + 1))
    fi
fi

echo "Done: $uploaded photo(s) uploaded, $failed failure(s)."
[ "$failed" -eq 0 ] || exit 1
