// game/chair.js — Demir's chairs.
//
// He cut a notch in his chair so that he would know it. It was left standing above the ground, and the fire went over it,
// and it came back with the notch on the other leg; and he was an exact man, and knew nobody could have mistaken it. So
// he cut another, the same, and that one changed too. Ten times. He thought it was one of the others doing it. He kept
// every one of the ten behind a door in the bank, with a tag on it to say how many things had been got wrong, and built a
// second door behind them that only opens to somebody who can tell it what his chair was like.
//
// HOW IT IS WORKED OUT. Four things: which leg the cuts are on, how many cuts, how many slats in the back, and whether
// the top rail is flat or round. No chair in the room is right. Each says how many of the four are wrong, and not which.
// There is one chair that answers to all ten tags (config.chair.right; puzzles.test.js counts). The page (sheet) has a
// drawing of each one he has looked at, so that nobody has to carry ten chairs in their head.
//
// WHAT IT MEANS. The eleventh is behind the door, and in ten more fires it never changed. It was under the ground. What
// he wrote on the wall about that is the wrong conclusion, and it finished him with the other five.
//
// AND THEN HE CHOOSES, and nothing tells him that he is choosing: leave it where it is, or carry it up and stand it
// where his chair stands now. If he takes it up, somebody sits down in it. It will burn with everything else.
// Words: story.chair. Numbers: config.chair. Nothing here draws from the world's random numbers.
import { laneCentre, surface } from "../world/floor.js?v=63";
import { mats, add } from "./homeward.js?v=63";
import { write } from "../world/hand.js?v=63";
import { did } from "./mirror.js?v=63";
import { wear } from "./worn.js?v=63";
import { crumble } from "./traces.js?v=63";

let THREE, S, C, T, say, file, sound, showMsg, scene, figure, cam, room = null, door = null, mine = null, held = null, bad = null, stood = null, man = null, st = fresh(), swing = 0, gone = 0;
function fresh(){ return { seen: [], board: false, dial: [0, 0, 0, 0], open: false, read: false, has: false, given: false, sat: 0, t: 0, looked: 0 }; }
const h = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + 4.7) * 43758.5453; return v - Math.floor(v); };
export const SIZES = [4, 3, 3, 2];
export const wrong = (a, b) => a.reduce((n, v, i) => n + (v !== b[i] ? 1 : 0), 0);
export function initChair(config, story, deps){ ({ THREE, scene, S, cam, say, file, sound, showMsg, figure } = deps); C = config.chair; T = story.chair; st = fresh(); st.dial = C.dial.slice(); room = door = mine = held = bad = stood = man = null; swing = gone = 0; return { C, T, name: "chairs", dress, things, front, went: below => { if(held) held.visible = false; } }; }

/* ---------------------------------------------------------------- a chair ---
   what: which leg (0 front left, 1 front right, 2 and 3 behind them, as you stand looking at it), cuts less one, slats
   less two, top rail (0 flat, 1 round) */
