// game/pit.js — what Ruiz was counting.
//
// He dug a square hole at camp two and cut one wall of it clean. Every fire leaves a line of ash in the ground: thin if
// it went over quickly, thick if it did not. He drove in a peg for every fire he had been through, short or long to
// match, and there are fourteen lines and thirteen pegs, and he could not find which one he had missed. He is still
// counting them. Each peg moves a little as he comes to it; at the last he stops, and then he starts again from one.
//
// HOW IT IS WORKED OUT. The wall only goes back ten fires: under that is rock. The rest is in a glass tube of earth he
// took at camp one and left down the first burrow, and its bottom end is green, where their ship came down. Slid up and
// down beside the wall, and the right way up, the tube carries on where the wall stops. The pegs, for which see the
// tin at camp two, go the same way, oldest first. There is one place where they do not. (config.pit.fires is all of it.)
// A wrong peg comes out again when he gets to it.
//
// WHAT IT MEANS. The fire he has no peg for is the one he was in. It was before the day he first got the tune wrong
// (burrow.js: days 41 and 129). There is a name off a suit in that line of ash. He dug it up himself and never saw it,
// and nobody says what it means. Words: story.pit. Numbers: config.pit. Nothing here draws from the world's random numbers.
import { laneCentre, surface } from "../world/floor.js?v=62";
import { mats, add } from "./homeward.js?v=62";
import { write } from "../world/hand.js?v=62";
import { did } from "./mirror.js?v=62";

let THREE, S, C, T, say, later, file, sound, showMsg, scene, room = null, tube = null, carried = null, leaning = null, rail = null, tag = null, pegs = [], list = [], loop = 0;
let st = fresh();
function fresh(){ return { core: false, pegs: false, set: false, top: 8, over: true, done: false, seen: false, heard: false, n: 0, tick: 0, now: null, trial: null, gap: null, size: 0, ending: 0, shake: -1, shook: 9 }; }
const h = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + 2.9) * 43758.5453; return v - Math.floor(v); };
export function initPit(config, story, deps){ ({ THREE, scene, S, say, later, file, sound, showMsg } = deps); C = config.pit; T = story.pit; st = fresh(); room = tube = carried = leaning = rail = tag = null; pegs = []; list = owned(); return { C, T, name: "pit", dress, things, front, exit: () => !st.ending, went: below => { hush(); st.tick = below ? C.silence : 1.5; st.n = 0; } }; }
// the pegs he drove: one for every fire but one
const owned = () => C.fires.filter((_, i) => i !== C.missed);
export const right = (fires, missed, gap, size) => gap === missed && size === fires[missed];
const wall = () => C.fires.slice(-C.wall), core = () => { const t = C.fires.slice(0, C.tube); return st.over ? t.reverse() : t; };

/* ---------------------------------------------------------------- pictures --- */
const PX = 40, TH = [0, 5, 13, 25];
// earth, with the fires in it. ys: where each line is, oldest first
function soil(q, x, y, w, hh, lines, seed){ q.save(); q.beginPath(); q.rect(x, y, w, hh); q.clip(); const G = q.createLinearGradient(0, y, 0, y + hh); G.addColorStop(0, "#5b4630"); G.addColorStop(.55, "#4a3826"); G.addColorStop(1, "#3a2c1f"); q.fillStyle = G; q.fillRect(x, y, w, hh);
  for(let i = 0; i < w * hh / 90; i++){ const a = h(i, seed), b = h(i, seed + 1), c = h(i, seed + 2); q.fillStyle = c > .5 ? `rgba(150,122,88,${.05 + c * .16})` : `rgba(18,12,8,${.10 + c * .3})`; q.fillRect(x + a * w, y + b * hh, 1 + c * 4, 1 + h(i, seed + 3) * 2.4); }
  for(const [cy, k, n] of lines){ const t = TH[k]; for(const [d, col, e] of [[1.35, "rgba(96,78,58,.55)", 2], [1, "#17130f", 0], [.45, k > 1 ? "#8d877c" : "#3c3731", 1]]){ q.fillStyle = col; q.beginPath(); const N = Math.max(8, w / 9 | 0), o = (i, s) => (h(i + n * 31, s) - .5) * (1.5 + t * .16) + Math.sin(i * .5 + n) * (w > 120 ? 1.6 : .5); for(let i = 0; i <= N; i++) q.lineTo(x + i / N * w, cy - t * d / 2 + o(i, 7 + e)); for(let i = N; i >= 0; i--) q.lineTo(x + i / N * w, cy + t * d / 2 + o(i, 8 + e)); q.fill(); } }
  q.restore(); }
