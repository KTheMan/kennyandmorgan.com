import { chromium } from 'playwright';

const url = 'https://gallery.symboll.com/client/kenneth-morgan/gallery?scrollPos=0&inviteptoken2=AAAAALYAAABC_qjOW6ldX8AW3FcOmGd6bw&s={%22blockId%22:%22gb_112031384%22,%22itemId%22:12699883932,%22fullScreen%22:false}';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

const calls = [];
page.on('response', async res => {
    const u = res.url();
    if (/ws|api|service|query|gallery|block/i.test(u) && !/\.(js|css|woff|png|jpg|jpeg|webp|svg|gif)/i.test(u)) {
        calls.push({ url: u.slice(0, 160), status: res.status() });
    }
});

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
await page.waitForTimeout(12000);

console.log('--- api-ish calls ---');
for (const c of calls.slice(0, 40)) console.log(c.status, c.url);

// check gallery3 again after long wait
const g3 = await page.evaluate(() => {
    const g = document.getElementById('gallery3');
    return { htmlLen: g ? g.innerHTML.length : -1, imgs: g ? g.querySelectorAll('img').length : -1 };
});
console.log('gallery3 state:', JSON.stringify(g3));
await browser.close();
