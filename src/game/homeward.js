// game/homeward.js — the second half of the first world: what the ones before him left, the
// room where it was all known, and the way off.
//
// THE RULE (claude/the-whole-story.md): the planet keeps one version of each person and puts
// it back after every burn, a little wronger. He is the third. The other two stopped walking.
// Their suits are built for heat, so the suits are still there. Nothing here says so.
//
// This module owns three things: the empty suits, Lindqvist's shelter with the second file on
// its terminal, and the ship. WHERE is config.homeward; every WORD is story.homeward.
// Nothing here draws from the world's random numbers.
import { laneCentre, surface } from "../world/floor.js?v=40";
import { growth } from "./gates.js?v=40";
import { ask } from "../world/lamp.js?v=40";
import * as mirror from "./mirror.js?v=40";
import { trail } from "./traces.js?v=40";

let fell = [], turn = null, finished = null, speak = null;
let THREE, scene, S, C, T, LAST, figure, showMsg, toast, esc, play, sound, manifest, storyMod, ship = null, filed = false, seenName = false;
const h = n => { const v = Math.sin(n * 127.1 + 9.2) * 43758.5453; return v - Math.floor(v); };

export function initHomeward(config, story, deps){
  ({ THREE, scene, S, figure, showMsg, toast, esc, play, sound, manifest, storyMod, turn, finished, say: speak } = deps); C = config.homeward; T = story.homeward; LAST = config.shelter;
  fell = []; S.report = null; filed = seenName = false; ship = { x: C.ship.x, z: laneCentre(C.ship.x) + C.ship.off };
}

// The name on the hull is the one he gave it, one letter out. Never the first letter, or he
// would not think he had read it before.
const NEAR = { a: "e", e: "a", i: "e", o: "u", u: "o", y: "i", n: "m", m: "n", l: "t", t: "l", r: "n", s: "z", c: "k", k: "c", d: "b", b: "d", h: "n", w: "v", v: "w", g: "q", p: "b", f: "t" };
// n letters out: one for the planet having done this before, and one more each time he burns.
export function wrong(name, n = 1){
  const s = [...String(name || "")], can = s.map((c, i) => i).filter(i => i > 0 && NEAR[s[i].toLowerCase()]); if(!can.length) return s.join("") + (s[s.length - 1] || "e");
  const from = l => { const m = Math.floor(l.length / 2); return [...l.slice(m), ...l.slice(0, m).reverse()]; }, vowel = i => /[aeiou]/i.test(s[i]);
  for(const i of [...from(can.filter(vowel)), ...from(can.filter(i => !vowel(i)))].slice(0, n)){ const c = NEAR[s[i].toLowerCase()]; s[i] = s[i] === s[i].toUpperCase() ? c.toUpperCase() : c; }
  return s.join("");
}
const hull = () => wrong(S.ship, 1 + fell.length);
const fill = s => String(s).replace(/\{planet\}/g, () => esc(S.planet)).replace(/\{surveyor\}/g, () => esc(S.name)).replace(/\{ship\}/g, () => esc(S.ship)).replace(/\{wrong\}/g, () => esc(hull())).replace(/\{days\}/g, () => 88 * (3 + fell.length));

