// world/hand.js — writing, by hand. Nobody out here had a printer.
//
// Every letter is a few strokes on a grid four wide and six high. `kind` is what it was done with:
// paint (a brush, loaded and then running dry), knife (straight cuts that overrun, with a pale lip
// where the wood or the metal is raw) or pen. `who` is whose hand it is: slant, size and shake.
// Nothing here draws from the world's random numbers.
const G = { A: "06 20 46;14 34", B: "00 06;00 30 41 42 33 03;33 44 45 36 06", C: "41 30 10 01 05 16 36 45", D: "00 06;00 20 41 45 26 06", E: "40 00 06 46;03 33", F: "40 00 06;03 33", G: "41 30 10 01 05 16 36 45 43 23", H: "00 06;40 46;03 43", I: "10 16", J: "30 35 26 16 05", K: "00 06;40 03 46", L: "00 06 46", M: "06 00 23 40 46", N: "06 00 46 40", O: "10 30 41 45 36 16 05 01 10", P: "06 00 30 41 42 33 03", Q: "10 30 41 45 36 16 05 01 10;34 47", R: "06 00 30 41 42 33 03;23 46", S: "41 30 10 01 02 13 33 44 45 36 16 05", T: "00 40;20 26", U: "00 05 16 36 45 40", V: "00 26 40", W: "00 16 22 36 40", X: "00 46;40 06", Y: "00 23 40;23 26", Z: "00 40 06 46",
  0: "10 30 41 45 36 16 05 01 10", 1: "01 10 16", 2: "01 10 30 41 42 06 46", 3: "01 10 30 41 42 33 44 45 36 16 05;13 33", 4: "36 30 04 44", 5: "40 00 03 33 44 45 36 06", 6: "30 01 05 16 36 45 44 33 03", 7: "00 40 16", 8: "13 02 01 10 30 41 42 33 13 04 05 16 36 45 44 33", 9: "43 13 02 01 10 30 41 45 26", ".": "15 16 26 15", ",": "16 07", "-": "13 33", "'": "10 11" };
const NARROW = { I: 2, 1: 2.2, ".": 1.6, ",": 1.6, "'": 1.4, " ": 2.4 };
const h = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + 4.7) * 43758.5453; return v - Math.floor(v); };
const hands = who => ({ slant: (h(who, 1) - .4) * .20, wide: .82 + h(who, 2) * .30, shake: .07 + h(who, 3) * .11, tall: .92 + h(who, 4) * .18, gap: 1.05 + h(who, 5) * .7 });

