// game/camp.js — camp five, which he can walk into.
//
// Everything the words say is in here is in here: a bed that has been slept in, a lamp that is
// still warm, two cups. Vantaa has been dead a hundred and seventy years. She has also been put
// back eight hundred times, and there is still enough of her to lie down, and to pour two.
//
// config.homeward.camp says where. Nothing here draws from the world's random numbers.
import { laneCentre, surface } from "../world/floor.js?v=58";
import { ask } from "../world/lamp.js?v=58";
import { mats, add, V, creeper, halo } from "./homeward.js?v=58";
import { lay } from "./camps.js?v=58";
import { clearing, crumble, sayNow } from "./traces.js?v=58";
import { did } from "./mirror.js?v=58";

let THREE, scene, S, C, at = null, steam = null, walls = [], third = null, sound, figure, file, T, near = 0, away = 0, looked = 0, stage = 0;
const h = n => { const v = Math.sin(n * 127.1 + 2.7) * 43758.5453; return v - Math.floor(v); };
export function initCamp(config, story, deps){ ({ THREE, scene, S, sound, figure, file } = deps); T = story.hut; near = away = looked = stage = 0; third = null; C = config.homeward.camp; at = { x: C.x, z: laneCentre(C.x) + C.off, y: 0 }; walls = []; }

