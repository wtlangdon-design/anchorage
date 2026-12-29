// game/surveys.js — the six findings, worked out and not waited for.
//
// Each place asks one question of the ground, and the answer is there to be seen. Vantaa's people
// left their instruments standing. Everything here has one thing wrong with it, as everything on
// this planet does, and each answer is found by deciding which thing that is, or what the others
// agree on. Nothing says so. Every puzzle can be done with the sound off.
//
//   soil    five cores in a rack; one of them came out of this bank
//   water   three tanks, three wheels, and the marks where the water used to stand
//   rad     four needles that point at something buried, and one of them does not
//   bio     six young ones asleep, breathing together, but for one
//   site    Raman drew this clearing, but not from where her easel is
//   season  five thermometers and what each of them was known for
//
// WHERE: config.sites (and .surveys for the numbers). WORDS: story.surveys. Nothing here draws
// from the world's random numbers.
import { did } from "./mirror.js?v=42";
import { surface } from "../world/floor.js?v=42";
import { cutout } from "../world/plants.js?v=42";
import { mats, add, V, creeper } from "./homeward.js?v=42";

let THREE, scene, S, C, T, manifest, say, sound, finish, unearth, lid = null, things = [], tries = {}, level = [], water = [], young = [], hush = 0, posts = null, view = null;
const h = n => { const v = Math.sin(n * 127.1 + 5.3) * 43758.5453; return v - Math.floor(v); };
export function initSurveys(config, story, deps){ ({ THREE, scene, S, manifest, say, sound, finish, unearth } = deps); lid = null; C = config.surveys; T = story.surveys; things = []; tries = {}; level = C.water.start.slice(); water = []; young = []; hush = 0; }

const put = (x, z, turn = 0, lift = 0) => { const g = new THREE.Group(); g.position.set(x, surface(x, z) + lift, z); g.rotation.y = turn; scene.add(g); return g; };
const paint = (w, hh, f) => { const c = document.createElement("canvas"); c.width = w; c.height = hh; f(c.getContext("2d"), w, hh); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t; };
const phong = (o) => new THREE.MeshPhongMaterial(Object.assign({ shininess: 8, specular: 0x111111 }, o));
const thing = (id, x, z, r, label, act, o = {}) => { const q = Object.assign({ id, x, z, r, label, act }, o); things.push(q); return q; };
const open = id => { const c = manifest.crit(id); return manifest.isGranted() && c && !c.done; };
function solved(id){ if(!open(id)) return; if(sound) sound.cue("find"); if(T[id].right) say(T[id].right); setTimeout(() => { if(open(id)) finish(manifest.crit(id)); }, (C[id] && C[id].settle || C.settle) * 1000); busy = id; }
let busy = null;
function missed(id, lines){ tries[id] = (tries[id] || 0) + 1; did("miss_" + id); if(sound) sound.cue("unease"); say(tries[id] === C.hintAfter && T[id].hint ? T[id].hint : lines || T[id].wrong); }