/* ------------------------------------------------------------------ things --- */
let M = null, creepers = [];
export function mats(){
  if(M) return M; const L = new THREE.TextureLoader(), map = (f, x, y, srgb) => { const t = L.load("assets/textures/" + f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); t.anisotropy = 4; if(srgb) t.encoding = THREE.sRGBEncoding; return t; };
  const P = (color, o) => new THREE.MeshPhongMaterial(Object.assign({ color, specular: 0x222222, shininess: 24 }, o));
  const pale = (f, x, y, mean, gain) => { const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d"); g.fillStyle = "#c9c6bb"; g.fillRect(0, 0, 512, 512); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); t.anisotropy = 4; t.encoding = THREE.sRGBEncoding;
    new THREE.ImageLoader().load("assets/textures/" + f, im => { g.drawImage(im, 0, 0, 512, 512); const d = g.getImageData(0, 0, 512, 512), a = d.data; for(let i = 0; i < a.length; i += 4){ const l = (a[i] + a[i + 1] + a[i + 2]) / 3, v = 186 + (l - mean) * gain, dirt = Math.max(0, (mean - l) * .5); a[i] = v + 6; a[i + 1] = v + 1 - dirt * .1; a[i + 2] = v - 12 - dirt * .4; } g.putImageData(d, 0, 0); t.needsUpdate = true; }, undefined, () => {}); return t; };
  return M = { hull: P(0xb9b5a8, { map: pale("hull_diff.jpg", 3, 2, 60, 1.7), normalMap: map("plate_nor.jpg", 4, 3), specular: 0x55534c, shininess: 40 }), plate: P(0x9d9a90, { map: map("plate_diff.jpg", 2, 2, true), normalMap: map("plate_nor.jpg", 2, 2) }), dark: P(0x1a1b1c, { shininess: 12 }), tile: P(0x2b2a28, { map: map("plate_diff.jpg", 6, 2, true), normalMap: map("plate_nor.jpg", 6, 2) }), foil: P(0x6b4a1e, { normalMap: map("rock_nor.jpg", 3, 1), specular: 0x2c2210, shininess: 30 }), metal: P(0x8b8f90, { map: map("plate_diff.jpg", 1, 1, true), normalMap: map("plate_nor.jpg", 1, 1), specular: 0x4a4a4a, shininess: 46 }), rubber: P(0x24221f), glass: P(0x0a1014, { specular: 0xbfd0d8, shininess: 160 }), orange: P(0x7d3714), wood: P(0x9c907c, { map: map("wood_diff.jpg", 1, 1, true), normalMap: map("wood_nor.jpg", 1, 1), specular: 0x141210, shininess: 10 }) };
}
export const add = (g, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
// A creeper over something: a stem through these points, in leaf all the way along.
export function creeper(g, pts, size, n, seed){
  const G = growth(), curve = new THREE.CatmullRomCurve3(pts.map(p => V(...p))); add(g, new THREE.TubeGeometry(curve, 24, .022, 5), G.stem, 0, 0, 0);
  const pos = [], uv = [], nor = [], ind = [], q = new THREE.Quaternion(), e = new THREE.Euler();
  for(let k = 0; k < n; k++){ const at = curve.getPoint((k + .5) / n), s = size * (.5 + h(k + seed) * .8), c = Math.hypot(at.x, at.z) || 1, out = V(at.x / c, .55, at.z / c); q.setFromEuler(e.set((h(k + seed + 1) - .5) * 2, h(k + seed + 2) * 6.3, (h(k + seed + 3) - .3) * 2)); const b = pos.length / 3;
    for(const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]){ const w = V((u - .5) * s * .6, v * s, (u - .5) * (v - .5) * s * .4).applyQuaternion(q).add(at).addScaledVector(out, .06); pos.push(w.x, w.y, w.z); uv.push(u, v); nor.push(out.x, out.y, out.z); } ind.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  creepers.push([g, G]);
  const m = new THREE.BufferGeometry(); m.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); m.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); m.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); m.setIndex(ind); add(g, m, G.leaf, 0, 0, 0);
}
function glow(colour){ const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, `rgba(${colour},.9)`); q.addColorStop(.3, `rgba(${colour},.28)`); q.addColorStop(1, `rgba(${colour},0)`); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }
export const halo = (g, colour, x, y, z, s, o) => { const k = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(colour), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: o })); k.position.set(x, y, z); k.scale.setScalar(s); g.add(k); return k; };

