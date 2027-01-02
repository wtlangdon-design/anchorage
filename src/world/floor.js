// world/floor.js — the ground under your boots.
//
// The terrain mesh is a four-metre grid: right for hills, far too coarse for mud. This
// lays a fine strip along the lane on top of it, built a chunk at a time as you walk,
// with ruts, hummocks and hollows, and puts water in some of the hollows. The coarse
// mesh and the strip share one material, so there is no line where they meet.
//
// NOTHING HERE DRAWS FROM THE WORLD'S RANDOM STREAM. Every hummock and puddle is a pure
// function of where it is, so it can be asked about before it is built (the jungle seats
// its litter on detailAt) and rebuilt identically when you walk back.
//
// THE TEXTURES are painted here. If a scanned set is put in assets/textures and named in
// config.ground.scans, it replaces the painted one: see loadScans.

import * as tex from "./textures.js?v=63";

let THREE, scene, heightAt, fbm, plan, config, G, LX, LZ;

export function initFloor(cfg, deps){
  THREE = deps.THREE; scene = deps.scene; heightAt = deps.heightAt; fbm = deps.fbm; plan = deps.pathPlan;
  config = cfg; G = cfg.ground;
  LX = cfg.world.lengthX || cfg.world.size; LZ = (cfg.world.widthZ || cfg.world.size) / 2;
  corner.clear(); puddles = null;
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ------------------------------------------------------------- the lane ---
   The trodden line: where along z it runs at this x, and how wide it is. */
export function laneAt(x, p){
  const L = config.jungle.lane;
  const room = p.fork ? 0 : Math.max(0, p.halfWidth - L.halfWidth - L.margin);
  // straight where the player wakes up, so the first thing they see is the way on
  const settle = clamp((x - config.player.spawn.x - L.straight) / L.straight, 0, 1);
  const sway = clamp(fbm(x * L.frequency, 9.7, 2) * L.gain, -1, 1) * settle;
  return { z: p.centre + sway * room, half: L.halfWidth };
}
export const laneCentre = x => laneAt(x, plan(x)).z;
// How far off the trodden line this is: the nearer of the two, where there are two.
export function offLane(x, z){ const p = plan(x), d = Math.abs(z - laneAt(x, p).z); return p.fork ? Math.abs(d - p.fork) : d; }
// the nearest the trodden line really comes to a place, whichever way it is running there; looked for no further than `far`
export function toLane(x, z, far){ let d = 1e9; for(let u = -far; u <= far; u += .4) d = Math.min(d, Math.hypot(u, offLane(x + u, z))); return d; }

/* ---------------------------------------------------------- the surface --- */

// The coarse mesh exactly as it is drawn. It and heightAt disagree on a bank by more than
// a root's depth, so anything that stands on the ground reads the triangle the player sees.
const corner = new Map();
export function meshHeight(x, z){
  const w = config.world, nx = w.segmentsX, nz = w.segmentsZ, cx = LX / nx, cz = LZ * 2 / nz;
  const at = (a, b) => { const k = a * 4096 + b; let v = corner.get(k);
    if(v === undefined) corner.set(k, v = heightAt(a * cx - LX / 2, b * cz - LZ)); return v; };
  const u = (x + LX / 2) / cx, v = (z + LZ) / cz;
  const a = clamp(Math.floor(u), 0, nx - 1), b = clamp(Math.floor(v), 0, nz - 1), s = u - a, t = v - b;
  return s + t < 1 ? at(a, b) * (1 - s - t) + at(a, b + 1) * t + at(a + 1, b) * s
                   : at(a + 1, b + 1) * (s + t - 1) + at(a, b + 1) * (1 - s) + at(a + 1, b) * (1 - t);
}

// The ground as it is drawn. Along the trail that is the ground as it is WALKED: the coarse
// mesh has four-metre tiles, and where the trail bends they lay solid bank across open
// floor. Its lip, which is a step to a boot, is rounded off for the eye. Further out this
// eases into the coarse mesh, which is hidden wherever the strip is standing in for it.
const LIP = [[-.9, 1], [-.6, 2], [-.3, 3], [0, 4], [.3, 3], [.6, 2], [.9, 1]];
export function baseAt(x, z){
  const W = G.detail.stripHalfWidth, off = Math.abs(z - laneCentre(x));
  if(off >= W) return meshHeight(x, z);
  let y = 0; for(const [o, w] of LIP) y += heightAt(x, z + o) * w; y /= 16;
  const f = smooth(W - G.detail.stripBlend, W, off);
  return f > 0 ? y + (meshHeight(x, z) - y) * f : y;
}

// Where the water stands: one candidate every puddle.spacing metres, kept only where the
// ground is level enough to hold it.
let puddles = null;
function findPuddles(){
  puddles = [];
  const P = G.puddle, n = Math.floor((LX - 60) / P.spacing);
  for(let i = 0; i < n; i++){
    const r1 = tex.hash2(i, 3, 41), r2 = tex.hash2(i, 5, 43), r3 = tex.hash2(i, 7, 47);
    const x = -LX / 2 + 30 + (i + r1) * P.spacing, r = P.minRadius + r2 * r2 * P.radiusRange;
    if(x < config.player.spawn.x + P.clearOfSpawn) continue;
    if(plan(x).fork) continue;
    const z = laneCentre(x) + (r3 * 2 - 1) * P.offLane;
    let lo = Infinity, hi = -Infinity;
    for(let a = 0; a < 8; a++){ const h = baseAt(x + Math.cos(a * .785) * r, z + Math.sin(a * .785) * r); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    if(hi - lo > P.maxSlope) continue;
    puddles.push({ x, z, r, level: hi + P.level });
  }
}
function puddleNear(x, z){
  if(!puddles) findPuddles();
  for(const p of puddles){ const dx = x - p.x, dz = z - p.z, R = p.r * 1.9; if(dx * dx + dz * dz < R * R) return p; }
  return null;
}
export const allPuddles = () => { if(!puddles) findPuddles(); return puddles; };

// How far the hummocks and ruts stand above baseAt here, and how wet it is.
const out = { y: 0, wet: 0 };
export function detailAt(x, z){
  const lz = laneCentre(x), off = offLane(x, z), D = G.detail;
  const lane = 1 - smooth(D.laneInner, D.laneOuter, off);
  const big = fbm(x * .23, z * .23 + 40, 2) * 2, mid = fbm(x * .9 + 7, z * .9, 2) * 2, fine = fbm(x * 3.1, z * 3.1 + 9, 2) * 2;
  // hummocks off the lane; on it, clods pressed down with boot-wide ruts between them
  const rut = Math.pow(Math.abs(Math.sin((z - lz) * 2.6 + big * 1.8 + x * .13)), .7);
  let y = D.base + D.hummock * (1 - lane * .55) * (big * .6 + mid * .4 + .6) + D.clod * fine * (.4 + lane * .6) - D.rut * lane * (1 - rut);
  y = Math.max(.02, y);
  let wet = lane * clamp(.62 - big * .5 + (1 - rut) * .25, 0, 1);
  const p = puddleNear(x, z);
  if(p){
    const m = baseAt(x, z), dx = x - p.x, dz = z - p.z, a = Math.atan2(dz, dx);
    const edge = p.r * (1 + .16 * Math.sin(a * 2 + p.x) + .10 * Math.sin(a * 5 + p.z) + mid * .12), t = Math.hypot(dx, dz) / edge;
    const bed = p.level - m - G.puddle.depth * (1 - t * t), rim = Math.max(y, p.level - m + .02 + (t - 1) * .05);
    y = t < 1 ? Math.max(.008, bed) : rim + (y - rim) * smooth(1.15, 1.7, t);
    wet = Math.max(wet, 1 - smooth(1, 1.75, t));
  }
  const fade = smooth(D.halfWidth - 2.5, D.halfWidth, off);
  out.y = y * (1 - fade); out.wet = wet;
  return out;
}
// The top of whatever is drawn at this point.
export function surface(x, z){ return baseAt(x, z) + Math.max(0, detailAt(x, z).y); }

/* ---------------------------------------------------------- the textures ---
   Each set is drawn twice with the same strokes, once as colour and once as height; the
   height becomes the normal map and rides in the colour map's alpha, so that where two
   grounds meet the pebbles of one stand up through the mud of the other. */

const h = (a, b) => tex.hash2(a | 0, b | 0, 77);
function paintSet(size, base, strokes, strength){
  const mk = () => { const c = document.createElement("canvas"); c.width = c.height = size; return c.getContext("2d"); };
  const C = mk(), H = mk();
  const ci = C.createImageData(size, size), hi = H.createImageData(size, size);
  for(let j = 0; j < size; j++) for(let i = 0; i < size; i++){
    const k = (j * size + i) * 4, o = base(i / size, j / size);
    ci.data[k] = o[0]; ci.data[k + 1] = o[1]; ci.data[k + 2] = o[2]; ci.data[k + 3] = 255;
    hi.data[k] = hi.data[k + 1] = hi.data[k + 2] = o[3] * 255; hi.data[k + 3] = 255;
  }
  C.putImageData(ci, 0, 0); H.putImageData(hi, 0, 0);
  // everything is drawn nine times over so that the tile has no edge
  strokes((x, y, r, draw) => { for(const ox of [-1, 0, 1]) for(const oy of [-1, 0, 1]){
    const X = (x + ox) * size, Y = (y + oy) * size, R = r * size; if(X < -R || Y < -R || X > size + R || Y > size + R) continue;
    C.save(); H.save(); C.translate(X, Y); H.translate(X, Y); draw(C, H, size); C.restore(); H.restore(); } });
  const cd = C.getImageData(0, 0, size, size), hd = H.getImageData(0, 0, size, size).data;
  const nd = new Uint8Array(size * size * 4), col = new Uint8Array(size * size * 4), m = size - 1;
  const hh = (i, j) => hd[(((j & m) * size) + (i & m)) * 4];
  for(let j = 0; j < size; j++) for(let i = 0; i < size; i++){
    const k = (j * size + i) * 4, dx = (hh(i - 1, j) - hh(i + 1, j)) * strength / 255, dy = (hh(i, j - 1) - hh(i, j + 1)) * strength / 255, l = 1 / Math.hypot(dx, dy, 1);
    nd[k] = 127.5 + dx * l * 127; nd[k + 1] = 127.5 + dy * l * 127; nd[k + 2] = 127.5 + l * 127; nd[k + 3] = 255;
    col[k] = cd.data[k]; col[k + 1] = cd.data[k + 1]; col[k + 2] = cd.data[k + 2]; col[k + 3] = hh(i, j);
  }
  const t = (d, srgb) => { const q = new THREE.DataTexture(d, size, size, THREE.RGBAFormat); q.wrapS = q.wrapT = THREE.RepeatWrapping;
    q.magFilter = THREE.LinearFilter; q.minFilter = THREE.LinearMipmapLinearFilter; q.generateMipmaps = true; q.anisotropy = G.anisotropy; q.needsUpdate = true; return q; };
  return { map: t(col), nrm: t(nd) };
}
const shade = (c, v, a = 1) => `rgba(${Math.round(c[0] * v)},${Math.round(c[1] * v)},${Math.round(c[2] * v)},${a})`;
function stone(C, H, s, r, seed, c){
  const pts = 9; C.beginPath(); H.beginPath();
  for(let i = 0; i <= pts; i++){ const a = i / pts * 6.283, q = r * s * (.75 + h(seed, i % pts) * .35), x = Math.cos(a) * q, y = Math.sin(a) * q * .8; i ? (C.lineTo(x, y), H.lineTo(x, y)) : (C.moveTo(x, y), H.moveTo(x, y)); }
  C.save(); C.shadowColor = "rgba(0,0,0,.7)"; C.shadowBlur = r * s * .7; C.fillStyle = shade(c, .9); C.fill(); C.restore();
  C.save(); C.clip(); const g = C.createRadialGradient(-r * s * .25, -r * s * .3, 0, 0, 0, r * s * 1.1); g.addColorStop(0, shade(c, 1.35)); g.addColorStop(1, shade(c, .55)); C.fillStyle = g; C.fillRect(-r * s * 2, -r * s * 2, r * s * 4, r * s * 4);
  for(let i = 0; i < 14; i++){ C.fillStyle = shade(c, h(seed, i + 20) < .5 ? .6 : 1.5, .35); C.fillRect((h(seed, i + 40) - .5) * r * s * 2, (h(seed, i + 60) - .5) * r * s * 2, 1 + h(seed, i) * r * s * .2, 1 + r * s * .06); } C.restore();
  const k = H.createRadialGradient(0, 0, 0, 0, 0, r * s); k.addColorStop(0, "#fff"); k.addColorStop(.7, "#ddd"); k.addColorStop(1, "#777"); H.fillStyle = k; H.fill();
}
function deadLeaf(C, H, s, len, seed, c, top){
  const L = len * s, w = L * (.2 + h(seed, 1) * .16), bend = (h(seed, 2) - .5) * L * .3;
  C.rotate(h(seed, 3) * 6.283); const a = h(seed, 3) * 6.283; H.rotate(a);
  const path = g => { g.beginPath(); g.moveTo(-L / 2, 0); g.bezierCurveTo(-L * .2, -w + bend, L * .2, -w + bend, L / 2, bend * .4); g.bezierCurveTo(L * .2, w + bend, -L * .2, w + bend, -L / 2, 0); };
  C.save(); C.shadowColor = "rgba(0,0,0,.65)"; C.shadowBlur = L * .10; C.shadowOffsetY = L * .035; path(C); C.fillStyle = shade(c, 1); C.fill(); C.restore();
  C.save(); path(C); C.clip(); const g = C.createLinearGradient(0, -w, 0, w); g.addColorStop(0, shade(c, 1.35)); g.addColorStop(.5, shade(c, .9)); g.addColorStop(1, shade(c, .6)); C.fillStyle = g; C.fillRect(-L, -L, L * 2, L * 2);
  for(let i = 0; i < 9; i++){ C.fillStyle = shade(c, .35 + h(seed, i) * .3, .5); C.beginPath(); C.arc((h(seed, i + 9) - .5) * L, (h(seed, i + 19) - .5) * w * 2, L * .05 * h(seed, i + 29), 0, 7); C.fill(); }
  C.strokeStyle = shade(c, .5, .8); C.lineWidth = Math.max(.7, L * .012); C.beginPath(); C.moveTo(-L / 2, 0); C.quadraticCurveTo(0, bend, L / 2, bend * .4);
  for(let i = 1; i < 7; i++){ const x = -L / 2 + i * L / 7; for(const d of [-1, 1]){ C.moveTo(x, bend * .5); C.lineTo(x + L * .11, bend * .5 + d * w * .8); } } C.stroke(); C.restore();
  path(H); const v = 90 + top * 150; const k = H.createLinearGradient(0, -w, 0, w); k.addColorStop(0, `rgb(${v},${v},${v})`); k.addColorStop(.5, `rgb(${v * .72},${v * .72},${v * .72})`); k.addColorStop(1, `rgb(${v},${v},${v})`); H.fillStyle = k; H.fill();
}
function twig(C, H, s, len, seed, c){
  const a = h(seed, 5) * 6.283; for(const g of [C, H]){ g.rotate(a); g.lineCap = "round"; g.beginPath(); g.moveTo(-len * s / 2, 0); g.quadraticCurveTo(0, (h(seed, 6) - .5) * len * s * .3, len * s / 2, 0); }
  const w = s * (.003 + h(seed, 7) * .006); C.save(); C.shadowColor = "rgba(0,0,0,.8)"; C.shadowBlur = w * 2; C.shadowOffsetY = w; C.strokeStyle = shade(c, .8); C.lineWidth = w; C.stroke(); C.restore();
  C.strokeStyle = shade(c, 1.5, .6); C.lineWidth = w * .35; C.stroke(); H.strokeStyle = "#eee"; H.lineWidth = w; H.stroke();
}
const LEAF = [[104, 72, 40], [128, 88, 46], [82, 58, 36], [146, 104, 54], [70, 56, 38], [92, 84, 44], [60, 44, 32]];
function paintAll(){
  const S = tex.sizeFor("floor", 1024), n = (u, v, f, o, s) => tex.fbmTile(u * f, v * f, f, o, s);
  const litter = paintSet(S, (u, v) => { const a = n(u, v, 6, 5, 11), b = n(u, v, 64, 3, 12), k = .45 + a * .5 + b * .45; return [52 * k, 40 * k, 27 * k, .10 + b * .16]; }, put => {
    for(let i = 0; i < 260; i++) put(h(i, 1), h(i, 2), .02, (C, H, s) => stone(C, H, s, .003 + Math.pow(h(i, 3), 4) * .014, i, [96, 88, 76]));
    for(let i = 0; i < 1500; i++){ const t = i / 1500, c = LEAF[(h(i, 11) * LEAF.length) | 0], q = .45 + t * .55; put(h(i, 12), h(i, 13), .08, (C, H, s) => deadLeaf(C, H, s, .03 + h(i, 14) * .055, i + 500, c.map(v => v * q * (.7 + h(i, 15) * .6)), t));
      if(i % 11 === 0) put(h(i, 21), h(i, 22), .12, (C, H, s) => twig(C, H, s, .05 + h(i, 23) * .16, i, [84, 66, 46])); }
  }, 5);
  const mud = paintSet(S, (u, v) => { const w = n(u, v, 5, 3, 31) - .5, a = n(u + w * .12, v - w * .1, 9, 5, 32), r = 1 - Math.abs(n(u + w * .2, v, 14, 4, 33) * 2 - 1), b = n(u, v, 90, 2, 34);
    const H = clamp(.12 + a * .62 + r * .22 + (b - .5) * .16, 0, 1), k = .55 + H * .62 + (b - .5) * .3; return [66 * k, 49 * k, 34 * k, H]; }, put => {
    for(let i = 0; i < 420; i++) put(h(i, 41), h(i, 42), .03, (C, H, s) => stone(C, H, s, .002 + Math.pow(h(i, 43), 5) * .018, i + 900, [84, 72, 60]));
    for(let i = 0; i < 120; i++) put(h(i, 51), h(i, 52), .08, (C, H, s) => { C.globalAlpha = .85; deadLeaf(C, H, s, .025 + h(i, 53) * .04, i + 2000, LEAF[(h(i, 54) * LEAF.length) | 0].map(v => v * .62), .4); });
    for(let i = 0; i < 40; i++) put(h(i, 61), h(i, 62), .15, (C, H, s) => twig(C, H, s, .04 + h(i, 63) * .14, i + 300, [70, 54, 38]));
  }, 7);
  const rock = paintSet(S, (u, v) => { const w = n(u, v, 4, 4, 51) - .5, a = n(u + w * .3, v + w * .3, 7, 6, 52), cr = 1 - Math.abs(n(u + w * .35, v + w * .2, 5, 5, 53) * 2 - 1), b = n(u, v, 110, 2, 54), moss = smooth(.5, .64, n(u, v, 6, 5, 55));
    const H = clamp(.2 + a * .7 - Math.pow(cr, 14) * .5, 0, 1), k = .5 + H * .75 + (b - .5) * .35; const q = 1 - moss * .85;
    return [(92 * q + 46 * (1 - q)) * k, (88 * q + 60 * (1 - q)) * k, (78 * q + 24 * (1 - q)) * k, clamp(H + moss * (b * .35), 0, 1)]; }, put => {}, 8);
  return { litter, mud, rock };
}

/* ---------------------------------------------------------- the dapple ---
   Sun through leaves is not leaf-shaped. Every gap in the roof is a pinhole and throws a
   round image of the sun, so this is a scatter of soft discs, carried down the slant of
   the light and stirred by the wind. One map, used by the ground and by every plant. */
let shared = null;
export function lightUniforms(){
  if(shared) return shared;
  const map = tex.drawTexture("dapple", 512, (g, s) => {
    g.fillStyle = "#000"; g.fillRect(0, 0, s, s); g.globalCompositeOperation = "lighter";
    for(let i = 0; i < 520; i++){ const cx = h(i, 71), cy = h(i, 72), r = (.007 + Math.pow(h(i, 73), 2.5) * .05) * s, v = .25 + h(i, 74) * .6;
      // discs come in drifts, the way gaps in leaves do
      if(tex.fbmTile(cx * 5, cy * 5, 5, 3, 91) < .43 + h(i, 75) * .1) continue;
      for(const ox of [-1, 0, 1]) for(const oy of [-1, 0, 1]){ const x = (cx + ox) * s, y = (cy + oy) * s; if(x < -r || y < -r || x > s + r || y > s + r) continue;
        const k = g.createRadialGradient(x, y, r * .55, x, y, r); k.addColorStop(0, `rgba(255,255,255,${v})`); k.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = k; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }
  }, {});
  const e = (config.world.sunElevationDeg || 0) * Math.PI / 180, L = G.dapple;
  shared = { uDapple: { value: map }, uSway: { value: 0 }, uCover: { value: 1 },
             uSun: { value: new THREE.Vector4(1 / Math.tan(e), Math.sin(e), 1 / L.size, map ? L.floor : 1) }, uGain: { value: L.gain }, uFire: { value: -1e5 }, uGrow: { value: new THREE.Vector4(0, 0, 0, 9) }, uSoft: { value: null }, uSoftAt: { value: new THREE.Vector4(0, 1, 1, 0) }, uTrail: { value: cutUniforms().uLane.value }, uTrailAt: cutUniforms().uLaneAt };
  return shared;
}
export function setFire(x){ lightUniforms().uFire.value = x; }
// growing back: everything within r of (x, z) is, and the last few metres of that are on their way up
export function setGrow(x, z, r){ const g = lightUniforms().uGrow.value; g.x = x; g.y = z; g.z = r; }
let bare = 0; export function setBare(k){ bare = k; }        // no roof: no broken light under it
export const DAPPLE_GLSL = `
uniform sampler2D uDapple; uniform float uSway, uCover, uGain, uFire; uniform vec4 uSun, uGrow;
// how burnt this point is, 0 to 1. uFire is where the front of the burn stands (world/fire.js)
float charred(vec3 w){ if(uFire < -9e4) return 0.0; return clamp((uFire - w.x + sin(w.z * .9 + w.y) * 1.4 + sin(w.z * 3.1 + w.x * 2.0) * .7 - w.y * .0) / 7.0, 0.0, 1.0); }
uniform sampler2D uSoft; uniform highp sampler2D uTrail; uniform highp vec4 uSoftAt; uniform highp vec2 uTrailAt;
// how much sky is lost here: r to the low growth, g to the trees (world/soft.js)
vec2 lost(highp vec3 w){ if(uSoftAt.w <= 0.0) return vec2(0.0); highp float a = w.x - uTrailAt.x, i = floor(a);
  highp float c = mix(texture2D(uTrail, vec2((i + .5) / uTrailAt.y, .5)).r, texture2D(uTrail, vec2((i + 1.5) / uTrailAt.y, .5)).r, a - i), v = (w.z - c) / uSoftAt.z + .5;
  return v < 0.0 || v > 1.0 ? vec2(0.0) : texture2D(uSoft, vec2((w.x - uSoftAt.x) / uSoftAt.y, v)).rg * uSoftAt.w * smoothstep(0.0, .08, min(v, 1.0 - v)); }
float grown(vec3 w){ return uGrow.z <= 0.0 ? 0.0 : 1.0 - smoothstep(uGrow.z - uGrow.w, uGrow.z, distance(w.xz, uGrow.xy) + sin(w.x * 1.7 + w.z * 2.3) * 1.2); }
float speck(vec3 w){ return fract(sin(dot(floor(w * 52.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float dapple(vec3 w){
  vec2 p = vec2((w.x - w.y * uSun.x) * uSun.y, w.z) * uSun.z;
  vec2 s = vec2(sin(uSway * .7), cos(uSway * .53)) * .006;
  float a = texture2D(uDapple, p + s).r, b = texture2D(uDapple, p * .43 + .37 - s * .6).r;
  return mix(1.0, uSun.w + (a * .75 + b * .75) * uGain, uCover);
}
`;

/* ---------------------------------------------------------- the material --- */
let ground = null, sets = null, cuts = null;
// Where the coarse mesh steps aside: between which two x's the strip is up, and where the
// lane runs, a metre at a time.
function cutUniforms(){
  if(cuts) return cuts;
  const n = Math.ceil(LX) + 1, d = new Float32Array(n * 4); for(let i = 0; i < n; i++) d[i * 4] = laneCentre(-LX / 2 + i);
  const t = new THREE.DataTexture(d, n, 1, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return cuts = { uLane: { value: t }, uCut: { value: new THREE.Vector4(1, 0, G.detail.stripHalfWidth - .4, 0) }, uLaneAt: { value: new THREE.Vector2(-LX / 2, n) } };
}
export function groundMaterial(){
  if(ground) return ground;
  if(typeof document === "undefined") return null;
  sets = paintAll();
  const g = v => Number(v).toFixed(4), M = G.material;
  ground = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0xffffff, shininess: 30, dithering: true });
  ground.extensions = { derivatives: true };
  ground.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, lightUniforms(), { tL: { value: sets.litter.map }, tM: { value: sets.mud.map }, tR: { value: sets.rock.map },
      nL: { value: sets.litter.nrm }, nM: { value: sets.mud.nrm }, nR: { value: sets.rock.nrm } }, cutUniforms());
    sh.vertexShader = "attribute float wet; varying float vWet; varying vec3 vW; varying vec3 vWN; varying float vCut;\n" + sh.vertexShader
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n vWet = max(wet, 0.0); vCut = wet < 0.0 ? 1.0 : 0.0; vW = (modelMatrix * vec4(position, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * normal);");
    sh.fragmentShader = "varying float vWet; varying vec3 vW; varying vec3 vWN;\nuniform sampler2D tL, tM, tR, nL, nM, nR; varying float vCut; uniform highp sampler2D uLane; uniform highp vec4 uCut; uniform highp vec2 uLaneAt;\nfloat gWet; vec3 gN;\n" + DAPPLE_GLSL + sh.fragmentShader
      .replace("#include <map_fragment>", `
        if(vCut > .5 && vW.x > uCut.x && vW.x < uCut.y){ highp float a = vW.x - uLaneAt.x, i = floor(a);
          if(abs(vW.z - mix(texture2D(uLane, vec2((i + .5) / uLaneAt.y, .5)).r, texture2D(uLane, vec2((i + 1.5) / uLaneAt.y, .5)).r, a - i)) < uCut.z) discard; }
        vec3 wn = normalize(vWN), an = abs(wn);
        // straight down on the flat; across the face on a bank
        bool side = an.y < .62; vec2 q = side ? (an.x > an.z ? vW.zy : vW.xy) : vW.xz;
        vec2 uL = q / ${g(M.litterTile)}, uM = q / ${g(M.mudTile)}, uR = q / ${g(M.rockTile)};
        vec4 cL = texture2D(tL, uL), cM = texture2D(tM, uM), cR = texture2D(tR, uR);
        // stood next to, a bank is not a photograph of a cliff: closer grain, damp streaks, soil and dead leaves on every ledge
        vec4 cF = texture2D(tR, mat2(.77, .64, -.64, .77) * uR * 4.3 + .4), cS = texture2D(tR, uR * .23 + .6); float grain = dot(cF.rgb, vec3(.33)), slab = dot(cS.rgb, vec3(.33));
        cR.rgb *= (.35 + grain * 1.9) * (.55 + slab * 1.2); cR.a = clamp(cR.a * .5 + cF.a * .7, 0.0, 1.0);
        cR.rgb = mix(cR.rgb, dot(cR.rgb, vec3(.33)) * vec3(1.02, 1.0, .84), .45);
        // the same tile again, turned and larger, so the eye cannot find the repeat
        vec4 cL2 = texture2D(tL, mat2(.8, .6, -.6, .8) * uL * .37 + .21), cM2 = texture2D(tM, mat2(.6, .8, -.8, .6) * uM * .41 + .13);
        cL.rgb = mix(cL.rgb, cL2.rgb, .35); cM.rgb = mix(cM.rgb, cM2.rgb, .4);
        float steep = smoothstep(.80, .56, wn.y) * (.62 + .75 * smoothstep(.18, .5, slab + (grain - .4) * .35));
        // height decides the join: whatever stands higher shows through
        float kL = 1.0 - vWet * 1.25 - steep, kM = vWet * 1.25 - .15, kR = steep * 1.3 - .1;
        kL = max(kL, 0.0) + cL.a * .5; kM = max(kM, 0.0) + cM.a * .5; kR = max(kR, 0.0) + cR.a * .5;
        float top = max(kL, max(kM, kR)) - .22; vec3 k = max(vec3(kL, kM, kR) - top, 0.0); k /= (k.x + k.y + k.z);
        vec3 alb = cL.rgb * k.x + cM.rgb * k.y + cR.rgb * k.z; alb *= alb;              // painted in sRGB, near enough
        gWet = clamp(vWet * 1.2, 0.0, 1.0) * k.y;
        alb *= mix(1.0, .62, gWet);
        diffuseColor.rgb = alb * ${g(M.brightness)} * (.55 + vColor * ${g(M.macro)});
        { float ch = charred(vW) * (1.0 - grown(vW)); vec3 ash = vec3(.030 + .05 * speck(vW * .6) * speck(vW * 1.7) + .02 * cM.a); diffuseColor.rgb = mix(diffuseColor.rgb, ash, smoothstep(.25, .8, ch)); gWet *= 1.0 - ch; }
        vec3 tn = (texture2D(nL, uL).xyz * k.x + texture2D(nM, uM).xyz * k.y + (texture2D(nR, uR).xyz * .5 + texture2D(nR, mat2(.77, .64, -.64, .77) * uR * 4.3 + .4).xyz * .5) * k.z) * 2.0 - 1.0; tn.xy *= 1.0 + k.z * .8;
        tn.xy *= ${g(M.normal)};
        gN = side ? normalize(wn + (an.x > an.z ? vec3(0.0, tn.y, tn.x) : vec3(tn.x, tn.y, 0.0))) : normalize(wn + vec3(tn.x, 0.0, tn.y));
        float hole = dot(vec3(cL.a, cM.a, cR.a), k);`)
      .replace("#include <color_fragment>", "")
      .replace("#include <specularmap_fragment>", `float specularStrength = mix(${g(M.drySheen)}, ${g(M.wetSheen)} * (1.15 - hole), gWet);`)
      .replace("#include <normal_fragment_maps>", "normal = normalize((viewMatrix * vec4(gN, 0.0)).xyz);")
      .replace("#include <lights_phong_fragment>", "#include <lights_phong_fragment>\n material.specularShininess = mix(8.0, 70.0, gWet);")
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        float dp = dapple(vW); reflectedLight.directDiffuse *= dp; reflectedLight.directSpecular *= dp;
        float cav = mix(.55, 1.0, smoothstep(.05, .5, hole)); reflectedLight.indirectDiffuse *= cav;
        { vec2 lo = lost(vW) * (1.0 - charred(vW) * (1.0 - grown(vW))); reflectedLight.indirectDiffuse *= (1.0 - lo.r * .88) * (1.0 - lo.g * .45) * mix(vec3(1.0), vec3(.80, 1.08, .62), lo.r); reflectedLight.directDiffuse *= 1.0 - lo.r * .42; reflectedLight.directSpecular *= 1.0 - lo.r * .7; }
        // wet ground takes the colour of the lit haze ahead of it
        float fr = pow(1.0 - max(dot(normalize(vViewPosition), normal), 0.0), 4.0);
        reflectedLight.indirectSpecular += vec3(${G.material.sky.map(g).join(",")}) * fr * gWet;`);
  };
  loadScans();
  return ground;
}
// A coarse mesh has no wetness of its own; the strip carries it. Below zero marks it as the
// mesh that steps aside for the strip.
export function dry(geo){ geo.setAttribute("wet", new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count).fill(-1), 1)); return geo; }

// config.ground.scans: { "mud": { "map": "assets/textures/….jpg", "normal": "…", "height": "…" }, … }
// Any that load replace the painted set; any that do not leave it exactly as it was.
function loadScans(){
  const scans = G.scans || {}, L = new THREE.ImageLoader();
  const get = u => new Promise((ok, no) => u ? L.load(u, ok, undefined, no) : ok(null));
  for(const k of ["litter", "mud", "rock"]){
    const s = scans[k]; if(!s || !s.map) continue;
    Promise.all([get(s.map), get(s.normal), get(s.height)]).then(([c, n, d]) => {
      const S = tex.sizeFor("floor", 1024), tint = s.tint || [1, 1, 1], px = im => { const e = document.createElement("canvas"); e.width = e.height = S; const x = e.getContext("2d"); x.drawImage(im, 0, 0, S, S); return x.getImageData(0, 0, S, S).data; };
      const C = px(c), D = d ? px(d) : null, a = sets[k].map.image.data; if(a.length !== C.length) return;
      for(let i = 0; i < C.length; i += 4){ a[i] = C[i] * tint[0]; a[i + 1] = C[i + 1] * tint[1]; a[i + 2] = C[i + 2] * tint[2]; a[i + 3] = D ? D[i] : (C[i] + C[i + 1] + C[i + 2]) / 3; }
      sets[k].map.needsUpdate = true;
      if(n){ sets[k].nrm.image.data.set(px(n)); sets[k].nrm.needsUpdate = true; }
    }).catch(() => {});
  }
}

/* ------------------------------------------------------------- the strip --- */
const chunks = new Map();
// across the trail: close-set in the middle, wider toward the banks
let across = null;
function rowsAcross(){
  const D = G.detail, half = [0]; let v = 0;
  while(v < D.stripHalfWidth){ v += v < D.fineHalfWidth ? D.cell : D.bankCell; half.push(Math.min(v, D.stripHalfWidth)); }
  return across = [...half.slice(1).reverse().map(q => -q), ...half];
}
let waterMat = null, mirror = null;

function buildChunk(k){
  const D = G.detail, len = D.chunkLength, st = D.cell, x0 = k * len, nx = Math.round(len / st), O = across || rowsAcross(), nz = O.length - 1, W = D.stripHalfWidth;
  const p = new Float32Array((nx + 1) * (nz + 1) * 3), wet = new Float32Array((nx + 1) * (nz + 1)), col = new Float32Array(p.length), idx = [];
  for(let i = 0; i <= nx; i++){ const x = x0 + i * st, lz = laneCentre(x);
    for(let j = 0; j <= nz; j++){ const z = lz + O[j], q = i * (nz + 1) + j, d = detailAt(x, z);
      p[q * 3] = x; p[q * 3 + 1] = baseAt(x, z) + d.y - .05 * smooth(W - .8, W, Math.abs(O[j])); p[q * 3 + 2] = z; wet[q] = d.wet; col[q * 3] = .115; col[q * 3 + 1] = .10; col[q * 3 + 2] = .06;
      if(i < nx && j < nz){ const b = q + nz + 1; idx.push(q, q + 1, b, q + 1, b + 1, b); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("wet", new THREE.BufferAttribute(wet, 1)); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, groundMaterial()); m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m);
  return m;
}

/* ------------------------------------------------------------ the puddles ---
   A real mirror: the world is drawn again from under the water, small, and laid back on
   it. One mirror serves every puddle in view, set to the nearest one's level; they are
   all within a hand's breadth of each other and nobody can tell. */
export function buildFloor(){
  if(typeof document === "undefined") return;
  const P = G.puddle; mirror = { on: true, rt: null, cam: new THREE.PerspectiveCamera(), m: new THREE.Matrix4(), plane: new THREE.Plane(), tick: 0 };
  mirror.rt = new THREE.WebGLRenderTarget(P.mirrorSize, P.mirrorSize / 2, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  mirror.rt.texture.encoding = THREE.sRGBEncoding;
  waterMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: Object.assign({ uMir: { value: mirror.rt.texture }, uPM: { value: mirror.m }, uT: { value: 0 }, uOn: { value: 0 },
      uFog: { value: new THREE.Color(Number(config.render.fogColour)) }, uFd: { value: config.render.fogDensity }, nMud: { value: groundMaterial() && sets.mud.nrm } }, lightUniforms()),
    vertexShader: "uniform mat4 uPM; attribute float dep; varying float vE; varying vec4 vM; varying vec3 vW; varying float vD; void main(){ vE = dep; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vM = uPM * w; vec4 e = viewMatrix * w; vD = -e.z; gl_Position = projectionMatrix * e; }",
    fragmentShader: DAPPLE_GLSL + `
      uniform sampler2D uMir, nMud; uniform float uT, uOn, uFd; uniform vec3 uFog; varying float vE; varying vec4 vM; varying vec3 vW; varying float vD;
      void main(){
        vec2 r = texture2D(nMud, vW.xz * .35 + vec2(uT * .012, uT * .009)).xy + texture2D(nMud, vW.zx * .22 - vec2(uT * .010, 0.0)).xy - 1.0;
        vec3 v = normalize(cameraPosition - vW), n = normalize(vec3(r.x * .05, 1.0, r.y * .05));
        float fr = .10 + .90 * pow(1.0 - max(dot(v, n), 0.0), 3.0);
        vec3 m = uOn > .5 ? texture2D(uMir, vM.xy / vM.w + r * ${Number(P.ripple).toFixed(4)}).rgb : mix(uFog * .55, uFog * 1.5, smoothstep(.0, .6, 1.0 - v.y));
        vec3 bed = vec3(.055, .042, .028) * (.6 + dapple(vW) * .5);
        vec3 c = mix(bed, m, clamp(fr * 1.25, 0.0, 1.0));
        float f = 1.0 - exp(-uFd * uFd * vD * vD);
        // it thins to nothing where it meets the ground, and the last of it is only wet mud
        float deep = smoothstep(-.004, ${Number(P.edge).toFixed(4)}, vE + r.x * .006); gl_FragColor = vec4(mix(c, uFog, f), mix(.80, 1.0, fr) * deep);
      }` });
  // each one knows how deep it is all the way across
  const pond = p => { const S = 32, R = 9, k = p.r * 1.45, pos = [0, 0, 0], dep = [0], idx = [], at = (x, z) => p.level - baseAt(p.x + x * k, p.z + z * k) - detailAt(p.x + x * k, p.z + z * k).y; dep[0] = at(0, 0);
    for(let r = 1; r <= R; r++) for(let s = 0; s < S; s++){ const a = s / S * Math.PI * 2, x = Math.cos(a) * r / R, z = Math.sin(a) * r / R; pos.push(x, 0, z); dep.push(r === R ? Math.min(0, at(x, z)) : at(x, z)); }
    for(let s = 0; s < S; s++) idx.push(0, 1 + (s + 1) % S, 1 + s); for(let r = 1; r < R; r++) for(let s = 0; s < S; s++){ const a = 1 + (r - 1) * S + s, b = 1 + (r - 1) * S + (s + 1) % S; idx.push(a, b, a + S, b, b + S, a + S); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("dep", new THREE.Float32BufferAttribute(dep, 1)); g.setIndex(idx); return g; };
  for(const p of allPuddles()){ const w = new THREE.Mesh(pond(p), waterMat); w.scale.set(p.r * 1.45, 1, p.r * 1.45); w.position.set(p.x, p.level, p.z); w.visible = false; w.renderOrder = 2; scene.add(w); p.mesh = w; }
}

// Once a frame, before the picture is drawn. `hide` is what must not appear in the water.
export function updateFloor(renderer, cam, animT, cover, hide){
  if(!mirror) return;
  if(waterMat && scene.fog) waterMat.uniforms.uFog.value.copy(scene.fog.color);
  const u = lightUniforms(); u.uSway.value = animT; u.uCover.value += (cover * (1 - bare) - u.uCover.value) * .04;
  const D = G.detail, len = D.chunkLength, k0 = Math.floor((cam.position.x - D.view) / len), k1 = Math.floor((cam.position.x + D.view) / len);
  let built = 0;
  for(let k = k0; k <= k1; k++) if(!chunks.has(k) && built < (chunks.size < 4 ? 99 : 1) && k * len > -LX / 2 + 8 && (k + 1) * len < LX / 2 - 8){ chunks.set(k, buildChunk(k)); built++; }
  for(const [k, m] of chunks){ m.visible = k >= k0 && k <= k1; if(k < k0 - 6 || k > k1 + 6){ scene.remove(m); m.geometry.dispose(); chunks.delete(k); } }
  // the coarse mesh goes only where the strip has no gap in it
  { const me = Math.floor(cam.position.x / len), cut = cutUniforms().uCut.value; let a = me, b = me; while(a > k0 - 1 && chunks.has(a)) a--; while(b < k1 + 1 && chunks.has(b)) b++; if(chunks.has(me)) { cut.x = (a + 1) * len; cut.y = b * len; } else { cut.x = 1; cut.y = 0; } }
  // which puddles, and which is nearest
  let near = null, best = G.puddle.mirrorRange; const fx = -cam.matrixWorld.elements[8], fz = -cam.matrixWorld.elements[10];
  for(const p of puddles){ const dx = p.x - cam.position.x, dz = p.z - cam.position.z, d = Math.hypot(dx, dz); p.mesh.visible = d < G.puddle.view;
    if(d < best && (d < p.r * 2 || dx * fx + dz * fz > 0)){ best = d; near = p; } }
  waterMat.uniforms.uT.value = animT; waterMat.uniforms.uFd.value = scene.fog.density;
  const on = mirror.on && near; waterMat.uniforms.uOn.value = on ? 1 : 0;
  if(!on) return;
  // the camera, turned over in the surface
  const y = near.level, c = mirror.cam; cam.updateMatrixWorld();
  const pos = cam.position, dir = new THREE.Vector3(); cam.getWorldDirection(dir);
  c.fov = cam.fov; c.aspect = cam.aspect; c.near = cam.near; c.far = G.puddle.mirrorFar; c.updateProjectionMatrix();
  c.position.set(pos.x, 2 * y - pos.y, pos.z); c.up.set(0, -1, 0); c.lookAt(pos.x + dir.x, 2 * y - pos.y - dir.y, pos.z + dir.z); c.updateMatrixWorld();
  // not every frame: the picture keeps the projection it was drawn with until the next one
  if(mirror.tick++ % G.puddle.everyFrames) return;
  mirror.m.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
  // only what stands above the water
  mirror.plane.set(new THREE.Vector3(0, 1, 0), -(y + .02));
  const was = [renderer.getRenderTarget(), renderer.clippingPlanes, renderer.shadowMap.autoUpdate], hid = hide().concat(puddles.map(p => p.mesh), [...chunks.values()]).filter(o => o && o.visible);
  hid.forEach(o => o.visible = false);
  // light in the water has come a long way through leaves; let more of it through the haze
  const fog = scene.fog.density; scene.fog.density = fog * G.puddle.mirrorHaze;
  renderer.shadowMap.autoUpdate = false; renderer.clippingPlanes = [mirror.plane]; renderer.setRenderTarget(mirror.rt); renderer.clear(); renderer.render(scene, c);
  scene.fog.density = fog; renderer.setRenderTarget(was[0]); renderer.clippingPlanes = was[1]; renderer.shadowMap.autoUpdate = was[2]; hid.forEach(o => o.visible = true);
}
export function applyDowngrade(){ if(mirror){ mirror.on = false; } }
