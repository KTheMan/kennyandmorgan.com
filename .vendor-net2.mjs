import { chromium } from 'playwright';

const url = 'https://gallery.symboll.com/client/kenneth-morgan/gallery?scrollPos=0&inviteptoken2=AAAAALYAAABC_qjOW6ldX8AW3FcOmGd6bw&s={%22blockId%22:%22gb_112031384%22,%22itemId%22:12699883932,%22fullScreen%22:false}';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

const bodies = {};
page.on('response', async res => {
    const u = res.url();
    const m = u.match(/services\.asmx\/(\w+)/);
    if (m) {
        try { bodies[m[1]] = (await res.text()).slice(0, 6000); } catch (e) {}
    }
});

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
await page.waitForTimeout(12000);

for (const [k, v] of Object.entries(bodies)) {
    if (/fav|MediaCollections|Stats|Slideshow/i.test(k)) {
        console.log('=====', k, '=====');
        console.log(v.slice(0, 2500));
        console.log();
    }
}

// find any img in DOM referencing pictures/
const imgs = await page.evaluate(() => Array.from(document.querySelectorAll('img'))
    .map(i => i.src).filter(s => s.includes('/pictures/')).slice(0, 10));
console.log('DOM imgs with /pictures/:', imgs.length);
imgs.forEach(s => console.log('  ', s.split('/').pop()));

// what containers exist with lots of content
const roots = await page.evaluate(() => Array.from(document.querySelectorAll('[id]'))
    .filter(e => e.children.length > 3)
    .map(e => ({ id: e.id, kids: e.children.length, h: e.getBoundingClientRect().height }))
    .slice(0, 20));
console.log('containers:', JSON.stringify(roots));
await browser.close();