function face(q, x, y, w, hh, base){ const W = wall(); soil(q, x, y, w, hh, W.map((k, i) => [base - i * PX, k, i + C.fires.length - C.wall]), 11);
  // rock, where he had to stop
  q.save(); q.beginPath(); q.rect(x, y, w, hh); q.clip(); q.fillStyle = "#59574f"; q.beginPath(); q.moveTo(x, y + hh); for(let i = 0; i <= 22; i++) q.lineTo(x + i / 22 * w, base + 27 + h(i, 60) * 9); q.lineTo(x + w, y + hh); q.fill(); for(let i = 0; i < 60; i++){ q.strokeStyle = `rgba(${h(i, 61) > .5 ? "150,148,138" : "22,21,18"},.35)`; q.beginPath(); const a = x + h(i, 62) * w, b = base + 38 + h(i, 63) * 60; q.moveTo(a, b); q.lineTo(a + (h(i, 64) - .3) * 50, b + (h(i, 65) - .5) * 16); q.stroke(); } q.restore(); }
// the tube: top of it at y, and eight fires down
const LEN = () => C.tube * PX + 26;
function glass(q, x, y, w){ const L = core(), n = C.tube, H = LEN(), up = st.over, first = up ? y + 26 + PX / 2 : y + PX / 2; soil(q, x, y, w, H, L.map((k, i) => [first + (n - 1 - i) * PX, k, up ? n - 1 - i : i]), 23);
  const gy = up ? y + 2 : y + H - 20; q.fillStyle = "#2f6b4c"; q.fillRect(x, gy, w, 18); for(let i = 0; i < 26; i++){ q.fillStyle = `rgba(${150 + h(i) * 80},240,${180 + h(i, 1) * 50},${.15 + h(i, 2) * .5})`; q.fillRect(x + h(i, 3) * w, gy + h(i, 4) * 16, 2 + h(i, 5) * 7, 1.5); }
  // something very small, catching the light
  const by = up ? first + (C.missed) * PX : first + (n - 1 - C.missed) * PX; q.fillStyle = "#c9a04e"; q.fillRect(x + w * .62, by + 2, 5, 2); }

/* ---------------------------------------------------------------- the place --- */
// From above: four timbers round a square hole, and the lid that goes on it
function front(g){ const K = mats(), wood = K.wood, dark = new THREE.MeshBasicMaterial({ color: 0x020202 }); for(const s of [-1, 1]){ add(g, new THREE.BoxGeometry(1.75, .17, .17), wood, 0, .09, .15 + s * .62, 0, s * .02); add(g, new THREE.BoxGeometry(.17, .15, 1.15), wood, s * .76, .08, .15); } const o = add(g, new THREE.PlaneGeometry(1.4, 1.1), dark, 0, .045, .15, -Math.PI / 2); o.castShadow = false;
  for(const s of [-1, 1]) add(g, new THREE.CylinderGeometry(.028, .028, 1.0, 8), wood, s * .2, .36, -.26, -.24); for(let i = 0; i < 2; i++) add(g, new THREE.CylinderGeometry(.02, .02, .42, 8), wood, 0, .30 + i * .32, -.25 - i * .07, 0, 0, Math.PI / 2);
  const lid = new THREE.Group(); lid.position.set(0, .12, -.62); lid.rotation.x = -.42; g.add(lid); for(let i = 0; i < 6; i++) add(lid, new THREE.BoxGeometry(.25, 1.15, .045), wood, -.66 + i * .264, .56, (h(i) - .5) * .02, 0, 0, (h(i, 1) - .5) * .02); for(const y of [.25, .9]) add(lid, new THREE.BoxGeometry(1.5, .11, .05), wood, 0, y, .05);
  const mud = new THREE.MeshPhongMaterial({ map: earthTex(3, 2), color: 0x9a9388, shininess: 3 }), heap = new THREE.SphereGeometry(1, 30, 16), p = heap.attributes.position; for(let i = 0; i < p.count; i++){ const k = 1 + .12 * Math.sin(p.getX(i) * 7 + p.getZ(i) * 5) * Math.sin(p.getY(i) * 6); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } heap.computeVertexNormals(); add(g, heap, mud, 1.75, -.10, -.5).scale.set(.95, .55, 1.1); }
