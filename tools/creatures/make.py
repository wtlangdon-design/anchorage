"""The two animals of the first world, sculpted in numbers: no downloads, nobody else's model.

  python3 tools/creatures/make.py            writes assets/creatures/*.bin and creatures.json

Each is a smooth union of fat capsules (a distance field), a little roughness laid on it, turned into triangles
(marching cubes), thinned, and then dressed: plates on the ashwaiter, hanging moss on the grazer. Needs numpy,
scikit-image, trimesh, fast-simplification. world/creatures.js reads the result.
"""
import json, os, sys
import numpy as np
from skimage import measure
import fast_simplification as fs
OUT = os.path.join(os.path.dirname(__file__), "..", "..", "assets", "creatures")
rng = np.random.default_rng(7)

def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def chain(P, pts):
    """distance to a run of spheres, each joined to the next: pts are (x, y, z, radius)"""
    d = None
    for a, b in zip(pts[:-1], pts[1:]):
        a, b = np.array(a, float), np.array(b, float); ab = b[:3] - a[:3]; t = np.clip(((P - a[:3]) @ ab) / max(1e-9, ab @ ab), 0, 1)
        q = np.linalg.norm(P - (a[:3] + t[..., None] * ab), axis=-1) - (a[3] + t * (b[3] - a[3])); d = q if d is None else smin(d, q, min(a[3], b[3]) * .35 + 1e-4)
    return d
def spline(pts, n):
    """a smooth run through some points"""
    from scipy.interpolate import CubicSpline
    p = np.array(pts, float); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p[:, :3], axis=0), axis=1))]; return CubicSpline(t, p)(np.linspace(0, t[-1], n))
def ball(P, c, r): q = (P - np.array(c)) / np.array(r); k = np.linalg.norm(q, axis=-1); return (k - 1) * min(r)
def noise(P, f, s=0.):
    x, y, z = P[..., 0] * f + s, P[..., 1] * f + s * 1.7, P[..., 2] * f - s
    return (np.sin(x + 1.3 * np.sin(z * .7)) * np.sin(y * 1.2 + 2) + .5 * np.sin(x * 2.3 + z * 1.9 + 1.1 * np.sin(y * 1.7)) + .25 * np.sin(y * 4.1 + x * 3.3) * np.sin(z * 4.7)) / 1.75
def mesh(f, lo, hi, step, target):
    lo, hi = np.array(lo, float), np.array(hi, float); n = np.ceil((hi - lo) / step).astype(int); ax = [lo[i] + np.arange(n[i]) * step for i in range(3)]
    G = np.stack(np.meshgrid(*ax, indexing="ij"), -1); D = np.concatenate([f(G[i:i + 24]) for i in range(0, n[0], 24)], 0)
    v, t, _, _ = measure.marching_cubes(D, 0, spacing=(step,) * 3); v += lo; t = t[:, ::-1] if False else t
    if len(t) > target: v, t = fs.simplify(v.astype(np.float32), t.astype(np.int32), target_reduction=1 - target / len(t))
    return v.astype(float), t.astype(int), grad(f, v.astype(float), step)
def grad(f, v, e):
    g = np.stack([f(v + np.eye(3)[i] * e) - f(v - np.eye(3)[i] * e) for i in range(3)], -1); return g / np.maximum(1e-9, np.linalg.norm(g, axis=-1, keepdims=True))
def facing(v, t, n):
    """every triangle wound so that its front is outside"""
    c = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); bad = (c * n[t].mean(1)).sum(1) < 0; t = t.copy(); t[bad] = t[bad][:, ::-1]; return t
def hollow(f, v, n, r):
    """how much light gets into each place: 1 open, 0 shut in"""
    return np.clip(sum(f(v + n * r * k) / (r * k) for k in (.35, .7, 1.0)) / 3, 0, 1) ** .8

