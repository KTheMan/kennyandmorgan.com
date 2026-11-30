// ============================================================
// fetch-gallery Edge Function
// ============================================================
// Lists the objects in the private `gallery` Supabase Storage bucket and
// returns them with short-lived signed URLs, so the anon-key-only static
// site can render private photos. The site never talks to Storage directly.
//
// Flow:
//   1. List objects in the bucket with plain fetch (paginated).
//   2. Keep files whose extension is a supported photo format, so the
//      captions.json overlay (and any stray files) are excluded.
//   3. Batch-sign every photo path in ONE request (1-hour expiry).
//   4. Optionally read captions.json and attach captions by object name.
//
// Environment variables (same convention as fetch-registry):
//   SUPABASE_URL               - project URL, e.g. https://<ref>.supabase.co
//   SUPABASE_SERVICE_ROLE_KEY  - service role key; grants private bucket access
//
// Deployed with --no-verify-jwt, mirroring fetch-registry: this function is
// meant to be called from the static site, and the photos carry no per-guest
// access control beyond "people who can load the site".
//
// Plain fetch only -- no supabase-js. That dependency history (f0976ba) added
// undici issues, and fetch-registry already works this way against Storage /
// PostgREST endpoints directly.

const BUCKET_ID = "gallery";
const CAPTIONS_OBJECT_NAME = "captions.json";

// Photos per list-page request. Storage clamps large pages; loop until a page
// comes back short.
const LIST_PAGE_SIZE = 100;

// Hard cap so a misconfigured bucket cannot balloon the signed-URL payload.
const MAX_PHOTOS = 500;

// Signed URL lifetime, in seconds (1 hour). Visitors who idle longer than
// this just reload the page; the site re-fetches on the next visit.
const SIGNED_URL_EXPIRES_IN = 3600;

// Extensions the gallery will render. Anything else in the bucket
// (captions.json, .DS_Store, sidecar files) is ignored.
const SUPPORTED_IMAGE_EXTENSIONS = [
    "jpg",
    "jpeg",
    "png",
    "webp",
    "avif",
    "heic",
    "heif",
] as const;

const CORS_HEADERS: Record<string, string> = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers":
        "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

// ============================================================
// Pure helpers (exported for tests)
// ============================================================

/**
 * Natural (numeric-aware) name comparison so IMG_002.jpg sorts before
 * IMG_010.jpg. Runs of digits compare as numbers; ties break on the raw
 * string so ordering stays deterministic.
 */
export function naturalCompare(a: string, b: string): number {
    const partA = a.split(/(\d+)/);
    const partB = b.split(/(\d+)/);
    const length = Math.min(partA.length, partB.length);
    for (let i = 0; i < length; i += 1) {
        const sliceA = partA[i];
        const sliceB = partB[i];
        const bothDigits = /^\d+$/.test(sliceA) && /^\d+$/.test(sliceB);
        if (bothDigits) {
            const numericCompare = parseInt(sliceA, 10) -
                parseInt(sliceB, 10);
            if (numericCompare !== 0) return numericCompare;
            // Equal numeric value but different padding (IMG_002 vs IMG_2):
            // break the tie on the digit run so ordering is deterministic.
            if (sliceA !== sliceB) return sliceA < sliceB ? -1 : 1;
        } else if (sliceA !== sliceB) {
            return sliceA < sliceB ? -1 : 1;
        }
    }
    return partA.length - partB.length;
}

/** True when the file name has a supported photo extension. */
export function isSupportedImage(name: string): boolean {
    const dot = name.lastIndexOf(".");
    if (dot < 0) return false;
    const extension = name.slice(dot + 1).toLowerCase();
    return (SUPPORTED_IMAGE_EXTENSIONS as readonly string[]).includes(
        extension,
    );
}

export interface GalleryObject {
    path: string;
    name: string;
    size: number;
    caption?: string;
    url?: string;
}

export interface StorageListObject {
    name: string;
    id: string | null;
    size?: number | null;
    // Classic POST /object/list puts the byte size under metadata.size; the
    // newer list responses surface it top-level. Support both.
    metadata?: { size?: number | null } | null;
}

/** Byte size of a listed object from whichever shape supplied it. */
function objectSize(object: StorageListObject): number {
    if (typeof object.size === "number") return object.size;
    if (typeof object.metadata?.size === "number") {
        return object.metadata.size;
    }
    return 0;
}

/**
 * Filters listed objects down to photos, sorts them naturally by name, and
 * caps the result. Non-photo entries (captions.json, dotfiles, unknown types)
 * are dropped.
 */
export function buildPhotoList(
    objects: StorageListObject[],
    maxPhotos: number = MAX_PHOTOS,
): GalleryObject[] {
    return objects
        .filter((object) => isSupportedImage(object.name))
        .map((object) => ({
            path: object.name,
            name: object.name,
            size: objectSize(object),
        }))
        .sort((a, b) => naturalCompare(a.name, b.name))
        .slice(0, maxPhotos);
}

/**
 * Parses the optional captions.json payload: an object mapping photo file
 * name -> caption string. Malformed payloads yield no captions, and keys
 * that name no listed photo are ignored later.
 */
export function parseCaptions(raw: unknown): Map<string, string> {
    const captions = new Map<string, string>();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return captions;
    for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
        if (typeof value === "string" && value.trim().length > 0) {
            captions.set(key, value);
        }
    }
    return captions;
}

// ============================================================
// Storage API plumbing (plain fetch, service-role auth)
// ============================================================