const earthTex = (u, v) => { const t = new THREE.TextureLoader().load("assets/textures/mud_diff.jpg"); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(u, v); t.encoding = THREE.sRGBEncoding; return t; };
const cloth = (w, hh, f) => { const c = document.createElement("canvas"); c.width = w; c.height = hh; f(c.getContext("2d"), w, hh); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; t.userData_ = c; return t; };
const M = .105 / PX;       // metres to a dot
const BASE = 420, TOP = 20, WIDE = 440;
function dress(d){ room = d.room; const K = mats(), F = C.face, y0 = F.low;       // y0: how high the oldest line in the wall is
  const hh = (BASE + 75 - TOP), t = cloth(WIDE * 2, hh * 2, q => { q.scale(2, 2); q.translate(0, -TOP); face(q, 0, TOP, WIDE, hh, BASE); }); const o = add(room, new THREE.PlaneGeometry(WIDE * M * 1.25, hh * M), new THREE.MeshPhongMaterial({ map: t, shininess: 5, specular: 0x11100d }), F.x, y0 + (BASE - TOP - hh / 2) * M, F.z); o.castShadow = false;
  // what holds the earth back either side of it, and over it
  for(const s of [-1, 1]) add(room, new THREE.BoxGeometry(.11, 1.75, .12), K.wood, F.x + s * (WIDE * M * .625 + .06), .86, F.z + .03, 0, 0, s * .012); add(room, new THREE.BoxGeometry(WIDE * M * 1.25 + .42, .12, .14), K.wood, F.x, y0 + (BASE - TOP) * M + .05, F.z + .04, 0, 0, .008); for(let i = 0; i < 4; i++) add(room, new THREE.BoxGeometry(.05, 1.5, .24), K.wood, F.x - 1.05 - i * .2, .74, F.z + .12 + i * .14, 0, .55 + i * .08, (h(i, 9) - .5) * .05);
  // the pegs, along a beam
  rail = new THREE.Group(); rail.position.set(F.x, C.rail[0], F.z + C.rail[1]); room.add(rail); add(rail, new THREE.BoxGeometry(1.52, .085, .11), K.wood, 0, 0, 0); for(const s of [-1, 1]) add(rail, new THREE.BoxGeometry(.09, C.rail[0], .09), K.wood, s * .66, -C.rail[0] / 2, 0); drive();
  // the clamp, and what goes in it
  const cx = F.x + C.clamp[0], cz = F.z + C.clamp[1]; add(room, new THREE.CylinderGeometry(.016, .016, 1.85, 10), K.metal, cx + .085, .92, cz - .05); for(const y of [.55, 1.0]){ add(room, new THREE.TorusGeometry(.064, .009, 8, 24), K.metal, cx, y, cz, Math.PI / 2); add(room, new THREE.BoxGeometry(.05, .02, .02), K.metal, cx + .07, y, cz - .025); }
  tube = pipe(); room.add(tube); tag = add(tube, new THREE.BoxGeometry(.052, .026, .003), new THREE.MeshStandardMaterial({ color: 0xb58a3c, metalness: .8, roughness: .38, emissive: 0x3a2808 }), -.012, 0, .053, 0, -.2, .35); leaning = pipe(); leaning.position.set(1.15, .50, -.75); leaning.rotation.set(-.14, .6, -.2); room.add(leaning);
  // what he wrote
  const b = cloth(900, 640, q => { q.fillStyle = "#2a2f2d"; q.fillRect(0, 0, 900, 640); for(let i = 0; i < 300; i++){ q.fillStyle = `rgba(200,205,196,${h(i, 30) * .07})`; q.fillRect(h(i, 31) * 900, h(i, 32) * 640, 20 + h(i, 33) * 160, 1 + h(i, 34) * 12); } T.board.forEach(([l, y, z]) => write(q, l, 450, y, z, { who: 6, align: "center", colour: "#d8d8cc", weight: .62 })); }); const bo = new THREE.Group(); bo.position.set(...C.board.slice(0, 3)); bo.rotation.set(-.06, C.board[3], 0, "YXZ"); room.add(bo); add(bo, new THREE.BoxGeometry(.98, .71, .02), K.wood, 0, 0, -.014); add(bo, new THREE.PlaneGeometry(.92, .654), new THREE.MeshPhongMaterial({ map: b, shininess: 8 }), 0, 0, 0);
  // the way up, a spade, and the boards he knelt on
  for(const s of [-1, 1]) add(room, new THREE.CylinderGeometry(.03, .03, 2.1, 8), K.wood, s * .22, 1.0, 1.52, .16); for(let i = 0; i < 6; i++) add(room, new THREE.CylinderGeometry(.021, .021, .46, 8), K.wood, 0, .22 + i * .30, 1.40 + i * .05, 0, 0, Math.PI / 2);
  const sp = new THREE.Group(); sp.position.set(-1.35, .05, .55); sp.rotation.set(-.12, .9, .16); room.add(sp); add(sp, new THREE.CylinderGeometry(.018, .018, 1.05, 8), K.wood, 0, .78, 0); add(sp, new THREE.BoxGeometry(.19, .27, .012), K.metal, 0, .14, 0); add(sp, new THREE.BoxGeometry(.13, .024, .024), K.wood, 0, 1.31, 0);
  for(let i = 0; i < 3; i++) add(room, new THREE.BoxGeometry(1.5, .03, .19), K.wood, F.x + .05, .055, F.z + .62 + i * .215, 0, (h(i, 40) - .5) * .05); set(); }