class Parts:
    def __init__(self): self.v, self.n, self.c, self.w, self.t, self.k = [], [], [], [], [], 0
    def add(self, v, t, n, c, w=None):
        self.v.append(v); self.n.append(n); self.c.append(np.clip(c, 0, 1)); self.w.append(np.zeros((len(v), 4)) if w is None else w); self.t.append(np.asarray(t) + self.k); self.k += len(v)
    def write(self, name, index, limbs=False):
        v, n, c, w, t = (np.concatenate(a) for a in (self.v, self.n, self.c, self.w, self.t)); s = np.abs(v).max() / 32000
        b = [(v / s).round().astype("<i2").tobytes(), (n * 127).round().astype("i1").tobytes(), (c ** (1 / 2.2) * 255).round().astype("u1").tobytes()]
        if limbs: b.append((w * 255).round().clip(0, 255).astype("u1").tobytes())
        b = b"".join(b); b += b"\0" * (-len(b) % 4); b += t.astype("<u4").tobytes(); open(os.path.join(OUT, name + ".bin"), "wb").write(b)
        index[name] = {"n": len(v), "t": int(t.size), "scale": s, "limbs": limbs}; print(name, len(v), "corners", len(t), "triangles", len(b) // 1024, "KB")
lerp = lambda a, b, k: np.array(a) * (1 - k[:, None]) + np.array(b) * k[:, None]
sm = lambda a, b, x: (lambda k: k * k * (3 - 2 * k))(np.clip((x - a) / (b - a), 0, 1))

# ------------------------------------------------------------------ the ashwaiter
# About as long as a big dog, asleep in a ring: its back to the wall, its chin on its own hands, its tail round the lot.
R = .34
ang = lambda d, r=R, y=0.: (r * np.cos(np.radians(d)), y, -r * np.sin(np.radians(d)))
BACK = spline([(*ang(-38, .33, .17), .150), (*ang(-5, .35, .215), .205), (*ang(45, .35, .245), .240), (*ang(95, .35, .245), .245), (*ang(140, .35, .225), .225), (*ang(180, .36, .20), .195), (*ang(210, .375, .175), .150), (*ang(232, .40, .150), .118)], 34)
TAIL = spline([(*ang(-38, .33, .15), .125), (*ang(-58, .42, .10), .095), (*ang(-80, .52, .068), .066), (*ang(-104, .585, .05), .046), (*ang(-128, .60, .04), .030), (*ang(-146, .56, .035), .012)], 26)
def body(P):
    d = smin(chain(P, BACK[::3]), chain(P, TAIL[::3]), .07)
    d = smin(d, ball(P, (.20, .13, .22), (.15, .125, .13)), .06)                                   # the thigh, folded
    d = smin(d, chain(P, [(.16, .07, .30, .055), (.03, .045, .36, .045), (-.05, .035, .385, .036)]), .03)   # a hind foot
    d = smin(d, ball(P, (-.285, .13, .17), (.125, .12, .125)), .07)                                 # the shoulder
    for a in ([(-.30, .10, .24, .068), (-.235, .055, .40, .056), (-.10, .050, .475, .060), (-.03, .044, .485, .052)], [(-.34, .09, .20, .06), (-.35, .05, .38, .05), (-.24, .045, .485, .054), (-.165, .040, .515, .048)]): d = smin(d, chain(P, a), .03)
    return np.maximum(d + .006 * noise(P, 26) + .010 * noise(P, 9, 3), -(P[..., 1] - .004))
# its head: lying along its hands, nose toward +x. The head is its own piece, about its own middle
H0 = np.array([-.17, .145, .445])
def head(P):
    d = chain(P, [(-.10, .012, -.045, .100), (-.02, .018, .0, .104), (.07, .0, .022, .080), (.15, -.028, .034, .056), (.215, -.046, .038, .040)])
    d = smin(d, ball(P, (.0, .060, .012), (.10, .046, .074)), .03); d = smin(d, chain(P, [(-.01, -.055, .0, .050), (.10, -.066, .024, .038), (.17, -.072, .034, .026)]), .02)   # brow, jaw
    for s in (-1, 1): d = smin(d, ball(P, (.012, .050, s * .072), (.052, .046, .030)), .018); d = np.maximum(d, -ball(P, (.044, .040, s * .101), (.033, .029, .024)))           # round the eye
    d = np.maximum(d, -(np.abs(P[..., 1] + .062 + .12 * np.maximum(0, P[..., 0] - .05) - .010) - .0035 + 10 * np.maximum(0, .035 - P[..., 0])))                                  # where its mouth shuts
    for s in (-1, 1): d = np.maximum(d, -ball(P, (.248, -.040, .038 + s * .017), (.016, .010, .008)))
    return d + .0035 * noise(P, 40) + .004 * noise(P, 15, 5)
HIDE, DARK, ASH, SKIN = (.150, .098, .066), (.030, .022, .017), (.27, .258, .238), (.215, .135, .100)
def coat(v, n, lit, top=1., base=HIDE):
    k = np.clip(n[:, 1] * 1.5 - .42 + .45 * noise(v, 11, 2) + .25 * noise(v, 34, 1), 0, 1) * top; c = lerp(base, SKIN, np.clip(.45 + .6 * noise(v, 7), 0, 1)); c = lerp(DARK, c[0] * 0 + 1, np.ones(len(v))) * 0 + c; c = c * (.22 + .78 * lit[:, None]); return c * (1 - k[:, None]) + np.array(ASH) * k[:, None] * (.55 + .45 * lit[:, None]) * (.82 + .25 * noise(v, 60)[:, None])
def onto(f, c, d):
    """from a point inside, outward, to the skin"""
    a, b = np.zeros(len(c)), np.full(len(c), .5)
    for _ in range(26): m = (a + b) / 2; i = f(c + d * m[:, None]) < 0; a = np.where(i, m, a); b = np.where(i, b, m)
    return c + d * a[:, None]
def plates(out, f, line, rows, across, spread, size, top=1.):
    """overlapping plates, laid like slates, each pointing at the tail"""
    line = np.asarray(line); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line[:, :3], axis=0), axis=1))]
    for i in range(rows):
        u = L[-1] * (i + .5) / rows; p = np.array([np.interp(u, L, line[:, j]) for j in range(4)]); a = np.array([np.interp(min(L[-1], u + .01), L, line[:, j]) - np.interp(max(0, u - .01), L, line[:, j]) for j in range(3)]); a /= np.linalg.norm(a)
        up = np.array([0, 1., 0]); up -= a * (a @ up); up /= np.linalg.norm(up); out_ = np.cross(a, up); k = max(1, int(round(across * p[3] / line[:, 3].max()))); w = size * (.55 + .45 * p[3] / line[:, 3].max())
        for j in range(k):
            s = ((j + (.5 if i % 2 else 0)) / max(1, k - .5) * 2 - 1) * spread; r = up * np.cos(s) + out_ * np.sin(s); q = onto(f, p[None, :3], r[None])[0]; n = grad(f, q[None], .004)[0]; b = a - n * (a @ n); b /= np.linalg.norm(b); b = b * np.cos(.16 * (rng.random() - .5)) + np.cross(n, b) * np.sin(.3 * (rng.random() - .5)); b /= np.linalg.norm(b); side = np.cross(n, b); z = w * (.88 + .26 * rng.random())
            # a slate: narrow where it is fixed, widest past the middle, coming to a blunt point, ridged and lifting at the tip
            E = [(-.75, 0), (-.55, .42), (-.05, .60), (.42, .50), (.78, .24), (.96, 0), (.78, -.24), (.42, -.50), (-.05, -.60), (-.55, -.42)]; v = [q + n * (.012 + .016) * 1.0 + b * .1 * z]; lift = lambda e: .003 + .009 * max(0, e + .2) ** 1.3
            for ex, ey in E: v.append(q + b * ex * z + side * ey * z + n * (lift(ex) - .020 * abs(ey) ** 2 * 1.4)); 
            v.append(q + b * .5 * z + n * (lift(.5) + .010)); m = len(E); under = [x - n * .012 for x in v[1:m + 1]]; v = np.array(v + under); t = []
            for e in range(m): g = (e + 1) % m; c0 = m + 1 if E[e][0] > -.1 and E[g][0] > -.1 else 0; t.append((c0, 1 + e, 1 + g)); t += [(1 + e, m + 2 + e, 1 + g), (1 + g, m + 2 + e, m + 2 + g)]
            t += [(0, 3, m + 1), (0, m + 1, 9)]; t = np.array(t); nn = np.zeros_like(v); fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); flip = (fn @ n) < 0; t[:][flip] = t[flip][:, ::-1]; fn[flip] *= -1
            for e in range(3): np.add.at(nn, t[:, e], fn)
            nn /= np.maximum(1e-12, np.linalg.norm(nn, axis=1, keepdims=True)); nn[m + 2:] = -n * .3 + nn[1:m + 1] * .7
            tone = .75 + .5 * rng.random(); old = np.array([.20, .150, .112]) * tone; c = np.tile(old, (len(v), 1)); c[1:m + 1] *= np.array([.45, .6, .85, 1.1, 1.35, 1.55, 1.35, 1.1, .85, .6])[:, None]; c[m + 2:] = .02; kk = np.clip(nn[:, 1:2] * 1.4 - .75 + .9 * (rng.random((len(v), 1)) - .35), 0, 1) * top * (.5 + .7 * rng.random()); kk[m + 2:] = 0; out.add(v, t, nn, c * (1 - kk) + np.array(ASH) * kk * .9)
