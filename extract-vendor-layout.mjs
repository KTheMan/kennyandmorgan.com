import { chromium } from 'playwright';
import fs from 'fs';

const url = 'https://gallery.symboll.com/client/kenneth-morgan/gallery?scrollPos=0&inviteptoken2=AAAAALYAAABC_qjOW6ldX8AW3FcOmGd6bw&s={%22blockId%22:%22gb_112031384%22,%22itemId%22:12699883932,%22fullScreen%22:false}';

(async () => {
  console.log('Launching browser...');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  console.log('Navigating to vendor gallery...');
  await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });

  // Give it a few extra seconds for dynamic content
  await page.waitForTimeout(5000);

  console.log('Taking screenshot for reference...');
  await page.screenshot({ path: '/tmp/opencode/vendor-layout.png', fullPage: true });

  console.log('Extracting layout properties...');
  const layout = await page.evaluate(() => {
    // Look for elements that likely represent the grid
    // Pic-Time often uses specific patterns. We'll search for grids or containers with many children.
    const grids = Array.from(document.querySelectorAll('*')).filter(el => {
      const style = window.getComputedStyle(el);
      return (style.display === 'grid' || style.display === 'flex') && el.children.length > 4;
    });

    // Pick the most likely gallery grid (usually has the most children or specific classes)
    const galleryGrid = grids.sort((a, b) => b.children.length - a.children.length)[0];

    if (!galleryGrid) return { error: 'No grid found' };

    const gridStyle = window.getComputedStyle(galleryGrid);
    const firstItem = galleryGrid.children[0];
    const itemStyle = window.getComputedStyle(firstItem);
    const img = firstItem.querySelector('img');
    const imgStyle = img ? window.getComputedStyle(img) : null;

    return {
      grid: {
        display: gridStyle.display,
        gridTemplateColumns: gridStyle.gridTemplateColumns,
        gap: gridStyle.gap,
        padding: gridStyle.padding,
        className: galleryGrid.className
      },
      item: {
        width: itemStyle.width,
        height: itemStyle.height,
        aspectRatio: itemStyle.aspectRatio,
        borderRadius: itemStyle.borderRadius,
        className: firstItem.className,
        boxShadow: itemStyle.boxShadow
      },
      image: imgStyle ? {
        objectFit: imgStyle.objectFit,
        width: imgStyle.width,
        height: imgStyle.height
      } : null
    };
  });

  console.log('Layout data:', JSON.stringify(layout, null, 2));
  fs.writeFileSync('/tmp/opencode/vendor-layout.json', JSON.stringify(layout, null, 2));

  await browser.close();
  console.log('Done.');
})();
