#!/usr/bin/env python3
"""Turns full-size plant scans into something a phone can draw.

  python3 -I tools/plants/make.py <folder of downloaded Poly Haven models> <assets/plants>

Each scan is cut down twice (close and far), scaled so that one unit is what world/jungle.js expects
for that layer, and given a shade for every corner: how much sky it can see past its own leaves.
Needs: numpy pillow trimesh embreex meshoptimizer. The scans themselves are not kept in the project.
"""
import ctypes, json, os, sys, numpy as np, trimesh, meshoptimizer as mo
from PIL import Image, ImageFilter
from meshoptimizer import simplifier as _s; _c = ctypes; _F, _U = _c.POINTER(_c.c_float), _c.POINTER(_c.c_uint)      # the package leaves these undeclared
_s.lib.meshopt_simplifyWithAttributes.argtypes = [_U, _U, _c.c_size_t, _F, _c.c_size_t, _c.c_size_t, _F, _c.c_size_t, _F, _c.c_size_t, _c.POINTER(_c.c_ubyte), _c.c_size_t, _c.c_float, _c.c_uint, _F]; _s.lib.meshopt_simplifyWithAttributes.restype = _c.c_size_t
SRC, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True)

def gltf(a):
    d = f"{SRC}/{a}"; g = json.load(open(f"{d}/{a}.gltf")); bufs = [open(f"{d}/{b['uri']}", "rb").read() for b in g["buffers"]]
    def acc(i):
        q = g["accessors"][i]; v = g["bufferViews"][q["bufferView"]]; t = {5123: "<u2", 5125: "<u4", 5126: "<f4", 5121: "<u1"}[q["componentType"]]; n = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[q["type"]]
        return np.frombuffer(bufs[v["buffer"]], t, q["count"] * n, v.get("byteOffset", 0) + q.get("byteOffset", 0)).reshape(-1, n)
    out = {}
    for n in g["nodes"]:
        if "mesh" not in n: continue
        for k, p in enumerate(g["meshes"][n["mesh"]]["primitives"]):
            A = p["attributes"]; out[n["name"] + (f"#{k}" if k else "")] = dict(p=acc(A["POSITION"]).astype("f4"), n=acc(A["NORMAL"]).astype("f4"), u=acc(A["TEXCOORD_0"]).astype("f4"), i=acc(p["indices"]).astype("u4").ravel())
    return out
def join(ms):
    o = dict(p=[], n=[], u=[], i=[]); c = 0
    for m in ms: o["p"].append(m["p"]); o["n"].append(m["n"]); o["u"].append(m["u"]); o["i"].append(m["i"] + c); c += len(m["p"])
    return {k: np.concatenate(v) for k, v in o.items()}
def turn(m, az=0, lean=0, s=1, at=(0, 0, 0)):
    c, d = np.cos(az), np.sin(az); L, M = np.cos(lean), np.sin(lean)
    R = np.array([[c, 0, d], [0, 1, 0], [-d, 0, c]]) @ np.array([[L, M, 0], [-M, L, 0], [0, 0, 1]])
    return dict(p=(m["p"] @ R.T * s + np.array(at)).astype("f4"), n=(m["n"] @ R.T).astype("f4"), u=m["u"], i=m["i"])
def cut(m, tris):
    key = np.round(np.hstack([m["p"] * 2e4, m["u"] * 4096])).astype("i8"); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
    p, n, u = m["p"][first].copy(), m["n"][first].copy(), m["u"][first].copy(); idx = inv[m["i"]].astype("u4"); idx = idx.reshape(-1, 3); idx = idx[(idx[:, 0] != idx[:, 1]) & (idx[:, 1] != idx[:, 2]) & (idx[:, 0] != idx[:, 2])].ravel().copy()
    want = tris * 3; at = np.ascontiguousarray(np.hstack([n * .25, u * 2]).astype("f4")); w = np.array([.5, .5, .5, 1, 1], "f4")
    for err in (.02, .05, .1, .2, .5):
        for opt in (0, 8, 8 | 32):
            if len(idx) <= want * 1.08: break
            dst = np.zeros_like(idx); c = mo.simplify_with_attributes(dst, idx, p, at, w, target_index_count=want, target_error=err, options=opt); idx = dst[:c].copy()
    used, inv = np.unique(idx, return_inverse=True); return dict(p=p[used], n=n[used], u=u[used], i=inv.ravel().astype("u4"))
