import { test, expect } from '@playwright/test';

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://127.0.0.1:4173';
const ACCESS_PASSWORD = process.env.ACCESS_PASSWORD_ADMIN || 'local-preview-password';

// Empty supabase credentials keep data-client.js on its localhost-only
// local fallback path; the mocked adminPassword is what login verifies.
const MOCK_CONFIG = {
    supabase: { url: '', anonKey: '', sessionTtlMs: 3600000 },
    localFallbackAccess: {
        familyPassword: '',
        partyPassword: '',
        adminPassword: ACCESS_PASSWORD
    }
};

test.describe('Access overlay', () => {
    test('unlocks site with admin password', async ({ page }) => {
        await page.route('**/site.config.json', async (route) => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify(MOCK_CONFIG)
            });
        });

        await page.goto(FRONTEND_URL, { waitUntil: 'domcontentloaded' });
        const overlay = page.locator('#accessOverlay');
        await expect(overlay).toBeVisible();

        await page.fill('#accessPassword', ACCESS_PASSWORD);
        await page.click('#accessForm button[type="submit"]');

        await expect(overlay).toBeHidden({ timeout: 5000 });
    });
});
