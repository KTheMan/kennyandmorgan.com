import { chromium } from 'playwright';

const url = 'https://gallery.symboll.com/client/kenneth-morgan/gallery?scrollPos=0&inviteptoken2=AAAAALYAAABC_qjOW6ldX8AW3FcOmGd6bw&s={%22blockId%22:%22gb_112031384%22,%22itemId%22:12699883932,%22fullScreen%22:false}';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
await page.waitForTimeout(8000);

const state = await page.evaluate(() => ({
    title: document.title,
    url: location.href,
    bodyText: document.body.innerText.slice(0, 1200),
    inputs: Array.from(document.querySelectorAll('input')).map(i => ({ type: i.type, id: i.id, ph: i.placeholder })).slice(0, 8),
    iframes: Array.from(document.querySelectorAll('iframe')).map(f => f.src).slice(0, 5),
    scripts: Array.from(document.querySelectorAll('script[src]')).map(s => s.src.split('/').slice(-2).join('/')).slice(0, 10),
    gallery3: document.getElementById('gallery3') ? document.getElementById('gallery3').innerHTML.slice(0, 500) : 'absent'
}));
console.log(JSON.stringify(state, null, 1));
await browser.close();