const LEG = [[-.19, .18], [.19, .18], [-.19, -.18], [.19, -.18]];
let timber = null; const fresh_ = () => timber || (timber = { cut: new THREE.MeshPhongMaterial({ color: 0xd8b67c, shininess: 6, emissive: 0x2a2010 }), dark: new THREE.MeshPhongMaterial({ color: 0x0d0906, shininess: 2 }), tin: new THREE.MeshPhongMaterial({ color: 0x8a8d86, shininess: 50 }) });
// wood that never stood out in the weather
let kept = null; const pale = () => kept || (kept = Object.assign(mats().wood.clone(), { color: new THREE.Color(0xe2cda6), emissive: new THREE.Color(0x120d07) }));
function notch(g, [x, z], n, y = .30){ const M = fresh_(), s = Math.sign(z), o = new THREE.Group(); o.position.set(x, y, z); g.add(o); for(let i = 0; i < n; i++){ const v = (i - (n - 1) / 2) * .046; add(o, new THREE.BoxGeometry(.050, .030, .050), M.cut, 0, v, 0); add(o, new THREE.BoxGeometry(.053, .012, .053), M.dark, 0, v, 0, 0, 0, (h(i + x * 9) - .5) * .25 * s); } }
function chair([leg, cuts, slats, round], tag, seed = 1){
  const g = new THREE.Group(), K = mats(), W = tag || seed === 77 ? pale() : K.wood, box = (w, hh, d, x, y, z, rx = 0, ry = 0, rz = 0) => add(g, new THREE.BoxGeometry(w, hh, d), W, x, y, z, rx, ry, rz), j = k => (h(seed, k) - .5) * .012;
  box(.46, .032, .43, 0, .455, 0, j(1), j(2), j(3)); for(const [x, z] of LEG) box(.042, .45, .042, x, .225, z, 0, 0, j(x * 5 + z)); for(const s of [-1, 1]){ box(.040, .50, .036, s * .19, .71, -.195, -.07, 0, 0); box(.024, .024, .34, s * .19, .17, 0); }
  box(.34, .024, .024, 0, .14, .18); const n = slats + 2; for(let i = 0; i < n; i++) box(.34, .046, .016, 0, .55 + (i + .5) * (.34 / n), -.195 - (i / n) * .02, -.07, 0, j(i + 9));
  if(round){ const pts = []; for(let i = 0; i <= 14; i++){ const u = i / 14 * 2 - 1; pts.push(new THREE.Vector2(u * .225, .135 * (1 - u * u) + .022)); } const s = new THREE.Shape(pts.concat([new THREE.Vector2(.225, -.035), new THREE.Vector2(-.225, -.035)])), e = add(g, new THREE.ExtrudeGeometry(s, { depth: .032, bevelEnabled: false }), W, 0, .955, -.232, -.07); e.castShadow = true; } else box(.45, .062, .034, 0, .965, -.215, -.07);
  notch(g, LEG[leg], cuts + 1); if(tag) ticket(g, tag, seed); return g; }
// what he wired to each of them: a bit of tin with a number on it
function ticket(g, n, seed){ const c = document.createElement("canvas"); c.width = 128; c.height = 150; const q = c.getContext("2d"); q.fillStyle = "#6a6d66"; q.fillRect(0, 0, 128, 150); for(let i = 0; i < 70; i++){ q.fillStyle = `rgba(${h(i, 3) > .5 ? "40,26,14" : "190,194,184"},${h(i, 4) * .2})`; q.fillRect(h(i, 5) * 128, h(i, 6) * 150, 3 + h(i, 7) * 26, 1 + h(i, 8) * 4); } write(q, String(n), 64, 118, 96, { who: 12, align: "center", colour: "#17140f", weight: 1.3 });
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; const M = fresh_(), o = new THREE.Group(); o.position.set((h(seed, 11) - .5) * .05, .80, -.165); o.rotation.set(-.07, 0, (h(seed, 12) - .5) * .22); g.add(o); add(o, new THREE.BoxGeometry(.135, .158, .006), [M.tin, M.tin, M.tin, M.tin, new THREE.MeshPhongMaterial({ map: t, shininess: 40 }), M.tin], 0, 0, 0); for(const s of [-1, 1]) add(o, new THREE.CylinderGeometry(.0025, .0025, .11, 5), M.dark, s * .03, .12, -.004, 0, 0, s * .35); }

