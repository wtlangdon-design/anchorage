#!/usr/bin/env python3
"""The things people left lying about: boots, a lantern, a crate, a field radio.

  python3 -I tools/plants/things.py <folder of downloaded Poly Haven models> <assets/things>

Same as make.py, for scans that are not plants. One that is painted from several pictures has them
set side by side in one. Everything stands on the ground at the middle, in metres.
"""
import json, os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cut import *
import cut

def whole(a, keep=lambda n: True, still=()):
    d = f"{SRC}/{a}"; g = json.load(open(f"{d}/{a}.gltf")); parts = gltf(a); mats = {}; out = []
    for n in g["nodes"]:
        if "mesh" not in n or not keep(n["name"]): continue
        x, y, z, w = n.get("rotation", [0, 0, 0, 1]); R = np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]]); s = np.array(n.get("scale", [1, 1, 1]))
        for k, p in enumerate(g["meshes"][n["mesh"]]["primitives"]):
            M = g["materials"][p["material"]]
            if M.get("alphaMode") == "BLEND" or "glass" in M["name"].lower(): continue
            m = parts[n["name"] + (f"#{k}" if k else "")]; j = mats.setdefault(p["material"], len(mats)); out.append((j, dict(p=((m["p"] * s) @ R.T + n.get("translation", [0, 0, 0])).astype("f4"), n=(m["n"] @ R.T).astype("f4"), u=m["u"], i=m["i"])))
    k = len(mats); ms = [dict(m, u=np.stack([(np.clip(m["u"][:, 0], 0, 1) + j) / k, np.clip(m["u"][:, 1], 0, 1)], 1).astype("f4")) for j, m in out]; m = join(ms)
    lo, hi = m["p"].min(0), m["p"].max(0); m["p"] = (m["p"] - [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]).astype("f4")
    pic = lambda kind: [f'{d}/{g["images"][g["textures"][t["index"]]["source"]]["uri"]}' if (t := (g["materials"][i]["pbrMetallicRoughness"].get("baseColorTexture") if kind == "d" else g["materials"][i].get("normalTexture"))) else None for i in mats]
    return m, pic("d"), pic("n")
def sheet(files, size, blank):
    W = Image.new("RGB", (size * len(files), size), blank)
    for i, f in enumerate(files):
        if f: W.paste(Image.open(f).convert("RGB").resize((size, size), Image.LANCZOS), (i * size, 0))
    return W
def make(name, a, tris, size=512, tone=None, **k):
    m, d, n = whole(a, **k); print(name, "uv", m["u"].min(0), m["u"].max(0), len(d), "pictures"); write(name, "a", m, tris, max(60, tris // 8), 1, solid=True); s = size if len(d) == 1 else size
    im = sheet(d, s, (120, 120, 120)); im = tone(im) if tone else im; im.save(f"{OUT}/{name}.webp", quality=80, method=6); sheet(n, s // 2, (128, 128, 255)).save(f"{OUT}/{name}_nor.webp", quality=78, method=6)
def leather(im):      # green rubber with a maker's name on it, to something dark that has been worn for years
    v = np.array(im).astype("f4"); s = im.width / 1024
    for x, y in ((448, 50), (649, 400)): a, b, w, h = [round(q * s) for q in (x, y, 54, 24)]; v[b:b + h, a:a + w] = v[b + h + 4:b + 2 * h + 4, a:a + w]
    l = v.mean(-1, keepdims=True); green = np.clip((v[..., 1:2] - v[..., 0:1]) / 28, 0, 1); hide = (l - 32) * 1.9 + np.array([58, 45, 33]); r = np.random.default_rng(3).normal(0, 3, v.shape[:2] + (1,)); v = v * (1 - green) + (hide + r) * green; return Image.fromarray(v.clip(0, 255).astype("u1"))
make("boot_l", "rubber_boots", 1300, 1024, leather, keep=lambda n: n == "rubber_boots_dirty_l"); os.remove(f"{OUT}/boot_l_nor.webp"); os.rename(f"{OUT}/boot_l.webp", f"{OUT}/boot.webp")
make("boot_r", "rubber_boots", 1300, 512, leather, keep=lambda n: n == "rubber_boots_dirt_r"); os.remove(f"{OUT}/boot_r.webp"); os.rename(f"{OUT}/boot_r_nor.webp", f"{OUT}/boot_nor.webp")
make("lantern", "Lantern_01", 2600)
def weathered(im):      # out in the wet for two hundred years: the varnish has gone, and most of the red with it
    v = np.array(im).astype("f4"); l = v.mean(-1, keepdims=True); return Image.fromarray(((v * .30 + l * .70) * np.array([1.12, 1.02, .86]) * 1.15 + 6).clip(0, 255).astype("u1"))
make("crate", "wooden_military_crate", 1800, 1024, weathered)
make("toolbox", "metal_toolbox", 1500)
make("radio", "vintage_radio_transceiver", 4200)
make("instrument", "vintage_spacecraft_instrument", 1800)
make("thermos", "modified_thermos", 900)
make("jug", "metal_jug", 800)
make("notebook", "binder_notebook", 1100, keep=lambda n: n == "binder_notebook")
make("spade", "rusted_spade_01", 900)
make("camp_stool", "folding_wooden_stool", 1000)
make("wrench", "adjustable_wrench", 600)
make("bucket", "wooden_bucket_02", 1200)
open(f"{OUT}/things.bin", "wb").write(b"".join(cut.BIN)); json.dump(cut.INDEX, open(f"{OUT}/things.json", "w"), separators=(",", ":"))
