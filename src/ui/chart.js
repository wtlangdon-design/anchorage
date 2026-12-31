// ui/chart.js — the chart, and the fog-of-war reveal that feeds it.
//
// A sheet of paper that a person drew on as he walked. The world is a strip eight times as
// long as it is wide, so it is drawn the way the old road-books drew a road: in lengths, one
// under the next, each picking up at the letter where the last left off. The sheet is only
// ever as long as he has walked, so on the first day it is one short stretch in close detail,
// and it never shows him what is round the bend. Beyond the ink there is only paper.
//
// Three rules hold the whole thing together:
//
//  1. NOTHING HERE IS RANDOM. Every wobble in every stroke comes from hash2(), a pure integer
//     hash of the thing being drawn. The chart looks identical every time it is opened, and
//     the PNG you export is the chart you were looking at.
//  2. ONE RENDERER. drawChart() takes a context and a size and knows nothing about where it
//     is drawing. The export calls it at print size.
//  3. IT KNOWS WHAT HE KNOWS. Things are drawn because they are in his logbook, never because
//     they are in the world. There is one exception, and he did not draw it: see theOther().

import { LETHAL, K } from "../world/climate.js?v=57";
import { hash2 } from "../world/textures.js?v=57";

let config, story, S, manifest, storyMod, heightAt, dawnX, lane, plan, puddles;
let CELL, LX, LZ, GWX, GWZ;
let CH = null, fonts = null;

const T = (key, fallback) => (story && story.ui && story.ui[key]) || fallback;

export function initChart(cfg, storyArg, deps){
  config = cfg; story = storyArg;
  ({ S, manifest, storyMod, heightAt, dawnX } = deps);
  lane = deps.lane || (() => 0); plan = deps.plan || (() => ({ fork: 0 })); puddles = deps.puddles || (() => []);
  CELL = config.world.chartCell;
  LX = config.world.lengthX || config.world.size;
  LZ = config.world.widthZ || config.world.size;
  GWX = Math.ceil(LX / CELL); GWZ = Math.ceil(LZ / CELL);       // every index is ix*GWZ + iz, as main.js allocates it
  CH = config.chart;
  const btn = document.getElementById("c-export");
  if(btn){ btn.textContent = T("chartExportButton", "Export chart"); btn.onclick = exportChart; }
}

export function markSeen(){
  // where he has actually put his feet, a pace or three apart: the red line on the chart
  const w = S.walked = S.walked || [], e = w[w.length - 1]; if(!e || Math.hypot(e[0] - S.px, e[1] - S.pz) > CH.pace) w.push([S.px, S.pz]);
  const gy = heightAt(S.px, S.pz),
        R = CH.revealBaseRadius + Math.max(0, gy - CH.revealElevationThreshold) * CH.revealPerMetreElevation;
  const ci = ((S.px + LX / 2) / CELL) | 0, cj = ((S.pz + LZ / 2) / CELL) | 0, rad = Math.ceil(R / CELL);
  for(let j = cj - rad; j <= cj + rad; j++){ if(j < 0 || j >= GWZ) continue;
    for(let i = ci - rad; i <= ci + rad; i++){ if(i < 0 || i >= GWX) continue;
      const wx = (i + .5) * CELL - LX / 2, wz = (j + .5) * CELL - LZ / 2;
      if(Math.hypot(wx - S.px, wz - S.pz) <= R){ const k = i * GWZ + j; if(!S.seen[k]){ S.seen[k] = 1; S.seenCount++; } } } }
}

/* ---------- the surveyor's unsteady hand ---------- */
const wob = (a, b, salt) => hash2(a | 0, b | 0, salt) * 2 - 1;