/* ---------------------------------------------------------------- the place --- */
const board = (w, hh, lines, who, o = {}) => { const c = document.createElement("canvas"); c.width = w; c.height = hh; const q = c.getContext("2d"), t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; const go = im => { if(im){ q.drawImage(im, 0, 0, w, hh); q.fillStyle = o.tint || "rgba(24,20,12,.40)"; q.fillRect(0, 0, w, hh); } else { q.fillStyle = "#4d4438"; q.fillRect(0, 0, w, hh); } lines.forEach(([l, y, z]) => write(q, l, w / 2, y, z, { who, align: "center", ...(o.hand || { colour: "#ddd6c0", weight: .8 }) })); t.needsUpdate = true; }; go(null); new THREE.ImageLoader().load("assets/textures/table_diff.jpg", go, undefined, () => {}); return new THREE.MeshPhongMaterial({ map: t, shininess: 5, emissive: 0x0c0a07, emissiveMap: t }); };
// From the trail: a low door of planks let into the bank, standing open
function front(g){ const K = mats(), dark = new THREE.MeshBasicMaterial({ color: 0x020202 }), f = new THREE.Group(); f.position.set(0, 0, C.doorway); g.add(f); const earth = new THREE.TextureLoader().load("assets/textures/mud_diff.jpg"); earth.wrapS = earth.wrapT = THREE.RepeatWrapping; earth.repeat.set(3, 2); earth.encoding = THREE.sRGBEncoding; const mud = new THREE.MeshPhongMaterial({ map: earth, color: 0x9a9388, shininess: 3 });
  const o = add(f, new THREE.PlaneGeometry(1.06, 1.42), dark, 0, .70, .02); o.castShadow = false; for(const s of [-1, 1]) add(f, new THREE.BoxGeometry(.16, 1.62, .20), K.wood, s * .60, .74, .04, 0, 0, s * .015); add(f, new THREE.BoxGeometry(1.62, .17, .24), K.wood, 0, 1.50, .06, 0, 0, .02); add(f, new THREE.BoxGeometry(1.2, .10, .34), K.wood, 0, .02, .10);
  const leaf = new THREE.Group(); leaf.position.set(-.54, .05, .12); leaf.rotation.y = -1.95; f.add(leaf); for(let i = 0; i < 5; i++) add(leaf, new THREE.BoxGeometry(.205, 1.36 + h(i) * .05, .04), K.wood, .11 + i * .212, .70, 0, 0, 0, (h(i, 1) - .5) * .014); for(const y of [.30, 1.08]) add(leaf, new THREE.BoxGeometry(1.0, .11, .045), K.wood, .53, y, .04);
  // the bank it is let into
  const heap = new THREE.SphereGeometry(1, 44, 26), p = heap.attributes.position; for(let i = 0; i < p.count; i++){ const k = 1 + .07 * Math.sin(p.getX(i) * 8 + p.getZ(i) * 5) * Math.sin(p.getY(i) * 7 + 1); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } heap.computeVertexNormals(); add(f, heap, mud, 0, .15, -1.16).scale.set(1.75, 1.75, 1.06); }