/* ------------------------------------------------------------------- soil --- */
const SHADE = ["#17130f", "#6d6558", "#7b3f1e", "#a8977a", "#3b2c20"];
function bands(q, w, hh, seq, grain){ const tot = seq.reduce((a, b) => a + b[1], 0); let y = 0; for(const [c, t] of seq){ const d = t / tot * hh; q.fillStyle = SHADE[c]; q.beginPath(); q.moveTo(0, y); for(let x = 0; x <= w; x += 8) q.lineTo(x, y + (y ? Math.sin(x * .05 + y) * grain * 2 + Math.sin(x * .13 + y * 3) * grain : 0)); q.lineTo(w, hh); q.lineTo(0, hh); q.fill(); y += d; } for(let i = 0; i < w * hh / 40; i++){ q.fillStyle = h(i) > .5 ? "rgba(255,240,210,.07)" : "rgba(0,0,0,.12)"; q.fillRect(h(i + .3) * w, h(i + .7) * hh, 1 + h(i) * 3, 1 + h(i + 5) * 2); } }
function buildSoil(c){
  const K = mats(), A = C.soil, seq = A.bank, g = put(c.x, c.z - 5.6, 0, -.25);
  // the cut: the face of the bank, scraped clean by somebody who wanted to see it
  const face = phong({ map: paint(1024, 512, (q, w, hh) => bands(q, w, hh, seq, 2.2)) }); const b = new THREE.BoxGeometry(5.4, 2.0, 1.6, 24, 8, 1), p = b.attributes.position; for(let i = 0; i < p.count; i++){ const x = p.getX(i), y = p.getY(i); if(p.getZ(i) > 0) p.setZ(i, p.getZ(i) + Math.sin(x * 2.1) * .10 + Math.sin(x * 5 + y * 3) * .03); if(y > .9) p.setY(i, y + Math.sin(x * 1.7 + 1) * .10 + Math.sin(p.getZ(i) * 3) * .05); } b.computeVertexNormals(); const dirt = phong({ color: 0x2b2118 }); add(g, b, [dirt, dirt, dirt, dirt, face, dirt], 0, 1.0, 0);
  creeper(g, [[-3.0, 0, 1.2], [-2.7, 1.4, .7], [-1.8, 2.1, .4], [-.4, 2.15, .3], [1.0, 2.1, .5]], .26, 34, 5); creeper(g, [[3.0, 0, 1.0], [2.7, 1.2, .8], [2.3, 2.05, .4], [1.4, 2.2, 0]], .24, 22, 15);
  const rack = put(c.x + .2, c.z - 1.6); add(rack, new THREE.BoxGeometry(3.6, .06, .30), K.wood, 0, .42, 0); add(rack, new THREE.BoxGeometry(3.6, .05, .22), K.wood, 0, 1.42, 0); for(const s of [-1.76, 1.76]) add(rack, new THREE.BoxGeometry(.07, 1.7, .30), K.wood, s, .85, 0);
  A.cores.forEach((seq2, i) => { const x = -1.4 + i * .7, m = phong({ map: paint(64, 512, (q, w, hh) => bands(q, w, hh, seq2, .8)), shininess: 70, specular: 0x555555 }); add(rack, new THREE.CylinderGeometry(.095, .095, 1.02, 22), m, x, .96, 0); for(const y of [.46, 1.46]) add(rack, new THREE.CylinderGeometry(.105, .105, .05, 22), K.metal, x, y, 0);
    thing("soil", c.x + .2 + x, c.z - 1.6, 1.7, T.soil.prompt, () => i === A.answer ? solved("soil") : missed("soil")); });
}
/* ------------------------------------------------------------------ water --- */
function buildWater(c){
  const K = mats(), W = C.water; const n = 3;
  for(let i = 0; i < n; i++){ const x = c.x + (i - 1) * 2.3, z = c.z + 1.6, g = put(x, z, 0, W.lift); const glass = phong({ color: 0x9fb4b0, transparent: true, opacity: .16, shininess: 120, specular: 0xffffff, side: THREE.DoubleSide, depthWrite: false });
    for(const a of [-.8, .8]) for(const b of [-.45, .45]) add(g, new THREE.BoxGeometry(.07, 1.9, .07), K.metal, a, .95, b); add(g, new THREE.BoxGeometry(1.66, .08, .96), K.metal, 0, .22, 0); add(g, new THREE.BoxGeometry(1.66, .06, .96), K.metal, 0, 1.88, 0); add(g, new THREE.BoxGeometry(1.6, 1.6, .02), glass, 0, 1.05, -.45); add(g, new THREE.BoxGeometry(1.6, 1.6, .04), K.plate, 0, 1.05, .45); for(const s of [-1, 1]) add(g, new THREE.BoxGeometry(.03, 1.6, .9), K.plate, s * .8, 1.05, 0);
    // where it used to stand: a line of lime and rust that has been there two hundred years
    const y = W.floor + W.target[i] * W.step; add(g, new THREE.BoxGeometry(1.6, .045, .03), phong({ color: 0xd8cba6 }), 0, y, -.468); add(g, new THREE.BoxGeometry(1.6, .10, .026), phong({ color: 0x6e3315 }), 0, y - .07, -.464);
    const w = add(g, new THREE.BoxGeometry(1.56, 1, .86), phong({ color: 0x1f4b52, emissive: 0x0a2226, transparent: true, opacity: .82, shininess: 140, specular: 0xcfe6e6 }), 0, .5, 0); w.castShadow = false; water.push({ m: w, y: 0 }); add(g, new THREE.CylinderGeometry(.05, .05, 2.3, 10), K.metal, 1.15, .10, .2, 0, 0, Math.PI / 2);
    const q = put(x + (i < 2 ? .55 : -.55), z - 1.5, 0, .25); add(q, new THREE.CylinderGeometry(.045, .06, .95, 10), K.metal, 0, .46, 0); const wheel = add(q, new THREE.TorusGeometry(.20, .025, 8, 28), K.orange, 0, 1.0, 0, Math.PI / 2 - .5); for(let k = 0; k < 3; k++) add(wheel, new THREE.CylinderGeometry(.012, .012, .4, 6), K.metal, 0, 0, 0, 0, 0, k * Math.PI / 3);
    thing("water", x + (i < 2 ? .55 : -.55), z - 1.5, 1.7, T.water.prompt, () => { for(const j of [i, (i + 1) % n]) level[j] = (level[j] + 1) % W.levels; wheel.rotation.z += Math.PI / 2; if(sound) sound.note(i, .4, 0, true); if(level.every((v, j) => v === W.target[j])) solved("water"); else if((tries.water = (tries.water || 0) + 1) === W.hintAfter) say(T.water.hint); }); }
  add(put(c.x, c.z + 2.3, 0, W.lift), new THREE.CylinderGeometry(.07, .07, 6.4, 12), K.metal, 0, 2.1, 0, 0, 0, Math.PI / 2);
}
/* -------------------------------------------------------------------- rad --- */
function buildRad(c){
  const K = mats(), R = C.rad, sx = c.x + R.source[0], sz = c.z + R.source[1]; posts = { x: sx, z: sz };
  R.posts.forEach(([a, b, off], i) => { const x = c.x + a, z = c.z + b, g = put(x, z); add(g, new THREE.CylinderGeometry(.05, .07, 1.2, 10), K.metal, 0, .6, 0); add(g, new THREE.CylinderGeometry(.30, .26, .08, 30), K.plate, 0, 1.22, 0); add(g, new THREE.CylinderGeometry(.27, .27, .012, 30), phong({ color: 0xcfc6ad }), 0, 1.268, 0);
    const n = new THREE.Group(); n.position.y = 1.31; n.scale.setScalar(R.needle); n.rotation.y = -Math.atan2(sz - z, sx - x) + off; g.add(n); const red = phong({ color: 0xb32a12, emissive: 0x3a0a02 }); add(n, new THREE.BoxGeometry(.40, .018, .035), red, .10, 0, 0); add(n, new THREE.ConeGeometry(.055, .16, 4), red, .36, 0, 0, 0, 0, -Math.PI / 2); add(n, new THREE.BoxGeometry(.16, .018, .05), K.dark, -.17, 0, 0); add(n, new THREE.CylinderGeometry(.028, .028, .05, 12), K.metal, 0, 0, 0); g.needle = n;
    thing("rad", x, z, 1.5, T.rad.promptPost, () => say(T.rad.post)); });
  thing("rad", c.x, c.z + R.middle, R.reach, T.rad.prompt, () => Math.hypot(S.px - sx, S.pz - sz) <= R.near ? (uncover(), solved("rad")) : missed("rad"), { anywhere: true });
  bury(sx, sz);
}
/* What the needles are pointing at. It is Demir: he kept the reactor running four years past what it
   was built for, and they buried him deep, and a long way from where anybody slept. The leaves come
   off the plate when he has found the place, and then there is a marker to read (story.graves). */
