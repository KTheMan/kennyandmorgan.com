import { chromium } from 'playwright';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto('http://127.0.0.1:4173/#gallery', { waitUntil: 'networkidle' });
await page.waitForSelector('#galleryGrid');
await page.screenshot({ path: 'gallery-masonry-verify.png' });
console.log('Screenshot saved');
await browser.close();