const ring = () => C.ring.map(([u, v], i) => ({ u, v, i, turn: Math.atan2(-u, 2.2 - v) }));
function dress(d){ room = d.room; const K = mats(), P = C.wall, hh = 2.15;
  ring().forEach(({ u, v, i, turn }) => { const g = chair(C.chairs[i], wrong(C.chairs[i], C.right), i + 1); g.position.set(u, .03, v); g.rotation.y = turn + (h(i, 20) - .5) * .10; room.add(g); });
  // the second wall, of planks, with a door in it
  for(let x = -3.3; x < 3.3; x += .205){ const c = x + .1; if(Math.abs(c) < C.gap + .03) add(room, new THREE.BoxGeometry(.20, hh - 1.56, .05), K.wood, c, 1.56 + (hh - 1.56) / 2, P); else add(room, new THREE.BoxGeometry(.20, hh, .05), K.wood, c, hh / 2, P + (h(x, 5) - .5) * .012, 0, 0, (h(x, 6) - .5) * .008); } for(const s of [-1, 1]) add(room, new THREE.BoxGeometry(.11, 1.64, .11), K.wood, s * (C.gap + .05), .80, P + .02); add(room, new THREE.BoxGeometry(C.gap * 2 + .24, .11, .12), K.wood, 0, 1.58, P + .02);
  { const b = new THREE.Group(); b.position.set(C.board[0], C.board[1], P + .05); room.add(b); add(b, new THREE.BoxGeometry(1.14, .62, .03), [K.wood, K.wood, K.wood, K.wood, board(1224, 666, T.board, 12), K.wood], 0, 0, 0, 0, 0, .012); }
  door = new THREE.Group(); door.position.set(-C.gap, .02, P + .01); door.scale.x = C.gap / .43; room.add(door); for(let i = 0; i < 4; i++) add(door, new THREE.BoxGeometry(.208, 1.50, .045), K.wood, .11 + i * .213, .77, 0); for(const y of [.28, 1.30]) add(door, new THREE.BoxGeometry(.84, .10, .03), K.wood, .43, y, .035);
  // four wooden dials, in a row, and the bar they let go of
  const disc = new THREE.MeshPhongMaterial({ color: 0xa88656, shininess: 14 }); for(let i = 0; i < 4; i++){ const o = new THREE.Group(); o.position.set(.14 + i * .193, .92, .035); door.add(o); add(o, new THREE.CylinderGeometry(.078, .084, .034, 30), disc, 0, 0, 0, Math.PI / 2); add(o, new THREE.BoxGeometry(.012, .062, .012), fresh_().dark, 0, .036, .018); (door.userData.dials = door.userData.dials || []).push(o); } add(door, new THREE.BoxGeometry(.90, .07, .05), K.metal, .43, .70, .05); turnDials();
  // and what he kept behind it
  mine = chair(C.right, 0, 77); mine.position.set(C.chairAt, .03, C.behind); mine.rotation.y = -C.chairAt * .5; room.add(mine); const w = add(room, new THREE.PlaneGeometry(1.10, .86), new THREE.MeshPhongMaterial({ map: paper(), shininess: 4, transparent: true, emissive: 0x15130f }), C.wallAt, 1.01, C.behind - .42, -.02); w.castShadow = false; set(); }
const paper = () => { const c = document.createElement("canvas"); c.width = 1400; c.height = 1050; const q = c.getContext("2d"); q.fillStyle = "#3b342a"; q.fillRect(0, 0, 1400, 1050); for(let i = 0; i < 8; i++){ q.fillStyle = "rgba(0,0,0,.45)"; q.fillRect(0, i * 132, 1400, 4); } for(let i = 0; i < 400; i++){ q.fillStyle = `rgba(${h(i, 60) > .5 ? "0,0,0" : "150,130,100"},${h(i, 61) * .12})`; q.fillRect(h(i, 62) * 1400, h(i, 63) * 1050, 40 + h(i, 64) * 300, 1 + h(i, 65) * 3); }
  T.wall.forEach(([l, y, z]) => write(q, l, 700, y, z, { kind: "knife", who: 12, align: "center", colour: "#e9dcb8", lip: "#120d08", weight: .95 })); for(let i = 0; i < 10; i++){ q.strokeStyle = "#e9dcb8"; q.lineWidth = 9; q.beginPath(); q.moveTo(410 + i * 62 + h(i, 70) * 8, 936); q.lineTo(404 + i * 62 + h(i, 71) * 12, 1016); q.stroke(); } const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t; };
const turnDials = () => { if(door) door.userData.dials.forEach((o, i) => { o.rotation.z = -st.dial[i] / SIZES[i] * 6.283; }); };
function set(){ if(door) door.rotation.y = swing * C.swings; if(mine) mine.visible = !st.has && !st.given; if(bad) bad.visible = true; if(stood) stood.visible = st.given; }