function serviceRoleHeaders(serviceRoleKey: string): Record<string, string> {
    return {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        "Content-Type": "application/json",
    };
}

/** Lists every object in the bucket, following pagination. */
async function listAllObjects(
    supabaseUrl: string,
    serviceRoleKey: string,
): Promise<StorageListObject[]> {
    const objects: StorageListObject[] = [];
    for (let offset = 0; ; offset += LIST_PAGE_SIZE) {
        const response = await fetch(
            `${supabaseUrl}/storage/v1/object/list/${BUCKET_ID}`,
            {
                method: "POST",
                headers: serviceRoleHeaders(serviceRoleKey),
                body: JSON.stringify({
                    limit: LIST_PAGE_SIZE,
                    offset,
                    prefix: "",
                    sortBy: { column: "name", order: "asc" },
                }),
            },
        );
        if (!response.ok) {
            throw new Error(
                `Failed to list gallery objects: ${response.status} ${response.statusText}`,
            );
        }
        const page = await response.json() as StorageListObject[];
        if (!Array.isArray(page)) {
            throw new Error("Failed to list gallery objects: unexpected payload");
        }
        objects.push(...page);
        if (
            page.length < LIST_PAGE_SIZE ||
            objects.length >= MAX_PHOTOS
        ) {
            break;
        }
    }
    return objects.slice(0, MAX_PHOTOS);
}

interface SignedUrlEntry {
    error?: string | null;
    error_message?: string | null;
    path?: string | null;
    signedURL?: string | null;
}

/**
 * Batch-signs every photo path in ONE request and returns the signed-URL
 * path suffix for each successfully signed object. Entries reporting an
 * error are skipped.
 */
async function signPaths(
    supabaseUrl: string,
    serviceRoleKey: string,
    paths: string[],
): Promise<Map<string, string>> {
    const signedPaths = new Map<string, string>();
    if (paths.length === 0) return signedPaths;

    const response = await fetch(
        `${supabaseUrl}/storage/v1/object/sign/${BUCKET_ID}`,
        {
            method: "POST",
            headers: serviceRoleHeaders(serviceRoleKey),
            body: JSON.stringify({
                expiresIn: SIGNED_URL_EXPIRES_IN,
                paths,
            }),
        },
    );
    if (!response.ok) {
        throw new Error(
            `Failed to sign gallery URLs: ${response.status} ${response.statusText}`,
        );
    }
    const entries = await response.json() as SignedUrlEntry[];
    if (!Array.isArray(entries)) return signedPaths;

    for (const entry of entries) {
        if (entry.error || entry.error_message || !entry.path) continue;
        if (typeof entry.signedURL !== "string" || entry.signedURL === "") {
            continue;
        }
        // The response returns the path already encoded for the URL, e.g.
        // /object/sign/gallery/IMG_001.jpg?token=... -- embed it verbatim
        // under the standard serve route.
        signedPaths.set(
            entry.path,
            `${supabaseUrl}/storage/v1${entry.signedURL}`,
        );
    }
    return signedPaths;
}

/**
 * Fetches the optional captions.json overlay. Returns an empty map when the
 * file is missing, malformed, or the request fails.
 */
async function fetchCaptions(
    supabaseUrl: string,
    serviceRoleKey: string,
): Promise<Map<string, string>> {
    try {
        const response = await fetch(
            `${supabaseUrl}/storage/v1/object/${BUCKET_ID}/${CAPTIONS_OBJECT_NAME}`,
            { headers: serviceRoleHeaders(serviceRoleKey) },
        );
        if (!response.ok) return new Map();
        return parseCaptions(await response.json());
    } catch {
        return new Map();
    }
}

// ============================================================
// Handler
// ============================================================

function json(responseBody: Record<string, unknown>, status = 200): Response {
    return new Response(
        JSON.stringify(responseBody),
        {
            status,
            headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        },
    );
}

if (import.meta.main) {
    Deno.serve(async (req: Request) => {
        if (req.method === "OPTIONS") {
            return new Response("ok", { headers: CORS_HEADERS });
        }

        const supabaseUrl = Deno.env.get("SUPABASE_URL");
        const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
        if (!supabaseUrl || !serviceRoleKey) {
            return json({
                success: false,
                error: "Supabase environment not configured.",
                photos: [],
            }, 500);
        }

        try {
            const [objects, captions] = await Promise.all([
                listAllObjects(supabaseUrl, serviceRoleKey),
                fetchCaptions(supabaseUrl, serviceRoleKey),
            ]);
            const photos = buildPhotoList(objects);

            const signedPaths = await signPaths(
                supabaseUrl,
                serviceRoleKey,
                photos.map((photo) => photo.path),
            );

            const photosWithUrls = photos
                .filter((photo) => signedPaths.has(photo.path))
                .map((photo) => {
                    const caption = captions.get(photo.name);
                    return {
                        path: photo.path,
                        name: photo.name,
                        size: photo.size,
                        ...(caption ? { caption } : {}),
                        url: signedPaths.get(photo.path),
                    };
                });

            return json({
                success: true,
                photos: photosWithUrls,
                count: photosWithUrls.length,
            });
        } catch (err) {
            const message = err instanceof Error ? err.message : "Unknown error";
            console.error("[fetch-gallery]", message);
            // Mirror fetch-registry: return the failure as a 200 JSON body so
            // the static site can always parse and surface the error itself.
            return json({
                success: false,
                error: message,
                photos: [],
            });
        }
    });
}
