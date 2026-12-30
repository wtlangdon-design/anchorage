# Raman's drawings. She drew the clearing below camp four over and over, and no two agree.
# Each begins as a view of that clearing in the game itself and is then drawn again by hand: strokes that
# follow the shape of the thing, one after another, darker where it is darker, stopping short of the edges.
#   python3 tools/drawings/draw.py <view.png> <out.jpg> <seed> [hand 0..1]      hand: how far hers has gone
import sys, cv2, numpy as np
def draw(src, out, seed, hand=0.0, W=1536, size=1024):
    R = np.random.default_rng(seed); im = cv2.imread(src); H = int(W * 3 / 4); h, w = im.shape[:2]; k = min(w, int(h * 4 / 3)); im = im[:, (w - k) // 2:(w - k) // 2 + k]; im = cv2.resize(im, (W, H), interpolation=cv2.INTER_CUBIC)
    for _ in range(2): im = cv2.bilateralFilter(im, 7, 28, 5)
    g = cv2.cvtColor(im, cv2.COLOR_BGR2LAB)[:, :, 0].astype(np.float32) / 255
    if hand:                                                  # her lines lean, and what she saw has started to slide
        y, x = np.mgrid[0:H, 0:W].astype(np.float32); n = lambda s: cv2.GaussianBlur(R.normal(size=(H, W)).astype(np.float32), (0, 0), s) * s * 3.5
        g = cv2.remap(g, x + n(90) * 26 * hand, y + n(110) * 16 * hand, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    local = cv2.GaussianBlur(g, (0, 0), 70); g = np.clip(.5 + (g - local) * 1.15 + (local - local.mean()) * .95, 0, 1); lo, hi = np.percentile(g, [3, 93]); tone = (np.clip((g - lo) / (hi - lo), 0, 1) ** .82).astype(np.float32)
    # which way things run
    s = cv2.GaussianBlur(tone, (0, 0), 1.6); gx, gy = cv2.Sobel(s, cv2.CV_32F, 1, 0), cv2.Sobel(s, cv2.CV_32F, 0, 1); a, b, c = [cv2.GaussianBlur(v, (0, 0), 3.6) for v in (gx * gx, gx * gy, gy * gy)]; th = .5 * np.arctan2(2 * b, a - c) + np.pi / 2; coh = np.sqrt((a - c) ** 2 + 4 * b * b) / (a + c + 1e-6)
    paper = np.ones((H, W), np.float32); acc = np.zeros((H, W), np.float32)
    y, x = np.mgrid[0:H, 0:W]; u, v = x / W, y / H; wob = cv2.GaussianBlur(R.normal(size=(H, W)).astype(np.float32), (0, 0), 40) * 40 * 3
    edge = np.minimum(np.minimum(u, 1 - u) * W, np.minimum(v, 1 - v) * H) + wob * 22; keep = np.clip((edge - 34) / 95, 0, 1)          # she never took it to the edge of the sheet
    def strokes(n, want, ln, wd, al, follow=1.0, base=-.95, spread=.16):
        layer = np.zeros((H, W), np.uint8); tot = np.zeros((H, W), np.float32); batch = 0
        px, py = R.uniform(0, W, n), R.uniform(0, H, n); r = R.uniform(size=n)
        for i in range(n):
            X, Y = px[i], py[i]; q = want[int(Y), int(X)]
            if r[i] > q: continue
            L = ln * R.uniform(.5, 1.5); pts = [(X, Y)]; d0 = None; hx = base + R.normal() * spread
            for _ in range(int(L / 5)):
                iy, ix = int(Y), int(X); t = th[iy, ix]; 
                if follow and coh[iy, ix] > .25: d = t
                else: d = hx
                if d0 is not None and np.cos(d - d0) < 0: d += np.pi
                if d0 is not None: d = d0 + np.clip(np.arctan2(np.sin(d - d0), np.cos(d - d0)), -.35, .35)
                d0 = d; X += np.cos(d) * 5; Y += np.sin(d) * 5
                if not (0 <= X < W and 0 <= Y < H) or want[int(Y), int(X)] < .04: break
                pts.append((X, Y))
            if len(pts) < 3: continue
            p = (np.array(pts) * 16).astype(np.int32); cv2.polylines(layer, [p], False, int(255 * np.clip(al * R.uniform(.6, 1.25), 0, 1)), max(1, int(round(wd * R.uniform(.6, 1.5)))), cv2.LINE_AA, 4); batch += 1
            if batch % 260 == 0: tot = 1 - (1 - tot) * (1 - layer.astype(np.float32) / 255); layer[:] = 0
        return 1 - (1 - tot) * (1 - layer.astype(np.float32) / 255)
    dark = 1 - tone
    ink = lambda A, B: 1 - (1 - A) * (1 - B)
    acc = strokes(15000, np.clip((dark - .22) * 1.0, 0, 1) * keep, 60, 1.5, .26, 0, -.95)                                            # first the shade, all one way
    acc = ink(acc, strokes(26000, np.clip((dark - .34) * 1.5, 0, 1) * keep, 46, 1.6, .34))                                             # then along the thing itself
    acc = ink(acc, strokes(20000, np.clip((dark - .58) * 2.8, 0, 1) * keep, 38, 2.3, .62))                                             # then the blacks, leaned on
    d = cv2.GaussianBlur(tone, (0, 0), 1.3) - .985 * cv2.GaussianBlur(tone, (0, 0), 2.6); line = np.clip(-d * 26 - .16, 0, 1); line *= np.clip(cv2.GaussianBlur(R.normal(size=(H, W)).astype(np.float32), (0, 0), 9) * 9 * 3.5 * .5 + .85, .25, 1) * keep
    acc = ink(acc, line * .85)
    rub = cv2.GaussianBlur(dark * keep, (0, 0), 16) * .26; tooth = cv2.GaussianBlur(R.normal(size=(H, W)).astype(np.float32), (0, 0), .9); tooth = tooth / tooth.std(); acc = np.clip(ink(acc * np.clip(.90 + tooth * .16, .45, 1.1), rub * np.clip(1 + tooth * .30, 0, 2)), 0, 1)
    # the sheet: old, handled, damp once
    fib = cv2.GaussianBlur(R.normal(size=(H, W)).astype(np.float32), (0, 0), 2) ; fib /= fib.std(); st = cv2.GaussianBlur(R.normal(size=(H, W)).astype(np.float32), (0, 0), 90); st = (st - st.min()) / (st.max() - st.min()); P = np.stack([np.full((H, W), k, np.float32) for k in (166, 196, 208)], 2) * (1 + fib * .012 + (st - .5) * .16)[..., None]
    for _ in range(3):
        cx, cy, r0 = R.uniform(0, W), R.uniform(0, H), R.uniform(70, 260); q = np.hypot(x - cx, y - cy) + wob * 7; P *= (1 - .10 * np.exp(-((q - r0) / 7) ** 2) - .035 * (q < r0))[..., None]
    P *= (1 - .22 * np.clip(1 - np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)) * 14, 0, 1) ** 2)[..., None]
    I = np.array([30, 33, 40], np.float32); o = P * (1 - acc[..., None]) + I * acc[..., None]; o = cv2.resize(o, (size, size * 3 // 4), interpolation=cv2.INTER_AREA); cv2.imwrite(out, np.clip(o, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 74])
if __name__ == "__main__": draw(sys.argv[1], sys.argv[2], int(sys.argv[3]), float(sys.argv[4]) if len(sys.argv) > 4 else 0)