function bury(x, z){
  const R = C.rad.grave, K = mats(), g = put(x, z, R.turn), t = T.rad.plate; g.visible = false;
  const cv = paint(768, 512, (q, w, hh) => { q.fillStyle = "#6d6e69"; q.fillRect(0, 0, w, hh); for(let i = 0; i < 900; i++){ q.fillStyle = h(i) > .55 ? `rgba(98,52,24,${h(i + 5) * .20})` : `rgba(20,22,20,${h(i + 5) * .16})`; q.beginPath(); q.arc(h(i + 1) * w, h(i + 2) * hh, 1 + h(i + 3) * h(i + 4) * 26, 0, 7); q.fill(); }
    // cut by hand, a letter at a time
    const cut = (s, y, size, gap) => { q.font = `700 ${size}px Georgia,serif`; q.textAlign = "center"; q.textBaseline = "middle"; [...s].forEach((c, k) => { const X = w / 2 + (k - (s.length - 1) / 2) * gap + (h(k + y) - .5) * 9, Y = y + (h(k * 3 + y) - .5) * 12, a = (h(k * 7 + y) - .5) * .08; for(const [o, col] of [[3.5, "rgba(208,204,190,.55)"], [0, "#141310"]]){ q.save(); q.translate(X + o * .4, Y + o); q.rotate(a); q.fillStyle = col; q.fillText(c, 0, 0); q.restore(); } }); };
    cut(t[0], 200, 108, 78); q.strokeStyle = "#181612"; q.lineWidth = 6; q.beginPath(); q.moveTo(150, 292); q.lineTo(622, 286); q.stroke(); cut(t[1], 372, 62, 46); });
  const face = phong({ map: cv, specular: 0x4a4a46, shininess: 36 }), P = add(g, new THREE.BoxGeometry(R.size, .035, R.size * .667), [K.metal, K.metal, face, K.metal, K.metal, K.metal], 0, R.lift, 0, R.tilt, 0, 0); for(const a of [-1, 1]) for(const b of [-1, 1]) add(P, new THREE.CylinderGeometry(.022, .026, .02, 10), K.metal, a * R.size * .45, .022, b * R.size * .28);
  const pic = cutout("leaf"), L = []; for(let i = 0; i < R.leaves; i++){ const a = h(i) * 6.28, d = Math.sqrt(h(i + 9)) * .5, s = .10 + h(i + 4) * .09, m = add(g, new THREE.PlaneGeometry(s * .55, s), phong({ map: pic, alphaTest: pic ? .4 : 0, color: pic ? [0xc06a2c, 0xd89a3a, 0x8a4a20, 0xe0b050][i % 4] : 0x5a3a1a, side: THREE.DoubleSide }), Math.cos(a) * d * R.size, R.lift + .03 + h(i + 2) * .02, Math.sin(a) * d * R.size * .7, -Math.PI / 2 + (h(i + 6) - .5) * .5, 0, h(i + 7) * 6); m.castShadow = false; m.userData = { a, d, at: m.position.clone() }; L.push(m); }
  lid = { g, L, k: 0, open: false, x, z };
}
function uncover(done){ if(!lid || lid.open) return; lid.open = true; lid.k = done ? 1 : 0; lid.g.visible = true; if(!done) lid.g.rotation.y = Math.atan2(S.px - lid.x, S.pz - lid.z) + C.rad.grave.turn;      // cut to be read from where he stands
  if(unearth) unearth(C.rad.grave.id, lid.x, lid.z, C.rad.grave.reach); }