export function measure(text, size, who = 1){ const H = hands(who), u = size / 6; return [...text.toUpperCase()].reduce((a, c) => a + ((NARROW[c] || 4) + H.gap) * u * H.wide, 0); }
export function write(q, text, x, y, size, o = {}){
  const who = o.who || 1, st = o.steady, H = st === undefined ? hands(who) : { ...hands(who), slant: (h(who, 1) - .4) * .3 * (1 - st), shake: .015 + .42 * (1 - st), wide: .92, tall: 1, gap: 1.5 }, off = st === undefined ? 1 : (1 - st) * 2.4, u = size / 6, kind = o.kind || "paint", total = measure(text, size, who); let at = o.align === "center" ? x - total / 2 : x, load = 1; q.save(); q.lineCap = "round"; q.lineJoin = "round";
  [...text.toUpperCase()].forEach((ch, n) => { const seed = who * 91 + n * 17 + ch.charCodeAt(0), up = (h(seed, 6) - .5) * u * .7 * off, big = 1 + (h(seed, 7) - .5) * .12 * off;
    for(const [k, s] of (G[ch] || "").split(";").entries()){ if(!s) continue;
      const pts = s.split(" ").map((p, i) => { const gx = +p[0] - (ch === "I" || ch === "." || ch === "," || ch === "'" ? .2 : 0), gy = +p[1], j = H.shake * (kind === "knife" ? .8 : 1); return [at + (gx * H.wide * big + (6 - gy) * H.slant + (h(seed + i, k + 20) - .5) * j * 2) * u, y + ((gy - 6) * H.tall * big + (h(seed + i, k + 40) - .5) * j * 2) * u + up]; });
      if(kind === "knife") cuts(q, pts, u * (o.weight || .62), o, seed + k); else { brush(q, pts, u * (o.weight || (kind === "pen" ? .34 : 1.25)), o, seed + k, kind === "pen" ? 1 : load); load = load < (size < 40 ? .85 : .45) ? 1 : load - .05 - h(seed, 9) * .06; } }
    at += ((NARROW[ch] || 4) + H.gap) * u * H.wide; });
  q.restore(); return total;
}
// Round the corners off, the way a wrist does.
function flow(pts){ if(pts.length < 3) return walk(pts); const out = []; for(let i = 0; i < pts.length - 1; i++){ const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)]; for(let k = 0; k < 8; k++){ const t = k / 8, f = m => .5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t * t + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t * t * t); out.push([f(0), f(1)]); } } out.push(pts[pts.length - 1]); return out; }
function walk(pts){ const out = []; for(let i = 0; i < pts.length - 1; i++) for(let k = 0; k < 8; k++) out.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k / 8, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k / 8]); out.push(pts[pts.length - 1]); return out; }
function brush(q, pts, w, o, seed, load){
  const L = flow(pts), n = L.length; q.strokeStyle = q.fillStyle = o.colour || "#d8ccac";
  // several bristles side by side; the outer ones lift first as the paint runs out
  for(let b = -2; b <= 2; b++){ const dry = 1 - load + Math.abs(b) * .12; q.lineWidth = w * .46; q.globalAlpha = (o.alpha || .92) * (b ? .78 : 1); let on = false; q.beginPath();
    for(let i = 0; i < n; i++){ const t = i / (n - 1), a = i ? Math.atan2(L[i][1] - L[i - 1][1], L[i][0] - L[i - 1][0]) : Math.atan2(L[1][1] - L[0][1], L[1][0] - L[0][0]), k = b * w * .17 * (.85 + .3 * h(seed, i >> 2)), X = L[i][0] - Math.sin(a) * k, Y = L[i][1] + Math.cos(a) * k; if(t > .45 && h(seed + b * 7, i) < dry * t * .75){ on = false; continue; } if(on) q.lineTo(X, Y); else { q.moveTo(X, Y); on = true; } } q.stroke(); }
  if(o.drip && h(seed, 60) < o.drip){ const e = L[(n * .6) | 0], l = w * (2 + h(seed, 61) * 5); q.globalAlpha = .7; q.lineWidth = w * .24; q.beginPath(); q.moveTo(e[0], e[1]); q.lineTo(e[0] + w * .05, e[1] + l); q.stroke(); q.beginPath(); q.arc(e[0] + w * .05, e[1] + l, w * .2, 0, 7); q.fill(); }
}
function cuts(q, pts, w, o, seed){
  // long bends are cut as short straight ones, each a little past the last
  for(let i = 0; i < pts.length - 1; i++){ const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], l = Math.hypot(x1 - x0, y1 - y0) || 1, dx = (x1 - x0) / l, dy = (y1 - y0) / l, a = w * (.25 + h(seed, i) * .7), b = w * (.3 + h(seed, i + 9) * 1.1), sx = x0 - dx * a, sy = y0 - dy * a, ex = x1 + dx * b, ey = y1 + dy * b, mx = (sx + ex) / 2, my = (sy + ey) / 2, nx = -dy, ny = dx;
    const blade = (k, ox, oy, c, al) => { q.globalAlpha = al; q.fillStyle = c; q.beginPath(); q.moveTo(sx + ox, sy + oy); q.quadraticCurveTo(mx + nx * k + ox, my + ny * k + oy, ex + ox, ey + oy); q.quadraticCurveTo(mx - nx * k + ox, my - ny * k + oy, sx + ox, sy + oy); q.fill(); };
    blade(w * 1.15, w * .22, w * .26, o.lip || "#cdb48a", .55); blade(w * .95, 0, 0, o.colour || "#120d08", .96); if(h(seed, i + 20) < .3) blade(w * .4, nx * w * .9, ny * w * .9, o.colour || "#120d08", .55); }
}