// A line drawn by a person: it bows slightly, and it does not quite start or stop
// where it should. Broken into segments so long lines bow rather than kink.
// Appends one wobbling line as its own subpath. Disjoint subpaths stroke exactly
// as separate strokes do, so batching many of these into one path is free detail:
// a whole contour level, or a whole cell of hachures, costs one stroke() instead
// of hundreds. On a fully walked chart that is the difference between opening
// instantly and visibly hitching.
function inkedPath(g, x1, y1, x2, y2, amp, salt, segs){
  const n = segs || Math.max(1, Math.min(6, Math.round(Math.hypot(x2 - x1, y2 - y1) / 14)));
  for(let i = 0; i <= n; i++){
    const t = i / n;
    const nx = -(y2 - y1), ny = (x2 - x1);
    const len = Math.hypot(nx, ny) || 1;
    // bow out in the middle, settle at the ends
    const bow = Math.sin(t * Math.PI) * amp * wob(salt, i, 917);
    const x = x1 + (x2 - x1) * t + (nx / len) * bow;
    const y = y1 + (y2 - y1) * t + (ny / len) * bow;
    if(i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
}

// The same line, drawn on its own.
function inked(g, x1, y1, x2, y2, amp, salt, segs){
  g.beginPath(); inkedPath(g, x1, y1, x2, y2, amp, salt, segs); g.stroke();
}

const HAND = "ChartHand, 'Segoe Script', cursive", TITLE = "ChartTitle, Palatino, Georgia, serif";
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ---------- the paper ---------- */
function paper(g, w, h){
  const P = CH.palette, m = Math.min(w, h) * CH.margin, edge = [];
  g.fillStyle = P.table; g.fillRect(0, 0, w, h);
  // a torn sheet, not a rectangle
  const side = (x0, y0, x1, y1, k) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 9); for(let i = 0; i < n; i++){ const t = i / n, d = wob(i, k, 5) * 1.7 + wob(i >> 3, k, 6) * 2.6, vx = Math.abs(y1 - y0) > 1; edge.push([x0 + (x1 - x0) * t + (vx ? d : 0), y0 + (y1 - y0) * t + (vx ? 0 : d)]); } };
  side(m, m, w - m, m, 1); side(w - m, m, w - m, h - m, 2); side(w - m, h - m, m, h - m, 3); side(m, h - m, m, m, 4);
  const sheet = () => { g.beginPath(); edge.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); };
  g.save(); g.shadowColor = "rgba(0,0,0,.8)"; g.shadowBlur = 26; g.shadowOffsetY = 8; g.fillStyle = P.paper; sheet(); g.fill(); g.restore();
  g.save(); sheet(); g.clip();                                                            // everything after this is on the paper
  const r = Math.hypot(w, h) / 2, v = g.createRadialGradient(w * .46, h * .42, r * .2, w / 2, h / 2, r); v.addColorStop(0, "rgba(255,246,216,.35)"); v.addColorStop(.6, "rgba(190,150,90,.05)"); v.addColorStop(1, "rgba(96,62,26,.42)"); g.fillStyle = v; g.beginPath(); g.rect(0, 0, w, h); g.fill();
  // blotches, fibres and foxing
  for(let i = 0; i < 70; i++){ const x = hash2(i, 1, 31) * w, y = hash2(i, 2, 31) * h, q = (20 + hash2(i, 3, 31) * 110) * w / 1000; const b = g.createRadialGradient(x, y, 0, x, y, q); b.addColorStop(0, i % 3 ? "rgba(120,82,38,.055)" : "rgba(255,248,222,.10)"); b.addColorStop(1, "rgba(120,82,38,0)"); g.fillStyle = b; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); }
  g.lineWidth = .5; for(let i = 0; i < 420; i++){ const x = hash2(i, 4, 31) * w, y = hash2(i, 5, 31) * h, a = hash2(i, 6, 31) * 6.3, l = 2 + hash2(i, 7, 31) * 7; g.strokeStyle = i % 2 ? "rgba(84,56,24,.13)" : "rgba(255,250,230,.20)"; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  for(let i = 0; i < 60; i++){ g.fillStyle = `rgba(110,66,24,${.08 + hash2(i, 8, 31) * .16})`; g.beginPath(); g.arc(hash2(i, 9, 31) * w, hash2(i, 10, 31) * h, .5 + hash2(i, 11, 31) * 1.6, 0, 7); g.fill(); }
  // it has been folded in four, and something wet was stood on it
  for(const [x0, y0, x1, y1] of [[w / 3, 0, w / 3, h], [w * 2 / 3, 0, w * 2 / 3, h], [0, h / 2, w, h / 2]]){ g.lineWidth = 1.1; g.strokeStyle = "rgba(80,50,20,.20)"; inked(g, x0, y0, x1, y1, 1.2, x0 + y0 | 0, 9); g.lineWidth = 1; g.strokeStyle = "rgba(255,248,224,.38)"; inked(g, x0 + 1.4, y0 + 1.4, x1 + 1.4, y1 + 1.4, 1.2, x0 + y0 | 0, 9); }
  { const x = w * .80, y = h * .20, q = Math.min(w, h) * .115; for(let i = 0; i < 40; i++){ const a = i / 40 * 6.283; g.lineWidth = 1 + hash2(i, 12, 31) * 2.2; g.strokeStyle = `rgba(104,62,22,${.05 + hash2(i >> 2, 13, 31) * .13})`; g.beginPath(); g.arc(x, y, q + wob(i, 14, 31) * .6, a, a + .17); g.stroke(); } }
  return m;
}