// the tube as a thing: its middle at nought, lines round it
function pipe(){ const g = new THREE.Group(), H = LEN() * M, mat = new THREE.MeshPhongMaterial({ shininess: 20 }); g.userData.paint = () => { mat.map = cloth(256, LEN() * 2, q => { q.scale(2, 2); glass(q, 0, 0, 128); }); mat.map.wrapS = THREE.RepeatWrapping; mat.needsUpdate = true; }; g.userData.paint(); const e = add(g, new THREE.CylinderGeometry(.045, .045, H, 28, 1), [mat, mat, mat], 0, 0, 0); e.rotation.y = 2.4; const o = add(g, new THREE.CylinderGeometry(.052, .052, H + .02, 28, 1, true), new THREE.MeshPhongMaterial({ color: 0xbfe0d8, transparent: true, opacity: .16, shininess: 140, specular: 0xffffff, depthWrite: false }), 0, 0, 0); o.castShadow = false; for(const s of [-1, 1]) add(g, new THREE.CylinderGeometry(.055, .055, .022, 24), new THREE.MeshPhongMaterial({ color: 0x3b3f3c, shininess: 60 }), 0, s * (H / 2 + .012), 0); return g; }
function set(){ if(!tube) return; const F = C.face, H = LEN() * M, line = F.low + st.top * .105; tube.visible = st.set; leaning.visible = !st.core && !st.set; tube.userData.paint(); tube.position.set(F.x + C.clamp[0], line + (st.over ? PX / 2 + 26 : PX / 2) * M - H / 2, F.z + C.clamp[1]); tag.visible = st.set && st.done; tag.position.y = (C.missed * PX + PX / 2 + 26) * M - H / 2; if(carried) carried.visible = !st.core && !st.set; }
const LONG = [0, .05, .11, .185], STEP = .1;
const where = i => { const at = st.done ? C.missed : st.trial ? st.trial[0] : null, k = at === null || i < at ? i : i === at ? i - .5 : i - 1; return (k - (C.fires.length - 2) / 2) * STEP; };
function drive(){ if(!rail) return; pegs.forEach(p => rail.remove(p)); list = owned(); if(st.done) list.splice(C.missed, 0, C.fires[C.missed]); else if(st.trial) list.splice(st.trial[0], 0, st.trial[1]); const m = new THREE.MeshPhongMaterial({ color: 0x9c8258, shininess: 8 }), n = new THREE.MeshPhongMaterial({ color: 0xb99c6c, shininess: 8 }); pegs = list.map((k, i) => add(rail, new THREE.CylinderGeometry(.013, .017, LONG[k] + .04, 10), (st.done && i === C.missed) || (st.trial && i === st.trial[0]) ? n : m, where(i), .042 + LONG[k] / 2, 0, (h(i, 70) - .5) * .05, 0, (h(i, 71) - .5) * .05)); }