function buildSuits(){
  for(const p of C.suits) laySuit(p, laneCentre(p.x) + p.off);
}
function laySuit(p, z){
  { const K = mats(), y = surface(p.x, z), g = new THREE.Group(); g.position.set(p.x, y, z); g.rotation.y = p.turn; scene.add(g);
    const f = figure({ pose: p.pose, ruin: true }); g.add(f);
    if(p.pose === "sit"){ f.position.set(0, p.lift, 0); f.rotation.x = p.lean; const log = add(g, new THREE.CylinderGeometry(.24, .30, 2.6, 12), K.wood, .1, .16, -.10, 0, 0, Math.PI / 2 + .04); log.rotation.y = .1; creeper(g, [[-.9, .1, .3], [-.45, .5, .1], [-.22, 1.0, .02], [.05, 1.12, .16], [.28, .8, .2], [.36, .4, .5], [.7, .05, .8]], .20, 26, 5); }
    else { // it lies the way the ground does
      const e = .8, up = V(surface(p.x - e, z) - surface(p.x + e, z), e * 2, surface(p.x, z - e) - surface(p.x, z + e)).normalize(); g.quaternion.setFromUnitVectors(V(0, 1, 0), up).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), p.turn)); f.rotation.x = -Math.PI / 2; f.position.set(0, p.lift, .9); creeper(g, [[-.9, .05, -.7], [-.35, .28, -.35], [.1, .36, -.1], [.35, .2, .35], [.9, .05, .7]], .22, 24, 9); creeper(g, [[.7, .05, -.9], [.2, .32, -.6], [-.1, .34, .3], [-.6, .05, .9]], .18, 18, 31); } }
}

// Two halves of a hull tank laid on their side, a door, and a light that has been on for a very
// long time. It stands beside the trail with its door to it.
function buildShelter(){
  const K = mats(), g = new THREE.Group(), y = surface(LAST.x, LAST.z); g.position.set(LAST.x, y - .12, LAST.z); g.rotation.y = C.shelter.turn; scene.add(g);
  const R = 1.75, L = 5.6, skin = new THREE.CylinderGeometry(R, R, L, 36, 1, true, 0, Math.PI); add(g, skin, K.hull, 0, .35, 0, 0, 0, Math.PI / 2).material.side = THREE.DoubleSide;
  for(let i = 0; i <= 6; i++) add(g, new THREE.TorusGeometry(R + .03, .045, 8, 40, Math.PI), K.metal, -L / 2 + i * L / 6, .35, 0, 0, Math.PI / 2, 0);
  for(const s of [-1, 1]){ add(g, new THREE.BoxGeometry(L + .2, .42, .16), K.plate, 0, .16, s * R); const end = new THREE.CircleGeometry(R, 36, 0, Math.PI); add(g, end, K.plate, s * L / 2, .35, 0, 0, s * Math.PI / 2, 0); add(g, new THREE.BoxGeometry(.08, .4, R * 2), K.plate, s * L / 2, .16, 0); }
  // the door is in the long side, which faces him
  const d = new THREE.Group(); d.position.set(-.4, 0, R + .10); g.add(d); add(d, new THREE.BoxGeometry(1.5, 2.15, .75), K.plate, 0, 1.0, -.32); add(d, new THREE.BoxGeometry(1.0, 1.85, .07), K.metal, 0, .98, .08); add(d, new THREE.BoxGeometry(.86, 1.70, .05), K.hull, 0, .98, .12); add(d, new THREE.TorusGeometry(.15, .022, 8, 24), K.metal, .22, .95, .17); for(const q of [-.62, .62]) add(d, new THREE.CylinderGeometry(.035, .035, 1.9, 8), K.metal, q, 1.0, .09);
  const pane = add(d, new THREE.CircleGeometry(.17, 28), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }), 0, 1.5, .150); pane.castShadow = false; add(d, new THREE.TorusGeometry(.18, .03, 8, 28), K.metal, 0, 1.5, .15); halo(d, "255,205,140", 0, 1.5, .24, 1.5, .55);
  { const p = V(-.4, 1.7, R + 1.0).applyAxisAngle(V(0, 1, 0), g.rotation.y); ask({ x: g.position.x + p.x, y: g.position.y + p.y, z: g.position.z + p.z, colour: 0xffc98a, power: 1.2, reach: 10 }); }
  // the relay: a mast, guyed, with a red eye that still opens every few seconds
  add(g, new THREE.CylinderGeometry(.05, .09, 7.4, 8), K.metal, 2.2, 3.7, -1.3); add(g, new THREE.SphereGeometry(.62, 20, 10, 0, 6.3, 0, 1.1), K.metal, 2.2, 5.6, -.95, 1.9, 0, 0); for(const [a, b] of [[4.4, -3.2], [.2, -3.6], [3.4, 1.4]]){ const l = Math.hypot(a - 2.2, b + 1.3, 6.8), w = add(g, new THREE.CylinderGeometry(.008, .008, l, 4), K.dark, (a + 2.2) / 2, 3.4, (b - 1.3) / 2); w.quaternion.setFromUnitVectors(V(0, 1, 0), V(2.2 - a, 6.8, -1.3 - b).normalize()); }
  eye = halo(g, "255,70,40", 2.2, 7.5, -1.3, 1.6, 0);
  add(g, new THREE.BoxGeometry(.9, .6, .6), K.foil, 1.9, .3, R + .55, 0, .3); add(g, new THREE.CylinderGeometry(.26, .26, .8, 16), K.orange, 1.05, .4, R + .5);
  creeper(g, [[-3.0, 0, 1.7], [-2.5, 1.2, 1.35], [-1.9, 1.95, .7], [-1.0, 2.2, .3], [.3, 2.2, .2], [1.4, 2.05, .7], [2.2, 1.5, 1.3], [2.7, .3, 1.8]], .30, 60, 3); creeper(g, [[3.0, 0, -.8], [2.7, 1.2, .1], [1.6, 2.15, .1], [.4, 2.15, -.5], [-1.2, 2.1, .1], [-2.6, 1.6, .9]], .26, 44, 71); creeper(g, [[-1.5, 2.1, .7], [-1.3, 1.8, 1.45], [-1.35, 1.1, 1.95], [-1.25, .4, 2.1]], .22, 18, 17);
}
let eye = null;

