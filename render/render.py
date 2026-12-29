"""Renders the calculator with headless Chrome. Usage: python render.py OUT_DIR [spp] [scale]"""
import base64, pathlib, sys, time
from playwright.sync_api import sync_playwright

here = pathlib.Path(__file__).resolve().parent
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
spp = int(sys.argv[2]) if len(sys.argv) > 2 else 64
scale = float(sys.argv[3]) if len(sys.argv) > 3 else 1.2
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", args=["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu"])
    for name, press in (("up", 0), ("down", 1)):
        pg = b.new_page()
        pg.on("console", lambda m: print("console:", m.text))
        pg.goto((here / "render.html").as_uri())
        t = time.time()
        r = pg.evaluate("a => renderCalc(a)", {"scale": scale, "spp": spp, "press": press})
        (out / f"{name}.png").write_bytes(base64.b64decode(r["url"].split(",")[1]))
        print(name, "gl error", r["err"], "desk", round(r["desk"], 4), f"{time.time() - t:.1f}s")
        pg.close()
    b.close()