// The tube is down the first burrow, leaning in the corner, and the pegs are in a tin at camp two
export const first = { dress(d){ carried = pipe(); carried.position.set(...C.lies); carried.rotation.set(-.16, .7, -.14); d.room.add(carried); set(); }, things: () => st.core || st.set ? [] : [[C.lies[0], C.lies[2], T.promptTube, () => { st.core = true; set(); if(sound) sound.cue("find"); file(T.tubeLog, T.logKind, T.tubeBody, S.px, S.pz); say(T.tube); }]] };
export function buildPit(){ if(!C || typeof document === "undefined") return; const x = C.tin[0], z = laneCentre(x) + C.tin[1], K = mats(); const box = new THREE.Group(); box.position.set(x, surface(x, z), z); box.rotation.y = C.tin[2]; scene.add(box); const metal = new THREE.MeshPhongMaterial({ color: 0x59605a, shininess: 40, specular: 0x555a55 }); add(box, new THREE.BoxGeometry(.66, .02, .30), metal, 0, .03, 0); for(const s of [-1, 1]){ add(box, new THREE.BoxGeometry(.66, .11, .015), metal, 0, .08, s * .15); add(box, new THREE.BoxGeometry(.015, .11, .30), metal, s * .33, .08, 0); add(box, new THREE.BoxGeometry(.012, .10, .29), metal, s * .11, .075, 0); }
  const lid = new THREE.Group(); lid.position.set(0, .13, -.155); lid.rotation.x = -.32; box.add(lid); const t = cloth(720, 330, q => { q.fillStyle = "#5d645e"; q.fillRect(0, 0, 720, 330); for(let i = 0; i < 160; i++){ q.fillStyle = `rgba(${h(i, 80) > .5 ? "30,26,20" : "170,176,166"},${h(i, 81) * .14})`; q.fillRect(h(i, 82) * 720, h(i, 83) * 330, 4 + h(i, 84) * 60, 1 + h(i, 85) * 5); } T.sizes.forEach((l, i) => write(q, l, 120 + i * 240, 190, 62, { who: 6, align: "center", colour: "#e6e2cf", weight: .8 })); }); add(lid, new THREE.BoxGeometry(.66, .30, .012), metal, 0, .15, -.008); add(lid, new THREE.PlaneGeometry(.64, .29), new THREE.MeshPhongMaterial({ map: t, shininess: 20 }), 0, .15, 0);
  const m = new THREE.MeshPhongMaterial({ color: 0xa98d60, shininess: 8 }); for(let k = 0; k < 3; k++) for(let i = 0; i < 7; i++) add(box, new THREE.CylinderGeometry(.011, .013, LONG[k + 1] + .03, 8), m, -.22 + k * .22 + (h(i, k) - .5) * .12, .055 + i * .008, (h(i, k + 3) - .5) * .08, Math.PI / 2, 0, (h(i, k + 6) - .5) * .5) }
export function targetPit(){ if(!C || st.pegs || S.below) return null; const x = C.tin[0], z = laneCentre(x) + C.tin[1], dx = x - S.px, dz = z - S.pz, d = Math.hypot(dx, dz) || .01; if(d > C.tinReach || (dx * Math.cos(S.camYaw) - dz * Math.sin(S.camYaw)) / d < .5) return null; return { k: "work", o: { act: () => { st.pegs = true; if(sound) sound.cue("find"); file(T.tinLog, T.logKind, T.tinBody, x, z); say(T.tin); }, x, z }, label: T.promptTin }; }

function things(seen){ const F = C.face, L = [[F.x - .1, F.z, T.promptWall, page], [C.board[0], C.board[2], T.promptBoard, () => { seen.board = 1; say(T.said); }]];
  if(st.ending) return []; if(st.done) return [[F.x + C.clamp[0], F.z + C.clamp[1], T.promptGlass, look], [F.x - .3, F.z, T.promptAfter, () => say(T.after)], L[1]];
  if(!st.set) L.unshift(st.core ? [F.x + C.clamp[0], F.z + C.clamp[1], T.promptSet, mount] : [1.15, -.75, T.promptTube, () => { st.core = true; set(); say(T.tube); }]); return L; }
