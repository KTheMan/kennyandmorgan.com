import { assertEquals } from "https://deno.land/std@0.224.0/assert/assert_equals.ts";
import {
    buildPhotoList,
    isSupportedImage,
    naturalCompare,
    parseCaptions,
} from "./index.ts";

Deno.test("naturalCompare sorts numbers inside file names numerically", () => {
    const names = [
        "IMG_10.jpg",
        "IMG_2.jpg",
        "IMG_1.jpg",
        "IMG_002.jpg",
    ];
    const sorted = [...names].sort(naturalCompare);

    assertEquals(sorted, [
        "IMG_1.jpg",
        "IMG_002.jpg",
        "IMG_2.jpg",
        "IMG_10.jpg",
    ]);
});

Deno.test("naturalCompare orders zero-padded gallery names in filename order", () => {
    const names = [
        "010-last-dance.jpg",
        "002-first-look.jpg",
        "001-getting-ready.jpg",
        "020-cake.jpg",
        "003-vows.jpg",
    ];
    const sorted = [...names].sort(naturalCompare);

    assertEquals(sorted, [
        "001-getting-ready.jpg",
        "002-first-look.jpg",
        "003-vows.jpg",
        "010-last-dance.jpg",
        "020-cake.jpg",
    ]);
});

Deno.test("isSupportedImage accepts photo extensions case-insensitively", () => {
    assertEquals(isSupportedImage("IMG_001.JPG"), true);
    assertEquals(isSupportedImage("photo.jpg"), true);
    assertEquals(isSupportedImage("photo.jpeg"), true);
    assertEquals(isSupportedImage("photo.png"), true);
    assertEquals(isSupportedImage("photo.webp"), true);
    assertEquals(isSupportedImage("photo.avif"), true);
    assertEquals(isSupportedImage("photo.HEIC"), true);
    assertEquals(isSupportedImage("photo.heif"), true);
});

Deno.test("isSupportedImage rejects non-photo files", () => {
    assertEquals(isSupportedImage("captions.json"), false);
    assertEquals(isSupportedImage(".DS_Store"), false);
    assertEquals(isSupportedImage("notes.txt"), false);
    assertEquals(isSupportedImage("video.mp4"), false);
    assertEquals(isSupportedImage("noextension"), false);
    assertEquals(isSupportedImage("captions.json.jpg.bak"), false);
});

Deno.test("buildPhotoList filters to photos, sorts naturally, and caps the result", () => {
    const photos = buildPhotoList([
        { name: "IMG_10.jpg", id: "10", size: 100 },
        { name: "IMG_2.jpg", id: "2", size: 200 },
        { name: "captions.json", id: "captions", size: 300 },
        { name: ".DS_Store", id: null, size: 6148 },
        { name: "IMG_1.jpg", id: "1", metadata: { size: 400 } },
        { name: "sidecar.jpg.xmp", id: "sidecar", size: 500 },
    ]);

    assertEquals(photos.map((photo) => photo.name), [
        "IMG_1.jpg",
        "IMG_2.jpg",
        "IMG_10.jpg",
    ]);
    assertEquals(photos[0].path, "IMG_1.jpg");
    // metadata.size (classic list shape) is honored as well as top-level size.
    assertEquals(photos[0].size, 400);
});

Deno.test("buildPhotoList defaults missing sizes to zero", () => {
    const [photo] = buildPhotoList([
        { name: "IMG_1.jpg", id: "1" },
    ]);
    assertEquals(photo.size, 0);
});

Deno.test("buildPhotoList honors the max photo cap", () => {
    const objects = Array.from({ length: 10 }, (_, index) => ({
        name: `IMG_${index}.jpg`,
        id: String(index),
        size: 1,
    }));
    const photos = buildPhotoList(objects, 3);

    assertEquals(photos.length, 3);
});

Deno.test("parseCaptions keeps every string caption; unmatched names are dropped at join time", () => {
    const captions = parseCaptions({
        "001-getting-ready.jpg": "Kenny adjusting the tie (nobody was hurt)",
        "IMG_2.jpg": "", // blank captions add no value
        "not-a-real-file.png": "names a photo that is not in the bucket",
        "010-last-dance.jpg": 42, // non-strings are not captions
    });

    assertEquals(captions.size, 2);
    assertEquals(
        captions.get("001-getting-ready.jpg"),
        "Kenny adjusting the tie (nobody was hurt)",
    );

    // The gallery handler joins captions onto listed photos only, so a key
    // naming no listed object can never surface on the site.
    const listed = buildPhotoList([
        { name: "001-getting-ready.jpg", id: "1", size: 10 },
        { name: "010-last-dance.jpg", id: "10", size: 20 },
    ]);
    const withCaptions = listed.map((photo) => captions.get(photo.name));
    assertEquals(withCaptions, [
        "Kenny adjusting the tie (nobody was hurt)",
        undefined,
    ]);
});

Deno.test("parseCaptions tolerates malformed payloads", () => {
    assertEquals(parseCaptions(null).size, 0);
    assertEquals(parseCaptions("nope").size, 0);
    assertEquals(parseCaptions(["array", "entries"]).size, 0);
    assertEquals(parseCaptions({}).size, 0);
});