/* ---------- what grows ---------- */
const TREES = {
  palm(g, x, y, k, n){ const l = wob(n, 1, 41) * k * .3, top = y - k * 1.25; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l * .2, y - k * .7, x + l, top); g.stroke();
    g.beginPath(); for(let i = 0; i < 7; i++){ const a = -Math.PI + i / 6 * Math.PI + wob(n, i, 42) * .2, q = k * (.62 + hash2(n, i, 43) * .25), ex = x + l + Math.cos(a) * q, ey = top + Math.sin(a) * q * .55 + k * .34; g.moveTo(x + l, top); g.quadraticCurveTo(x + l + Math.cos(a) * q * .55, top + Math.sin(a) * q * .75 - k * .12, ex, ey); } g.stroke(); },
  round(g, x, y, k, n, wash){ const cy = y - k * .95, q = k * .56; g.beginPath(); g.moveTo(x - k * .05, y); g.lineTo(x - k * .03, cy); g.moveTo(x + k * .06, y); g.lineTo(x + k * .04, cy); g.stroke();
    g.beginPath(); for(let i = 0; i <= 8; i++){ const a = i / 8 * 6.283, r = q * (1 + wob(n + (i % 8), 2, 44) * .16), px = x + Math.cos(a) * r, py = cy + Math.sin(a) * r * .84; if(!i) g.moveTo(px, py); else { const b = a - .39; g.quadraticCurveTo(x + Math.cos(b) * q * 1.34, cy + Math.sin(b) * q * 1.12, px, py); } } g.fillStyle = wash; g.fill(); g.stroke();
    g.beginPath(); for(let i = 0; i < 5; i++){ const a = .1 + i * .3; g.moveTo(x + Math.cos(a) * q * .86, cy + Math.sin(a) * q * .70); g.lineTo(x + Math.cos(a) * q * .40, cy + Math.sin(a) * q * .44); } g.stroke(); },
  fern(g, x, y, k, n){ g.beginPath(); for(let i = 0; i < 6; i++){ const a = -2.75 + i * .47 + wob(n, i, 45) * .15, q = k * (.5 + hash2(n, i, 46) * .3); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * q * .5, y + Math.sin(a) * q * 1.05, x + Math.cos(a) * q, y + Math.sin(a) * q * .62); } g.stroke(); }
};
const burnt = (g, x, y, k, n) => { const l = wob(n, 1, 47) * k * .25; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y - k * (.5 + hash2(n, 2, 47) * .6)); if(n % 3){ g.moveTo(x + l * .5, y - k * .4); g.lineTo(x + l * .5 + (n % 2 ? 1 : -1) * k * .2, y - k * .62); } g.moveTo(x - k * .2, y); g.lineTo(x + k * .22, y); g.stroke(); };
/* ---------- what he found: a small drawing of each ---------- */
const MARKS = {
  grave(g, k){ g.beginPath(); g.moveTo(-k * .42, 0); g.lineTo(-k * .42, -k * .75); g.quadraticCurveTo(0, -k * 1.35, k * .42, -k * .75); g.lineTo(k * .42, 0); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(0, -k * .85); g.lineTo(0, -k * .3); g.moveTo(-k * .17, -k * .64); g.lineTo(k * .17, -k * .64); g.moveTo(-k * .8, 0); g.quadraticCurveTo(0, k * .2, k * .8, 0); g.stroke(); },
  disc(g, k){ g.beginPath(); g.arc(0, -k * .5, k * .56, 0, 6.29); g.fill(); g.stroke(); g.beginPath(); for(let i = 0; i <= 50; i++){ const a = i * .38, r = k * (.46 - i * .0082); i ? g.lineTo(Math.cos(a) * r, -k * .5 + Math.sin(a) * r) : g.moveTo(r, -k * .5); } g.stroke(); },
  hut(g, k){ g.beginPath(); g.moveTo(-k * .8, 0); g.lineTo(-k * .62, -k * .6); g.quadraticCurveTo(0, -k * 1.4, k * .62, -k * .6); g.lineTo(k * .8, 0); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-k * .2, 0); g.lineTo(-k * .2, -k * .5); g.lineTo(k * .2, -k * .5); g.lineTo(k * .2, 0); g.moveTo(-k * .62, -k * .6); g.lineTo(k * .62, -k * .6); g.stroke(); },
  prints(g, k){ for(const [x, y] of [[-k * .25, -k * .1], [k * .22, -k * .62]]){ g.beginPath(); g.arc(x, y, k * .15, 0, 6.29); g.stroke(); g.beginPath(); g.arc(x - k * .30, y, k * .10, 0, 6.29); g.stroke(); } },
  stalks(g, k){ [.72, .34, .52, 1.05].forEach((q, i) => { const x = (i - 1.5) * k * .36; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, -k * q); g.stroke(); g.beginPath(); g.arc(x, -k * q - k * .1, k * .10, 0, 6.29); g.fill(); g.stroke(); }); },
  sheet(g, k){ g.beginPath(); g.moveTo(-k * .55, -k * .3); g.lineTo(k * .55, -k * .38); g.lineTo(k * .55, -k * 1.1); g.lineTo(-k * .55, -k * 1.05); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(0, -k * .33); g.lineTo(0, k * .1); g.moveTo(k * .04, -k * .52); g.lineTo(k * .04, -k * .85); g.stroke(); },
  suit(g, k){ g.beginPath(); g.arc(0, -k * .95, k * .28, 0, 6.29); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-k * .34, -k * .62); g.lineTo(k * .34, -k * .62); g.lineTo(k * .30, -k * .1); g.lineTo(k * .75, 0); g.moveTo(-k * .34, -k * .62); g.lineTo(-k * .30, -k * .1); g.lineTo(k * .3, -k * .1); g.stroke(); },
  ship(g, k){ g.beginPath(); g.moveTo(-k * .6, -k * .3); g.lineTo(-k * .3, -k * 1.4); g.quadraticCurveTo(0, -k * 1.75, k * .3, -k * 1.4); g.lineTo(k * .6, -k * .3); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-k * .5, -k * .3); g.lineTo(-k * .9, k * .1); g.moveTo(k * .5, -k * .3); g.lineTo(k * .9, k * .1); g.stroke(); },
  find(g, k){ g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -k * 1.1); g.stroke(); g.beginPath(); g.moveTo(0, -k * 1.1); g.lineTo(k * .62, -k * .9); g.lineTo(0, -k * .66); g.closePath(); g.fill(); g.stroke(); },
  dot(g, k){ g.beginPath(); g.moveTo(-k * .28, -k * .28); g.lineTo(k * .28, k * .28); g.moveTo(k * .28, -k * .28); g.lineTo(-k * .28, k * .28); g.stroke(); }
};
const ownKind = () => { const t = story.traces && story.traces.entry; return t && t.entry ? t.entry.kind : null; };
function markOf(l){ const ui = story.ui, by = CH.marks || {}; return by[l.name] || (l.kind === ui.logKindGrave ? "grave" : l.kind === ui.logKindRecord || l.kind === ui.logKindConfession ? "disc" : l.kind === (story.gates || {}).logKind ? "stalks" : "dot"); }

