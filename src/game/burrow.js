// game/burrow.js — a hole in the ground, and what is asleep in it.
//
// WHAT IS ABOVE THE GROUND COMES BACK WRONG. WHAT IS UNDER IT STAYS TRUE. The ashwaiters dig in and let the fire go
// over, so they are never burned and never put back: the one thing on this planet that is not a copy. Nobody says so.
// The wall's tune has gone a little further wrong with every fire, and the only place it was ever written down where
// the fire could not get at it is down here, on three days, eighty-eight apart. The first is the one it began with.
//
// It is never dangerous. It breathes, about once in nine seconds; if he stands and looks at it, it opens an eye.
// The room is built under the hole, config.burrow.depth metres down, and closed all round: floor() says what he is
// standing on while he is in it (S.below), and main.js hands that to whatever asks for the ground.
// Words: story.burrow. Numbers: config.burrow. Nothing here draws from the world's random numbers.
import { laneCentre, surface } from "../world/floor.js?v=62";
import { mats, add, halo } from "./homeward.js?v=62";
import { ask } from "../world/lamp.js?v=62";
import { write } from "../world/hand.js?v=62";
import * as solid from "../world/solid.js?v=62";
import { stalk } from "./gates.js?v=62";
import { did } from "./mirror.js?v=62";

