// game/gates.js — where the growth decides whether he may pass.
//
// THE TUNE. A wall of growth across the trail, and five things in front of it that sing. They
// sing four notes and wait. They came up overnight like everything else here, and like
// everything else they came up a little wrong: IT IS NOT THE TUNE IT WAS. Copy them and
// nothing happens. The trees sing it wrong as well. It was cut in the rock under the ground
// (burrow.js), where the fire does not go, on three days, and it had changed each time: the
// first is what it was. It is cut as four stalks of four heights, the way these stand, so it
// can be worked out with the sound off. He is judged on all four at once, so he cannot feel
// his way along it one note at a time.
//
// THE FORK. The trail divides round an island. Whichever side he takes, the other grows shut
// behind him, at both ends. S.path remembers which, and the traces do the rest.
//
// Nothing here draws from the world's random numbers.
import { cutout } from "../world/plants.js?v=59";
import { did } from "./mirror.js?v=59";
import { laneCentre, surface } from "../world/floor.js?v=59";
import { pathPlan } from "../world/terrain.js?v=59";

export const stalk = i => 2.35 - i * .42;      // the deeper the note, the taller it stands

let THREE, scene, S, C, T, sound, say, file, cam = null, ui = null, dots = [], thickets = [], pods = [], tune = null;
const h = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

export function initGates(config, story, deps){
  ({ THREE, scene, S, sound, say, file } = deps); cam = deps.cam; C = config.gates; T = story.gates || {};
  S.path = S.path2 = null; thickets = []; pods = [];
}

