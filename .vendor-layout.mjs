import { chromium } from 'playwright';

const url = 'https://gallery.symboll.com/client/kenneth-morgan/gallery?scrollPos=0&inviteptoken2=AAAAALYAAABC_qjOW6ldX8AW3FcOmGd6bw&s={%22blockId%22:%22gb_112031384%22,%22itemId%22:12699883932,%22fullScreen%22:false}';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('console', m => { if (m.type() === 'error') console.log('[console.error]', m.text().slice(0, 200)); });

console.log('goto...');
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
console.log('dom loaded, waiting for gallery3 content...');

try {
    await page.waitForFunction(() => {
        const g = document.getElementById('gallery3');
        return g && g.querySelectorAll('img').length > 2;
    }, { timeout: 30000 });
    console.log('gallery images present');
} catch (e) {
    console.log('wait for imgs failed: ' + e.message.split('\n')[0]);
}

await page.waitForTimeout(4000);
await page.screenshot({ path: 'vendor-layout.png', fullPage: false });
console.log('screenshot saved');

const layout = await page.evaluate(() => {
    const g = document.getElementById('gallery3');
    if (!g) return { error: 'no #gallery3' };
    const imgs = Array.from(g.querySelectorAll('img')).slice(0, 12);
    const info = imgs.map(img => {
        const r = img.getBoundingClientRect();
        const cs = getComputedStyle(img);
        return {
            src: (img.currentSrc || img.src).split('/').pop(),
            w: Math.round(r.width), h: Math.round(r.height),
            ratio: +(r.width / r.height).toFixed(3),
            objectFit: cs.objectFit,
            parentClass: img.parentElement ? img.parentElement.className : null
        };
    });
    // container geometry
    const containers = [];
    let el = g;
    for (let i = 0; i < 6 && el; i++) {
        const cs = getComputedStyle(el);
        containers.push({
            tag: el.tagName, cls: (el.className || '').toString().slice(0, 80),
            display: cs.display, cols: cs.gridTemplateColumns, gap: cs.gap,
            pad: cs.padding, w: Math.round(el.getBoundingClientRect().width)
        });
        el = el.firstElementChild;
    }
    return { images: info, containers };
});

console.log(JSON.stringify(layout, null, 1).slice(0, 5000));
await browser.close();