function mount(){ st.set = true; set(); if(sound) sound.cup(.3); say(T.set); }
function look(){ showMsg(`<canvas id="pt-tag" width="640" height="400" style="width:min(440px,92%);display:block;margin:0 0 16px"></canvas>${T.tag.map(p => `<p class="body">${p}</p>`).join("")}<button id="pt-ok">${T.keep}</button>`);
  const q = document.getElementById("pt-tag").getContext("2d"); soil(q, 0, 0, 640, 400, [[205, 3, 4]], 41); q.save(); q.fillStyle = "#14100c"; q.fillRect(0, 128, 640, 150); for(let i = 0; i < 1500; i++){ const c = h(i, 91) * 90; q.fillStyle = `rgba(${c},${c * .95},${c * .88},.5)`; q.fillRect(h(i, 92) * 640, 120 + h(i, 93) * 166, 1 + h(i, 94) * 7, 1 + h(i, 95) * 4); } q.translate(320, 200); q.rotate(-.09); q.shadowColor = "#000"; q.shadowBlur = 16; const G = q.createLinearGradient(-170, -50, 170, 60); G.addColorStop(0, "#5d4a26"); G.addColorStop(.35, "#b08a42"); G.addColorStop(.6, "#8a6a33"); G.addColorStop(1, "#2c2318"); q.fillStyle = G; q.fillRect(-170, -52, 340, 104); q.shadowBlur = 0; q.fillStyle = "#0b0806"; for(const s of [-1, 1]){ q.beginPath(); q.arc(s * 148, 0, 7, 0, 7); q.fill(); } q.font = "600 58px 'IBM Plex Mono',monospace"; q.textAlign = "center"; q.textBaseline = "middle"; q.fillStyle = "rgba(20,13,6,.9)"; q.fillText(T.tagName, 0, 3); for(let i = 0; i < 120; i++){ q.fillStyle = `rgba(12,9,6,${h(i, 96) * .5})`; q.beginPath(); q.arc(170 - Math.pow(h(i, 97), 2) * 330, (h(i, 98) - .5) * 104, 1 + h(i, 99) * 9, 0, 7); q.fill(); } q.restore();
  document.getElementById("pt-ok").onclick = () => { document.getElementById("msg").classList.remove("on"); if(!st.seen){ st.seen = true; if(sound) sound.cue("grave"); file(T.log, T.logKind, T.logBody, S.px, S.pz); } }; }