/* ---------- how much sheet, and in how many lengths ---------- */
function lengths(w, h){
  const W = S.walked && S.walked.length ? S.walked : [[S.px, S.pz]];
  let a = Infinity, b = -Infinity; for(const p of W){ if(p[0] < a) a = p[0]; if(p[0] > b) b = p[0]; }
  a -= CH.lead; b = Math.max(b + CH.ahead, a + CH.shortest);
  let best = null;
  for(let n = 1; n <= CH.maxLengths; n++){ const len = (b - a) / n, rows = [];
    for(let i = 0; i < n; i++){ const x0 = a + i * len, x1 = x0 + len; let lo = Infinity, hi = -Infinity; for(const p of W) if(p[0] >= x0 - 8 && p[0] <= x1 + 8){ lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }
      if(lo > hi){ const q = rows.length ? rows[rows.length - 1] : { z0: -1, z1: 1 }; lo = hi = (q.z0 + q.z1) / 2; } const B = CH.breadth * (n > 1 ? CH.narrow : 1); rows.push({ x0, x1, B, z0: lo - B, z1: hi + B }); }
    const tall = rows.reduce((t, r) => t + r.z1 - r.z0, 0), gap = CH.gap * h * (n - 1), s = Math.min(w / len, (h - gap) / tall); if(!best || s > best.s * CH.worthCutting) best = { s, rows, gap: CH.gap * h, tall: tall * s + gap }; }
  let y = (h - best.tall) / 2; for(const r of best.rows){ r.y = y; r.h = (r.z1 - r.z0) * best.s; y += r.h + best.gap; r.x = (w - (r.x1 - r.x0) * best.s) / 2; }
  return best;
}

