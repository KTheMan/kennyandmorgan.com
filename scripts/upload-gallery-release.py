#!/usr/bin/env python3
"""Resumably publish the untouched wedding JPEGs as GitHub Release assets."""

import argparse
import concurrent.futures
import hashlib
import json
import os
from pathlib import Path
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

API = 'https://api.github.com'
UPLOADS = 'https://uploads.github.com'
TAG = 'wedding-gallery-originals'
EXPECTED_PHOTOS = 500
PRINT_LOCK = threading.Lock()


def request(url, token, *, method='GET', data=None, content_type=None):
    headers = {
        'Accept': 'application/vnd.github+json',
        'Authorization': f'Bearer {token}',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'kennyandmorgan-gallery-uploader',
    }
    if content_type:
        headers['Content-Type'] = content_type
    last_error = None
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, data=data, headers=headers, method=method)
            with urllib.request.urlopen(req, timeout=180) as response:
                body = response.read()
                return json.loads(body) if body else None
        except urllib.error.HTTPError as error:
            body = error.read().decode('utf-8', 'replace')[:500]
            last_error = RuntimeError(f'HTTP {error.code} from {url}: {body}')
            if error.code in (400, 401, 403, 404, 422):
                raise last_error from error
        except (OSError, urllib.error.URLError) as error:
            last_error = error
        if attempt < 3:
            time.sleep(2 ** attempt)
    raise RuntimeError(f'Upload request failed after retries: {last_error}')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('photo_dir', type=Path)
    parser.add_argument('--repo', default='KTheMan/kennyandmorgan.com')
    parser.add_argument('--checksum-output', type=Path)
    args = parser.parse_args()
    token = os.environ.get('GITHUB_TOKEN')
    if not token:
        sys.exit('GITHUB_TOKEN is required (repo contents:write permission).')

    photos = sorted(args.photo_dir.glob('*.jpg'), key=lambda p: int(p.name.split('-', 1)[0]))
    if len(photos) != EXPECTED_PHOTOS:
        sys.exit(f'Expected {EXPECTED_PHOTOS} JPGs, found {len(photos)}.')
    for index, photo in enumerate(photos, 1):
        if not photo.name.startswith(f'{index}-'):
            sys.exit(f'Non-natural or missing sequence at {photo.name}; expected prefix {index}-.')

    try:
        release = request(f'{API}/repos/{args.repo}/releases/tags/{TAG}', token)
    except RuntimeError as error:
        if 'HTTP 404' not in str(error):
            raise
        release = request(
            f'{API}/repos/{args.repo}/releases', token, method='POST',
            data=json.dumps({
                'tag_name': TAG,
                'name': 'Wedding gallery originals',
                'body': 'Original, full-resolution wedding JPEGs served by the static GitHub Pages gallery. Thumbnails and gallery code remain in the main branch.',
                'draft': False,
                'prerelease': False,
            }).encode(),
            content_type='application/json',
        )
    existing = {}
    page = 1
    while True:
        assets = request(f'{API}/repos/{args.repo}/releases/{release["id"]}/assets?per_page=100&page={page}', token)
        for asset in assets:
            existing[asset['name']] = asset
        if len(assets) < 100:
            break
        page += 1

    checksum_lines = []

    def upload(photo):
        digest = hashlib.sha256(photo.read_bytes()).hexdigest()
        checksum_lines.append((int(photo.name.split('-', 1)[0]), f'{digest}  {photo.name}'))
        current = existing.get(photo.name)
        if current and current.get('size') == photo.stat().st_size and current.get('state') == 'uploaded':
            with PRINT_LOCK:
                print(f'Verified {photo.name}', flush=True)
            return
        if current:
            request(f'{API}/repos/{args.repo}/releases/assets/{current["id"]}', token, method='DELETE')
        query = urllib.parse.urlencode({'name': photo.name})
        url = f'{UPLOADS}/repos/{args.repo}/releases/{release["id"]}/assets?{query}'
        with photo.open('rb') as source:
            result = request(url, token, method='POST', data=source.read(), content_type='image/jpeg')
        if result.get('size') != photo.stat().st_size or result.get('state') != 'uploaded':
            raise RuntimeError(f'Asset verification failed for {photo.name}: {result.get("state")}, {result.get("size")}')
        with PRINT_LOCK:
            print(f'Uploaded {photo.name} ({photo.stat().st_size} bytes)', flush=True)

    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as executor:
        futures = {executor.submit(upload, photo): photo for photo in photos}
        for future in concurrent.futures.as_completed(futures):
            future.result()

    if args.checksum_output:
        text = '\n'.join(line for _, line in sorted(checksum_lines)) + '\n'
        args.checksum_output.parent.mkdir(parents=True, exist_ok=True)
        args.checksum_output.write_text(text)
    print(f'Reconciled all {len(photos)} originals in {release["html_url"]}', flush=True)


if __name__ == '__main__':
    main()