const R = 2.25, L = 7.2, SILL = .5, DOOR = [.35, 1.65];       // the hut: radius, length, height of its sides, and the doorway along x
export function buildCamp(){
  if(!C || typeof document === "undefined") return; const K = mats(), g = new THREE.Group(); let top = -1e9; for(let i = -4; i <= 4; i++) for(let j = -3; j <= 3; j++) top = Math.max(top, surface(at.x + i * .95, at.z + j * .8)); at.y = top + .03; g.position.set(at.x, at.y, at.z); scene.add(g);
  const both = m => { const q = m.clone(); q.side = THREE.DoubleSide; return q; }, skin = both(K.hull), lining = K.wood, paint = (w, hh, f, o) => { const c = document.createElement("canvas"); c.width = w; c.height = hh; f(c.getContext("2d"), w, hh); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return new THREE.MeshPhongMaterial(Object.assign({ map: t, shininess: 3, specular: 0x0c0c0c, side: THREE.DoubleSide }, o)); },
    weave = (base, bands) => (q, w, hh) => { q.fillStyle = base; q.fillRect(0, 0, w, hh); for(const [y, t, col] of bands){ q.fillStyle = col; q.fillRect(0, y * hh, w, t * hh); } for(let y = 0; y < hh; y += 2) for(let x = 0; x < w; x += 2){ q.fillStyle = `rgba(${(x + y) % 4 ? "0,0,0" : "255,240,210"},${.03 + h(x * 3 + y * 7) * .13})`; q.fillRect(x, y, 2, 1); } for(let i = 0; i < 26; i++){ const X = h(i + 7) * w, Y = h(i + 77) * hh, z = 8 + h(i + 5) * 40, g2 = q.createRadialGradient(X, Y, 0, X, Y, z); g2.addColorStop(0, "rgba(30,18,8,.16)"); g2.addColorStop(1, "rgba(30,18,8,0)"); q.fillStyle = g2; q.fillRect(0, 0, w, hh); } },
    blanket = paint(256, 256, weave("#4a2219", [[.08, .05, "#1f1a18"], [.16, .02, "#8d7748"], [.72, .05, "#1f1a18"], [.80, .02, "#8d7748"], [.9, .02, "#8d7748"]])), sheet = paint(256, 256, weave("#837b69", [])), wall = both(K.hull),
    enamel = new THREE.MeshPhongMaterial({ color: 0x847f72, specular: 0x555555, shininess: 50 }), tin = paint(128, 128, (q, w, hh) => { q.fillStyle = "#4b4a45"; q.fillRect(0, 0, w, hh); for(let x = 0; x < w; x += 2){ q.fillStyle = `rgba(255,255,255,${h(x) * .10})`; q.fillRect(x, 0, 1, hh); } q.fillStyle = "#6f6244"; q.fillRect(0, 34, w, 62); q.fillStyle = "#2a251c"; for(let i = 0; i < 5; i++) q.fillRect(14, 46 + i * 9, 34 + h(i) * 44, 2.4); for(let i = 0; i < 60; i++){ q.fillStyle = `rgba(92,44,16,${h(i + 3) * .4})`; q.beginPath(); q.arc(h(i + 9) * w, h(i + 19) * hh, h(i + 29) * 6, 0, 7); q.fill(); } }, { specular: 0x444444, shininess: 40 }), box = (w, hh, d, m, x, y, z, a = 0, b = 0, c = 0) => add(g, new THREE.BoxGeometry(w, hh, d), m, x, y, z, a, b, c);
  // the floor, and what it stands on
  box(L + .1, .10, R * 2 + .1, K.wood, 0, -.02, 0); for(let i = 0; i < 14; i++) box(L, .03, .305, K.wood, (h(i) - .5) * .02, .028 + h(i + 3) * .006, -R + .17 + i * .322); box(L + .3, .9, R * 2 + .3, K.dark, 0, -.50, 0);
  // the skin: a tunnel in three lengths, cut away for the door on the side toward the trail
  const arc = (x0, x1, from) => { const q = new THREE.CylinderGeometry(R, R, x1 - x0, 30, 1, true, from, Math.PI - from), o = add(g, q, skin, (x0 + x1) / 2, SILL, 0, 0, 0, Math.PI / 2); return o; }, cut = 1.12;
  arc(-L / 2, DOOR[0], 0); arc(DOOR[0], DOOR[1], cut); arc(DOOR[1], L / 2, 0);
  for(let i = 0; i <= 8; i++){ const x = -L / 2 + i * L / 8, dr = x > DOOR[0] && x < DOOR[1]; for(const r of [R + .04, R - .05]) add(g, new THREE.TorusGeometry(r, .035, 6, 40, dr ? Math.PI - cut : Math.PI), K.metal, x, SILL, 0, 0, Math.PI / 2, 0); }
  box(L, SILL, .09, lining, 0, SILL / 2, -R); box(DOOR[0] + L / 2, SILL, .09, lining, (DOOR[0] - L / 2) / 2, SILL / 2, R); box(L / 2 - DOOR[1], SILL, .09, lining, (L / 2 + DOOR[1]) / 2, SILL / 2, R);
  // the porch over the doorway; the door itself stands open
  for(const x of DOOR) box(.07, 2.3, 1.10, K.hull, x, 1.15, R - .38); box(DOOR[1] - DOOR[0] + .5, .07, 1.75, K.wood, (DOOR[0] + DOOR[1]) / 2, 2.33, R - .45, .06); box(1.2, 2.1, .06, K.hull, DOOR[1] + .62, 1.08, R + .22, 0, -.22, 0); add(g, new THREE.TorusGeometry(.14, .02, 8, 22), K.metal, DOOR[1] + 1.0, 1.05, R + .34, 0, -.22, 0); box(1.4, .12, .55, K.wood, (DOOR[0] + DOOR[1]) / 2, -.06, R + .45);
  // two ends, each with a round window
  const half = () => { const q = new THREE.Shape(); q.moveTo(-R, 0); q.lineTo(-R, SILL); q.absarc(0, SILL, R, Math.PI, 0, true); q.lineTo(R, 0); q.closePath(); const o = new THREE.Path(); o.absarc(0, 1.62, .36, 0, 6.284, false); q.holes.push(o); return new THREE.ShapeGeometry(q, 30); };
  for(const s of [-1, 1]){ add(g, half(), wall, s * L / 2, 0, 0, 0, Math.PI / 2, 0); add(g, new THREE.TorusGeometry(.37, .05, 8, 32), K.metal, s * L / 2, 1.62, 0, 0, Math.PI / 2, 0); const pane = add(g, new THREE.CircleGeometry(.36, 28), new THREE.MeshPhongMaterial({ color: 0x3a3222, emissive: 0x8a5a22, transparent: true, opacity: .5, side: THREE.DoubleSide, specular: 0xffffff, shininess: 120, depthWrite: false }), s * L / 2, 1.62, 0, 0, Math.PI / 2, 0); pane.castShadow = false; }

  // THE BED. Somebody got up from it.
  const bx = -2.35, bz = -1.35; box(2.1, .07, .95, K.metal, bx, .38, bz); for(const [a, b] of [[-1, -.42], [1, -.42], [-1, .42], [1, .42]]) add(g, new THREE.CylinderGeometry(.025, .025, .38, 8), K.metal, bx + a, .19, bz + b); for(const s of [-1, 1]) add(g, new THREE.TorusGeometry(.43, .022, 8, 20, Math.PI), K.metal, bx + s * 1.04, .42, bz, 0, Math.PI / 2, 0);
  const lump = (w, d, nx, nz, f, m, x, y, z, ry = 0) => { const q = new THREE.PlaneGeometry(w, d, nx, nz); q.rotateX(-Math.PI / 2); const p = q.attributes.position; for(let i = 0; i < p.count; i++) p.setY(i, f(p.getX(i), p.getZ(i))); q.computeVertexNormals(); return add(g, q, m, x, y, z, 0, ry, 0); };
  box(2.02, .13, .9, sheet, bx, .48, bz); lump(1.96, .88, 40, 20, (x, z) => .012 + .010 * Math.sin(x * 9 + z * 5) * Math.sin(z * 11) - .040 * Math.exp(-(z * z * 14 + (x + .05) * (x + .05) * 1.6)), sheet, bx, .556, bz);
  lump(.52, .74, 18, 22, (x, z) => .13 * Math.pow(Math.max(0, 1 - Math.pow(x / .27, 4)) * Math.max(0, 1 - Math.pow(z / .38, 4)), .5) - .075 * Math.exp(-((x - .02) * (x - .02) * 40 + z * z * 34)), sheet, bx - .70, .55, bz + .02, .08);
  // the blanket, thrown back toward the wall end and hanging to the floor
  lump(1.05, 1.35, 46, 50, (x, z) => { const over = Math.max(0, z - .34); return .05 + .030 * Math.sin(x * 21 + z * 6) * Math.cos(z * 13) + .022 * Math.sin(x * 9 - z * 19) + .012 * Math.sin(x * 43 + z * 23) + .07 * Math.exp(-Math.pow((x + .38) * 5, 2)) - Math.min(.5, over * 2.3); }, blanket, bx + .46, .56, bz + .14, -.06);
  lay(g, "boot_l", bx - .16, .055, bz + .80, .25, 1.05); lay(g, "boot_r", bx + .04, .13, bz + .92, -.5, 1.05, 0, -1.45);
  const g0 = g;
  // THE TABLE. A lamp, two cups, the record, and a stool pushed back.
  const tx = 2.35, tz = -1.05, ty = .78; box(1.7, .05, .85, K.wood, tx, ty, tz); for(const [a, b] of [[-.75, -.34], [.75, -.34], [-.75, .34], [.75, .34]]) box(.05, ty, .05, K.metal, tx + a, ty / 2, tz + b);
  const cup = (x, z, turn, g = g0) => { const q = new THREE.LatheGeometry([[.001, 0], [.035, 0], [.040, .012], [.044, .085], [.040, .085], [.036, .016], [.001, .014]].map(p => new THREE.Vector2(p[0], p[1])), 24); q.computeVertexNormals(); add(g, q, both(enamel), x, ty + .026, z); add(g, new THREE.TorusGeometry(.024, .006, 6, 16), enamel, x + Math.cos(turn) * .052, ty + .072, z + Math.sin(turn) * .052, 0, -turn, 0); add(g, new THREE.CircleGeometry(.038, 20), new THREE.MeshPhongMaterial({ color: 0x1c0f07, specular: 0xffffff, shininess: 200 }), x, ty + .092, z, -Math.PI / 2, 0, 0); };
  cup(tx - .42, tz + .24, 2.4); cup(tx + .12, tz + .10, .4);
  const ox = tx - .06, oz = tz - .22; add(g, new THREE.CylinderGeometry(.075, .095, .07, 24), K.metal, ox, ty + .06, oz); add(g, new THREE.CylinderGeometry(.052, .052, .16, 20, 1, true), new THREE.MeshPhongMaterial({ color: 0xffe2b0, emissive: 0xc07828, transparent: true, opacity: .38, side: THREE.DoubleSide, depthWrite: false }), ox, ty + .175, oz).castShadow = false; const fl = add(g, new THREE.SphereGeometry(.017, 12, 10), new THREE.MeshBasicMaterial({ color: 0xfff0c0 }), ox, ty + .16, oz); fl.scale.y = 2.1; fl.castShadow = false; add(g, new THREE.CylinderGeometry(.058, .058, .02, 20), K.metal, ox, ty + .265, oz); add(g, new THREE.TorusGeometry(.10, .005, 6, 28, Math.PI), K.metal, ox, ty + .25, oz); halo(g, "255,196,120", ox, ty + .17, oz, 1.5, .5);
  const light = ask({ x: at.x + ox, y: at.y + ty + .75, z: at.z + oz + .25, colour: 0xffb870, power: C.lamp, reach: 9, weight: 1.6 });
  // the record: the same plate as the others, propped up where it can be found
  const d = new THREE.Group(); d.position.set(tx + .52, ty + .16, tz - .10); d.rotation.set(1.15, .35, 0); g.add(d); add(d, new THREE.CylinderGeometry(.13, .13, .010, 40), K.metal, 0, 0, 0); for(let i = 0; i < 5; i++) add(d, new THREE.TorusGeometry(.045 + i * .018, .0016, 5, 40), K.dark, 0, .0055, 0, Math.PI / 2); box(.16, .10, .06, K.wood, tx + .54, ty + .07, tz - .17, 0, .35, 0);
  for(let i = 0; i < 5; i++) add(g, new THREE.PlaneGeometry(.21, .29), sheet, tx - .62 + h(i) * .22, ty + .028 + i * .0015, tz - .14 + h(i + 9) * .24, -Math.PI / 2, 0, (h(i + 20) - .5) * 1.4);
  lay(g, "notebook", tx - .56, ty + .034, tz + .06, .35, .95); lay(g, "jug", L / 2 - .27, 1.035, 1.42, .8, .8); lay(g, "lantern", bx - .85, .045, bz + .72, .6, 1.1);
  const stool = (x, z, r) => { add(g, new THREE.CylinderGeometry(.17, .17, .04, 24), K.wood, x, .46, z); for(let i = 0; i < 3; i++){ const a = i * 2.09 + r; add(g, new THREE.CylinderGeometry(.014, .014, .47, 6), K.metal, x + Math.cos(a) * .13, .23, z + Math.sin(a) * .13, Math.sin(a) * .16, 0, -Math.cos(a) * .16); } }; stool(tx - .55, tz + .78, 0); stool(tx + .22, tz + 1.02, 1);

  // over the bed, the same clearing, seven times
  for(let i = 0; i < 7; i++){ const a = .52 + (i % 2) * .30 + h(i + 30) * .05, x = -3.05 + i * .40, t = clearing(i + 2), w = new THREE.Group(); w.position.set(x, SILL + Math.sin(a) * (R - .10), -Math.cos(a) * (R - .10)); w.rotation.set(a, 0, (h(i + 40) - .5) * .12); g.add(w); add(w, new THREE.PlaneGeometry(.36, .28), new THREE.MeshPhongMaterial({ map: t, side: THREE.DoubleSide, shininess: 3 }), 0, 0, 0); }
  // THE COUNT. Four strokes a night, for a great many nights. Look for the ones that are not.
  { const c = document.createElement("canvas"); c.width = 512; c.height = 384; const q = c.getContext("2d"); q.fillStyle = "#4d4438"; q.fillRect(0, 0, 512, 384); for(let i = 0; i < 90; i++){ q.strokeStyle = `rgba(20,14,8,${.05 + h(i) * .12})`; q.beginPath(); const y = h(i + 100) * 384; q.moveTo(0, y); q.lineTo(512, y + (h(i + 200) - .5) * 12); q.stroke(); } q.strokeStyle = "rgba(226,214,186,.82)"; q.lineCap = "round"; let k = 0; for(let r = 0; r < 9; r++) for(let i = 0; i < 9; i++, k++){ const n = k === 38 || k === 59 ? 5 : k > 74 ? 0 : 4; for(let j = 0; j < n; j++){ const x = 26 + i * 54 + j * 8, y = 24 + r * 39; q.lineWidth = j === 4 ? 3.2 : 2.1 + h(k * 5 + j) * .8; q.beginPath(); q.moveTo(x + (h(k + j * 7) - .5) * 3, y); q.lineTo(x + (h(k + j * 9) - .5) * 4, y + 23 + h(k + j) * 4); q.stroke(); } }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; const m = new THREE.MeshPhongMaterial({ map: t, shininess: 4 }); add(g, new THREE.BoxGeometry(1.0, .75, .03), [K.wood, K.wood, K.wood, K.wood, m, K.wood], tx - .05, 1.42, -R + .50, -.30, 0, 0); }
  // shelves at the far end: tins, books that have been wet, a coil of line, a folded blanket
  for(const y of [.55, 1.02]){ box(.36, .03, 1.7, K.wood, L / 2 - .26, y, .80); for(const z of [.05, 1.55]) box(.30, .16, .03, K.metal, L / 2 - .24, y - .09, z); }
  for(let i = 0; i < 9; i++){ const t = .10 + h(i + 70) * .07, w = .042 + h(i + 60) * .022; add(g, new THREE.CylinderGeometry(w, w, t, 18), tin, L / 2 - .30 + (i % 2) * .11, .565 + t / 2, .10 + i * .095 + h(i) * .03, 0, h(i + 4) * 6, 0); }
  for(let i = 0; i < 11; i++){ const t = .17 + h(i + 80) * .06, c = [0x3d2a1c, 0x26302c, 0x4a4130, 0x2b2430][i % 4]; add(g, new THREE.BoxGeometry(.15, t, .024 + h(i + 81) * .018), new THREE.MeshPhongMaterial({ color: c, shininess: 6 }), L / 2 - .24, 1.035 + t / 2, .08 + i * .047, i === 10 ? .32 : (h(i + 82) - .5) * .06, 0, 0); }
  for(let i = 0; i < 4; i++) add(g, new THREE.TorusGeometry(.11 + i * .004, .012, 7, 26), K.wood, L / 2 - .25, 1.055 + i * .02, .90, Math.PI / 2, 0, 0); for(let i = 0; i < 3; i++) box(.27, .05, .36, i % 2 ? sheet : blanket, L / 2 - .26, 1.06 + i * .05, 1.34, 0, (h(i) - .5) * .06, 0); for(let i = 0; i < 2; i++) box(.24, .14, .26, K.wood, L / 2 - .25, .64, 1.13 + i * .30, 0, h(i + 2) * .2, 0);
  // the stove
  add(g, new THREE.CylinderGeometry(.25, .27, .50, 26), K.dark, -.55, .38, -1.50); add(g, new THREE.CylinderGeometry(.29, .29, .03, 26), K.dark, -.55, .645, -1.50); for(let i = 0; i < 3; i++) add(g, new THREE.CylinderGeometry(.018, .012, .14, 6), K.dark, -.55 + Math.cos(i * 2.09) * .2, .09, -1.50 + Math.sin(i * 2.09) * .2); box(.20, .17, .02, K.metal, -.55, .38, -1.235); for(let i = 0; i < 3; i++) box(.14, .012, .024, new THREE.MeshBasicMaterial({ color: 0x7a2c08 }), -.55, .34 + i * .04, -1.232); add(g, new THREE.CylinderGeometry(.055, .055, 2.5, 14), K.dark, -.55, 1.88, -1.66); add(g, new THREE.CylinderGeometry(.12, .07, .10, 14), K.metal, -.55, 3.18, -1.66); add(g, new THREE.CylinderGeometry(.075, .095, .13, 20), enamel, -.50, .73, -1.42); add(g, new THREE.TorusGeometry(.08, .007, 6, 20, Math.PI), K.metal, -.50, .80, -1.42);
  // a coat on a hook by the door, and rope lights the size of a finger, dead
  { const q = new THREE.PlaneGeometry(.52, 1.05, 14, 20), p = q.attributes.position; for(let i = 0; i < p.count; i++){ const x = p.getX(i), y = p.getY(i), w = .38 + .62 * Math.min(1, (.52 - y) * 1.5); p.setXYZ(i, x * w, y, .10 * Math.cos(x * 5) * w + .035 * Math.sin(x * 30) * (.5 - y)); } q.computeVertexNormals(); add(g, q, blanket, -.35, 1.25, 1.72, 0, Math.PI, 0); add(g, new THREE.SphereGeometry(.02, 8, 8), K.metal, -.35, 1.80, 1.72); }
  // and one more, which is not there yet, and whoever it is that pours
  { const q = new THREE.Group(); q.visible = false; g.add(q); cup(tx + .40, tz + .30, 1.2, q); const puffs = [0, 1, 2].map(() => { const k = halo(q, "225,220,210", tx + .40, ty + .2, tz + .30, .2, 0); k.material.blending = THREE.NormalBlending; return k; }); const who = figure ? figure({ pose: "sit", ruin: true }) : new THREE.Group(); who.visible = false; who.position.set(at.x + tx + .22, at.y + C.sit, at.z + tz + 1.02); who.rotation.y = Math.PI; scene.add(who); third = { q, puffs, who, x: at.x + tx + .1, z: at.z + tz + .6, y: ty + .12 }; }
  steam = halo(g, "210,205,195", tx + .12, ty + .22, tz + .10, .22, .16);

  // OUTSIDE. A table for six, a mast with nothing on it, and another hut that nobody propped up.
  const out = new THREE.Group(); out.position.set(at.x, 0, at.z); scene.add(out); const gy = (x, z) => surface(at.x + x, at.z + z);
  { const x = -6.4, z = 1.2, y = gy(x, z); const t = new THREE.Group(); t.position.set(x, y, z); t.rotation.y = .22; out.add(t); add(t, new THREE.BoxGeometry(2.5, .06, .82), K.wood, 0, .74, 0, .015, 0, -.02); for(const s of [-1, 1]){ add(t, new THREE.BoxGeometry(.07, .74, .7), K.wood, s * 1.0, .37, 0); add(t, new THREE.BoxGeometry(2.3, .05, .28), K.wood, 0, .44, s * .78, 0, s * .03, 0); for(const q of [-.85, .85]) add(t, new THREE.BoxGeometry(.06, .42, .24), K.wood, q, .21, s * .78); for(const q of [-.78, 0, .78]) if(!(s > 0 && q > 0)) add(t, new THREE.CylinderGeometry(.12, .085, .022, 26), enamel, q, .782, s * .24); }
    add(t, new THREE.CylinderGeometry(.12, .085, .022, 26), enamel, 1.02, .782, .02); creeper(t, [[1.5, 0, .9], [1.2, .5, .5], [.7, .84, .3], [.1, .82, -.2], [-.5, .80, -.45], [-.9, .3, -.8]], .20, 26, 12); }
  { const x = 6.8, z = -1.4, y = gy(x, z); const t = new THREE.Group(); t.position.set(x, y, z); t.rotation.set(0, .28, .05); out.add(t); for(let i = 0; i < 6; i++) add(t, new THREE.TorusGeometry(2.1, .04, 6, 34, Math.PI * (i === 4 ? .62 : 1)), K.metal, -2.4 + i * .95, .15 - i * .04, 0, 0, Math.PI / 2, (h(i + 5) - .5) * .12); const sk = add(t, new THREE.CylinderGeometry(2.08, 2.08, 1.9, 24, 1, true, .9, 2.0), skin, -1.45, .15, 0, 0, 0, Math.PI / 2 + .02); sk.receiveShadow = true;
    for(let i = 0; i < 5; i++) creeper(t, [[-2.6 + i * 1.1, 0, 2.1], [-2.4 + i * 1.05, 1.5, 1.5], [-2.2 + i, 2.2, .2], [-2.1 + i * .95, 1.6, -1.4], [-2.2 + i, .1, -2.1]], .30, 34, 7 + i * 13); }
  { const x = 4.6, z = -4.2, y = gy(x, z); add(out, new THREE.CylinderGeometry(.06, .11, 9, 10), K.metal, x, y + 4.4, z, 0, 0, .03); const q = add(out, new THREE.SphereGeometry(1.0, 26, 12, 0, 6.3, 0, 1.05), both(K.hull), x + 1.6, y + .55, z + 1.1, 2.3, .3, .4); q.receiveShadow = true; creeper(out, [[x + 2.8, y, z + 1.6], [x + 1.9, y + .8, z + 1.5], [x + 1.1, y + 1.0, z + .8], [x + .2, y + 1.7, z + .1], [x, y + 3.2, z + .1]], .24, 32, 55); }
  for(const [x, z, a] of [[-4.6, 2.9, .3], [4.4, 2.5, .2]]) if(!lay(out, "crate", x, gy(x, z) - .02, z, a, .85)) add(out, new THREE.BoxGeometry(.8, .5, .55), K.plate, x, gy(x, z) + .24, z, 0, a, 0); add(out, new THREE.CylinderGeometry(.29, .29, .86, 20), K.orange, 4.9, gy(4.9, 1.9) + .42, 1.9);
  creeper(g, [[-3.7, -.1, 2.4], [-3.2, 1.2, 2.2], [-2.6, 2.3, 1.5], [-1.6, 2.82, .3], [-.4, 2.85, -.2], [1.0, 2.8, .3], [2.4, 2.75, .2], [3.4, 2.2, 1.2]], .30, 66, 3); creeper(g, [[3.8, -.1, -2.3], [3.2, 1.6, -2.0], [2.2, 2.5, -1.2], [.6, 2.85, 0], [-.8, 2.7, 1.0], [-1.6, 2.0, 1.75], [-1.9, .6, 2.35]], .28, 60, 91); creeper(g, [[DOOR[0] - .5, 0, R + .3], [DOOR[0] - .15, 1.2, R + .25], [DOOR[0] + .1, 2.3, R + .3], [DOOR[1] - .3, 2.5, R + .1], [DOOR[1] + .2, 2.3, R - .2]], .20, 26, 47);
  // what stops him: walls with a doorway in them, and the furniture
  const W = .30; walls = [[-L / 2 - W, L / 2 + W, -R - W, -R + .55], [-L / 2 - W, -L / 2 + W, -R, R], [L / 2 - .55, L / 2 + W, -R, R], [-L / 2 - W, DOOR[0] + .06, R - .55, R + W], [DOOR[1] - .06, L / 2 + W, R - .55, R + W], [bx - 1.2, bx + 1.2, bz - .6, bz + .62], [tx - .95, tx + 1.0, tz - .5, tz + .55], [-.9, -.2, -2, -1.2], [-7.8, -5.0, .1, 2.3]];
  return light;
}
// a place on the table, for something to be put down on it
export const tableAt = (u, v) => [at.x + u, at.y + .81, at.z + v];
export function blocked(x, z){
  if(!at) return false; const u = x - at.x, v = z - at.z, u0 = S.px - at.x, v0 = S.pz - at.z;
  for(const [a, b, c, d] of walls) if(u > a && u < b && v > c && v < d){ if(!(u0 > a && u0 < b && v0 > c && v0 < d)) return true; const deep = (p, q) => Math.min(p - a, b - p, q - c, d - q); if(deep(u, v) > deep(u0, v0)) return true; }
  return false;
}
let t = 0;
// He has read what she left and turned to go, and somebody puts down a cup.
export function updateCamp(dt){ t += dt; if(third && third.q.visible) third.puffs.forEach((p, i) => { const u = (t * .28 + i / 3) % 1; p.material.opacity = Math.sin(u * Math.PI) * .62; p.position.y = third.y + u * .42; p.scale.setScalar(.11 + u * .26); });
  if(third && stage < 3){ const dx = third.x - S.px, dz = third.z - S.pz, d = Math.hypot(dx, dz) || 1, aim = (dx * Math.cos(S.camYaw) - dz * Math.sin(S.camYaw)) / d;
    if(stage === 0){ if(d < 2.6 && aim > .6 && S.clockStarted) near += dt; if(near > 1.2 && d > 1.5 && d < 7 && aim < .05){ if((away += dt) > .45){ stage = 1; third.q.visible = third.who.visible = true; S.quiet = 1; if(sound) sound.cup((dx * Math.sin(S.camYaw) + dz * Math.cos(S.camYaw)) / d); } } else away = 0; }
    else if(stage === 1){ if(aim > .86 && d < 9){ looked += dt; S.focusOn = .3; if(looked === dt && sound) sound.cue("figure"); if(looked > C.glimpse){ stage = 2; crumble(third.who, false, .34); did("cup"); setTimeout(() => { S.quiet = 0; sayNow(T.lines); if(file) file(T.log, T.logKind, T.logBody, at.x, at.z); stage = 3; }, 2600); } } else if(d > 16){ stage = 3; S.quiet = 0; scene.remove(third.who); } } }
  if(steam){ steam.material.opacity = .10 + .05 * Math.sin(t * 1.3); steam.position.y = 1.0 + .03 * Math.sin(t * .9); steam.scale.set(.14 + .03 * Math.sin(t * 1.1), .30, 1); } }

// for game/save.js
export const memo = () => ({ poured: stage > 0 });
export function recall(o){ if(o.poured && third){ stage = 3; third.q.visible = true; scene.remove(third.who); } }
