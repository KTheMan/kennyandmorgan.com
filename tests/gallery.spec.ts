import { test, expect } from '@playwright/test';

const ACCESS_PASSWORD = process.env.ACCESS_PASSWORD_ADMIN || 'local-preview-password';

// Empty supabase credentials keep data-client.js on its localhost-only local
// fallback path (canUseLocalFallback), so the suite needs no network; the
// mocked adminPassword is the credential the real login flow verifies.
const MOCK_CONFIG = {
    registryPageUrl: 'https://www.myregistry.com/giftlist/morganandkenny',
    supabase: { url: '', anonKey: '', sessionTtlMs: 3600000 },
    localFallbackAccess: {
        familyPassword: '',
        partyPassword: '',
        adminPassword: ACCESS_PASSWORD
    }
};

const ORIGINALS_HOST = 'photos.kennyandmorgan.com';

async function unlock(page) {
    await page.route('**/site.config.json', async (route) => {
        await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(MOCK_CONFIG)
        });
    });
    // Gallery originals live on Cloudflare R2; keep the suite hermetic.
    await page.route(`https://${ORIGINALS_HOST}/**`, async (route) => {
        await route.fulfill({
            status: 200,
            contentType: 'image/gif',
            body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64')
        });
    });

    await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#accessOverlay')).toBeVisible();
    await page.fill('#accessPassword', ACCESS_PASSWORD);
    await page.click('#accessForm button[type="submit"]');
    await expect(page.locator('#accessOverlay')).toBeHidden({ timeout: 5000 });
}

function galleryNavLink(page) {
    return page.locator('.site-nav-desktop .nav-links a[href="#gallery"]');
}

test.describe('Embedded gallery', () => {
    test('Gallery nav renders the 500-tile masonry grid', async ({ page }) => {
        await unlock(page);

        // Both nav bars must reach the embedded gallery section.
        const desktopLink = galleryNavLink(page);
        await expect(desktopLink).toHaveCount(1);
        const mobileLink = page.locator('.site-nav-mobile-tabs a[href="#gallery"]');
        await expect(mobileLink).toHaveCount(1);

        await desktopLink.click();

        // Regression: #gallery must be a direct .page sibling of #registry.
        // While it nested inside #registry, navigate() activated the inner
        // section but #registry stayed display:none, so the page stayed
        // invisible, grid.clientWidth read 0, and every layout() path bailed.
        const section = page.locator('#gallery');
        await expect(section).toBeVisible();
        expect(await section.evaluate((el) => el.classList.contains('active'))).toBe(true);

        const grid = page.locator('#galleryGrid');
        const gridSize = await grid.boundingBox();
        expect(gridSize?.height ?? 0).toBeGreaterThan(0);

        // The full 500-photo set is baked into gallery/photos.js.
        const tiles = grid.locator('.photoGrid__item');
        await expect(tiles).toHaveCount(500);

        // layout() must have assigned masonry geometry. The first tile's top
        // is 0px by design (the shortest column starts empty); its width
        // proves layout ran, and a deep tile's top proves the columns stacked.
        const first = tiles.first();
        await expect
            .poll(async () => await first.evaluate((el) => el.style.width))
            .not.toBe('');
        expect(await first.evaluate((el) => parseFloat(el.style.width))).toBeGreaterThan(0);
        const last = tiles.nth(499);
        await expect
            .poll(async () => await last.evaluate((el) => el.style.top))
            .not.toBe('');
        expect(await last.evaluate((el) => parseFloat(el.style.top))).toBeGreaterThan(0);

        // Lazy loading kicked in for the in-viewport tile.
        await expect(first.locator('img.gallery-tile-image')).toHaveAttribute(
            'src',
            /\/gallery\/thumbs\/1-2080070\.jpg$/
        );
    });

    test('tile click opens the lightbox pointed at the R2 original', async ({ page }) => {
        await unlock(page);
        await galleryNavLink(page).click();
        await expect(page.locator('#gallery')).toBeVisible();

        await page.locator('.photoGrid__item .gallery-tile').first().click();

        const lightbox = page.locator('#galleryLightbox');
        await expect(lightbox).toBeVisible();
        await expect(page.locator('#galleryLightboxImage')).toHaveAttribute(
            'src',
            new RegExp(`${ORIGINALS_HOST}/originals/1-2080070\\.jpg$`)
        );
        await expect(page.locator('#galleryLightboxCounter')).toHaveText('1 / 500');

        await expect(page.locator('#galleryDownload')).toHaveAttribute(
            'href',
            new RegExp(`${ORIGINALS_HOST}/originals/1-2080070\\.jpg$`)
        );
    });
});
