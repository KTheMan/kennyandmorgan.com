-- Wedding photo gallery: create the private Supabase Storage bucket.
--
-- The static site never talks to Storage directly: it only holds the anon
-- key. The `fetch-gallery` Edge Function lists this bucket with the service
-- role key and returns short-lived signed URLs, which is the only way site
-- visitors can view the photos. The bucket holds the highest-resolution
-- originals; nothing else stores them.
--
-- Security posture (deliberate): the bucket is fully private. There are
-- intentionally NO storage.objects policies for the anon or authenticated
-- roles in this migration, so no guest can list, read, or write objects
-- through the Storage API. Only the service role -- used by the fetch-gallery
-- Edge Function and by the couple's dashboard/script uploads -- may read or
-- write. Guests receive objects exclusively through signed URLs minted
-- server-side.
--
-- Idempotent and additive: every statement is safe to re-run, which keeps
-- `supabase db push` green against a database that already has the bucket.
-- No do $$ ... $$ existence guard is needed.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
    (
        'gallery',
        'gallery',
        false,
        52428800, -- 50 MB per object: room for full-resolution originals
        array[
            'image/jpeg',
            'image/png',
            'image/webp',
            'image/avif',
            'image/heic',
            'image/heif',
            'application/json' -- captions.json overlay (excluded from photo lists)
        ]::text[]
    )
on conflict (id) do nothing;

-- Re-runs converge: even when a bucket already existed (for example one made
-- by hand in the dashboard), refresh it to match these settings.
update storage.buckets
set name = 'gallery',
    public = false,
    file_size_limit = 52428800,
    allowed_mime_types = array[
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/avif',
        'image/heic',
        'image/heif',
        'application/json'
    ]::text[]
where id = 'gallery';