/* ---------------------------------------------------------------- growth --- */
function leafTexture(){
  const c = document.createElement("canvas"); c.width = 64; c.height = 128; const g = c.getContext("2d");
  g.fillStyle = "#6f9444"; g.beginPath(); g.moveTo(32, 126); g.bezierCurveTo(-6, 84, 6, 28, 32, 2); g.bezierCurveTo(58, 28, 70, 84, 32, 126); g.fill();
  g.fillStyle = "rgba(20,38,10,.35)"; g.beginPath(); g.moveTo(32, 126); g.bezierCurveTo(70, 84, 58, 28, 32, 2); g.fill(); g.strokeStyle = "rgba(196,214,140,.7)"; g.lineWidth = 2; g.beginPath(); g.moveTo(32, 126); g.lineTo(32, 6); g.stroke();
  g.lineWidth = 1; for(let y = 20; y < 112; y += 10) for(const d of [-1, 1]){ g.beginPath(); g.moveTo(32, y + 8); g.lineTo(32 + d * 22, y - 6); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
}
const bark = k => { const t = new THREE.TextureLoader().load(`assets/textures/bark_${k}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.rotation = Math.PI / 2; t.repeat.set(1, 4); if(k === "diff") t.encoding = THREE.sRGBEncoding; return t; };
let mats = null;
export const growth = () => materials();
const materials = () => mats || (mats = { stem: new THREE.MeshPhongMaterial({ color: 0x8a7a62, map: bark("diff"), normalMap: bark("nor"), specular: 0x14120c, shininess: 8 }),
  leaf: new THREE.MeshPhongMaterial({ map: cutout("leaf") || leafTexture(), alphaTest: .4, side: THREE.DoubleSide, color: cutout("leaf") ? 0xa9b58c : 0x9fb87a, specular: 0x10140c, shininess: 12 }) });

// Two halves of a tangle, rooted in either bank and reaching past each other in the middle.
// Open, each strand has swung aside about its own root.
function thicket(x, z, half, shut, seed){
  const M = materials(), floor = surface(x, z), t = { x, z, half, shut, o: shut ? 0 : 1, strands: [] }, V = (a, b, c) => new THREE.Vector3(a, b, c);
  for(let i = 0; i < C.strands; i++){
    const side = i % 2 ? 1 : -1, r = k => h(i + seed, k), top = .15 + Math.pow(i / C.strands, 1.1) * C.height, over = half * (.55 + r(1) * .9);
    const root = new THREE.Group(), rz = z + side * (half + .5 + r(2) * .8), rx = x + (r(3) - .5) * 1.5; root.position.set(rx, Math.min(surface(rx, rz) - .2, floor + top + .8), rz); const dy = floor - root.position.y;     // rooted in the bank, but knotted over the lane
    const p = [V(0, 0, 0), V((r(4) - .5) * .9, dy + top * 1.05 + .25, -side * over * .30), V((r(5) - .5) * 1.1, dy + top * (.92 + r(6) * .3), -side * over * .75), V((r(7) - .5) * 1.0, dy + top * (.35 + r(8) * .75) + .1, -side * (half + .5 + over * .55))];
    const curve = new THREE.CatmullRomCurve3(p), stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, .035 + Math.pow(r(9), 2) * .10, 6), M.stem); stem.castShadow = stem.receiveShadow = true; root.add(stem);
    const n = 15, pos = [], uv = [], nor = [], ind = [], q = new THREE.Quaternion(), e = new THREE.Euler();
    for(let k = 0; k < n; k++){ const at = curve.getPoint(.22 + .78 * k / n), s = .42 + h(i * 13 + k, seed) * .62; q.setFromEuler(e.set((h(k, i) - .5) * 1.5, (h(k, i + 5) - .5) * 5, side * (.8 + h(k, i + 9) * 1.4))); const nn = V(.35, .8, 0).applyQuaternion(q), b = pos.length / 3;
      for(const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]){ const w = V((u - .5) * s * .55, v * s, (u - .5) * (v - .5) * s * .3).applyQuaternion(q).add(at); pos.push(w.x, w.y, w.z); uv.push(u, v); nor.push(nn.x, Math.abs(nn.y), nn.z); } ind.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ind);
    const leaves = new THREE.Mesh(g, M.leaf); leaves.castShadow = leaves.receiveShadow = true; root.add(leaves); root.userData = { side, late: r(10) * .55, turn: 1.15 + r(11) * .5, sway: r(12) * 6 }; scene.add(root); t.strands.push(root);
  }
  pose(t, 0); thickets.push(t); return t;
}
function pose(t, clock){
  const on = t.o < 1 || t.shown !== false; t.shown = t.o < 1 || t.keep;
  if(!on && !t.shown) return;
  for(const s of t.strands){ const u = s.userData, k = Math.max(0, Math.min(1, t.o * 1.55 - u.late)), e = k * k * (3 - 2 * k);
    s.visible = t.o < 1 || !!t.keep; s.rotation.set(u.side * e * .30, -u.side * e * u.turn + Math.sin(clock * .7 + u.sway) * .012, 0); s.scale.set(1, 1 - e * .28, 1 - e * .42); }
}

/* --------------------------------------------------------------- singers --- */
function singers(){
  const G = C.tune, M = materials(), n = G.scale.length;
  for(let i = 0; i < n; i++){ const z = laneCentre(G.x) + (i - (n - 1) / 2) * G.spacing, x = G.x - G.before - Math.cos((i - (n - 1) / 2) * .5) * .8, y = surface(x, z), tall = stalk(i), g = new THREE.Group(); g.position.set(x, y, z);
    const c = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -.1, 0), new THREE.Vector3(.10, tall * .4, .06), new THREE.Vector3(-.06, tall * .8, -.05), new THREE.Vector3(-.16, tall, 0)]);
    const stem = new THREE.Mesh(new THREE.TubeGeometry(c, 14, .028, 7), M.stem); stem.castShadow = true; g.add(stem);
    const skin = new THREE.MeshPhongMaterial({ vertexColors: true, color: 0xffffff, emissive: 0xffc98a, emissiveIntensity: .03, specular: 0x4a5040, shininess: 30, transparent: true, opacity: .94 }), r = .20 - i * .014;
    const pts = []; for(let k = 0; k <= 14; k++){ const a = k / 14; pts.push(new THREE.Vector2(Math.max(.001, r * Math.sin(Math.pow(a, .8) * Math.PI) * (1 + .12 * Math.sin(a * 9))), (a - .45) * r * 3.1)); }
    const LG = new THREE.LatheGeometry(pts, 36), lp = LG.attributes.position, lc = [], hi = 1.55 * r * 1.1; for(let k = 0; k < lp.count; k++){ const v = Math.max(0, Math.min(1, lp.getY(k) / hi * .5 + .45)), rib = .72 + .28 * Math.pow(Math.abs(Math.cos(Math.atan2(lp.getZ(k), lp.getX(k)) * 3)), .5); lc.push((.055 + .20 * v * v) * rib, (.085 + .055 * v) * rib, (.035 + .045 * v) * rib); } LG.setAttribute("color", new THREE.Float32BufferAttribute(lc, 3));      // green at the foot, bruised pink at the lips, ribbed
    const bulb = new THREE.Mesh(LG, skin); bulb.position.set(-.16, tall - r * 1.1, 0); bulb.rotation.z = .25; bulb.castShadow = true; g.add(bulb);
    const c2 = document.createElement("canvas"); c2.width = c2.height = 64; const q = c2.getContext("2d"), rg = q.createRadialGradient(32, 32, 0, 32, 32, 32); rg.addColorStop(0, "rgba(255,214,150,.9)"); rg.addColorStop(.3, "rgba(255,190,110,.35)"); rg.addColorStop(1, "rgba(255,180,90,0)"); q.fillStyle = rg; q.fillRect(0, 0, 64, 64);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c2), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); halo.position.copy(bulb.position); halo.scale.setScalar(1.7); g.add(halo); scene.add(g);
    pods.push({ g, skin, halo, bulb, lit: 0, side: i - (n - 1) / 2 }); }
}

export function buildGates(){
  if(!C || typeof document === "undefined") return;
  const G = C.tune; tune = { wall: thicket(G.x, laneCentre(G.x), G.half, true, 3), said: [], wrong: 0, wait: 0, step: -1, met: false, open: false }; tune.wall.keep = true; singers();
  for(const [F, key] of forks()) for(const [name, s] of [["left", -1], ["right", 1]]) for(const x of [F.mouth, F.exit]){ const t = thicket(x, pathPlan(x).centre + s * F.offset, F.half, false, 20 + x + s); t.way = name; t.key = key; }
  ui = document.getElementById("tune");
  if(ui){ ui.innerHTML = ""; dots = G.scale.map((_, i) => { const b = document.createElement("button"); b.style.setProperty("--h", `${Math.round(stalk(i) * 30)}px`); b.innerHTML = `<i></i><span>${i + 1}</span>`; b.setAttribute("aria-label", String(i + 1)); const go = e => { e.preventDefault(); e.stopPropagation(); press(i); }; b.addEventListener("pointerdown", go); ui.appendChild(b); return b; });
    // by the key and not the character: with Shift held to run, a 3 arrives as a #
    // or put a hand on the thing itself
    addEventListener("pointerdown", e => { const i = under(e); if(i < 0) return; e.preventDefault(); e.stopPropagation(); press(i); }, true); addEventListener("mousedown", e => { if(under(e) >= 0) e.stopPropagation(); }, true);
    addEventListener("pointermove", e => { if(e.pointerType !== "mouse" || !ui.classList.contains("on")) return; document.body.style.cursor = under(e) >= 0 ? "pointer" : ""; });
    addEventListener("keydown", e => { const k = /^(?:Digit|Numpad)([1-9])$/.exec(e.code || ""); if(k && !e.repeat && +k[1] <= dots.length && ui.classList.contains("on") && !document.querySelector(".overlay.on")) press(+k[1] - 1); }); }
}

// The trail divides twice. Which way he went is S.path, and then S.path2.
const forks = () => [[C.fork, "path"], [C.fork2, "path2"]].filter(f => f[0]);

/* ------------------------------------------------------------------ rules --- */
// Is there growth in the way of a step from here to there?
export function blocked(x, z){
  for(const t of thickets) if(t.shut && Math.abs(z - t.z) < t.half + 2.5 && (S.px - t.x) * (x - t.x) <= 0 && x !== S.px) return true;
  for(const t of thickets) if(t.shut && Math.abs(z - t.z) < t.half + 1 && Math.abs(x - t.x) < C.stand && Math.abs(x - t.x) < Math.abs(S.px - t.x)) return true;
  return false;
}
function light(i, by){ const p = pods[i]; if(p) p.lit = 1; if(dots[i] && by === "him"){ dots[i].classList.add("lit"); setTimeout(() => dots[i].classList.remove("lit"), 420); } if(sound) sound.note(i, by === "him" ? C.tune.hisGain : C.tune.theirGain, p ? p.side * .22 : 0, by === "him"); }
// Which of the buds is under his finger, or -1.
function under(e){
  if(!cam || !ui || !ui.classList.contains("on") || document.querySelector(".overlay.on")) return -1; const el = e.target; if(!el || !(el.tagName === "CANVAS" || el.id === "touch-surface")) return -1;
  let best = -1, bd = 1; const v = new THREE.Vector3(); pods.forEach((p, i) => { p.bulb.getWorldPosition(v); const d = v.distanceTo(cam.position); v.project(cam); if(v.z > 1) return; const r = Math.max(C.tune.touch, innerHeight * C.tune.bud / d), k = Math.hypot((v.x * .5 + .5) * innerWidth - e.clientX, (.5 - v.y * .5) * innerHeight - e.clientY) / r; if(k < bd){ bd = k; best = i; } }); return best;
}
function press(i){
  if(!tune || tune.open) return;
  tune.step = -1; tune.wait = C.tune.patience; light(i, "him"); tune.said.push(i); tune.tries = (tune.tries || 0) + 1;
  const want = C.tune.phrase, right = sungRight(tune.said, want); if(tune.said.length > want.length) tune.said.shift();
  if(!right){ const copied = sungRight(tune.said, C.tune.sings); if(tune.tries < want.length && !copied) return; tune.tries = 0; tune.wrong++; tune.wait = 2.2; tune.sulk = 1; did("tune"); if(copied) did("copied");
    if(copied && !tune.copied){ tune.copied = true; say(T.copied); } else if(tune.wrong === C.tune.hintAfter) say(T.hint); else if(tune.wrong === C.tune.tellAfter) say(T.tell); return; }
  { tune.open = true; tune.wall.shut = false; tune.opening = true; did("opened"); if(sound) sound.cue("open"); if(ui) ui.classList.remove("on"); setTimeout(() => { say(T.opened); if(file && T.log) file(T.log, T.logKind, T.logBody, C.tune.x, laneCentre(C.tune.x)); }, 2600); }
}
// The true tune is down a hole a good way back. While the wall is shut the fire keeps off it, so
// that he can always go and look.
// The last four he sang, whatever came before them. A slip never spoils the right four after it.
export const sungRight = (said, want) => said.length >= want.length && want.every((n, q) => n === said[said.length - want.length + q]);
export const hold = () => tune && !tune.open && S.px < C.tune.x ? C.tune.fireKeepsOff : Infinity;
export const near = () => !!(ui && ui.classList.contains("on"));

let clock = 0;
export function updateGates(dt){
  if(!C || !tune) return; clock += dt;
  // --- the tune
  const G = C.tune, d = Math.hypot(S.px - G.x, S.pz - tune.wall.z), here = !tune.open && d < G.range;
  if(ui) ui.classList.toggle("on", !!(here && tune.met && tune.heard));
  if(!tune.open && d < G.hear){
    if(!tune.met && d < G.range){ tune.met = true; say(T.meet); tune.wait = 1.2; tune.step = -1; }
    if(tune.met || d < G.hear){ tune.wait -= dt; if(tune.wait <= 0){ tune.tries = 0; tune.step++; if(tune.step < G.sings.length){ light(G.sings[tune.step], "them"); tune.wait = G.noteSeconds; } else { tune.step = -1; tune.wait = G.restSeconds; if(here && !tune.heard){ tune.heard = true; say(T.answer); } } } }
  }
  pods.forEach((p, i) => { p.lit = Math.max(0, p.lit - dt * 1.25); const l = p.lit;
    p.skin.emissiveIntensity = .03 + l * 1.15; p.halo.material.opacity = l * .85; p.bulb.scale.setScalar(1 + p.lit * .13); const k = tune.wall.o; p.g.rotation.z = Math.sin(clock * .8 + i) * .02 + (tune.sulk || 0) * -.12; p.g.rotation.x = (p.side || .4) * k * .28; p.g.scale.y = 1 - k * .35; });
  if(tune.sulk) tune.sulk = Math.max(0, tune.sulk - dt * .6);

  // --- the fork
  for(const [F, key] of forks()) if(!S[key] && S.px > F.chosenAt && S.px < F.exit){ const off = S.pz - pathPlan(S.px).centre; if(Math.abs(off) > 2){ S[key] = off < 0 ? "left" : "right"; for(const t of thickets) if(t.key === key && t.way !== S[key]) t.shut = true; } }

  for(const t of thickets){ const want = t.shut ? 0 : 1; if(t.o !== want){ const v = dt / (t.shut ? C.closeSeconds : C.openSeconds); t.o = t.o < want ? Math.min(want, t.o + v) : Math.max(want, t.o - v); } if(Math.abs(t.x - S.px) < 60 && !(t.x < S.front)) pose(t, clock); else t.strands.forEach(s => { s.visible = false; }); }
}

// for game/save.js. S.path has already been put back.
export const memo = () => ({ open: !!(tune && tune.open), wrong: tune ? tune.wrong : 0 });
export function recall(o){ if(tune){ tune.wrong = o.wrong; if(o.open){ tune.open = true; tune.wall.shut = false; tune.wall.o = 1; } } for(const t of thickets) if(t.way && S[t.key] && t.way !== S[t.key]){ t.shut = true; t.o = 0; } }
