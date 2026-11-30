from camoufox.sync_api import Camoufox
import json, os

URL = "https://gallery.symboll.com/client/kenneth-morgan/gallery?scrollPos=0&inviteptoken2=AAAAALYAAABC_qjOW6ldX8AW3FcOmGd6bw&s={%22blockId%22:%22gb_112031384%22,%22itemId%22:12699883932,%22fullScreen%22:false}"
BIN = os.path.expanduser("~/camoufox-browser/camoufox-bin")

with Camoufox(headless=True, executable_path=BIN) as browser:
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    print("goto...")
    page.goto(URL, wait_until="domcontentloaded", timeout=60000)
    page.wait_for_timeout(15000)

    state = page.evaluate("""() => ({
        title: document.title,
        text: document.body.innerText.slice(0, 400),
        gallery3len: document.getElementById('gallery3') ? document.getElementById('gallery3').innerHTML.length : -1,
        imgCount: document.querySelectorAll('img').length,
        picImgs: Array.from(document.querySelectorAll('img')).map(i=>i.src).filter(s=>s.includes('/pictures/')).length
    })""")
    print(json.dumps(state, indent=1))

    page.screenshot(path="vendor-camoufox.png", full_page=False)
    open("vendor-rendered.html", "w").write(page.content())
    print("saved screenshot + html, len:", len(page.content()))