let THREE, scene, S, cam, G, sound, say, file, cloth = null, dens = [];
const h = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + 9.3) * 43758.5453; return v - Math.floor(v); };
// more: the other holes, each { C, T, dress, things, tick } (sleeper.js)
export function initBurrow(config, story, deps){ ({ THREE, scene, S, cam, sound, say, file } = deps); G = config.gates.tune; S.below = 0; dens = config.burrow ? [{ C: config.burrow, T: story.burrow, dress: deps.first && deps.first.dress, extra: deps.first && deps.first.things }, ...(deps.more || [])].map((d, i) => den(d, i + 1)) : []; }
const down_ = () => dens[(S && S.below || 0) - 1] || null;
export const buildBurrow = () => dens.forEach(d => d.build());
export const under = () => dens[0] && dens[0].room();
export const targetBurrow = () => { const d = down_(); if(d) return d.target(); for(const q of dens){ const t = q.target(); if(t) return t; } return null; };
export const floor = () => { const d = down_(); return d ? d.floor() : null; };
export const near = () => { const d = down_(); return d ? d.near() : null; };
export const blocked = (x, z) => { const d = down_(); return !!d && d.blocked(x, z); };
export const updateBurrow = dt => dens.forEach(d => d.update(dt));
export const memo = () => ({ ...dens[0].memo(), more: dens.slice(1).map(d => d.memo()) });
export function recall(o){ if(!o) return; dens.forEach((d, i) => d.recall(i ? (o.more || [])[i - 1] : o)); }
export const probe = i => dens[i || 0].probe();
export const go = i => dens[i].go();
const tex = (n, u, v) => { const t = new THREE.TextureLoader().load(`assets/textures/${n}_diff.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(u, v); t.encoding = THREE.sRGBEncoding; return t; };
const rough = (geo, k, f) => { const p = geo.attributes.position; for(let i = 0; i < p.count; i++){ const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + k * (Math.sin(x * f + 1.3 * Math.sin(z * f * .7)) * Math.sin(y * f * 1.2 + 2) + .5 * Math.sin(x * f * 2.3 + z * f * 1.9)); p.setXYZ(i, x * n, y * n, z * n); } geo.computeVertexNormals(); return geo; };

function den({ C, T, dress, things, tick, exit, went, front, extra, name }, nth){
let at = { x: C.x, z: laneCentre(C.x) + C.off, y: 0 }, room = null, own = null, beast = null, beasts = [], seen = {}, breath = 2, stare = 0, busy = false, clock = 0; const api = { sky: null, own: null, eyes: null, still: false };
function build(){
  if(typeof document === "undefined") return; at.y = surface(at.x, at.z);
  // bare ash, where everything round it has come up green
  if(C.bare){ const c = document.createElement("canvas"); c.width = c.height = 256; const q = c.getContext("2d"); for(let i = 0; i < 2600; i++){ const a = h(i) * 6.283, r = Math.sqrt(h(i, 1)) * 126, e = 1 - Math.pow(r / 126, 5), g = 62 + h(i, 2) * 50; q.fillStyle = `rgba(${g},${g * .97},${g * .92},${.55 * e})`; q.beginPath(); q.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 2 + h(i, 3) * 11 * e, 0, 7); q.fill(); }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; const geo = new THREE.PlaneGeometry(C.bare * 2, C.bare * 2, 26, 26); geo.rotateX(-Math.PI / 2); const p = geo.attributes.position; for(let i = 0; i < p.count; i++){ const y = surface(at.x + p.getX(i), at.z + p.getZ(i)) - at.y; p.setY(i, y > .5 ? -.6 : y + .035); } geo.computeVertexNormals();
    const o = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ map: t, transparent: true, depthWrite: false, shininess: 3, polygonOffset: true, polygonOffsetFactor: -2 })); o.position.set(at.x, at.y, at.z); o.receiveShadow = true; scene.add(o); }
  // what was thrown up in digging it, and the way in, on the side toward the trail
  const g = new THREE.Group(), earth = new THREE.MeshPhongMaterial({ map: tex("mud", 3, 2), color: 0x9a9388, shininess: 3 }); g.position.set(at.x, at.y, at.z); g.rotation.y = at.z > laneCentre(at.x) ? Math.PI : 0; scene.add(g); if(front){ front(g); solid.add(at.x, at.z + Math.cos(g.rotation.y) * .1, .85, 1); below(); return; }
  { const o = add(g, rough(new THREE.SphereGeometry(1, 40, 24), .05, 5), earth, 0, -.12, -.35); o.scale.set(1.75, .92, 1.5); const rim = add(g, rough(new THREE.TorusGeometry(.60, .15, 12, 34), .05, 9), earth, 0, .37, .93, -.42); rim.scale.set(1.08, .80, 1); const hole = add(g, new THREE.CircleGeometry(.60, 30), new THREE.MeshBasicMaterial({ color: 0x020202, side: THREE.DoubleSide }), 0, .40, 1.03, -.42); hole.scale.set(1.08, .80, 1); hole.castShadow = false;
    for(let i = 0; i < 16; i++){ const a = h(i, 5) * 6.283, r = 1.4 + h(i, 6) * 1.2, s = .05 + h(i, 7) * .10; add(g, new THREE.DodecahedronGeometry(s), earth, Math.cos(a) * r, .03, Math.sin(a) * r, h(i) * 6, h(i, 1) * 6).scale.y = .6; } }
  solid.add(at.x, at.z - Math.cos(g.rotation.y) * .4, 1.15, 1);
  below();
}
// Underneath: earth all round, roots through the roof, one flat stone in the back wall, and it, against the side.
function below(){
  room = new THREE.Group(); room.position.set(at.x, at.y - C.depth, at.z); scene.add(room); const K = mats(), [W, H, D] = C.room, side = at.z > laneCentre(at.x) ? -1 : 1; room.rotation.y = side < 0 ? Math.PI : 0; room.visible = false;
  const dirt = new THREE.MeshPhongMaterial({ map: tex("mud", 6, 4), color: 0xb0a08a, shininess: 4, side: THREE.BackSide }), shell = rough(new THREE.SphereGeometry(1, 56, 36), .035, 7), s = new THREE.Mesh(shell, dirt); s.scale.set(W, H, D); s.position.y = C.sunk; room.add(s);
  { const f = new THREE.PlaneGeometry(W * 2, D * 2, 40, 40); f.rotateX(-Math.PI / 2); const p = f.attributes.position; for(let i = 0; i < p.count; i++) p.setY(i, .04 * Math.sin(p.getX(i) * 4) * Math.sin(p.getZ(i) * 5 + 1) + .02 * Math.sin(p.getX(i) * 11 + p.getZ(i) * 9)); f.computeVertexNormals(); add(room, f, new THREE.MeshPhongMaterial({ map: tex("mud", 4, 4), color: 0x9b917f, shininess: 3 }), 0, 0, 0); }
  const root = new THREE.MeshPhongMaterial({ color: 0x3b2c1c, shininess: 6 }); for(let i = 0; i < 26; i++){ const a = h(i, 20) * 6.283, r = h(i, 21) * .8, x = Math.cos(a) * r * W, z = Math.sin(a) * r * D, back = front ? z < .5 * D && Math.abs(x) < 2.1 : z < -.1 * D && Math.abs(x) < 1.5, y = C.sunk + H * Math.sqrt(Math.max(.05, 1 - r * r)) + .05, l = .18 + h(i, 22) * .5, P = [[0, 0, 0], [(h(i, 23) - .5) * .2, -l * .4, (h(i, 24) - .5) * .2], [(h(i, 25) - .5) * .4, -l, (h(i, 26) - .5) * .4]].map(q => new THREE.Vector3(...q)); if(!back) add(room, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 10, .006 + h(i, 27) * .014, 5), root, x, y, z); }
  // the daylight, such as it is, behind him
  { const o = api.sky = add(room, new THREE.CircleGeometry(.52, 28), new THREE.MeshBasicMaterial({ map: canopy(), side: THREE.DoubleSide }), 0, 1.36, D * .735, .5); o.scale.y = .8; o.castShadow = false; const e = add(room, rough(new THREE.TorusGeometry(.54, .11, 10, 30), .07, 9), dirt.clone(), 0, 1.36, D * .735, .5); e.material.side = THREE.FrontSide; e.scale.y = .8; halo(room, "150,170,120", 0, 1.36, D * .70, 1.3, .10); }
  if(C.days) stone(D); for(const b of C.beasts || (C.beast ? [[...C.beast, C.faces]] : [])) animal(b); beast = beasts[0]; if(dress) dress({ room, side: place, at, lamp: ask, seen });
  own = api.own = ask({ x: at.x, y: 0, z: at.z, colour: 0xffe2bc, power: 0, reach: C.reach, weight: 12 });
}
// what can be seen of the trees from the bottom of a hole
function canopy(){ const c = document.createElement("canvas"); c.width = c.height = 256; const q = c.getContext("2d"), G = q.createRadialGradient(120, 90, 10, 128, 128, 150); G.addColorStop(0, "#8c9670"); G.addColorStop(.5, "#3a4a28"); G.addColorStop(1, "#0b1008"); q.fillStyle = G; q.fillRect(0, 0, 256, 256);
  for(let i = 0; i < 90; i++){ const x = h(i, 50) * 256, y = h(i, 51) * 256, l = 20 + h(i, 52) * 60, a = h(i, 53) * 6.283; q.save(); q.translate(x, y); q.rotate(a); q.fillStyle = `rgba(${8 + h(i, 54) * 26},${14 + h(i, 55) * 34},${6 + h(i, 56) * 14},.8)`; q.beginPath(); q.moveTo(-l, 0); q.quadraticCurveTo(0, -l * .22, l, 0); q.quadraticCurveTo(0, l * .22, -l, 0); q.fill(); q.restore(); } const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t; }
// Three days' whistling, the way the things at the wall stand: five heights, four stalks.
function stone(D){
  const c = document.createElement("canvas"); c.width = 1536; c.height = 768; const q = c.getContext("2d"), t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
  const go = im => { q.globalCompositeOperation = "source-over"; q.clearRect(0, 0, 1536, 768); if(im){ for(let x = 0; x < 1536; x += 768) q.drawImage(im, x, 0, 768, 768); q.fillStyle = "rgba(176,164,136,.42)"; q.fillRect(0, 0, 1536, 768); } else { q.fillStyle = "#a39a84"; q.fillRect(0, 0, 1536, 768); }
    const lip = "#f0e6cc", ink = "#0c0906"; C.days.forEach(([day, tune], k) => { const x0 = 90 + k * 480, base = 560, up = 128;
      write(q, `${T.day} ${day}`, x0 + 185, 222, 60, { kind: "knife", who: 6 + k, align: "center", weight: .85, lip, colour: ink });
      for(let n = 0; n < 5; n++){ const y = base - stalk(n) * up; for(const [d, col, w] of [[2, "rgba(217,206,180,.45)", 2], [0, "rgba(21,17,12,.8)", 3]]){ q.strokeStyle = col; q.lineWidth = w; q.beginPath(); q.moveTo(x0 - 10, y + d + (h(n, k) - .5) * 5); q.lineTo(x0 + 380, y + d + (h(n, k + 5) - .5) * 5); q.stroke(); } }
      for(const [dx, dy, col] of [[3, 3, lip], [0, 0, ink]]){ q.strokeStyle = q.fillStyle = col; q.lineCap = "round"; tune.forEach((n, i) => { const x = x0 + 40 + i * 98 + dx, top = base - stalk(n) * up + dy; q.lineWidth = 12; q.beginPath(); q.moveTo(x, base + dy); q.quadraticCurveTo(x + 8, (base + top) / 2, x - 2, top + 12); q.stroke(); q.beginPath(); q.ellipse(x - 3, top, 15, 24, .15, 0, 7); q.fill(); }); } });
    T.cut.forEach((l, i) => write(q, l, 768, 654 + i * 58, 42, { kind: "knife", who: 6, align: "center", weight: .75, lip, colour: ink }));
    // the stone has no straight edges
    q.globalCompositeOperation = "destination-in"; q.beginPath(); for(let i = 0; i <= 60; i++){ const a = i / 60 * 6.283, k = Math.pow(Math.pow(Math.abs(Math.cos(a)), 5) + Math.pow(Math.abs(Math.sin(a)), 5), -.2), j = .965 + .03 * h(i % 60, 40); q[i ? "lineTo" : "moveTo"](768 + Math.cos(a) * k * 760 * j, 384 + Math.sin(a) * k * 378 * j); } q.fill(); t.needsUpdate = true; };
  go(null); new THREE.ImageLoader().load("assets/textures/rock_diff.jpg", go, undefined, () => {});
  const geo = new THREE.PlaneGeometry(2.7, 1.35, 20, 6), p = geo.attributes.position; for(let i = 0; i < p.count; i++) p.setZ(i, .10 * p.getX(i) * p.getX(i)); geo.computeVertexNormals(); const o = add(room, geo, new THREE.MeshPhongMaterial({ map: t, alphaTest: .5, shininess: 8, specular: 0x1c1a16 }), 0, 1.08, -D * .68, -.06); o.castShadow = false;
}
// The size of a dog, curled up, with the ash of a great many fires on its back.
function animal([x, z, faces]){
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = faces; room.add(g);
  const coat = geo => { const p = geo.attributes.position, n = geo.attributes.normal, col = []; for(let i = 0; i < p.count; i++){ const up = Math.max(0, n.getY(i)), a = Math.pow(Math.min(1, Math.max(0, up * 1.5 - .5 + (h(i % 97, 3) - .5) * .35)), 1.2), k = .6 + .4 * h(i, 8); col.push(...[.105, .070, .046].map((v, j) => (v * (1 - a) + [.33, .315, .29][j] * a) * k)); } geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); return geo; }, fur = tex("bark", 3, 2), hide = new THREE.MeshPhongMaterial({ vertexColors: true, bumpMap: fur, bumpScale: .022, shininess: 5, specular: 0x15120e });
  const body = new THREE.Group(); g.add(body); const lump = (sx, sy, sz, px, py, pz, ry = 0, k = .05, f = 6, to = body) => { const ball0 = new THREE.SphereGeometry(1, 48, 32); ball0.rotateX(Math.PI / 2); const geo = rough(ball0, k, f); geo.scale(sx, sy, sz); geo.computeVertexNormals(); return add(to, coat(geo), hide, px, py, pz, 0, ry); };
  lump(.50, .30, .40, 0, .24, 0); lump(.27, .24, .25, -.34, .20, .14, .4); lump(.24, .22, .24, .33, .19, .12, -.3);
  const head = new THREE.Group(); head.position.set(-.06, .15, .42); head.rotation.set(.05, .35, 0); g.add(head); lump(.17, .125, .19, 0, 0, 0, 0, .03, 9, head); lump(.095, .075, .13, .02, -.035, .17, 0, .03, 11, head);
  // the tail comes round and over the nose; the forefoot is under the chin
  const P = [[.52, .10, .05], [.55, .09, .35], [.36, .08, .60], [.10, .08, .70], [-.12, .07, .66]].map(q => new THREE.Vector3(...q)), tail = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 30, .058, 12); { const p = tail.attributes.position; for(let i = 0; i < p.count; i++){ const u = Math.floor(i / 13) / 30; p.setY(i, .08 + (p.getY(i) - .08) * (1.15 - u * .7)); } tail.computeVertexNormals(); add(g, coat(tail), hide, 0, 0, 0); } lump(.07, .045, .15, -.26, .045, .50, .5, .03, 9, g);
  for(let i = 0; i < 9; i++){ const a = -1.1 + i * .27, o = add(body, coat(rough(new THREE.ConeGeometry(.055 - Math.abs(i - 4) * .005, .09, 7), .05, 9)), hide, Math.sin(a) * .42, .30 + .22 * Math.cos(a), -.10, -.5, 0, -a * .8); o.castShadow = false; }
  const eye = new THREE.Group(); eye.position.set(.066, .082, .108); eye.rotation.set(-.80, .42, 0); eye.scale.setScalar(1.45); head.add(eye); const ball = add(eye, new THREE.SphereGeometry(.030, 20, 14), new THREE.MeshPhongMaterial({ color: 0x050302, specular: 0xffffff, shininess: 160 }), 0, 0, 0), iris = add(eye, new THREE.SphereGeometry(.0305, 24, 12, 0, 6.283, 0, .62), new THREE.MeshPhongMaterial({ color: 0xb8701a, emissive: 0x4a2606, specular: 0xffffff, shininess: 160 }), 0, 0, 0, Math.PI / 2), pupil = add(eye, new THREE.SphereGeometry(.0312, 20, 10, 0, 6.283, 0, .27), new THREE.MeshPhongMaterial({ color: 0x020101, specular: 0xffffff, shininess: 160 }), 0, 0, 0, Math.PI / 2); pupil.castShadow = ball.castShadow = iris.castShadow = false;
  const lid = add(eye, new THREE.SphereGeometry(.036, 20, 12, 0, 6.283, 0, 1.75), new THREE.MeshPhongMaterial({ color: 0x19120c, side: THREE.DoubleSide, shininess: 4, specular: 0x080604 }), 0, 0, 0); lid.rotation.x = 1.1; lid.castShadow = false;
  beasts.push({ g, body, head, lid, open: 0 });
}

/* -------------------------------------------------------------- in and out --- */
function blink(then){ if(busy) return; busy = true; S.held = true; if(!cloth){ cloth = document.createElement("div"); cloth.id = "blink"; document.body.appendChild(cloth); } cloth.classList.add("on"); setTimeout(() => { then(); setTimeout(() => { cloth.classList.remove("on"); S.held = false; busy = false; }, C.dark * 1000); }, 220); }
const side = () => at.z > laneCentre(at.x) ? -1 : 1;
const place = (u, v) => [at.x + u * side(), at.z + v * side()];
const earth = n => { if(sound) for(let i = 0; i < n; i++) sound.play("step" + ((i * 3 + 1) % 8), { gain: .3, rate: .62, hz: 700, delay: i * .24 }); };
function down(){ blink(() => { S.below = nth; if(went) went(true); room.visible = true; [S.px, S.pz] = place(0, C.stands); S.camYaw = side() > 0 ? Math.PI / 2 : -Math.PI / 2; S.camPitch = .06; }); earth(4); if(!seen.down){ seen.down = 1; did(name || (nth > 1 ? "sleeper" : "burrow")); setTimeout(() => say(T.down), 1500); } }
function up(){ blink(() => { S.below = 0; if(went) went(false); S.indoors = 0; room.visible = false; own.power = 0; [S.px, S.pz] = place(0, C.outside); S.camYaw = side() > 0 ? -Math.PI / 2 : Math.PI / 2; S.camPitch = .03; }); earth(4); }
const look = (u, v) => { const [x, z] = place(u, v), dx = x - S.px, dz = z - S.pz, d = Math.hypot(dx, dz) || .01; return { x, z, d, aim: (dx * Math.cos(S.camYaw) - dz * Math.sin(S.camYaw)) / d }; };
const read = () => { const first = !seen.stone; seen.stone = 1; if(first){ did("stone"); if(file) file(T.log, T.logKind, T.logBody, at.x, at.z); } say(T.stone); };
function target(){
  if(busy || !room) return null; const it = (label, act, q) => ({ k: "work", o: { act, x: q.x, z: q.z, label }, label });
  if(!S.below){ const q = look(0, 1.0); return q.d < C.near && q.aim > .5 ? it(T.promptDown, down, q) : null; }
  let best = null; for(const [u, v, label, act] of [...(things ? things(seen) : [[0, -C.room[2] * .84, T.promptStone, read], [C.beast[0], C.beast[1], T.promptBeast, () => { seen.beast = 1; say(T.beast); }], ...(extra ? extra() : [])]), ...(!exit || exit() ? [[0, C.room[2] * .8, T.promptUp, up]] : [])]){ const q = look(u, v); if(q.aim > .72 && (!best || q.aim > best.aim)) best = Object.assign(q, { i: it(label, act, q) }); } return best && best.i; }
const floor = () => at.y - C.depth, near = () => S.px - C.back;       // what he stands on, down there; and where the fire has to stop
function blocked(x, z){ const f = (a, b) => { const u = (a - at.x) * side(), v = (b - at.z) * side(); return Math.max(Math.hypot(u / C.walk[0], v / C.walk[1]), ...(C.solid || [[...C.beast, C.keeps]]).map(([a, b, r]) => 1 + r - Math.hypot(u - a, v - b))); }; const n = f(x, z); return n > 1 && n > f(S.px, S.pz); }

function update(dt){
  if(!room) return; clock += dt; const d = Math.hypot(S.px - at.x, S.pz - at.z); if(d > 30 && S.below !== nth || S.below && S.below !== nth) return;
  // one breath, and then a long while when there is not one
  if(api.still) breath = 5; else breath += dt; const t = breath % C.breath, k = t < 1.9 ? Math.sin(t / 1.9 * Math.PI / 2) : t < 4.6 ? 1 - Math.pow((t - 1.9) / 2.7, .7) : 0; for(const b of beasts) b.body.scale.set(1 + k * .025, 1 + k * .10, 1 + k * .05); 
  if(beast && t < dt && sound && (S.below || d < (C.earshot || C.heard))){ const g = S.below ? C.loud : C.loud * .5 * (1 - d / (C.earshot || C.heard)), q = look(...C.beast), pan = S.below ? Math.max(-1, Math.min(1, ((q.x - S.px) * Math.sin(S.camYaw) + (q.z - S.pz) * Math.cos(S.camYaw)) / q.d)) : 0; sound.need(["sup_in", "sup_out"]); sound.play("sup_in", { gain: g, rate: .46, pan, hz: 1100 }); sound.play("sup_out", { gain: g * 1.1, rate: .42, pan, hz: 900, delay: 2.0 }); }
  if(!S.below) return;
  S.indoors = 1; own.power = C.power; own.x = cam.position.x + Math.cos(S.camYaw) * .12; own.y = cam.position.y + .12; own.z = cam.position.z - Math.sin(S.camYaw) * .12;
  if(!beast) return;
  // it knows he is there
  const q = look(...C.beast); stare = q.aim > .90 && q.d < C.stare[0] ? stare + dt : Math.max(0, stare - dt * .6); if(tick) tick(dt, true, api); const want = api.eyes !== null ? api.eyes : stare > C.stare[1] ? 1 : 0; if(want && !seen.eye && T.eye){ seen.eye = 1; if(!seen.said) { seen.said = 1; setTimeout(() => S.below && say(T.eye), 1800); } }
  beast.open += (want - beast.open) * Math.min(1, dt * (want ? .9 : 2)); beast.lid.rotation.x = 1.1 - beast.open * 1.75;
}
return { build, target, floor, near, blocked, update, room: () => room, go: down, memo: () => ({ seen: Object.keys(seen) }), recall: o => { (o && o.seen || []).forEach(k => { seen[k] = 1; }); }, probe: () => ({ below: S.below, seen, open: beast && beast.open }) };
}
