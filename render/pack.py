"""Turns renders into the page's images. Usage: python pack.py RENDER_DIR VIEW [VIEW ...]"""
import json, pathlib, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image

here = pathlib.Path(__file__).resolve().parent
src, dst = pathlib.Path(sys.argv[1]), here.parent / "assets"
M = json.loads(subprocess.check_output(["node", "-p", "JSON.stringify(require('./model.js'))"], cwd=here))


def pressed(view):
    """Keep only the pressed keys and the gap around them, with a soft edge."""
    V = M["views"][view]
    px = np.array(Image.open(src / f"{view}-down.png"))
    s = px.shape[1] / V["w"]
    yy, xx = np.mgrid[0:px.shape[0], 0:px.shape[1]].astype("float32")
    x, y = xx / s + V["x"], yy / s + V["y"]
    mask = np.zeros(x.shape, "float32")
    for k in M["keys"]:
        n = k.get("len", 0)
        ox, oy = V["a"] if k["y"] < M["cut"] else V["b"]
        dy = y - k["y"] - oy
        d = np.hypot(x - k["x"] - ox, dy - np.clip(dy, -n, n)) - k["r"]
        mask = np.maximum(mask, np.clip((11 - d) / 4, 0, 1))
    px[..., 3] = (px[..., 3] * mask).astype("uint8")
    px[mask == 0] = 0
    return Image.fromarray(px)


def save(job):
    view, down = job
    name = "calculator" + ("" if view == "full" else "-" + view) + ("-pressed" if down else "")
    im = pressed(view) if down else Image.open(src / f"{view}-up.png")
    im.save(dst / f"{name}.webp", quality=82, method=6, alpha_quality=90)
    return f"{name} {im.size} {(dst / (name + '.webp')).stat().st_size // 1024} KB"


with ThreadPoolExecutor() as ex:
    print(*ex.map(save, [(v, d) for v in sys.argv[2:] for d in (False, True)]), sep="\n")
