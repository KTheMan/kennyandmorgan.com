import { test, expect } from '@playwright/test';

const ACCESS_PASSWORD = process.env.ACCESS_PASSWORD_ADMIN || 'local-preview-password';

async function unlock(page) {
    await page.goto('/index.html');
    await page.fill('#accessPassword', ACCESS_PASSWORD);
    await page.click('#accessForm button[type="submit"]');
    await expect(page.locator('#accessOverlay')).toBeHidden({ timeout: 5000 });
}

const MOCK_CONFIG = {
    registryPageUrl: 'https://www.myregistry.com/giftlist/morganandkenny',
    supabase: {
        url: 'https://example.supabase.co',
        anonKey: 'public-anon-key',
        sessionTtlMs: 3600000
    }
};

const MOCK_PHOTOS = [
    {
        path: '001.jpg',
        name: '001.jpg',
        size: 123456,
        url: 'https://example.supabase.co/storage/v1/object/sign/photos/001.jpg?token=abc123'
    },
    {
        path: '002.jpg',
        name: '002.jpg',
        size: 234567,
        caption: 'The day we got engaged',
        url: 'https://example.supabase.co/storage/v1/object/sign/photos/002.jpg?token=def456'
    },
    {
        path: '003.jpg',
        name: '003.jpg',
        size: 345678,
        url: 'https://example.supabase.co/storage/v1/object/sign/photos/003.jpg?token=ghi789'
    }
];

test.describe('Gallery', () => {
    test('nav includes Gallery link', async ({ page }) => {
        await page.route('**/site.config.json', async route => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify(MOCK_CONFIG)
            });
        });
        await page.route('**/functions/v1/fetch-gallery', async route => {
            await route.fulfill({
                status: 200,
                headers: {
                    'access-control-allow-origin': '*',
                    'content-type': 'application/json'
                },
                body: JSON.stringify({ success: true, photos: MOCK_PHOTOS, count: MOCK_PHOTOS.length })
            });
        });

        await unlock(page);

        const desktopLink = page.locator('.site-nav-desktop .nav-links a[href="#gallery"]');
        await expect(desktopLink).toHaveCount(1);
        await expect(desktopLink).toContainText('Gallery');

        const mobileLink = page.locator('.site-nav-mobile-tabs a[href="#gallery"]');
        await expect(mobileLink).toHaveCount(1);
        await expect(mobileLink).toContainText('Gallery');
    });

    test('gallery grid renders photos and captions from fetch-gallery', async ({ page }) => {
        await page.route('**/site.config.json', async route => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify(MOCK_CONFIG)
            });
        });
        await page.route('**/functions/v1/fetch-gallery', async route => {
            await route.fulfill({
                status: 200,
                headers: {
                    'access-control-allow-origin': '*',
                    'content-type': 'application/json'
                },
                body: JSON.stringify({ success: true, photos: MOCK_PHOTOS, count: MOCK_PHOTOS.length })
            });
        });
        await page.route('**/functions/v1/fetch-registry', async route => {
            await route.fulfill({
                status: 200,
                headers: {
                    'access-control-allow-origin': '*',
                    'content-type': 'application/json'
                },
                body: JSON.stringify({ success: true, items: [] })
            });
        });

        await unlock(page);
        await page.click('a[href="#gallery"]');
        await expect(page.locator('#gallery')).toBeVisible();

        const items = page.locator('#galleryGrid .gallery-item');
        await expect(items).toHaveCount(3);

        await expect(items.nth(0)).toHaveAttribute('href', MOCK_PHOTOS[0].url);
        await expect(items.nth(0).locator('.gallery-thumb')).toHaveAttribute('src', MOCK_PHOTOS[0].url);
        await expect(items.nth(0).locator('.gallery-thumb')).toHaveAttribute('alt', '001.jpg');

        const captionedItem = items.filter({ hasText: 'The day we got engaged' });
        await expect(captionedItem).toHaveCount(1);
        await expect(captionedItem.locator('.gallery-caption')).toContainText('The day we got engaged');

        await expect(items.nth(2)).toHaveAttribute('href', MOCK_PHOTOS[2].url);
    });

    test('gallery shows error state when the function fails', async ({ page }) => {
        await page.route('**/site.config.json', async route => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify(MOCK_CONFIG)
            });
        });
        await page.route('**/functions/v1/fetch-gallery', async route => {
            await route.fulfill({
                status: 500,
                headers: {
                    'access-control-allow-origin': '*',
                    'content-type': 'application/json'
                },
                body: JSON.stringify({ success: false, error: 'Boom' })
            });
        });
        await page.route('**/functions/v1/fetch-registry', async route => {
            await route.fulfill({
                status: 200,
                headers: {
                    'access-control-allow-origin': '*',
                    'content-type': 'application/json'
                },
                body: JSON.stringify({ success: true, items: [] })
            });
        });

        await unlock(page);
        await page.click('a[href="#gallery"]');
        await expect(page.locator('#gallery')).toBeVisible();

        const error = page.locator('#galleryError');
        await expect(error).toBeVisible();
        await expect(error).toContainText(/could not be loaded/i);
    });

    test('empty gallery shows coming-soon note', async ({ page }) => {
        await page.route('**/site.config.json', async route => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify(MOCK_CONFIG)
            });
        });
        await page.route('**/functions/v1/fetch-gallery', async route => {
            await route.fulfill({
                status: 200,
                headers: {
                    'access-control-allow-origin': '*',
                    'content-type': 'application/json'
                },
                body: JSON.stringify({ success: true, photos: [], count: 0 })
            });
        });
        await page.route('**/functions/v1/fetch-registry', async route => {
            await route.fulfill({
                status: 200,
                headers: {
                    'access-control-allow-origin': '*',
                    'content-type': 'application/json'
                },
                body: JSON.stringify({ success: true, items: [] })
            });
        });

        await unlock(page);
        await page.click('a[href="#gallery"]');
        await expect(page.locator('#gallery')).toBeVisible();

        await expect(page.locator('#galleryGrid .gallery-empty')).toBeVisible();
        await expect(page.locator('#galleryGrid .gallery-empty')).toContainText('Photos are coming soon.');
        await expect(page.locator('#galleryGrid .gallery-item')).toHaveCount(0);
    });
});
