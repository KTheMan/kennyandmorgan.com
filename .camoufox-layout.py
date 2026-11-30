from camoufox.sync_api import Camoufox
import json, os

URL = "https://gallery.symboll.com/client/kenneth-morgan/gallery?scrollPos=0&inviteptoken2=AAAAALYAAABC_qjOW6ldX8AW3FcOmGd6bw&s={%22blockId%22:%22gb_112031384%22,%22itemId%22:12699883932,%22fullScreen%22:false}"
BIN = os.path.expanduser("~/camoufox-browser/camoufox-bin")

JS = """() => {
  const items = Array.from(document.querySelectorAll('[id]')).filter(e => /^1269988\\d+$/.test(e.id));
  const info = items.slice(0, 10).map(e => {
    const r = e.getBoundingClientRect();
    const cs = getComputedStyle(e);
    const img = e.querySelector('img');
    const ir = img ? img.getBoundingClientRect() : null;
    return {
      id: e.id, tag: e.tagName, cls: (e.className||'').toString().slice(0,60),
      x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height),
      pos: cs.position, display: cs.display, margin: cs.margin, padding: cs.padding,
      radius: cs.borderRadius, overflow: cs.overflow,
      imgCls: img ? (img.className||'').toString().slice(0,50) : null,
      imgW: ir ? Math.round(ir.width) : null, imgH: ir ? Math.round(ir.height) : null,
      imgFit: img ? getComputedStyle(img).objectFit : null,
      parentCls: (e.parentElement.className||'').toString().slice(0,80),
      parentDisplay: getComputedStyle(e.parentElement).display,
      parentCols: getComputedStyle(e.parentElement).gridTemplateColumns,
      parentGap: getComputedStyle(e.parentElement).gap,
    };
  });
  // walk up ancestors of first item
  const chain = [];
  let el = items[0];
  for (let i=0; i<8 && el; i++) {
    const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
    chain.push({ tag: el.tagName, cls: (el.className||'').toString().slice(0,90),
      display: cs.display, cols: cs.gridTemplateColumns, gap: cs.gap,
      colGap: cs.columnGap, rowGap: cs.rowGap, pad: cs.padding, maxW: cs.maxWidth,
      w: Math.round(r.width), h: Math.round(r.height) });
    el = el.parentElement;
  }
  return { count: items.length, items: info, chain };
}"""

with Camoufox(headless=True, executable_path=BIN, i_know_what_im_doing=True) as browser:
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    page.goto(URL, wait_until="domcontentloaded", timeout=60000)
    page.wait_for_timeout(12000)
    page.mouse.wheel(0, 600)
    page.wait_for_timeout(4000)
    data = page.evaluate(JS)
    print(json.dumps(data, indent=1)[:7000])
    page.screenshot(path="vendor-layout2.png", full_page=False)