/* ---------- the renderer ---------- */
// g: a 2D context already transformed so that one unit is one CSS pixel.
export function drawChart(g, w, h){
  const P = CH.palette, m = paper(g, w, h), F = Math.max(CH.labelSize, Math.min(w, h * 1.9) * CH.labelShare);
  g.lineCap = "round"; g.lineJoin = "round";
  // --- a ruled border, twice, as they always are
  const b = m * 1.55; g.strokeStyle = P.ink; g.globalAlpha = .55; for(const [d, t] of [[0, 1.5], [4, .6]]){ g.lineWidth = t; inked(g, b + d, b + d, w - b - d, b + d, 1, 11 + d, 8); inked(g, w - b - d, b + d, w - b - d, h - b - d, 1, 12 + d, 8); inked(g, w - b - d, h - b - d, b + d, h - b - d, 1, 13 + d, 8); inked(g, b + d, h - b - d, b + d, b + d, 1, 14 + d, 8); } g.globalAlpha = 1;
  const head = F * 3.5, foot = F * 2.6, L = lengths(w - b * 2 - F * 2.6, h - b * 2 - head - foot), s = L.s, ox = b + F * 1.3, oy = b + head, W = S.walked || [], names = [];

  L.rows.forEach((R, n) => {
    const px = x => ox + R.x + (x - R.x0) * s, py = z => oy + R.y + (z - R.z0) * s, X0 = px(R.x0), X1 = px(R.x1), Y0 = py(R.z0), Y1 = py(R.z1);
    const near = W.filter(p => p[0] > R.x0 - CH.breadth && p[0] < R.x1 + CH.breadth), dist = (x, z) => { let d = 1e9; for(const p of near){ const e = (p[0] - x) * (p[0] - x) + (p[1] - z) * (p[1] - z); if(e < d) d = e; } return Math.sqrt(d); };
    const known = (x, z) => { const i = (x + LX / 2) / CELL | 0, j = (z + LZ / 2) / CELL | 0; return i >= 0 && j >= 0 && i < GWX && j < GWZ && !!S.seen[i * GWZ + j]; };
    g.save(); g.beginPath(); g.rect(X0, Y0 - F, X1 - X0, Y1 - Y0 + F * 2); g.clip();

    // where the burn has been there is only soot and what is left standing
    const lethal = Number.isFinite(S.front) ? S.front : dawnX(S.t) - (LETHAL + config.climate.lethalMargin) / K, gone = (x, z) => x < lethal + wob(Math.round(x / 7), Math.round(z / 7), 53) * 14;
    // a wash of colour, laid on wet, thinning to nothing at the edge of what he saw
    near.forEach((p, i) => { if(i % 3) return; for(let k = 0; k < 3; k++){ const q = (R.B * (.34 + hash2(i, k, 51) * .36)) * s, x = px(p[0]) + wob(i, k, 52) * q * .4, y = py(p[1]) + (k - 1) * q * .55; const c = g.createRadialGradient(x, y, 0, x, y, q); const ash = gone(p[0], p[1] + (k - 1) * 20); c.addColorStop(0, ash ? P.char : k === 1 ? P.washWarm : P.wash); c.addColorStop(1, ash ? "rgba(50,38,28,0)" : "rgba(110,120,70,0)"); g.fillStyle = c; g.beginPath(); g.arc(x, y, q, 0, 6.29); g.fill(); } });

    // the banks: short strokes ruled downhill, closer where it is steeper
    g.strokeStyle = P.relief; g.lineWidth = CH.hachureWidth;
    const hs = Math.max(2.4, CH.hachureStep / s), at = (x, z) => heightAt(x, z);
    for(let x = R.x0; x < R.x1; x += hs) for(let z = R.z0; z < R.z1; z += hs){ const i = Math.round(x / hs), j = Math.round(z / hs), hx = i * hs + wob(i, j, 61) * hs * .4, hz = j * hs + wob(i, j, 62) * hs * .4; if(!known(hx, hz)) continue;
      const a = at(hx + 1.5, hz) - at(hx - 1.5, hz), c = at(hx, hz + 1.5) - at(hx, hz - 1.5), sl = Math.hypot(a, c) / 3; if(sl < CH.hachureMinSlope) continue;
      const k = Math.min(1, (sl - CH.hachureMinSlope) / CH.hachureSlopeSpan), l = CH.hachureStep * (.45 + k * .75), ux = a / (sl * 3), uy = c / (sl * 3), d = dist(hx, hz); g.globalAlpha = CH.hachureAlpha * (.35 + .65 * k) * (1 - smooth(R.B * .55, R.B, d)); if(g.globalAlpha < .03) continue;
      const u = px(hx), v = py(hz); inked(g, u - ux * l / 2, v - uy * l / 2, u + ux * l / 2, v + uy * l / 2, .6, i * 7 + j * 13, 2); }
    g.globalAlpha = 1;

    // the trodden way, only as far as he has trodden it
    const way = (side, test) => { const out = []; let run = null; for(let x = Math.ceil(R.x0 / 2) * 2; x <= R.x1; x += 2){ const z = lane(x) + side * plan(x).fork; if(test(x, z)){ if(!run) out.push(run = []); run.push([x, z]); } else run = null; } return out; };
    const mine = [...way(-1, (x, z) => dist(x, z) < 6), ...way(1, (x, z) => plan(x).fork > .5 && dist(x, z) < 6)];
    const line = (run, off, amp, salt) => { g.beginPath(); run.forEach((p, i) => { const x = px(p[0]) + wob(p[0] | 0, salt, 71) * amp, y = py(p[1] + off) + wob(p[0] | 0, salt, 72) * amp; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); };
    const road = Math.max(1.6, 5 / s);
    for(const run of mine){ g.strokeStyle = P.road; g.lineWidth = road * 2 * s; line(run, 0, .3, 1); g.strokeStyle = P.ink; g.lineWidth = 1.1; line(run, -road, .7, 2); line(run, road, .7, 3); }

    // water, in blue, because he carries one blue pencil
    for(const q of puddles()){ if(q.x < R.x0 || q.x > R.x1 || !known(q.x, q.z) || dist(q.x, q.z) > 16) continue; const x = px(q.x), y = py(q.z), r = Math.max(3.2, q.r * s); g.strokeStyle = P.water; g.fillStyle = P.waterWash; g.lineWidth = .9; g.beginPath(); for(let i = 0; i <= 9; i++){ const a = i / 9 * 6.283, d = r * (1 + wob(i % 9, q.x | 0, 73) * .16); i ? g.lineTo(x + Math.cos(a) * d * 1.35, y + Math.sin(a) * d * .72) : g.moveTo(x + d * 1.35, y); } g.fill(); g.stroke(); g.beginPath(); g.moveTo(x - r * .7, y); g.lineTo(x + r * .3, y); g.moveTo(x - r * .1, y + r * .3); g.lineTo(x + r * .7, y + r * .3); g.stroke(); }

    // the jungle, tree by tree, the nearest drawn last
    const step = CH.treeStep, k0 = CH.treeSize; const trees = [];
    for(let i = Math.floor(R.x0 * s / step); i <= R.x1 * s / step; i++) for(let j = Math.floor(R.z0 * s / step); j <= R.z1 * s / step; j++){ const x = (i + .5 + wob(i, j, 81) * .42) * step / s, z = (j + .5 + wob(i, j, 82) * .42) * step / s, d = dist(x, z); if(d > R.B || !known(x, z)) continue;
      const f = plan(x).fork || 0, l = lane(x), off = Math.min(Math.abs(z - l - f), Math.abs(z - l + f)) * s; if(off < road * s + k0 * .55 || (z > l && (z - l - f) * s < road * s + k0 * 1.25 && z - l - f > 0)) if(d < 12) continue;
      const fade = 1 - smooth(R.B * .45, R.B, d); if(hash2(i, j, 83) > .30 + fade * .62) continue; trees.push([px(x), py(z), gone(x, z) ? 2 : hash2(i, j, 84), i * 131 + j, fade]); }
    trees.sort((p, q) => p[1] - q[1]);
    for(const [x, y, t, id, fade] of trees){ const k = k0 * (.78 + hash2(id, 1, 85) * .5); g.globalAlpha = .28 + .72 * fade; g.strokeStyle = P.ink; g.lineWidth = .85; if(t > 1){ if(id % 5 < 3) burnt(g, x, y, k, id); continue; } TREES[t < .40 ? "palm" : t < .72 ? "round" : "fern"](g, x, y, t < .72 ? k : k * .75, id, hash2(id, 2, 86) < .5 ? P.leaf : P.leafDark); }
    g.globalAlpha = 1;

    theOther(g, way, line, px, py, R, s, F, names);

    // his own steps, in red
    g.strokeStyle = P.track; g.lineWidth = 1.7; g.setLineDash([.1, 5.2]); g.beginPath(); let on = false, sx = 0, sz = 0; for(const p of W){ if(p[0] < R.x0 || p[0] > R.x1){ on = false; continue; } if(!on){ sx = p[0]; sz = p[1]; g.moveTo(px(sx), py(sz)); on = true; } else { sx += (p[0] - sx) * .6; sz += (p[1] - sz) * .6; g.lineTo(px(sx), py(sz)); } } g.stroke(); g.setLineDash([]);
    g.restore();

    for(let i = 0; i < W.length; i += 4) if(W[i][0] >= R.x0 && W[i][0] <= R.x1){ const x = px(W[i][0]), y = py(W[i][1]); names.taken.push([x - 5, y - 5, x + 5, y + 5]); }     // keep the writing off the trail

    // where one length is cut and the next picks up
    g.font = `${F * .95}px ${TITLE}`; g.fillStyle = g.strokeStyle = P.ink; g.lineWidth = .8; g.textAlign = "center";
    const cut = (x, l) => { g.setLineDash([2, 4]); inked(g, x, Y0 + F * .6, x, Y1 - F * .6, 2, l * 31 + n, 8); g.setLineDash([]); const y = (Y0 + Y1) / 2; g.fillStyle = P.paper; g.beginPath(); g.arc(x, y, F * .72, 0, 6.29); g.fill(); g.stroke(); g.fillStyle = P.ink; g.fillText(String.fromCharCode(65 + l), x, y + F * .32); };
    if(n) cut(X0, n - 1); if(n < L.rows.length - 1) cut(X1, n);

    // what is in his logbook
    const things = S.log.filter(l => Number.isFinite(l.x) && l.kind !== ownKind()).map(l => ({ x: l.x, z: l.z, mark: markOf(l), name: l.name })), done = manifest.list().filter(c => c.done).map(c => ({ x: c.band ? manifest.bandTargetX(S.t) : c.x, z: c.band ? manifest.bandTargetZ(S.t) : c.z, mark: "find", name: c.by === "you" ? c.name : "" }));
    for(const q of [...things, ...done]){ if(q.x < R.x0 || q.x >= R.x1) continue; const x = px(q.x), y = py(Math.max(R.z0, Math.min(R.z1, q.z))); g.save(); g.translate(x, y); g.fillStyle = P.paper; g.strokeStyle = q.mark === "find" ? P.track : P.ink; g.lineWidth = 1.25; MARKS[q.mark](g, F * 1.05); g.restore(); const text = String(q.name).split(/ \u2014 |, /)[0]; if(q.name && !names.some(v => v.text === text)) names.push({ x, y, k: F, text, ink: q.mark === "find" ? P.track : P.ink, Y0, Y1 }); }

    // and himself
    if(S.px >= R.x0 && S.px < R.x1){ const x = px(S.px), y = py(S.pz); g.strokeStyle = P.track; g.lineWidth = 2; for(let i = 0; i < 2; i++){ g.beginPath(); for(let q = 0; q <= 14; q++){ const a = q / 14 * 6.6 + i, r = F * (.62 + i * .13) * (1 + wob(q, i, 91) * .07); q ? g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.stroke(); } names.taken.push([x - F, y - F, x + F, y + F]); }

    // the next thing orbit told him about, in pencil, in the margin where the ink stops
    if(n === L.rows.length - 1){ const next = [...storyMod.CAMPS.filter(c => !c.read && c.x > S.px && Number.isFinite(c.x)), ...manifest.list().filter(c => !c.done && !c.lost && !c.band && c.x > S.px)].sort((p, q) => p.x - q.x)[0];
      if(next){ const d = Math.round((next.x - S.px) / 50) * 50, x = X1 - F * .4, y = Y1 - F * .2; g.fillStyle = g.strokeStyle = P.pencil; g.font = `${F * .8}px ${HAND}`; g.textAlign = "right"; g.lineWidth = 1.2; g.fillText(T("chartOnward", "{name}, {metres} m on").replace("{name}", () => next.n).replace("{metres}", d), x - F * 2.3, y); inked(g, x - F * 1.9, y - F * .3, x, y - F * .3, 1.5, 96, 3); inked(g, x - F * .5, y - F * .6, x, y - F * .3, .4, 97, 1); inked(g, x - F * .5, y, x, y - F * .3, .4, 98, 1); } }
  });

  writeNames(g, names, w, b);
  furniture(g, w, h, b, F, s);
  g.restore();                                                                            // the clip that paper() began
}
// Names are written where there is room for them: beside, under, over, and a little further out.
function writeNames(g, names, w, b){
  const taken = names.taken;
  for(const n of names){ const k = n.k * .84; g.font = `${k}px ${HAND}`; g.textAlign = "left"; const tw = g.measureText(n.text).width; let best = null;
    for(const [dx, dy] of [[1.1, .1], [1.1, -1.3], [-1.1, .1], [-1.1, -1.3], [0, 1.9], [0, -2.0], [1.1, 1.7], [-1.1, 1.7], [0, 3.3], [0, -3.5], [2, 3.3], [-2, -3.5]]){ const x = dx > 0 ? n.x + dx * n.k : dx < 0 ? n.x + dx * n.k - tw : n.x - tw / 2, y = n.y + dy * n.k, r = [x - 3, y - k * 1.05, x + tw + 3, y + k * .45]; if(r[0] < b + 8 || r[2] > w - b - 8) continue; const hit = taken.filter(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]).length; if(!best || hit < best.hit) best = { x, y, r, hit, far: Math.abs(dy) > 3 }; if(!hit) break; }
    if(!best) continue; taken.push(best.r); g.lineWidth = 5; g.strokeStyle = CH.palette.halo; if(best.far){ g.lineWidth = .8; g.strokeStyle = n.ink; inked(g, n.x, n.y, n.x, best.y - k * (best.y > n.y ? .9 : -.2), 1, n.x | 0, 2); g.lineWidth = 5; g.strokeStyle = CH.palette.halo; }
    g.strokeText(n.text, best.x, best.y); g.fillStyle = n.ink; g.fillText(n.text, best.x, best.y); }
}
// The way he did not take. He never walked it and never drew it. Once the page he did not write
// is in the logbook, it is here too, in the same hand, with the ink a little fresher.
function theOther(g, way, line, px, py, R, s, F, names){
  names.taken = names.taken || [];
  const own = story.traces && story.traces.entry && story.traces.entry.entry; if(!own || !S.path || !S.log.some(l => l.kind === own.kind)) return;
  const P = CH.palette; let mid = null;
  const took = x => x < 0 ? S.path : S.px > x ? S.path2 : null, run1 = side => way(side, x => plan(x).fork > .5 && took(x) === (side > 0 ? "left" : "right"));
  for(const run of [...run1(-1), ...run1(1)]){ g.strokeStyle = P.other; g.lineWidth = 1.2; line(run, -1.6, .7, 5); line(run, 1.6, .7, 6); g.lineWidth = 1.9; g.setLineDash([.1, 5.2]); line(run, 0, .5, 7); g.setLineDash([]); if(run.length > 12) mid = run[run.length >> 1]; }
  if(mid && !names.some(q => q.ink === P.other)) names.push({ x: px(mid[0]), y: py(mid[1]), k: F, text: T("chartOther", "I went this way."), ink: P.other });
}
function furniture(g, w, h, b, F, s){
  const P = CH.palette, x = b + F * 1.3, y = b + F * 2.0; g.textAlign = "left"; g.fillStyle = P.ink;
  g.font = `${F * 2.0}px ${TITLE}`; const title = S.planet || T("chartUnnamedWorld", "CS 4-9 b"); g.fillText(title, x, y);
  const tw = Math.min(w * .5, g.measureText(title).width); g.strokeStyle = P.ink; g.lineWidth = 1; inked(g, x, y + F * .42, x + tw, y + F * .36, 1.6, 101, 6);
  g.font = `${F * .78}px ${HAND}`; g.fillStyle = P.pencil; g.fillText(T("chartSubtitleTemplate", "{surveyor}").replace("{surveyor}", () => S.name).replace("{ship}", () => S.ship), x, y + F * 1.7);
  // scale: a bar, checked, as long as a round number of metres
  const m = [10, 20, 25, 50, 100, 200, 250, 500].find(v => v * s > F * 7) || 500, L = m * s, sx = b + F * 1.3, sy = h - b - F * 1.25; g.strokeStyle = g.fillStyle = P.ink; g.lineWidth = 1; for(let i = 0; i < 4; i++){ g.beginPath(); g.rect(sx + L * i / 4, sy, L / 4, F * .30); i % 2 ? g.stroke() : g.fill(); } g.beginPath(); g.rect(sx, sy, L, F * .30); g.stroke();
  g.font = `${F * .8}px ${TITLE}`; g.fillText("0", sx - F * .15, sy - F * .3); g.fillText(`${m} ${T("chartMetres", "metres")}`, sx + L - F * .5, sy - F * .3);
  // the rose. The sheet is turned the way he walks, so west is to the right
  const cx = w - b - F * 2.9, cy = b + F * 2.55, r = F * 1.55; g.save(); g.translate(cx, cy); g.lineWidth = .9; g.beginPath(); g.arc(0, 0, r * .62, 0, 6.29); g.stroke();
  for(let i = 0; i < 8; i++){ const a = i * Math.PI / 4, q = i % 2 ? r * .58 : r, u = Math.cos(a), v = Math.sin(a), nn = r * .17; g.beginPath(); g.moveTo(u * q, v * q); g.lineTo(Math.cos(a + .785) * nn, Math.sin(a + .785) * nn); g.lineTo(0, 0); g.closePath(); g.fill(); g.beginPath(); g.moveTo(u * q, v * q); g.lineTo(Math.cos(a - .785) * nn, Math.sin(a - .785) * nn); g.lineTo(0, 0); g.closePath(); g.stroke(); }
  g.font = `${F * .85}px ${TITLE}`; g.textAlign = "center"; for(const [t, u, v] of [["W", 1, 0], ["N", 0, 1], ["E", -1, 0], ["S", 0, -1]]) g.fillText(t, u * r * 1.32, v * r * 1.32 + F * .28); g.restore();
}

function loadFonts(){
  if(fonts || typeof FontFace === "undefined") return fonts || Promise.resolve();
  return fonts = Promise.all([["ChartHand", "hand"], ["ChartTitle", "title"]].map(([n, f]) => new FontFace(n, `url(assets/fonts/${f}.woff2)`).load().then(x => document.fonts.add(x)))).catch(() => {});
}
export function openChart(){
  document.getElementById("chart").classList.add("on");
  const paint = () => { const c = document.getElementById("chartcv"), w = c.clientWidth, h = c.clientHeight, dpr = Math.min(devicePixelRatio, 2); if(!w) return;
    c.width = w * dpr; c.height = h * dpr; const g = c.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); drawChart(g, w, h); };
  loadFonts().then(paint);
}

// The design doc asks for a thing that can be framed, so this is the whole of that
// feature: the same renderer, run at print resolution onto an off-screen canvas,
// handed to the browser as a download. No new dependency, no server.
export function exportChart(){
  try{
    const on = document.getElementById("chartcv");
    const w = on.clientWidth || 1200, h = on.clientHeight || 800;
    const scale = Math.max(1, Math.min(CH.exportScale, CH.exportMaxPixels / Math.max(w, h)));
    const c = document.createElement("canvas");
    c.width = Math.round(w * scale); c.height = Math.round(h * scale);
    const g = c.getContext("2d");
    g.setTransform(scale, 0, 0, scale, 0, 0);
    drawChart(g, w, h);
    const name = String(S.planet || "chart").trim().replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase();
    const a = document.createElement("a");
    a.download = `${name || "chart"}-${(100 * S.seenCount / S.seen.length).toFixed(0)}pc.png`;
    a.href = c.toDataURL("image/png");
    a.click();
  }catch(e){ /* a failed export must never take the chart down with it */ }
}