function sweep(dt){ if(!lid || !lid.open || lid.k > 1.01) return; lid.k = lid.k >= 1 ? 1.02 : Math.min(1, lid.k + dt / C.rad.grave.seconds); const u = Math.min(1, lid.k), e = 1 - Math.pow(1 - u, 3); lid.L.forEach((m, i) => { const q = m.userData, d = e * (.55 + h(i + 30) * .5); m.position.set(q.at.x + Math.cos(q.a) * d, q.at.y + Math.sin(u * Math.PI) * (.06 + h(i + 31) * .12) - e * (q.at.y - .015), q.at.z + Math.sin(q.a) * d); m.rotation.z = h(i + 7) * 6 + e * 2.5; }); }
/* -------------------------------------------------------------------- bio --- */
function buildBio(c){
  const B = C.bio, hide = phong({ color: 0x5b4c3c, map: mats().hull.map ? null : null, shininess: 5 }), belly = phong({ color: 0x54422f }); const L = new THREE.TextureLoader(), t = L.load("assets/textures/rock_diff.jpg"); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.repeat.set(2, 2); hide.map = t; hide.color.set(0xa88a68); hide.emissive.set(0x0c0805); const skin = new THREE.SphereGeometry(1, 40, 28); { const p = skin.attributes.position; for(let i = 0; i < p.count; i++){ const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .035 * Math.sin(x * 7 + z * 4) + .03 * Math.sin(y * 9 - x * 5) + .05 * Math.max(0, y) * Math.sin(x * 16); p.setXYZ(i, x * k * (1 - .10 * z * z), y * k * (1 + .12 * x), z * k * (1 - .16 * Math.max(0, -x))); } skin.computeVertexNormals(); };
  B.young.forEach(([a, b, turn], i) => { const x = c.x + a, z = c.z + b, g = put(x, z, turn); const body = add(g, skin, hide, 0, .50, 0); body.scale.set(1.35, .62, .78); const nk = new THREE.CatmullRomCurve3([V(1.05, .62, 0), V(1.65, .80, .15), V(1.95, .55, .55), V(1.55, .24, .88), V(1.05, .16, .98)]); add(g, new THREE.TubeGeometry(nk, 26, .15, 12), hide, 0, 0, 0); for(let j = 0; j < 11; j++){ const u = -1.05 + j * .2, q = add(body, new THREE.ConeGeometry(.05 + .03 * Math.sin(j * .3), .22, 5), belly, u / 1.35, Math.sqrt(Math.max(.1, 1 - (u / 1.35) * (u / 1.35))) + .02, 0, 0, 0, -u * .5); q.scale.z = .5; } const head = add(g, new THREE.SphereGeometry(.24, 18, 12), hide, .92, .17, .98); head.scale.set(1.5, .72, .8); add(g, new THREE.SphereGeometry(.028, 8, 8), phong({ color: 0x050404 }), .80, .27, 1.13);
    for(const [u, v, w] of [[.7, .7, .3], [.55, -.72, -.2], [-.75, .74, .15], [-.8, -.7, -.3]]){ const k = new THREE.CatmullRomCurve3([V(u, .5, v * .8), V(u + .45, .34, v * 1.15), V(u - .25 + w * .2, .10, v * 1.35), V(u - .85, .06, v * 1.2)]); add(g, new THREE.TubeGeometry(k, 16, .062, 8), belly, 0, 0, 0); }
    young.push({ body, i }); thing("bio", x, z, 2.5, T.bio.prompt, () => i === B.odd ? solved("bio") : (hush = B.holdBreath, missed("bio"))); });
}
/* ------------------------------------------------------------------- site --- */
function buildSite(c){
  const K = mats(), P = C.site, at = P.from, MARK = P.marks, stone = phong({ color: 0x8b8778, map: K.wood.map }); { const L = new THREE.TextureLoader().load("assets/textures/rock_diff.jpg"); L.encoding = THREE.sRGBEncoding; stone.map = L; }
  view = { x: c.x + at[0], z: c.z + at[1] };
  const made = { pillar(g){ const q = add(g, new THREE.CylinderGeometry(.34, .62, 4.4, 7), stone, 0, 2.1, 0, .03, 0, -.05); q.scale.z = .7; }, split(g){ for(const s of [-1, 1]) add(g, new THREE.CylinderGeometry(.12, .46, 2.7, 6), stone, s * .42, 1.3, 0, 0, 0, s * -.16); }, trunk(g){ add(g, new THREE.CylinderGeometry(.11, .22, 5.0, 10), K.wood, .75, 2.2, 0, 0, 0, -.38); add(g, new THREE.CylinderGeometry(.03, .06, 1.3, 7), K.wood, 1.25, 3.6, 0, 0, 0, .7); }, cairn(g){ for(let i = 0; i < 6; i++){ const r = .72 - i * .11, q = add(g, new THREE.SphereGeometry(r, 9, 7), stone, (h(i) - .5) * .12, .22 + i * .30, 0); q.scale.y = .42; } } };
  for(const m of MARK) made[m.kind](put(c.x + m.at[0], c.z + m.at[1]));
  // what she drew, worked out from where she really sat
  const tex = paint(768, 512, (q, w, hh) => { q.fillStyle = "#cfc4a6"; q.fillRect(0, 0, w, hh); for(let i = 0; i < 300; i++){ q.fillStyle = `rgba(110,84,46,${h(i) * .05})`; q.beginPath(); q.arc(h(i + 1) * w, h(i + 2) * hh, 6 + h(i + 3) * 40, 0, 7); q.fill(); }
    const look = Math.atan2(P.toward[1] - at[1], P.toward[0] - at[0]), f = w * .62, eye = 1.7, hz = hh * .56, pt = (u, y, d) => [w / 2 + u, hz - (y - eye) * f / d]; q.strokeStyle = "rgba(18,13,9,.95)"; q.lineCap = "round"; q.lineWidth = 2; q.beginPath(); for(let x = 14; x < w - 14; x += 10) q.lineTo(x, hz - 14 + Math.sin(x * .03) * 5 + Math.sin(x * .11) * 2); q.stroke();
    const all = MARK.map(m => { const dx = m.at[0] - at[0], dz = m.at[1] - at[1], d = Math.hypot(dx, dz); let a = Math.atan2(dz, dx) - look; a = Math.atan2(Math.sin(a), Math.cos(a)); return { m, d: d * Math.cos(a), u: Math.tan(a) * f }; }).sort((a, b) => b.d - a.d);
    for(const { m, d, u } of all){ const s = f / d, poly = pts => { q.beginPath(); pts.forEach(([x, y], i) => { const [X, Y] = pt(u + x * s, y, d); i ? q.lineTo(X, Y) : q.moveTo(X, Y); }); q.closePath(); q.fillStyle = "#c3b795"; q.fill(); q.lineWidth = Math.max(3, 4 * Math.min(1.4, s / 90)); q.stroke(); }, hatch = (x0, x1, y0, y1) => { q.lineWidth = 1.1; for(let i = 0; i < 9; i++){ const y = y0 + (y1 - y0) * i / 9, A = pt(u + x0 * s, y, d), B = pt(u + x1 * s, y + (y1 - y0) * .08, d); q.beginPath(); q.moveTo(A[0], A[1]); q.lineTo(B[0], B[1]); q.stroke(); } };
      if(m.kind === "pillar"){ poly([[-.62, 0], [-.36, 4.3], [.30, 4.35], [.62, 0]]); hatch(.1, .5, .3, 3.9); } if(m.kind === "split"){ poly([[-.95, 0], [-.35, 2.6], [-.12, 2.6], [.02, 0]]); poly([[.02, 0], [.14, 2.55], [.36, 2.6], [.95, 0]]); hatch(.3, .75, .1, 1.6); } if(m.kind === "trunk"){ poly([[-.2, 0], [1.62, 4.5], [1.82, 4.45], [.25, 0]]); poly([[1.45, 3.9], [.75, 4.15], [.78, 4.22], [1.5, 4.05]]); } if(m.kind === "cairn"){ poly([[-.75, 0], [-.5, .8], [-.22, 1.75], [.2, 1.8], [.5, .8], [.75, 0]]); hatch(0, .5, .1, 1.5); } }
    q.lineWidth = 1.2; for(let i = 0; i < 110; i++){ const x = h(i + 40) * w, y = hz + 30 + Math.pow(h(i + 50), .7) * (hh - hz - 40); q.beginPath(); q.moveTo(x, y); q.lineTo(x + (h(i) - .5) * 12, y - 8 - h(i + 9) * 16); q.stroke(); } });
  const E = P.easel, x = c.x + E[0], z = c.z + E[1], g = put(x, z, E[2]); for(const [a, b] of [[-.42, .12], [.42, .12]]) add(g, new THREE.CylinderGeometry(.022, .026, 1.75, 7), K.wood, a, .84, b, -.10, 0, a * -.16); add(g, new THREE.CylinderGeometry(.02, .024, 1.7, 7), K.wood, 0, .8, -.42, .30); add(g, new THREE.BoxGeometry(1.24, .84, .02), [K.wood, K.wood, K.wood, K.wood, phong({ map: tex, color: 0x8f8878, emissive: 0x14110b, emissiveMap: tex }), K.wood], 0, 1.32, .10, -.12);
  thing("site", x, z, 2.4, T.site.promptEasel, () => say(T.site.easel)); thing("site", c.x, c.z + P.middle, P.reach, T.site.prompt, () => Math.hypot(S.px - view.x, S.pz - view.z) <= P.near ? solved("site") : missed("site"), { anywhere: true });
}
/* ----------------------------------------------------------------- season --- */
function buildSeason(c){
  const K = mats(), W = C.season, g = put(c.x + W.off[0], c.z + W.off[1], Math.PI); add(g, new THREE.BoxGeometry(5.4, .08, .08), K.wood, 0, 1.74, 0); add(g, new THREE.BoxGeometry(5.4, .08, .08), K.wood, 0, .86, 0); for(const s of [-2.6, 0, 2.6]) add(g, new THREE.BoxGeometry(.10, 2.0, .10), K.wood, s, .95, -.03);
  W.gauges.forEach((d, i) => { const x = -2.1 + i * 1.05, tex = paint(256, 256, (q, w) => { q.fillStyle = "#d6cdb4"; q.beginPath(); q.arc(128, 128, 126, 0, 7); q.fill(); q.strokeStyle = q.fillStyle = "#2a231a"; for(let v = -80; v <= -30; v += 2){ const a = (v + 80) / 50 * 4.4 + 2.5, r0 = v % 10 ? 104 : 94; q.lineWidth = v % 10 ? 2 : 4; q.beginPath(); q.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0); q.lineTo(128 + Math.cos(a) * 114, 128 + Math.sin(a) * 114); q.stroke(); }
      const a = (d.reads + 80) / 50 * 4.4 + 2.5; q.strokeStyle = "#9c2a12"; q.lineWidth = 7; q.lineCap = "round"; q.beginPath(); q.moveTo(128 - Math.cos(a) * 24, 128 - Math.sin(a) * 24); q.lineTo(128 + Math.cos(a) * 90, 128 + Math.sin(a) * 90); q.stroke(); q.beginPath(); q.arc(128, 128, 10, 0, 7); q.fill(); q.textAlign = "center"; q.font = "700 40px Georgia,serif"; q.fillText(String(d.reads).replace("-", "\u2212"), 128, 190); });
    add(g, new THREE.CylinderGeometry(.36, .36, .10, 40), K.metal, x, 1.34, .04, Math.PI / 2); add(g, new THREE.CircleGeometry(.325, 40), phong({ map: tex, emissive: 0x1c1812, emissiveMap: tex }), x, 1.34, .095); const tag = paint(256, 96, (q, w, hh) => { q.fillStyle = "#b9ad8c"; q.fillRect(0, 0, w, hh); q.fillStyle = "#2a231a"; q.font = "600 44px Georgia,serif"; q.textAlign = "center"; q.fillText(T.season.owners[i], w / 2, 62); }); add(g, new THREE.PlaneGeometry(.46, .17), phong({ map: tag, emissive: 0x1c1812, emissiveMap: tag, side: THREE.DoubleSide }), x, .76, .06, 0, 0, (h(i) - .5) * .12);
    const o = thing("season", c.x + W.off[0] - x, c.z + W.off[1], 2.1, T.season.prompt, () => { if(!o.told){ o.told = true; o.label = T.season.promptChoose.replace("{owner}", () => { const n = T.season.owners[i]; return n[0] + n.slice(1).toLowerCase(); }); say([T.season.tags[i]]); return; } i === W.answer ? solved("season") : (missed("season"), things.forEach(q => { if(q.id === "season"){ q.told = false; q.label = T.season.prompt; } })); }); });
  for(let i = 0; i < 26; i++){ const x = c.x + W.off[0] + (h(i) - .5) * 9, z = c.z + W.off[1] - 1 + (h(i + 40) - .5) * 5, k = .05 + h(i + 80) * .16, q = put(x, z); add(q, new THREE.IcosahedronGeometry(k, 0), phong({ color: 0xb9cdd2, transparent: true, opacity: .8, shininess: 120, specular: 0xffffff }), 0, k * .3, 0, h(i) * 3, h(i + 1) * 3, 0); }
}
export function buildSurveys(){ if(!C || typeof document === "undefined") return; const at = id => manifest.crit(id); buildSoil(at("soil")); buildWater(at("water")); buildRad(at("rad")); buildBio({ x: C.bio.at[0], z: C.bio.at[1] }); buildSite(at("site")); buildSeason(at("season")); }