// The ship. It is his: he would know it anywhere.
function buildShip(){
  const K = mats(), g = new THREE.Group(), y = surface(ship.x, ship.z); g.position.set(ship.x, y, ship.z); g.rotation.y = C.ship.turn; scene.add(g); ship.g = g;
  const lathe = (pts, m, n = 48) => add(g, new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n), m, 0, 0, 0);
  lathe([[.01, 1.15], [1.6, 1.18], [2.35, 1.45], [2.45, 1.75]], K.tile); lathe([[2.45, 1.75], [2.5, 1.8], [2.5, 2.5], [2.42, 2.56]], K.foil); lathe([[2.42, 2.56], [2.36, 3.4], [2.12, 4.5], [1.72, 5.5], [1.30, 6.1], [1.24, 6.2]], K.hull); lathe([[1.26, 6.2], [1.26, 6.5], [.95, 6.75], [.55, 6.86], [.01, 6.9]], K.plate);
  for(const [r, yy] of [[2.43, 2.6], [2.14, 4.5], [1.33, 6.12]]) add(g, new THREE.TorusGeometry(r, .035, 8, 64), K.metal, 0, yy, 0, Math.PI / 2);
  add(g, new THREE.CylinderGeometry(.42, .85, .9, 28, 1, true), K.dark, 0, .82, 0).material.side = THREE.DoubleSide;
  for(let i = 0; i < 4; i++){ const a = i * Math.PI / 2 + Math.PI / 4, c = Math.cos(a), s = Math.sin(a), strut = (x0, y0, x1, y1, r, side = 0) => { const p = V(c * x0 - s * side, y0, s * x0 + c * side), q = V(c * x1, y1, s * x1), o = add(g, new THREE.CylinderGeometry(r, r, p.distanceTo(q), 10), K.metal, 0, 0, 0); o.position.copy(p).add(q).multiplyScalar(.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), q.sub(p).normalize()); };
    strut(2.3, 2.3, 3.7, .12, .085); strut(1.9, 1.4, 3.45, .5, .045, .8); strut(1.9, 1.4, 3.45, .5, .045, -.8); add(g, new THREE.CylinderGeometry(.48, .56, .12, 24), K.plate, c * 3.72, .06, s * 3.72); add(g, new THREE.BoxGeometry(.42, .42, .42), K.plate, c * 2.12, 4.9, s * 2.12, 0, -a, .25); for(const u of [-.24, .24]) add(g, new THREE.CylinderGeometry(.05, .10, .2, 12), K.dark, c * 2.2 - s * u, 4.9, s * 2.2 + c * u, Math.PI / 2 * (u > 0 ? 1 : -1), -a, 0); }
  // hatch, ladder and ports on the side that faces the trail (+z)
  const face = (yy) => yy < 3.4 ? 2.42 - (yy - 2.56) * .07 : 2.36 - (yy - 3.4) * .22, tip = .12;
  add(g, new THREE.BoxGeometry(1.05, 1.5, .12), K.plate, .95, 3.42, face(3.4) - .20, -tip, .42, 0); add(g, new THREE.BoxGeometry(.86, 1.3, .10), K.hull, .99, 3.42, face(3.4) - .13, -tip, .42, 0); add(g, new THREE.TorusGeometry(.13, .02, 8, 20), K.metal, 1.12, 3.4, face(3.4) - .10, -tip, .42, 0);
  for(const s of [-.25, .25]) add(g, new THREE.CylinderGeometry(.022, .022, 2.75, 8), K.metal, 1.12 + s * .9, 1.4, 2.62 - s * .4, .10, 0, 0); for(let i = 0; i < 8; i++) add(g, new THREE.CylinderGeometry(.018, .018, .5, 6), K.metal, 1.12, .25 + i * .33, 2.75 - i * .033, 0, .42, Math.PI / 2);
  for(const [a, yy] of [[-.62, 4.75], [-.12, 4.95], [.38, 4.75]]){ const r = face(yy) + .02; const w = new THREE.Group(); w.position.set(Math.sin(a) * r, yy, Math.cos(a) * r); w.rotation.set(-.26, a, 0, "YXZ"); g.add(w); add(w, new THREE.CylinderGeometry(.27, .30, .10, 28), K.metal, 0, 0, 0, Math.PI / 2); add(w, new THREE.CircleGeometry(.215, 28), K.glass, 0, 0, .056); }
  add(g, new THREE.CylinderGeometry(.02, .02, 1.5, 6), K.metal, .5, 7.5, .2); add(g, new THREE.SphereGeometry(.55, 20, 8, 0, 6.3, 0, 1.0), K.hull, -.35, 7.15, 0, .5, 0, .6);
  ship.beacon = halo(g, "255,240,215", .5, 8.3, .2, 2.0, 0);
  // the name, painted round the hull
  const c = ship.paint = document.createElement("canvas"); c.width = 1024; c.height = 192; const t = ship.tex = new THREE.CanvasTexture(c); t.anisotropy = 8; const arc = 1.5, mid = -.38;
  const lg = new THREE.CylinderGeometry(face(3.75) + .025, face(3.05) + .035, .66, 40, 1, true, mid - arc / 2, arc); add(g, lg, new THREE.MeshPhongMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, shininess: 10 }), 0, 3.42, 0).castShadow = false;
  creeper(g, [[3.6, .05, 1.4], [3.1, .9, 1.3], [2.5, 1.7, 1.0], [2.45, 2.7, .7], [2.2, 3.7, .7], [1.75, 4.7, 1.1], [1.3, 5.6, .9], [.6, 6.5, .9]], .30, 46, 5); creeper(g, [[-3.6, .05, -.6], [-2.7, 1.3, .3], [-2.42, 2.6, .5], [-2.2, 3.4, -.2], [-1.9, 4.6, .4], [-1.2, 5.8, .8], [-.2, 6.6, .9]], .28, 44, 41); creeper(g, [[2.2, .05, -3], [1.8, 1.6, -1.8], [1.6, 3.4, -1.7], [.6, 5.4, -1.6], [-.5, 6.4, -.9]], .28, 36, 91);
}
function paintName(){
  const n = hull().toUpperCase(); if(!ship.paint || ship.painted === n) return; ship.painted = n; const c = ship.paint, g = c.getContext("2d"); g.clearRect(0, 0, 1024, 192);
  let k = 128; g.font = `700 ${k}px "Arial Narrow",Arial,Helvetica,sans-serif`; const w = g.measureText(n).width; if(w > 960) g.font = `700 ${k = Math.floor(k * 960 / w)}px "Arial Narrow",Arial,Helvetica,sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "rgba(24,34,52,.92)"; g.fillText(n, 512, 100);
  g.globalCompositeOperation = "destination-out"; for(let i = 0; i < 700; i++){ g.fillStyle = `rgba(0,0,0,${.2 + h(i) * .6})`; g.beginPath(); g.arc(h(i + 1000) * 1024, h(i + 2000) * 192, .6 + Math.pow(h(i + 3000), 5) * 9, 0, 7); g.fill(); } g.globalCompositeOperation = "source-over"; ship.tex.needsUpdate = true;
}
export function buildHomeward(){ if(typeof document === "undefined" || !C) return; buildSuits(); buildShelter(); buildShip(); }

/* ------------------------------------------------------------------- doing --- */
const faces = (o, r) => { const dx = o.x - S.px, dz = o.z - S.pz, d = Math.hypot(dx, dz); return d <= r && (d < 1.5 || (dx * Math.cos(S.camYaw) - dz * Math.sin(S.camYaw)) / d > .45); };
export function targetHome(){
  if(S.ended) return null;
  if(S.knowTruth && !filed && faces(LAST, C.shelter.reach)) return { k: "home", o: "file", label: T.promptFile };
  if(faces(ship, C.ship.reach)) return seenName ? { k: "home", o: "board", label: T.promptBoard } : { k: "home", o: "name", label: T.promptName };
  for(const o of fell) if(!o.read && faces(o, 3.2)) return { k: "home", o, label: T.promptSuit };
  return null;
}
export function doHome(what, say){
  if(what.x !== undefined){ what.read = true; if(sound) sound.cue("unease"); S.focusOn = C.ship.look; say(T.suitLines.map(fill)); S.log.push({ name: T.suitLog, kind: T.logKind, desc: fill(T.suitLines.join(" ")).replace(/<[^>]+>/g, " "), h: S.t / 60, x: what.x, z: what.z }); return; }
  if(what === "name"){ seenName = true; S.focusOn = C.ship.look; if(sound) sound.cue("unease"); say(T.nameLines.map(fill)); S.log.push({ name: T.nameLog, kind: T.logKind, desc: fill(T.nameLines.join(" ")).replace(/<[^>]+>/g, " "), h: S.t / 60, x: ship.x, z: ship.z }); return; }
  if(what === "file"){ filed = true; const F = T.file, way = k => F.ways[k === "left" ? "left" : "right"], other = k => F.ways[k === "left" ? "right" : "left"], turnings = s => s.replace("{his}", other(S.path)).replace("{mine}", way(S.path)), body = [...(S.knowTruth ? F.body : F.bodyShort), ...F.record.map(p => p.replace("{did}", () => mirror.lines().join(" ")).replace("{turning}", () => turnings(F.turning))), ...F.close], after = turnings(F.after); if(sound) sound.cue("unease");
    showMsg(`<div class="lab">${F.kicker}</div><h1>${fill(F.title)}</h1><h2>${fill(F.subtitle)}</h2>${body.map(p => `<p class="body">${fill(p)}</p>`).join("")}<div class="rule"></div><p class="body"><em>${fill(after)}</em></p><button id="hw-own">${F.button}</button>`);
    document.getElementById("hw-own").onclick = () => write(S.px > ship.x - 30 ? depart : null);
    S.log.push({ name: fill(F.log), kind: T.logKind, desc: fill(body.join(" ") + " " + after).replace(/<[^>]+>/g, " "), h: S.t / 60, x: LAST.x, z: LAST.z }); return; }
  if(what === "board"){ if(!filed) return doHome("file", say); if(!S.report) write(depart); else depart(); }
}
// HE BURNS. There is no save point. The fire takes him, a turn of the planet goes by, and
// somebody opens his eyes on the same ground, in new growth, beside an empty suit. It looks
// like the way games put you back. It is what happened.
export function fall(){
  if(S.dead || S.ended) return; S.dead = true; const at = [S.px, S.pz], D = T.fall;
  const back = Math.atan2(-(laneCentre(at[0] - 9) - at[1]), -9);      // back down the trail, the way it comes
  play([{ shot: "world", at: [...at, back, .04, 0], seconds: D.burnSeconds, burn: true }, { shot: "black", seconds: D.darkSeconds }], () => {
    turn(); trail((S.walked || []).slice(-24).concat([at])); S.integrity = 100; const o = { x: at[0] + C.fallen.ahead, z: at[1] + C.fallen.aside, read: false }; laySuit({ x: o.x, pose: "stand", turn: C.fallen.turn, lift: C.fallen.lift }, o.z); fell.push(o);
    S.camYaw = Math.atan2(-(o.z - at[1]), o.x - at[0]) * .5; S.camPitch = .12;
    play([{ shot: "world", at: [...at, S.camYaw, -.10, 0], seconds: D.wakeSeconds, wake: true }], () => { S.dead = false; if(fell.length === 1) speak(D.lines); }, true); }, true);
}
// His own report. It is written and carried, not sent: there are three more worlds to stand on.
export function write(then){
  if(S.ended || S.dead) return;
  if(!S.knowTruth && !then){ toast(T.notYet, 3500); return; }
  const R = T.report, may = S.knowTruth ? ["clean", "caveat", "withdraw"] : ["clean"];
  showMsg(`<h1>${R.title}</h1><h2>${fill(R.subtitle)}</h2><p class="body">${S.knowTruth ? R.body : R.bodyUnknowing}</p><p class="body" style="opacity:.75;font-size:14px">${R.carry}</p><div class="rule"></div>${may.map(k => `<button data-k="${k}"${k === "withdraw" ? ' class="danger"' : ""}>${R[k].option}</button>`).join("")}${S.knowTruth ? `<div class="hint">${R.hint}</div>` : ""}`);
  document.querySelectorAll("#msheet button[data-k]").forEach(b => { b.onclick = () => { S.report = b.dataset.k; document.getElementById("msg").classList.remove("on"); S.log = S.log.filter(l => l.kind !== R.logKind); S.log.push({ name: fill(R.logName), kind: R.logKind, desc: R[S.report].entry, h: S.t / 60 }); if(then) then(); else toast(T.written, 4500); }; });
}
function depart(){
  S.ended = true; mirror.keep(); if(finished) finished(); const D = T.departure, shots = D.shots.map(s => Object.assign({}, s, { caption: s.caption === "{report}" ? T.report[S.report].leaving : [].concat(s.caption || []).map(fill) }));
  if(sound) sound.cue("grave"); play(shots, card, true);
}
function card(){
  const E = T.end, done = manifest.list().filter(c => c.done), mine = done.filter(c => c.by === "you").length;
  showMsg(`<div class="lab">${E.kicker}</div><h1>${fill("{planet}")}</h1><h2>${fill(E.subtitle)}</h2><p class="body">${T.report[S.report].entry}</p><p class="body" style="font-size:14px;opacity:.8">${E.findings.replace("{count}", done.length).replace("{mine}", mine)}<br>${E.crew.replace("{known}", storyMod.lockedCount())}${S.knowTruth ? "" : "<br>" + E.missed}</p><div class="rule"></div><p class="body"><em>${E.last}</em></p><button onclick="location.reload()">${E.button}</button>`);
}
// What has grown over things goes with the burn; the things themselves do not.
export function scorch(front){ for(const [g, G] of creepers) g.children.forEach(o => { if(o.material === G.leaf || o.material === G.stem) o.visible = g.position.x > front - 2; }); }
let t = 0;
export function updateHomeward(dt){
  t += dt; if(!ship || !ship.g) return; if(Math.abs(S.px - ship.x) < 70) paintName();
  if(ship.beacon) ship.beacon.material.opacity = t % 3.1 < .10 || (t % 3.1 > .22 && t % 3.1 < .32) ? .9 : 0; if(eye) eye.material.opacity = t % 4.6 < .5 ? .8 : .04;
}

// for game/save.js
export const memo = () => ({ fell: fell.map(o => [o.x, o.z, o.read]), filed, seenName });
export function recall(o){ fell = o.fell.map(([x, z, read]) => ({ x, z, read })); if(M) fell.forEach(q => laySuit({ x: q.x, pose: "stand", turn: C.fallen.turn, lift: C.fallen.lift }, q.z)); filed = o.filed; seenName = o.seenName; }