// Above the ground, by his breakers: what his chair is now. Every leg has a notch in it
export function buildChair(){ if(!C || typeof document === "undefined") return; const [x, off, turn] = C.now, z = laneCentre(x) + off; bad = chair([1, 1, 2, 1], 0, 31); bad.position.set(x, surface(x, z), z); bad.rotation.y = turn; scene.add(bad); notch(bad, LEG[0], 2, .27); notch(bad, LEG[2], 3, .31); notch(bad, LEG[3], 1, .24); { const K = mats(); add(bad, new THREE.BoxGeometry(.040, .34, .040), K.wood, .03, .30, .05, .22, 0, .35); add(bad, new THREE.BoxGeometry(.036, .40, .034), K.wood, -.07, .74, -.20, -.07, 0, .42); notch(bad, [.04, .05], 2, .26); } bad.rotation.z = .05;
  stood = chair(C.right, 0, 77); const [a, b, r] = C.puts, zz = laneCentre(a) + b; stood.position.set(a, surface(a, zz), zz); stood.rotation.y = r; stood.visible = false; scene.add(stood); held = chair(C.right, 0, 77); held.visible = false; scene.add(held); }

const aimAt = (x, z) => { const dx = x - S.px, dz = z - S.pz, d = Math.hypot(dx, dz) || .01; return { x, z, d, aim: (dx * Math.cos(S.camYaw) - dz * Math.sin(S.camYaw)) / d }; };
export function targetChair(){ if(!C || S.below) return null; const [x, off] = C.now, q = st.at ? aimAt(st.at[0], st.at[1]) : aimAt(x, laneCentre(x) + off); if(q.d > C.reachNow || q.aim < .6) return null; if(st.has) return { k: "work", o: { act: put, x: q.x, z: q.z }, label: T.promptPut }; if(st.given) return st.sat === 3 && !st.ash ? { k: "work", o: { act: () => { st.ash = true; say(T.ash); }, x: q.x, z: q.z }, label: T.promptAsh } : null; return { k: "work", o: { act: () => { st.now = true; say(T.now); }, x: q.x, z: q.z }, label: T.promptNow }; }
// By the other one; or, if he has walked off with it, wherever he has got to
const place = () => { if(!stood || !st.at) return; const [x, z, r] = st.at; stood.position.set(x, surface(x, z), z); stood.rotation.y = r; };
function put(here){ if(here === true){ const x = S.px - 1.3, z = laneCentre(x) + C.drop; st.at = [x, z, C.puts[2]]; } place(); st.has = false; st.given = true; st.sat = 1; st.t = 0; held.visible = false; set(); if(sound) sound.play("sup_stool", { gain: .5 }); file(T.gaveLog, T.logKind, T.gaveBody, S.px, S.pz); did("gave"); }

function things(seen){ const L = ring().map(({ u, v, i }) => [u, v, T.promptChair, () => look(i)]); L.push([C.board[0], C.wall, T.promptBoard, () => { st.board = true; say(T.said); }]);
  if(!st.open) L.push([0, C.wall, T.promptDoor, page]); else if(!st.has && !st.given) L.push([C.chairAt, C.behind, st.read ? T.promptTake : T.promptMine, st.read ? take : () => { st.read = true; file(T.log, T.logKind, T.logBody, S.px, S.pz); say(T.mine); }]); else L.push([C.wallAt, C.behind, T.promptWall, () => say(T.mine.slice(1))]); return L; }
const NUM = () => T.numbers;
function look(i){ const n = wrong(C.chairs[i], C.right); if(!st.seen.includes(i)) st.seen.push(i); if(sound) sound.play("step" + (i % 8), { gain: .12, rate: 1.6, hz: 1500 }); say([T.tag.replace("{n}", NUM()[n]).replace("{s}", n === 1 ? "" : "s")]); }
function take(){ st.has = true; set(); if(sound) sound.play("sup_stool", { gain: .5 }); did("took_chair"); say(T.take); }