def claw(out, p, d, up, l, r):
    """a digging claw: long, hooked, pale at the tip"""
    d, up = np.array(d, float) / np.linalg.norm(d), np.array(up, float); s = np.cross(d, up); s /= np.linalg.norm(s); up = np.cross(s, d); v, n, c, t = [], [], [], []; K, M = 9, 8
    for i in range(K):
        u = i / (K - 1); o = np.array(p) + d * l * u + up * (.20 * l * np.sin(u * 2.2) - .34 * l * u * u); rr = r * (1 - u) ** .7 + .0008
        for j in range(M): a = j / M * 2 * np.pi; q = s * np.cos(a) * .72 + up * np.sin(a); v.append(o + q * rr); n.append(q); c.append(np.array([.11, .085, .065]) * (1 - u) + np.array([.50, .44, .35]) * u)
        if i: t += [x for j in range(M) for x in (((i - 1) * M + j, (i - 1) * M + (j + 1) % M, i * M + j), ((i - 1) * M + (j + 1) % M, i * M + (j + 1) % M, i * M + j))]
    v, n = np.array(v), np.array(n); n /= np.linalg.norm(n, axis=1, keepdims=True); out.add(v, facing(v, np.array(t), n), n, np.array(c))
def ashwaiter(index):
    o = Parts(); v, t, n = mesh(body, (-.72, -.01, -.68), (.72, .56, .68), .0085, 13000); o.add(v, facing(v, t, n), n, coat(v, n, hollow(body, v, n, .07), .75))
    plates(o, body, BACK, 30, 13, 1.50, .060); plates(o, body, TAIL[3:], 24, 7, 1.5, .042, .7)
    for (x, z), a in (((-.005, .492), .05), ((-.145, .522), .25)):
        for i in range(4): s = (i - 1.5); claw(o, (x + .02 - abs(s) * .008, .040, z + s * .021), (np.cos(a + s * .16), -.10, np.sin(a + s * .16)), (0, 1, 0), .088 - abs(s) * .010, .0105)
    for i in range(3): claw(o, (-.072, .032, .372 + i * .018), (-1, -.15, (i - 1) * .2), (0, 1, 0), .042, .008)
    o.write("ashwaiter", index)
    o = Parts(); v, t, n = mesh(head, (-.24, -.16, -.16), (.30, .15, .18), .0046, 6500); o.add(v, facing(v, t, n), n, coat(v, n, hollow(head, v, n, .035), .62))
    ridge = spline([(-.145, .010, -.05, .098), (-.06, .020, -.02, .105), (.02, .020, .004, .104), (.085, .0, .024, .080), (.14, -.022, .034, .060)], 12)[::-1]; plates(o, head, ridge, 7, 5, .80, .036, .9)
    for s in (-1, 1):       # ears like two dry leaves, laid back
        e = np.array([(-.050, .070, s * .070), (-.085, .110, s * .100), (-.150, .120, s * .112), (-.175, .100, s * .100), (-.130, .082, s * .092), (-.110, .104, s * .090)]); nn = np.tile(np.array([-.2, .6, s * .77]), (6, 1)); tt = np.array([(0, 1, 5), (1, 2, 5), (2, 3, 5), (3, 4, 5), (4, 0, 5)]); cc = np.tile(np.array([.19, .125, .095]), (6, 1)); cc[5] *= .35; o.add(e, tt, nn, cc); o.add(e - nn * .003, tt[:, ::-1], -nn, cc * .8)
        for i in range(7):  # whiskers
            a = np.array([.185 + .006 * (i % 3), -.040 - .006 * (i // 3), .036 + s * .034]); d = np.array([.35 - .2 * (i % 3), -.10 + .13 * (i // 3) - .1, s * 1.]); d /= np.linalg.norm(d); w = np.array([0, .0011, 0]); m = a + d * .07 - np.array([0, .004, 0]); b = a + d * (.12 + .02 * (i % 2)) - np.array([0, .022, 0]); q = np.array([a - w, a + w, m - w * .7, m + w * .7, b]); nn = np.tile([0, 1., 0], (5, 1)); tt = np.array([(0, 2, 1), (1, 2, 3), (2, 4, 3)]); o.add(q, np.r_[tt, tt[:, ::-1]], nn, np.full((5, 3), .30))
    o.write("ashwaiter_head", index)

# ------------------------------------------------------------------ the grazer
# Eleven metres at the back, on four long legs, with a neck that comes down to the ground. Facing +x.
SP = [(-4.5, 8.55, 0, 1.00), (-3.2, 8.95, 0, 1.62), (-1.2, 9.05, 0, 1.95), (1.0, 9.35, 0, 2.05), (2.9, 9.85, 0, 1.85), (4.3, 10.15, 0, 1.42)]
NECK = [(4.0, 10.1, 0, 1.38), (5.6, 10.65, 0, 1.00), (7.1, 10.35, 0, .78), (8.3, 9.1, 0, .62), (9.0, 7.3, 0, .52), (9.35, 5.5, 0, .46), (9.6, 4.25, 0, .47)]
SKULL = [(9.55, 4.35, 0, .50), (9.85, 3.75, 0, .54), (10.25, 2.95, 0, .40), (10.60, 2.25, 0, .32), (10.78, 1.85, 0, .29)]
TAILG = [(-4.3, 8.7, 0, .85), (-5.5, 8.1, 0, .48), (-6.5, 6.7, 0, .30), (-7.0, 5.0, 0, .20), (-7.05, 3.5, 0, .11)]
def leg(s, fore):
    return [(2.9, 9.0, s * 1.05, 1.22), (3.15, 7.4, s * 1.38, .98), (3.0, 5.6, s * 1.48, .62), (2.85, 4.55, s * 1.50, .56), (2.80, 3.9, s * 1.50, .42), (2.78, 1.6, s * 1.50, .33), (2.84, .70, s * 1.50, .42)] if fore else \
           [(-2.9, 8.5, s * 1.0, 1.34), (-2.55, 7.1, s * 1.36, 1.06), (-2.35, 5.7, s * 1.46, .66), (-2.75, 4.35, s * 1.48, .46), (-3.15, 3.5, s * 1.48, .44), (-3.05, 1.6, s * 1.48, .33), (-2.95, .70, s * 1.48, .42)]
def grazer_(P):
    d = smin(chain(P, SP), ball(P, (.4, 8.1, 0), (2.9, 1.55, 1.75)), .9); d = smin(d, chain(P, NECK), .8); d = smin(d, chain(P, SKULL), .22); d = smin(d, chain(P, TAILG), .5)
    d = smin(d, chain(P, [(-3.6, 10.35, 0, .28), (-1.2, 11.0, 0, .34), (1.2, 11.5, 0, .46), (3.0, 11.75, 0, .46), (4.6, 11.5, 0, .25)]), .8)                 # the ridge of its back
    for s in (-1, 1):
        for fore in (0, 1):
            l = leg(s, fore); d = smin(d, chain(P, l), .42); fx, fz = l[-1][0], l[-1][2]; d = smin(d, ball(P, (fx + .12, .34, fz), (.74, .40, .66)), .28)
            for i in range(3): a = (i - 1) * .62; d = smin(d, ball(P, (fx + .12 + .62 * np.cos(a), .20, fz + .60 * np.sin(a)), (.24, .22, .17)), .07)
        d = smin(d, ball(P, (10.02, 3.62, s * .42), (.20, .24, .16)), .12); d = np.maximum(d, -ball(P, (10.06, 3.58, s * .60), (.10, .12, .08)))       # the eye, and the bone over it
    folds = .035 * np.sin(P[..., 1] * 5.2 + 1.2 * np.sin(P[..., 0] * 1.3)) * sm(4.4, 6.5, P[..., 0]) * sm(3.6, 5.0, P[..., 1])
    return np.maximum(d + .050 * noise(P, 1.9) + .022 * noise(P, 5.5, 2) + folds, -(P[..., 1] - .02))
# how each place moves: neck, tail, and for the moss, how loosely it hangs
def sway(v): w = np.zeros((len(v), 4)); w[:, 0] = sm(4.2, 9.6, v[:, 0] + np.maximum(0, 9 - v[:, 1]) * .5 * (v[:, 0] > 7)) * (v[:, 0] > 4.2); w[:, 1] = sm(-4.6, -7.2, v[:, 0] - np.maximum(0, 7 - v[:, 1]) * .25 * (v[:, 0] < -5.6)) * (v[:, 0] < -4.2); return w
def grazer(index):
    for name, target, strands in (("grazer", 8200, 330), ("grazer_far", 1500, 70)):
        o = Parts(); v, t, n = mesh(grazer_, (-7.6, -.05, -3.0), (11.4, 12.6, 3.0), .085, target); lit = hollow(grazer_, v, n, .9); hide = lerp((.078, .062, .042), (.140, .108, .072), np.clip(.5 + .8 * noise(v, 1.1, 4), 0, 1)); belly = sm(.1, -.7, n[:, 1]) * sm(5.5, 7.5, v[:, 1]); hide = lerp((0, 0, 0), (1, 1, 1), np.ones(len(v))) * hide * (1 + .55 * belly[:, None])
        moss = np.clip(n[:, 1] * 1.3 - .35 + .7 * noise(v, .9, 6) + .35 * noise(v, 3.1), 0, 1) * sm(6.5, 9.5, v[:, 1]); c = hide * (1 - moss[:, None]) + lerp((.060, .085, .022), (.120, .135, .040), np.clip(.5 + .7 * noise(v, 2.3, 9), 0, 1)) * moss[:, None]; mud = sm(3.2, .2, v[:, 1]); c = c * (1 - .55 * mud[:, None]) * (.30 + .70 * lit[:, None]); o.add(v, facing(v, t, n), n, c, sway(v))
        for s in (-1, 1):   # an eye, wet and dark
            k = np.array([(np.sin(a) * np.cos(b), np.cos(a), np.sin(a) * np.sin(b)) for a in np.linspace(0, np.pi, 7) for b in np.linspace(0, 2 * np.pi, 9)]); tt = np.array([x for i in range(6) for j in range(8) for x in ((i * 9 + j, i * 9 + j + 1, i * 9 + j + 9), (i * 9 + j + 1, i * 9 + j + 10, i * 9 + j + 9))]); vv = np.array([10.06, 3.58, s * .535]) + k * .105; o.add(vv, facing(vv, tt, k), k, np.full((63, 3), .006), sway(vv))
        # what hangs off it: moss along the belly, the throat and the elbows, in strands
        P = np.array([((x := rng.uniform(-3.6, 9.2)), 0, 0) for _ in range(strands)]); line = np.array(SP + NECK[1:]); line = line[np.argsort(line[:, 0])]
        for i, (x, _, _) in enumerate(P):
            cy, r = np.interp(x, line[:, 0], line[:, 1]), np.interp(x, line[:, 0], line[:, 3]); a = rng.normal(0, .55); q = np.array([[x, cy, 0]]) + 0; d = np.array([[0, -np.cos(a), np.sin(a)]]); p = None; b = np.linspace(0, 5, 90); on_ = grazer_(q + d * b[:, None]); j = np.argmax(on_ > 0); 
            if j == 0: continue
            p = (q + d * b[j])[0]; L = rng.uniform(.5, 1.7) * (1.15 if x < 4 else .75) * (1.5 if strands < 100 else 1); w = rng.uniform(.035, .085) * (2.2 if strands < 100 else 1); f = rng.uniform(0, np.pi); sd = np.array([np.cos(f), 0, np.sin(f)]); ks = (0, .45, 1) if strands < 100 else (0, .3, .65, 1); vv, ww = [], []; b0 = sway(p[None])[0]
            for u in ks:
                for e in ((-1, 1) if u < 1 else (0,)): vv.append(p + np.array([.10 * np.sin(u * 4 + i), .06 - L * u, .08 * np.sin(u * 3 + i * 2)]) + sd * e * w * (1 - .6 * u)); z = b0.copy(); z[2] = u; z[3] = rng.random() if False else (i * .618) % 1; ww.append(z)
            tt = []; m = len(ks) - 1
            for k in range(m - 1): tt += [(2 * k, 2 * k + 1, 2 * k + 2), (2 * k + 1, 2 * k + 3, 2 * k + 2)]
            tt.append((2 * m - 2, 2 * m - 1, 2 * m)); tt = np.array(tt); vv = np.array(vv); nn = np.tile(np.cross(sd, [0, 1, 0]) * .5 + np.array([0, .5, 0]), (len(vv), 1)); nn /= np.linalg.norm(nn, axis=1, keepdims=True); g = np.array([.085, .105, .032]) * rng.uniform(.6, 1.3); cc = np.array([g * (.45 + .8 * z[2]) for z in ww]); o.add(vv, np.r_[tt, tt[:, ::-1]], nn, cc, np.array(ww))
        o.write(name, index, True)
# One of their young, lying down asleep: legs folded under it, its neck laid back along its own side. About three metres.
def calf_(P):
    d = chain(P, [(-1.02, .50, 0, .34), (-.55, .60, 0, .52), (0, .62, 0, .58), (.52, .66, 0, .52), (.92, .70, 0, .36)]); d = smin(d, chain(P, [(-.5, 1.02, 0, .10), (.1, 1.12, 0, .13), (.65, 1.12, 0, .10)]), .28)
    d = smin(d, chain(P, [(.86, .74, 0, .34), (1.30, .74, .10, .25), (1.58, .58, .42, .205), (1.50, .40, .84, .185), (1.12, .29, 1.06, .175), (.72, .24, 1.06, .170)]), .20)
    d = smin(d, chain(P, [(.72, .25, 1.06, .175), (.46, .22, 1.02, .190), (.16, .165, .95, .135), (-.06, .135, .91, .110)]), .07); d = smin(d, ball(P, (.47, .36, .98), (.12, .075, .11)), .05)
    for s in (-1, 1):
        d = smin(d, ball(P, (-.66, .42, s * .40), (.44, .36, .22)), .14); d = smin(d, chain(P, [(-.32, .16, s * .58, .13), (-.78, .11, s * .64, .095), (-1.02, .10, s * .60, .11)]), .07)
        d = smin(d, ball(P, (.56, .42, s * .38), (.28, .34, .20)), .12); d = smin(d, chain(P, [(.72, .20, s * .46, .12), (.98, .12, s * .50, .10), (.60, .09, s * .62, .085), (.38, .09, s * .62, .10)]), .06)
    d = smin(d, chain(P, [(-1.10, .48, 0, .20), (-1.42, .30, -.10, .12), (-1.60, .12, -.34, .08), (-1.52, .07, -.66, .045)]), .12)
    d = smin(d, chain(P, [(.36, .36, 1.13, .035), (.30, .36, 1.20, .03), (.20, .33, 1.24, .012)]), .03)
    return np.maximum(d + .018 * noise(P, 6.5) + .008 * noise(P, 17, 2) + .010 * np.sin(P[..., 0] * 21) * sm(1.0, 1.4, P[..., 0]), -(P[..., 1] - .01))
def calf(index):
    o = Parts(); v, t, n = mesh(calf_, (-1.85, -.03, -1.0), (1.95, 1.40, 1.40), .024, 9000); lit = hollow(calf_, v, n, .22); hide = lerp((.060, .044, .027), (.115, .082, .048), np.clip(.5 + .8 * noise(v, 3.4, 4), 0, 1)); pale = sm(.2, -.6, n[:, 1])
    spots = np.clip(2.2 * noise(v, 9, 3) - .9, 0, 1) * sm(.5, .9, v[:, 1]); c = hide * (1 + .5 * pale[:, None]) * (1 - .45 * spots[:, None]) * (.26 + .74 * lit[:, None])
    shut = np.exp(-((v[:, 0] - .37) ** 2 + (v[:, 1] - .30 - .25 * (v[:, 0] - .37) ** 2) ** 2 * 60) / .006) * (v[:, 2] > 1.02); c *= (1 - .85 * np.clip(shut, 0, 1))[:, None]; o.add(v, facing(v, t, n), n, c); o.write("calf", index)
if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True); index = {}; ashwaiter(index); grazer(index); calf(index); json.dump(index, open(os.path.join(OUT, "creatures.json"), "w"), indent=1)