def leaves_as_cards(m, across, along, pad=.004):
    """A leaf modelled finger by finger does not survive cutting down. Each one is laid out flat somewhere
    on the sheet, so: find where every point of the sheet is in space, and stand a small bent card there."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    _, inv = np.unique(np.round(m["p"] * 2e4).astype("i8"), axis=0, return_inverse=True); inv = inv.ravel(); f = inv[m["i"]].reshape(-1, 3); n = inv.max() + 1
    _, lab = connected_components(coo_matrix((np.ones(len(f) * 2), (np.r_[f[:, 0], f[:, 1]], np.r_[f[:, 1], f[:, 2]])), (n, n)), directed=False); lab = lab[inv]; out = []; miss = []
    for k in np.unique(lab):
        at = lab == k; P, U = m["p"][at], m["u"][at]
        if len(P) < 12: continue
        lo, hi = U.min(0) - pad, U.max(0) + pad; c, h = (lo + hi) / 2, (hi - lo) / 2
        base = lambda q: np.stack([np.ones(len(q)), q[:, 0], q[:, 1], q[:, 0] ** 2, q[:, 0] * q[:, 1], q[:, 1] ** 2], 1)
        X, *_ = np.linalg.lstsq(base((U - c) / h), P, rcond=None); miss.append(np.abs(base((U - c) / h) @ X - P).max())
        g = np.stack(np.meshgrid(np.linspace(-1, 1, across + 1), np.linspace(-1, 1, along + 1)), -1).reshape(-1, 2); p = base(g) @ X
        du = np.stack([0 * g[:, 0], 0 * g[:, 0] + 1, 0 * g[:, 0], 2 * g[:, 0], g[:, 1], 0 * g[:, 0]], 1) @ X; dv = np.stack([0 * g[:, 0], 0 * g[:, 0], 0 * g[:, 0] + 1, 0 * g[:, 0], g[:, 0], 2 * g[:, 1]], 1) @ X; nn = np.cross(du, dv); nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9
        ix = [q for j in range(along) for i in range(across) for a in [j * (across + 1) + i] for q in (a, a + 1, a + across + 1, a + 1, a + across + 2, a + across + 1)]
        out.append(dict(p=p.astype("f4"), n=nn.astype("f4"), u=(c + g * h).astype("f4"), i=np.array(ix, "u4")))
    print(f"  {len(out)} leaves, at most {max(miss):.3f} m from where they were (typically {np.median(miss):.3f})"); return join(out)
rng = np.random.default_rng(7)
def sky(m, whole, solid):
    t = trimesh.Trimesh(whole["p"], whole["i"].reshape(-1, 3), process=False); size = np.ptp(whole["p"], axis=0).max(); N = 96
    y = np.sqrt((np.arange(N) + .5) / N); a = np.arange(N) * 2.39996; r = np.sqrt(1 - y * y); D = np.stack([r * np.cos(a), y, r * np.sin(a)], 1)
    P = np.repeat(m["p"], N, 0); d = np.tile(D, (len(m["p"]), 1))
    if solid:
        nn = np.repeat(m["n"], N, 0); d = d + nn; d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
    hit = t.ray.intersects_any(P + d * size * .012, d).reshape(-1, N); return 1 - hit.mean(1)

BIN, INDEX, off = [], {}, 0
def put(a):
    global off
    b = a.tobytes(); b += b"\0" * (-len(b) % 4); o = off; BIN.append(b); off += len(b); return o
def write(layer, variant, whole, close, far, scale, lift=.55, solid=False, stretch=1, ready=None):
    p = whole["p"] * scale; p[:, 1] *= stretch; whole = dict(whole, p=p.astype("f4")); e = INDEX.setdefault(layer, []); rec = {}
    for name, tris in (("near", close), ("far", far)):
        m = dict(ready[name], p=(ready[name]["p"] * scale).astype("f4")) if ready else cut(whole, tris); ao = sky(m, whole, solid); n = m["n"].copy(); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
        if not solid: n[n[:, 1] < 0] *= -1; n[:, 1] += lift; n /= np.linalg.norm(n, axis=1, keepdims=True)
        lo, hi = m["p"].min(0), m["p"].max(0); q = np.round((m["p"] - lo) / (hi - lo + 1e-9) * 65535).astype("<u2"); ul, uh = m["u"].min(0), m["u"].max(0); uq = np.round((m["u"] - ul) / (uh - ul + 1e-9) * 65535).astype("<u2")
        assert len(q) < 65536
        rec[name] = dict(v=len(q), t=len(m["i"]) // 3, lo=[round(float(x), 5) for x in lo], hi=[round(float(x), 5) for x in hi], ul=[round(float(x), 6) for x in ul], uh=[round(float(x), 6) for x in uh], p=put(q), n=put(np.round(n * 127).astype("i1")), c=put(np.round(ao * 255).astype("u1")), u=put(uq), i=put(m["i"].astype("<u2")))
        print(f"{layer:11}{variant:8}{name:5}{len(whole['i'])//3:7} -> {rec[name]['t']:5} tris  size {np.round(hi-lo,2)}  sky {ao.mean():.2f}")
    e.append(rec)

def tex(name, a, diff, alpha=None, nor=None, size=1024, gain=1, box=None, q=82):
    d = f"{SRC}/{a}"; im = Image.open(f"{d}/textures/{diff}").convert("RGB"); 
    if alpha: im = Image.merge("RGBA", (*im.split(), Image.open(f"{d}/{alpha}").convert("L").resize(im.size, Image.LANCZOS)))
    im = im.resize((size, size), Image.LANCZOS); im.save(f"{OUT}/{name}.webp", quality=q, method=6, alpha_quality=85, exact=False)
    if nor: Image.open(f"{d}/textures/{nor}").convert("RGB").resize((size // 2, size // 2), Image.LANCZOS).save(f"{OUT}/{name}_nor.webp", quality=80, method=6)
rad = lambda m: float(np.hypot(m["p"][:, 0], m["p"][:, 2]).max())

F = gltf("fern_02")
for v in "bcad": m = F["fern_02_" + v]; write("fern", v, m, 1100 if v in "bc" else 620, 280 if v in "bc" else 220, 1.12 / rad(m), stretch=1.25)
tex("fern", "fern_02", "fern_02_diff_1k.jpg", "extra_Alpha.png", "fern_02_nor_gl_1k.jpg")

A = gltf("anthurium_botany_01")
for v, k in (("a", "anthurium_botany_01_a"), ("c", "anthurium_botany_01_c"), ("d", "anthurium_botany_04_d")): m = A[k]; write("understory", v, m, 1500, 300, .84 / rad(m), stretch=1.2)
tex("understory", "anthurium_botany_01", "anthurium_botany_01_diff_1k.jpg", "extra_Alpha.png", "anthurium_botany_01_nor_gl_1k.jpg")

C = gltf("calathea_orbifolia_01")
for v in "abc": m = C["calathea_orbifolia_01_" + v]; write("splitleaf", v, m, 1300, 300, .72 / rad(m))
tex("splitleaf", "calathea_orbifolia_01", "calathea_orbifolia_01_diff_1k.jpg", "extra_Alpha.png", "calathea_orbifolia_01_nor_gl_1k.jpg")

# the tree: leaves on the left four fifths of one picture, bark on the rest
P = gltf("pachira_aquatica_01")
for v in "dc":
    l, b = P["pachira_aquatica_01_leaves_" + v], P["pachira_aquatica_01_bark_" + v]; print("  bark uv", b["u"].min(0), b["u"].max(0))
    l = dict(l, u=l["u"] * [.8, 1]); b = dict(b, u=np.stack([.81 + .18 * np.clip(b["u"][:, 0], 0, 1), np.clip(b["u"][:, 1], 0, 1)], 1))
    m = join([l, b]); mk = lambda a, s, tr: join([leaves_as_cards(l, a, s), cut(b, tr)]); write("sapling", v, m, 0, 0, 1 / m["p"][:, 1].max(), ready=dict(near=mk(3, 3, 260), far=mk(1, 2, 60)))
d = f"{SRC}/pachira_aquatica_01"
for kind, end in (("diff", ""), ("nor_gl", "_nor")):
    s = 1024 if not end else 512; L = Image.open(f"{d}/textures/pachira_aquatica_01_leaves_{kind}_1k.jpg").convert("RGB"); B = Image.open(f"{d}/textures/pachira_aquatica_01_bark_{kind}_1k.jpg").convert("RGB")
    w = round(s * .8); out = Image.new("RGB", (s, s)); out.paste(L.resize((w, s), Image.LANCZOS), (0, 0)); out.paste(B.resize((s - w, s), Image.LANCZOS), (w, 0))
    if not end: al = Image.new("L", (s, s), 255); al.paste(Image.open(f"{d}/extra_leaves_alpha.png").convert("L").resize((w, s), Image.LANCZOS), (0, 0)); out.putalpha(al)
    out.save(f"{OUT}/sapling{end}.webp", quality=82, method=6)

# a bush is several stems of it, leaning out from one foot
S = gltf("shrub_03")
for v, seed in (("a", 1), ("b", 2), ("c", 3)):
    r = np.random.default_rng(seed); ms = []
    for k in range(9): ring = 0 if k < 3 else 1; ms.append(turn(S["shrub_03_" + "abcd"[(k + seed) % 4]], r.uniform(0, 6.28), 0 if False else (.12 if not ring else .5) * r.uniform(.6, 1.3), r.uniform(.8, 1.15) * (1.1 - ring * .15), (r.uniform(-.04, .04), 0, r.uniform(-.04, .04))))
    m = join(ms); write("shrub", v, m, 2100, 330, .95 / m["p"][:, 1].max())
tex("shrub", "shrub_03", "shrub_03_diff_1k.jpg", "extra_Alpha.png", "shrub_03_nor_gl_1k.jpg")

W = gltf("weed_plant_02")
for v in "abc": m = W[f"weed_plant_02_{v}_LOD0"]; write("sprout", v, m, 420, 110, 1.0 / rad(m), stretch=1.5)
tex("sprout", "weed_plant_02", "weed_plant_02_diff_1k.jpg", "extra_Alpha.png", "weed_plant_02_nor_gl_1k.jpg")

# grass: every blade is a bent strip of the sheet
G = gltf("grass_medium_02")
for v in "ecd":
    m = G["grass_medium_02_" + v]; k = .95 / m["p"][:, 1].max(); write("blades", v, m, 0, 0, k, ready=dict(near=leaves_as_cards(m, 1, 6, .001), far=leaves_as_cards(m, 1, 3, .001)))
tex("blades", "grass_medium_02", "grass_medium_02_diff_1k.jpg", "extra_Alpha.png", "grass_medium_02_nor_gl_1k.jpg")
L = gltf("dead_tree_trunk_02")["dead_tree_trunk_02"]; print("log", L["p"].min(0), L["p"].max(0)); write("log", "a", dict(L, p=(L["p"] - (L["p"].min(0) + L["p"].max(0)) / 2).astype("f4")), 2600, 420, 1, solid=True)
tex("log", "dead_tree_trunk_02", "dead_tree_trunk_02_diff_1k.jpg", None, "dead_tree_trunk_02_nor_gl_1k.jpg", q=78)

Z = gltf("wooden_stool_01")["wooden_stool_01"]; write("stool", "a", Z, 1500, 300, 1, solid=True)
tex("stool", "wooden_stool_01", "wooden_stool_01_diff_1k.jpg", None, "wooden_stool_01_nor_gl_1k.jpg", size=512, q=80)
R = gltf("rock_moss_set_01")
for v in ("rock04", "rock03", "rock06"): m = R["rock_moss_set_01_" + v]; write("stone", v, m, 700, 130, 1 / rad(m), solid=True)
tex("stone", "rock_moss_set_01", "rock_moss_set_01_diff_1k.jpg", None, "rock_moss_set_01_nor_gl_1k.jpg", q=78)
O = gltf("single_root")["single_root"]; O = turn(dict(O, p=(O["p"] - [.05, 0, 1.17]).astype("f4")), np.pi / 2); write("root", "a", O, 900, 220, 1.05, solid=True)
tex("root", "single_root", "single_root_diff_1k.jpg", None, "single_root_nor_gl_1k.jpg", q=78)

# pictures for the plants that are still put together leaf by leaf (tree ferns, crowns, roof, vines, climbers)
def pick(a, box, diff, alpha, nx=1024):      # one leaf out of a sheet, as a cut-out
    d = f"{SRC}/{a}"; im = Image.open(f"{d}/textures/{diff}").convert("RGB").resize((nx, nx)); im.putalpha(Image.open(f"{d}/{alpha}").convert("L").resize((nx, nx))); im = im.crop(tuple(round(v * nx) for v in box))
    al = np.array(im.getchannel("A")); from scipy import ndimage as N; lab, k = N.label(al > 90); big = 1 + np.argmax(N.sum(al > 90, lab, range(1, k + 1))); keep = N.binary_dilation(lab == big, iterations=2); al = np.where(keep, al, 0).astype("u1"); im.putalpha(Image.fromarray(al)); return im.crop(im.getchannel("A").point(lambda v: 255 if v > 60 else 0).getbbox())
STRIP = .07
def card(name, size, im, bark):      # the bottom strip is bark: a stem on a leaf material samples that
    s = size; o = Image.new("RGBA", (s, s), (0, 0, 0, 0)); h = round(s * (1 - STRIP)); im = im.resize((s, h), Image.LANCZOS); o.paste(im, (0, 0)); top = round(s * (1 - STRIP * .8)); B = Image.open(os.path.join(OUT, "../textures/bark_diff.jpg")).convert("RGB").crop((0, 0, 300, 1024)).rotate(90, expand=True).resize((s, s - top), Image.LANCZOS) if bark else Image.new("RGB", (s, s - top), (200,) * 3); o.paste(B, (0, top)); o.save(f"{OUT}/{name}.webp", quality=84, method=6)
frond = pick("fern_02", (.29, .0, .49, .78), "fern_02_diff_1k.jpg", "extra_Alpha.png"); frond = frond.rotate(-3.5, Image.BICUBIC, expand=True); frond = frond.crop(frond.getchannel("A").point(lambda v: 255 if v > 60 else 0).getbbox()); print("frond", frond.size); card("frond", 512, frond, True)
leaves = []
for box in ((0, 0, .15, .42), (.15, 0, .345, .42), (.345, 0, .49, .42), (.49, 0, .66, .42), (.66, 0, .83, .42), (0, .5, .2, 1), (.2, .5, .38, 1), (.38, .5, .6, 1)):
    leaves.append(pick("island_tree_02", box, "island_tree_02_leaves_diff_1k.jpg", "extra_leaves_alpha.png"))
def spray(size=1024):
    from PIL import ImageDraw
    s = size; o = Image.new("RGBA", (s, s), (0, 0, 0, 0)); D = ImageDraw.Draw(o); r = np.random.default_rng(5); up = -np.pi / 2; put_ = []
    def lay(x, y, a, L, dark):
        im = leaves[r.integers(len(leaves))]; k = L / im.height; im = im.resize((max(2, round(im.width * k)), round(L)), Image.LANCZOS); pad = Image.new("RGBA", (round(L * 2.1),) * 2, (0, 0, 0, 0)); c = pad.width // 2; pad.paste(im, (c - im.width // 2, c - im.height)); pad = pad.rotate(-np.degrees(a - up), Image.BICUBIC)
        v = np.array(pad).astype("f4"); v[..., :3] *= dark; pad = Image.fromarray(v.clip(0, 255).astype("u1")); o.alpha_composite(pad, (0, 0), (0, 0)) if False else None
        X, Y = round(x - c), round(y - c); sx, sy = max(0, -X), max(0, -Y); o.alpha_composite(pad.crop((sx, sy, min(pad.width, s - X), min(pad.height, s - Y))), (max(0, X), max(0, Y)))
    def twig(x0, y0, a, L, n, w):
        x1, y1 = x0 + np.cos(a) * L, y0 + np.sin(a) * L; D.line([(x0, y0), (x1, y1)], fill=(92, 78, 52, 255), width=round(w))
        for i in range(1, n + 1):
            t = i / n; x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            for side in (-1, 1): lay(x, y, a + side * r.uniform(.7, 1.05), s * r.uniform(.15, .20), r.uniform(.62, 1.02))
        lay(x1, y1, a, s * .18, 1.08)
    m = s / 2
    twig(m, s * .80, up - .95, s * .30, 3, 7); twig(m, s * .80, up + .95, s * .30, 3, 7); twig(m, s * .56, up - .75, s * .30, 3, 6); twig(m, s * .56, up + .75, s * .30, 3, 6); twig(m, s * .99, up, s * .76, 7, 9); return o
sp = spray(); card("spray", 1024, sp, True)
leaf = pick("calathea_orbifolia_01", (.45, 0, .88, .45), "calathea_orbifolia_01_diff_1k.jpg", "extra_Alpha.png"); card("climber", 512, leaf, True)
# a dead leaf: the shape and the veins of a real one, with the green taken out so the layer's own brown shows
dead = pick("weed_plant_02", (.22, 0, .68, .28), "weed_plant_02_diff_1k.jpg", "extra_Alpha.png").rotate(-90, expand=True); g = np.array(dead).astype("f4"); y = g[..., :3].mean(-1); y = (y / np.percentile(y[g[..., 3] > 128], 80) * 200).clip(0, 255); g[..., :3] = y[..., None]; card("litter", 256, Image.fromarray(g.astype("u1")), False)

# plain cut-outs, for the creepers, the singing wall and the fern on the grave
one = pick("anthurium_botany_01", (.75, .40, .97, .97), "anthurium_botany_01_diff_1k.jpg", "extra_Alpha.png"); one.resize((192, 384), Image.LANCZOS).save(f"{OUT}/leaf.webp", quality=84, method=6)
frond.resize((192, 768), Image.LANCZOS).save(f"{OUT}/cutfern.webp", quality=84, method=6)
open(f"{OUT}/plants.bin", "wb").write(b"".join(BIN)); json.dump(INDEX, open(f"{OUT}/plants.json", "w"), separators=(",", ":"))