/* ------------------------------------------------------- the drawings, and the door --- */
// A chair as he would draw it on a page: from in front, a little to one side and above
function draw(q, x, y, k, [leg, cuts, slats, round], ink = "#e6dcc2", mark = "#ffb46a"){ const P = (a, b, c) => [x + (a * 1 + c * -.42) * k, y - (b * 1 + c * -.30) * k], line = (w, ...p) => { q.lineWidth = w; q.beginPath(); p.forEach((v, i) => q[i ? "lineTo" : "moveTo"](...P(...v))); q.stroke(); }; q.save(); q.lineJoin = q.lineCap = "round"; q.strokeStyle = ink;
  const L = [[-.19, .2], [.19, .2], [-.19, -.2], [.19, -.2]]; L.forEach(([a, c]) => line(k * .030, [a, 0, c], [a, .45, c])); q.fillStyle = "#2b261d"; q.beginPath(); [[-.22, .45, .22], [.22, .45, .22], [.22, .45, -.22], [-.22, .45, -.22]].forEach((v, i) => q[i ? "lineTo" : "moveTo"](...P(...v))); q.closePath(); q.fill(); q.lineWidth = k * .026; q.stroke();
  for(const s of [-.19, .19]) line(k * .030, [s, .45, -.2], [s, .96, -.2]); const n = slats + 2; for(let i = 0; i < n; i++) line(k * .032, [-.19, .55 + (i + .5) * (.34 / n), -.2], [.19, .55 + (i + .5) * (.34 / n), -.2]); if(round){ const p = []; for(let i = 0; i <= 12; i++){ const u = i / 12 * 2 - 1; p.push([u * .21, .96 + .15 * (1 - u * u), -.2]); } line(k * .045, ...p); } line(k * .045, [-.21, .96, -.2], [.21, .96, -.2]);
  q.strokeStyle = mark; for(let i = 0; i <= cuts; i++){ const [a, c] = L[leg], b = .22 + (i - cuts / 2) * .075; line(k * .028, [a - .065, b - .012, c], [a + .065, b + .012, c]); } q.restore(); }
export function page(){ const B = (id, l) => `<button id="${id}" style="padding:10px 14px;margin:0 6px 8px 0">${l}</button>`;
  showMsg(`<h1>${T.title}</h1><p class="body">${T.body}</p><div style="display:flex;flex-wrap:wrap;gap:6px 22px;align-items:flex-start"><canvas id="ch-c" width="640" height="660" style="width:min(470px,100%,calc((100vh - 200px) * .96));min-width:250px;display:block;margin:0 0 8px"></canvas><div style="flex:1 1 150px;max-width:330px"><div>${T.dials.map((l, i) => B("ch-" + i, l)).join("")}</div><div class="hint" id="ch-h" style="margin:6px 0 8px">${st.seen.length < C.chairs.length ? T.some.replace("{n}", T.numbers[st.seen.length]) : T.all}</div>${B("ch-go", T.go)}${B("ch-no", T.leave)}</div></div>`);
  const $ = id => document.getElementById(id), q = $("ch-c").getContext("2d"), paint = () => { q.clearRect(0, 0, 640, 660); C.chairs.forEach((c, i) => { const X = (i % 4) * 160, Y = (i / 4 | 0) * 220; q.strokeStyle = "rgba(230,220,194,.16)"; q.lineWidth = 2; q.strokeRect(X + 4, Y + 4, 152, 212); if(!st.seen.includes(i)){ q.fillStyle = "rgba(230,220,194,.25)"; q.font = "44px Georgia,serif"; q.textAlign = "center"; q.fillText("?", X + 80, Y + 124); return; } draw(q, X + 66, Y + 176, 128, c); write(q, String(wrong(c, C.right)), X + 132, Y + 44, 34, { who: 12, align: "center", colour: "#e6dcc2", weight: 1 }); });
      q.fillStyle = "rgba(255,180,106,.07)"; q.fillRect(324, 444, 312, 212); q.strokeStyle = "rgba(255,180,106,.7)"; q.strokeRect(324, 444, 312, 212); draw(q, 480, 622, 138, st.dial, "#fff3d6"); }; paint();
  T.dials.forEach((_, i) => { $("ch-" + i).onclick = () => { st.dial[i] = (st.dial[i] + 1) % SIZES[i]; turnDials(); if(sound) sound.play("step" + (st.dial[i] + i), { gain: .2, rate: 1.7, hz: 1700 }); $("ch-h").textContent = T.hint; paint(); }; }); const shut = () => $("msg").classList.remove("on"); $("ch-no").onclick = shut;
  $("ch-go").onclick = () => { if(st.open) return; if(wrong(st.dial, C.right)){ did("miss_chair"); if(sound) sound.play("sup_knock2", { gain: .6, rate: .6 }); $("ch-h").textContent = T.no; return; } st.open = true; did("chair"); if(sound){ sound.play("sup_knock1", { gain: .7, rate: .7 }); sound.play("sup_stool", { gain: .6, rate: .6, delay: .7 }); } shut(); setTimeout(() => say(T.opens), 2200); }; }

