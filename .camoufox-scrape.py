from camoufox.sync_api import Camoufox
import json, time

URL = "https://gallery.symboll.com/client/kenneth-morgan/gallery?scrollPos=0&inviteptoken2=AAAAALYAAABC_qjOW6ldX8AW3FcOmGd6bw&s={%22blockId%22:%22gb_112031384%22,%22itemId%22:12699883932,%22fullScreen%22:false}"
BIN = "/home/openchamber/camoufox-browser/camoufox-bin"

with Camoufox(headless=True, executable_path=BIN) as browser:
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    print("goto...")
    page.goto(URL, wait_until="networkidle", timeout=120000)
    
    # Wait extra for client-side rendering
    for i in range(10):
        time.sleep(5)
        count = page.evaluate("document.querySelectorAll('img').length")
        print(f"Check {i}: {count} images")
        if count > 50:
            break
            
    # Attempt to extract all image URLs
    imgs = page.evaluate("""() => Array.from(document.querySelectorAll('img'))
        .map(i => i.src)
        .filter(s => s.includes('/pictures/'))""")
    
    print("Found pics:", len(imgs))
    print(json.dumps(imgs))
