"""Turns the two renders into the page's images. Usage: python pack.py RENDER_DIR"""
import json, pathlib, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image

here = pathlib.Path(__file__).resolve().parent
src, dst = pathlib.Path(sys.argv[1]), here.parent / "assets"
M = json.loads(subprocess.check_output(["node", "-p", "JSON.stringify(require('./model.js'))"], cwd=here))
up = Image.open(src / "up.png")
s = up.width / M["w"]

# Keep only the pressed keys and the gap around them, with a soft edge.
down = np.array(Image.open(src / "down.png"))
yy, xx = np.mgrid[0:down.shape[0], 0:down.shape[1]]
x, y = xx / s + M["x0"], yy / s + M["y0"]
mask = np.zeros(x.shape)
for k in M["keys"]:
    n = k.get("len", 0)
    dy = y - k["y"]
    d = np.hypot(x - k["x"], dy - np.clip(dy, -n, n)) - k["r"]
    mask = np.maximum(mask, np.clip((11 - d) / 4, 0, 1))
down[..., 3] = (down[..., 3] * mask).astype("uint8")
down[mask == 0] = 0
jobs = {"calculator": up, "calculator-pressed": Image.fromarray(down)}
with ThreadPoolExecutor() as ex:
    list(ex.map(lambda n: jobs[n].save(dst / f"{n}.webp", quality=84, method=6, alpha_quality=90), jobs))
for n in jobs:
    print(n, (dst / f"{n}.webp").stat().st_size // 1024, "KB")