/* ------------------------------------------------- working at it, close to --- */
// The world stands still while a page is up, and he does not: he goes on counting (tickPage)
const RX = 34, RS = 29.5, RY = 610;
const railX = i => RX + 18 + (where(i) / STEP + (C.fires.length - 2) / 2) * RS;
function page(){ const B = (id, l) => `<button id="${id}" style="padding:10px 14px;margin:0 6px 8px 0">${l}</button>`;
  showMsg(`<h1>${T.title}</h1><p class="body">${T.body}</p><div style="display:flex;flex-wrap:wrap;gap:6px 22px;align-items:flex-start"><canvas id="pt-c" width="640" height="690" style="width:min(470px,100%,calc((100vh - 200px) * .92));min-width:250px;display:block;margin:0 0 8px;touch-action:manipulation;cursor:pointer"></canvas><div style="flex:1 1 150px;max-width:330px">${st.set ? `<div>${B("pt-up", T.up)}${B("pt-dn", T.down_)}${B("pt-ov", T.over)}</div>` : ""}${st.pegs && st.set ? `<div class="hint" style="margin:6px 0 8px">${T.hint}</div><div id="pt-sz">${T.sizes.map((l, i) => `<button data-s="${i + 1}" style="padding:10px 14px;margin:0 6px 8px 0">${l.toLowerCase()}</button>`).join("")}</div>${B("pt-go", T.drive)}` : `<div class="hint" style="margin-bottom:10px">${st.set ? T.noSpare : st.pegs ? T.noTube : T.noPegs}</div>`}${B("pt-no", T.leave)}</div></div>`);
  const $ = id => document.getElementById(id), c = $("pt-c"), q = c.getContext("2d"), slide = (d, turn) => { if(turn) st.over = !st.over; else st.top = Math.max(C.slide[0], Math.min(C.slide[1], st.top + d)); set(); if(sound) sound.play("step" + (st.top % 8), { gain: .16, rate: 1.5, hz: 1400 }); paint(); };
  const base = document.createElement("canvas"); base.width = 640; base.height = 690; const paint = () => { const b = base.getContext("2d"); b.clearRect(0, 0, 640, 690); face(b, 20, TOP, WIDE, BASE + 75 - TOP, BASE); b.strokeStyle = "#6c5233"; b.lineWidth = 7; b.strokeRect(20, TOP, WIDE, BASE + 75 - TOP); b.fillStyle = "#59605a"; b.fillRect(584, 20, 7, 655); if(st.set){ const line = BASE - st.top * PX, y = line - PX / 2 - (st.over ? 26 : 0); glass(b, 506, y, 64); b.strokeStyle = "rgba(200,235,225,.55)"; b.lineWidth = 3; b.strokeRect(504, y - 2, 68, LEN() + 4); b.fillStyle = "rgba(255,255,255,.14)"; b.fillRect(512, y, 7, LEN()); } for(const y of [300, 470]){ b.fillStyle = "#59605a"; b.fillRect(500, y, 90, 7); } b.fillStyle = "#5b4429"; b.fillRect(20, RY, WIDE, 30); b.fillStyle = "rgba(0,0,0,.25)"; b.fillRect(20, RY + 22, WIDE, 8); };
  const mark = () => { document.querySelectorAll("#pt-sz button").forEach(b => { b.style.borderColor = +b.dataset.s === st.size ? "#ffb46a" : ""; b.style.color = +b.dataset.s === st.size ? "#ffb46a" : ""; }); if($("pt-go")) $("pt-go").style.opacity = st.size && st.gap !== null && !st.trial ? 1 : .4; };
  paint(); mark(); if($("pt-up")){ $("pt-up").onclick = () => slide(1); $("pt-dn").onclick = () => slide(-1); $("pt-ov").onclick = () => slide(0, 1); }
  c.onclick = e => { if(st.trial || !st.pegs || !st.set) return; const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 640, y = (e.clientY - r.top) / r.height * 690; if(y < 500 || x > 490) return; st.gap = Math.max(0, Math.min(C.fires.length - 1, Math.round((x - RX - 18) / RS + .5))); mark(); };
  document.querySelectorAll("#pt-sz button").forEach(b => { b.onclick = () => { st.size = +b.dataset.s; mark(); }; }); $("pt-no").onclick = () => $("msg").classList.remove("on");
  if($("pt-go")) $("pt-go").onclick = () => { if(!st.size || st.gap === null || st.trial) return; if(sound){ sound.play("sup_knock1", { gain: .5, rate: .8 }); sound.play("sup_knock2", { gain: .6, rate: .8, delay: .35 }); } hush(); st.n = 0; st.tick = 1.6;
    if(right(C.fires, C.missed, st.gap, st.size)){ st.done = true; st.ending = 1; st.top = C.tube - (C.fires.length - C.wall) - 1; if(st.set) st.over = false; drive(); set(); setTimeout(() => $("msg").classList.remove("on"), 1100); } else { st.trial = [st.gap, st.size]; did("miss_peg"); drive(); } mark(); };
  let was = performance.now(); const me = ++loop, go = now => { if(me !== loop || !document.getElementById("pt-c") || !$("msg").classList.contains("on")) return; const dt = Math.min(.25, (now - was) / 1000), had = st.trial; was = now; count(dt); if(had && !st.trial) mark(); q.clearRect(0, 0, 640, 690); q.drawImage(base, 0, 0);
    list.forEach((k, i) => { const on = i === st.shake ? Math.max(0, 1 - st.shook / .7) : 0, x = railX(i) + Math.sin(st.shook * 60) * 2.2 * on, l = [0, 20, 44, 76][k], mine = st.trial && st.trial[0] === i || st.done && i === C.missed; q.fillStyle = mine ? "#d9b981" : "#a98d60"; q.fillRect(x - 5, RY - l - 3 * on, 10, l + 6); q.fillStyle = "rgba(0,0,0,.28)"; q.fillRect(x + 2, RY - l - 3 * on, 3, l + 6); if(on){ q.fillStyle = `rgba(200,180,140,${on * .5})`; for(let j = 0; j < 5; j++) q.fillRect(x - 8 + h(i, j) * 16, RY + 6 + st.shook * 40 * h(j, i), 2, 2); } });
    if(st.gap !== null && !st.trial && !st.done){ const x = RX + 18 + (st.gap - .5) * RS; q.fillStyle = "#ffb46a"; q.beginPath(); q.moveTo(x, RY - 6); q.lineTo(x - 9, RY - 24); q.lineTo(x + 9, RY - 24); q.fill(); } requestAnimationFrame(go); }; requestAnimationFrame(go); }