/* ------------------------------------------------------------------- doing --- */
export function targetSurvey(){
  if(!C || !T) return null; let best = null, bd = Infinity;
  for(const q of things){ if(q.id === busy || !open(q.id)) continue; const dx = q.x - S.px, dz = q.z - S.pz, d = Math.hypot(dx, dz); if(d > q.r) continue; if(q.anywhere){ if(!best) best = q; continue; } const f = (dx * Math.cos(S.camYaw) - dz * Math.sin(S.camYaw)) / (d || 1); if(d > .8 && f < .72) continue; const w = d - f * 1.5; if(w < bd){ bd = w; best = q; } }
  return best && { k: "survey", o: best, label: best.label };
}
export function doSurvey(q){ q.act(); }
// While he is at one of these the fire hangs back: see clock.js, hold.
export function near(){ if(!T) return null; for(const id of ["soil", "water", "rad", "bio", "site", "season"]){ if(!open(id)) continue; const c = manifest.crit(id); if(Math.abs(c.x - S.px) < C.hold.within) return c.x - C.hold.back; } return null; }
let t = 0;
export function updateSurveys(dt){
  t += dt; sweep(dt); if(busy && !open(busy)) busy = null; hush = Math.max(0, hush - dt);
  const W = C.water; water.forEach((w, i) => { const y = .12 + (W.floor - .26 + level[i] * W.step - .12); w.y += (y - w.y) * Math.min(1, dt * 1.6); w.m.scale.y = Math.max(.02, w.y); w.m.position.y = .26 + w.y / 2; });
  const B = C.bio; for(const y of young){ const p = t * B.rate - (y.i === B.odd ? B.late : 0), k = hush > 0 ? 0 : Math.pow(.5 + .5 * Math.sin(p), 1.4); y.k = (y.k || 0) + (k - (y.k || 0)) * Math.min(1, dt * 5); y.body.scale.set(1.35 + y.k * .03, .62 + y.k * .13, .78 + y.k * .11); }
}
export const memo = () => ({ level, tries, found: !!(lid && lid.open) });
export function recall(o){ level = o.level; tries = o.tries; if(o.found) uncover(true); }