/* ------------------------------------------------------------ what comes of it --- */
export function updateChair(dt){ if(!C || !room) return;
  if(st.open && swing < 1){ swing = Math.min(1, swing + dt / C.opens); set(); } if(S.below && S.below !== C.nth) return; if(sound && !st.need && S.px > C.x - 30){ st.need = true; sound.need(["sup_stool", "sup_knock1", "sup_knock2"]); }
  if(st.has && held && !S.below && Math.abs(S.px - C.now[0]) > C.far) put(true);
  if(st.has && held){ held.visible = true; const a = S.camYaw, c = Math.cos(a), s = -Math.sin(a), [f, r, y] = C.carry; held.position.set(cam.position.x + c * f - s * r, cam.position.y + y, cam.position.z + s * f + c * r); held.rotation.set(0, -a - Math.PI / 2 + Math.PI + C.carry[3], 0); held.rotateX(C.carry[4]); }
  // Somebody has sat down in it. Not while he was looking
  if(st.sat === 1){ st.t += dt; const q = aimAt(stood.position.x, stood.position.z); if(!man && figure){ man = figure({ pose: "sit", ruin: true }); man.visible = false; man.position.copy(stood.position); man.position.y += C.lift; man.rotation.y = stood.rotation.y; man.cloth.color.multiply(new THREE.Color(C.tint)); scene.add(man); wear(man, C.look); } if(st.t > C.waits && q.d > C.away && q.aim < C.turned && man && man.worn){ man.visible = true; st.sat = 2; if(sound) sound.play("sup_stool", { gain: .55, pan: Math.max(-1, Math.min(1, ((q.x - S.px) * Math.sin(S.camYaw) + (q.z - S.pz) * Math.cos(S.camYaw)) / q.d)) }); } }
  else if(st.sat === 2){ const q = aimAt(man.position.x, man.position.z); man.scale.y = 1 + .008 * Math.sin((gone += dt) * 1.5); if(q.aim > .93 && q.d < C.sees){ st.looked += dt; S.focusOn = .3; S.quiet = Math.max(S.quiet || 0, .6); st.hush = true; } if(st.looked > C.stays || st.looked > .5 && q.d < 2){ st.sat = 3; crumble(man); man = null; if(sound) sound.ash(); if(st.hush) S.quiet = 0; did("sat_chair"); } else if(q.d > 60){ st.sat = 4; scene.remove(man); man = null; if(st.hush) S.quiet = 0; } } }
export const memo = () => ({ seen: st.seen, dial: st.dial, open: st.open, read: st.read, has: st.has, given: st.given, at: st.at, sat: st.sat === 2 ? 1 : st.sat, ash: st.ash });
export function recall(o){ if(!o) return; Object.assign(st, o); swing = st.open ? 1 : 0; place(); turnDials(); set(); }
export const probe = () => ({ ...st, swing, man: !!man });
export const solve = () => { st.dial = C.right.slice(); };