/* ------------------------------------------------------------ the counting --- */
const hush = () => { if(st.now && sound) sound.fade(st.now, .12); st.now = null; };
const name = n => "under_" + String(C.one + n).padStart(2, "0");
function loud(){ const z = laneCentre(C.x) + C.off, d = Math.hypot(C.x - S.px, z - S.pz); if(S.below) return [C.gain, 0]; return [Math.pow(Math.max(0, 1 - d / C.range), 1.4) * C.gain * .8, d < 2 ? 0 : ((C.x - S.px) * Math.sin(S.camYaw) + (z - S.pz) * Math.cos(S.camYaw)) / d]; }
function count(dt){ st.shook += dt; st.tick -= dt; if(st.tick > 0 || st.done && !st.ending) return;
  // he has got to one that is not right, and it comes out
  if(st.trial && st.n === st.trial[0]){ if(sound) sound.play("sup_knock3", { gain: .5, rate: 1.3 }); st.trial = null; st.gap = null; st.n = 0; st.tick = C.silence; drive(); return; }
  if(st.n >= list.length){ st.n = 0; st.shake = -1; if(st.ending){ st.ending = 2; st.tick = 1e9; return; } st.tick = C.silence; return; }
  const [g, pan] = loud(), p = sound && sound.play(name(st.n), { gain: g, pan }); st.now = p; st.shake = st.n; st.shook = 0; st.n++; st.tick = (p && p.s && p.s.buffer ? p.s.buffer.duration - .55 : .9) + C.gap; }
let end = 0;
export function updatePit(dt){ if(!C) return; const x = C.x - S.px, d = Math.hypot(x, laneCentre(C.x) + C.off - S.pz); if(st.done && !st.ending || d > C.range && S.below !== C.nth) return; if(S.below && S.below !== C.nth) return;
  if(!st.heard && !S.below && d < C.says && later){ st.heard = true; later(S.path === "left" ? T.again : T.hear); } if(sound && !st.need){ st.need = true; sound.need(Array.from({ length: C.fires.length }, (_, i) => name(i)).concat(["sup_knock1", "sup_knock2", "sup_knock3"])); }
  count(dt); if(st.now && st.now.g && !S.below) st.now.g.gain.value += (loud()[0] - st.now.g.gain.value) * Math.min(1, dt * 4);
  pegs.forEach((p, i) => { const on = i === st.shake ? Math.max(0, 1 - st.shook / .7) : 0; p.position.x = where(i) + Math.sin(st.shook * 60) * .004 * on; });
  // all fourteen. Then the tune, and he has it right; and then nothing, and that is the end of him
  if(st.ending === 2){ end += dt; if(end > C.ends[0] && !st.sung){ st.sung = true; if(sound) sound.phrase(C.ends[2], 0, C.tune, .72); } if(end > C.ends[1]){ st.ending = 0; end = 0; did("pit"); if(sound) sound.ash(); set(); say(T.loose); } } }
export const memo = () => ({ core: st.core, pegs: st.pegs, set: st.set, top: st.top, over: st.over, done: st.done, seen: st.seen, heard: st.heard });
export function recall(o){ if(!o) return; Object.assign(st, o); drive(); set(); }
export const probe = () => ({ ...st, now: !!st.now, list, end });
export const open = page;
