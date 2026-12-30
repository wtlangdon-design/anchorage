// game/supper.js — camp four. There is a place laid, and he sits down at it.
//
// "We count ourselves at supper. Twice this month it has come to five." (Vantaa's log, camp four.)
// This is that. Six names are cut in the table; four of those people still come to eat, and a place is
// still laid for Okonkwo, who is dead and some nights comes too.
//
// In a place that is somebody's, that person comes for it, each in their own way. In the laid one the
// four of them come, only where he is not looking. He asks them things. They answer the only way they
// have left, on the wood. Then they count: one knock each, and then they wait, and it is his turn.
// When he gets up, the one whose place it was is standing behind him.
//
// Each scene is a generator that yields how long to wait, or what to wait for (till). Nothing here turns
// his head; any step gets him up. Words: story.camps_.c4. Numbers and levels: config.supper.
import { wear, stir } from "./worn.js?v=52";
import { did } from "./mirror.js?v=52";
import { elbow } from "./spoon.js?v=52";
import { write } from "../world/hand.js?v=52";
let S, C, T, THREE, scene, surface, sound, say, figure, finish, mark, reach, crumble, file, table = null, seats = [], folk = [], her = null, at = null, stage = "", wrong = 0, over = false, met = "", others = [], made = 0, loose = [];
let co = null, pause = 0, waited = 0, asking = null, eating = false, base = 0, fear = 0, beat = 0, puff = 0, inhale = true, fog = 0, hold = 0, hop = 0, cloth = null, mist = null, blind = null, drop = null;
export function initSupper(config, story, deps){ ({ S, THREE, scene, surface, sound, say, figure, finish, mark, reach, crumble, file } = deps); C = config.supper; T = story.camps_.c4; table = her = at = co = asking = null; seats = []; folk = []; others = []; loose = []; stage = met = ""; wrong = base = fear = 0; over = eating = false; S.seat = null; S.sit = S.jolt = 0; }
const nice = n => n[0] + n.slice(1).toLowerCase(), h = n => { const v = Math.sin(n * 91.7 + 3.1) * 43758.5453; return v - Math.floor(v); };

/* ---------------------------------------------------------------- the table --- */
// Its group; for each name [name, does he still come, is it laid, x, which side]; and what is standing loose on it.
export function lay(group, places, things){
  table = group; group.updateMatrixWorld(true); loose = things.map((o, i) => ({ o, y: o.position.y, i }));
  seats = places.map(([name, comes, laid, x, side], i) => { const s = { i, name, comes, laid, lx: x, side, out: Math.sign(x) || 1 }; [s.x, s.z] = on(x, side * C.seatAt); [s.bx, s.bz] = on(x, side * C.stepsBack); const [mx, mz] = on(x, 0); s.turn = Math.atan2(mx - s.x, mz - s.z); return s; });
}
const on = (x, z) => { const v = new THREE.Vector3(x, 0, z).applyMatrix4(table.matrixWorld); return [v.x, v.z]; };
export const places = () => seats.filter(s => s.comes || s.laid).map(s => ({ x: s.x, z: s.z, r: C.reach, id: "c4", label: T.promptSit.replace("{name}", () => nice(s.name)), act: () => sit(s) }));
export const quietly = () => stage === "laid";
// What he can say, or do, just now
export const asks = () => asking && !asking.go ? { act: () => { asking.go = true; }, x: S.px, z: S.pz, label: asking.label } : null;

/* ------------------------------------------------------------------- them --- */
// Two bodies each, sitting and standing, made one at a time as he walks up so that nothing catches.
function bring(all){ if(!figure || over) return; const four = seats.filter(s => s.comes);
  do { const f = folk.find(q => !q.stands), s = f ? f.s : four[folk.length]; if(!s) return; const g = person(s.name, f ? "stand" : "sit");
    if(f) f.stands = g; else { const q = { s, k: folk.length, name: s.name, sits: g, stands: null, g, look: "plate", nod: 0 }; folk.push(q); g.wide = 1.35; home(q); } } while(all); }
function person(name, pose){ const P = C.people[name], g = figure({ pose, ruin: true }); g.visible = false; g.cloth.color.multiply(new THREE.Color(P.tint)); tape(g, name, pose === "sit"); scene.add(g); wear(g, P.look, THREE, paint(name, pose === "sit")).then(() => { if(pose === "sit" && name === C.spoon.who){ g.arm = elbow(g, THREE, C.spoon); if(g.arm) g.arm.set(0); } }); g.scale.x = g.scale.z = P.wide || 1; return g; }
const home = f => { const s = f.s; f.sits.position.set(s.x, surface(s.x, s.z) + C.lift, s.z); f.sits.rotation.y = s.turn; f.lean = 0; };
// What tells them apart. Vantaa's red bands and stripe, a white band on the physician's arm, Raman black to the wrists
// with charcoal, Ruiz gone green; and Okonkwo, who was the first, burnt down one side.
function paint(name, sits){
  const arm = (x, y, z) => Math.abs(x) > .19 && (sits ? y > .92 && y < .985 && z < .12 : y > 1.285 && y < 1.365), n = (x, y, z) => .5 + .5 * Math.sin(x * 31 + 2 * Math.sin(y * 17)) * Math.sin(y * 23 + z * 19), RED = [1.5, .22, .14];
  return { VANTAA: (x, y, z, m) => m === "hard" && Math.abs(x) < .021 || m === "cloth" && arm(x, y, z) ? RED : null,
    LINDQVIST: (x, y, z, m) => m === "cloth" && x > 0 && arm(x, y, z) ? [2.6, 2.6, 2.5] : m === "glove" ? [.62, .30, .24] : null,
    RAMAN: (x, y, z, m) => m === "glove" ? [.16, .16, .17] : m === "cloth" && z > .05 && n(x * 1.4, y * 1.2, z) > .74 ? [.38, .37, .37] : null,
    RUIZ: (x, y, z, m, up) => (m === "cloth" || m === "hard" || m === "strap") && up * .8 + n(x, y, z) * .75 > .72 ? [.42, .74, .22] : null,
    OKONKWO: (x, y, z, m) => { const e = x + (n(x, y, z) - .5) * .16; return e < 0 ? [.13, .12, .11] : e < .03 ? [.42, .30, .2] : null; } }[name]; }
// A strip of cloth on the chest with a name inked on it, laid on the suit and bent with it
function tape(g, name, sits){
  const c = document.createElement("canvas"); c.width = 384; c.height = 80; const q = c.getContext("2d"); q.fillStyle = "#6f6752"; q.fillRect(0, 0, 384, 80); for(let i = 0; i < 40; i++){ q.fillStyle = `rgba(60,44,24,${h(i) * .16})`; q.beginPath(); q.arc(h(i + 9) * 384, h(i + 19) * 80, 4 + h(i + 29) * 20, 0, 7); q.fill(); } for(let i = 0; i < 5; i++) write(q, name, 191 + i * .8, 59 + (i % 2), 50, { who: 3 + name.length, kind: "pen", align: "center", colour: "#0c0906" });
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(.15, .031, 10, 2), new THREE.MeshStandardMaterial({ map: t, roughness: .95, side: THREE.DoubleSide }));
  g.ready = g.ready.then(() => { const y0 = sits ? .925 : 1.30, p = m.geometry.attributes.position, best = new Float32Array(p.count).fill(-1), v = new THREE.Vector3(); g.traverse(o => { if(!o.isMesh || o.material !== g.cloth) return; const a = o.geometry.attributes.position; for(let k = 0; k < a.count; k += 2){ v.fromBufferAttribute(a, k); if(v.z < 0 || Math.abs(v.y - y0) > .06 || Math.abs(v.x) > .12) continue; for(let i = 0; i < p.count; i++) if(Math.abs(v.x - p.getX(i)) < .022 && Math.abs(v.y - y0 - p.getY(i)) < .022) best[i] = Math.max(best[i], v.z); } });
    const z = Math.max(...best); for(let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i), p.getY(i) + y0, (best[i] < 0 ? z - .02 : best[i]) + .009); m.geometry.computeVertexNormals(); g.add(m); }); }

const see = (x, z) => { const dx = x - S.px, dz = z - S.pz, d = Math.hypot(dx, dz) || 1; return { d, aim: (dx * Math.cos(S.camYaw) - dz * Math.sin(S.camYaw)) / d, pan: Math.max(-1, Math.min(1, (dx * Math.sin(S.camYaw) + dz * Math.cos(S.camYaw)) / d)) }; };
const eyes = g => see(g.position.x, g.position.z), hide = f => { if(f.sits.arm){ stopped = false; f.here = false; spooning(f, 0); } f.sits.visible = f.stands.visible = false; f.g = f.sits; f.here = f.moved = false; f.look = "plate"; f.nod = 0; home(f); };
const show = (f, g = f.sits) => { f.sits.visible = f.stands.visible = false; f.g = g; g.visible = true; f.here = true; f.moved = true; };
// bow: bent down to him, so that it is the face he meets. The feet go into the leaves a little, where he cannot see them
const stand = (f, x, z, bow = 0) => { f.bow = bow; f.stands.position.set(x, surface(x, z) - bow, z); f.stands.rotation.y = Math.atan2(S.px - x, S.pz - z); };
// One of them still has the spoon going: off the plate, up, against the glass, down again. When he speaks to them it
// stops where it is. up is how far it has got; it is only put down when he asks the second thing.
let up = 0, turnOf = 0, tapped = 0, stopped = false;
function spooning(f, dt){
  const Q = C.spoon, g = f.sits, A = g.arm; if(!A) return; const own = loose.find(l => l.o.userData.spoon === f.name); if(own) own.o.visible = !(f.here && f.g === g); if(!f.here || f.g !== g){ up = turnOf = tapped = 0; A.set(0); return; }
  const [a, b, c, d] = Q.times; let want = 0, swing = 0;
  if(eating){ const was = turnOf; turnOf += dt; const t = turnOf; if(t < a) want = sm(0, a, t); else if(t < a + b){ const k = (t - a) / b * Q.taps, n = Math.floor(k); want = 1 - Q.back * Math.sin(Math.PI * (k - n)); if(n >= tapped){ tapped = n + 1; play("tap", { pan: eyes(g).pan, rate: .97 + h(n + t) * .06 }); } } else if(t < a + b + c) want = 1 - sm(0, c, t - a - b); else { if(was < a + b + c) play("spoon0", { pan: eyes(g).pan, gain: 1.2 }); swing = Q.scrape * Math.sin((t - a - b - c) * 7) * Math.sin(Math.PI * Math.min(1, (t - a - b - c) / d)); if(t > a + b + c + d) turnOf = tapped = 0; } up = want; }
  else if(!stopped){ up = Math.max(0, up - dt / Q.down); turnOf = tapped = 0; }
  A.set(up, swing); const k = sm(.35, .95, up), r = g.head.rotation; r.x += (A.bow.x - r.x) * k; r.y += (A.bow.y - r.y) * k; r.z += (A.bow.z - r.z) * k; }
const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// Whoever was standing about in the trees is not there while they eat. They are five, and no more.
const back = () => { others.forEach(o => { o.visible = true; }); others = []; };

/* -------------------------------------------------------------------- him --- */
// His heart, his breath, and the breath on the glass. fear goes up at once and comes down slowly.
const play = (n, o = {}) => sound && sound.play(n.startsWith("moan") || n.startsWith("step") || n === "count" ? n : "sup_" + n, { ...o, gain: (o.gain === undefined ? 1 : o.gain) * (C.level[n.replace(/\d+$/, "")] || .3) });
const feet = (n, pan, firm) => { for(let i = 0; i < n; i++) play("step" + ((i * 3 + (Math.random() * 4 | 0)) % 8), { pan, delay: i * (firm ? .62 : 1.0), rate: firm ? .92 : .68, hz: firm ? 2400 : 1000 }); if(!firm && sound) sound.shuffle(C.level.drag, pan, n); };
function body(dt){
  fear += (base - fear) * Math.min(1, dt * (fear > base ? C.calms : 1.2)); S.jolt = Math.max(0, (S.jolt || 0) - dt * 2.1); if(fear < .02 && !co){ if(mist && fog){ fog = 0; mist.style.opacity = 0; } return; }
  if((beat -= dt) <= 0){ beat = 60 / (58 + 84 * fear); play("heart", { gain: Math.max(0, fear - .08), rate: .94 + fear * .16 }); }
  if((hold -= dt) <= 0 && (puff -= dt) <= 0){ play(inhale ? "in" : fear > .55 ? "shake" : "out", { gain: .35 + fear * .75, rate: .92 + fear * .3 }); if(!inhale) fog = Math.min(1, .35 + fear); puff = (inhale ? 1.15 : 2.7) * (1.15 - fear * .62); inhale = !inhale; }
  fog = Math.max(0, fog - dt * .55); if(!mist && typeof document !== "undefined"){ mist = document.createElement("div"); mist.id = "mist"; document.body.appendChild(mist); } if(mist) mist.style.opacity = (fog * C.fog * Math.min(1, fear * 1.6)).toFixed(3);
}
function fright(n, k = 1){ play("hit" + n, { gain: k }); fear = 1; S.jolt = k; S.focusOn = 1.2; hold = 1.5; inhale = false; puff = 0; setTimeout(() => play("gasp"), 130); }
// For the rest of the trail (traces.js): have his breath and his heart ready, and then a start. k is how bad.
const HIS = ["sup_gasp", "sup_heart", "sup_in", "sup_out", "sup_shake"];
export const brace = () => { if(sound && C) sound.need(HIS); };
export function startle(k){ if(!C) return; fear = Math.max(fear, k); S.jolt = Math.max(S.jolt || 0, k * .8); hold = 1.3; inhale = false; puff = 0; play("gasp", { gain: .5 + k * .6 }); }
// He shuts his eyes for a moment.
function shut(then, long = 0){ if(typeof document === "undefined"){ then(); return; } if(!cloth){ cloth = document.createElement("div"); cloth.id = "blink"; document.body.appendChild(cloth); } if(blind) clearTimeout(blind); cloth.classList.add("on"); blind = setTimeout(() => { then(); blind = setTimeout(() => { cloth.classList.remove("on"); blind = null; }, 90 + long * 1000); }, 170); }

/* ------------------------------------------------------------------ on the wood --- */
function knock(f){ if(f){ play("knock" + f.k, { pan: eyes(f.g).pan * .7 }); f.nod = 1; } else { play("knock4", { gain: 1.3 }); if(reach) reach(); S.jolt = Math.max(S.jolt, .22); } hop = 1; }
const till = (until, most) => ({ until, most });
function* ask(label, line){ asking = { label, go: false }; const a = asking; yield till(() => a.go, C.askWait); asking = null; say([line]); base = Math.min(.8, base + .06); }
// one of them, into their own place: when he is not looking at it, or when he blinks
function* comes(f, from){ feet(from, eyes(f.sits).pan); yield from * .9; const p = f.sits; yield till(() => eyes(p).aim < C.unseen, C.patience); if(eyes(p).aim >= C.unseen){ shut(() => show(f)); yield .35; } else show(f); play("creak", { pan: eyes(p).pan }); }

/* ---------------------------------------------------------------- four other people's places --- */
const WRONG = {
  // a pencil, going, close to his ear. It stops when he looks. Then she is bent over his shoulder
  *RAMAN(f, s){ base = .25; yield 1.6; const [x, z] = on(s.lx + s.out * 1.0, s.side * (C.seatAt + .20)), p = play("pencil", { pan: see(x, z).pan }); yield till(() => see(x, z).aim > .55, 5.3); if(sound) sound.fade(p, .05); base = .4; yield 1.3; yield till(() => see(x, z).aim < .35, 4); if(see(x, z).aim >= .35){ shut(() => { stand(f, x, z, .30); show(f, f.stands); }); yield .4; } else { stand(f, x, z, .30); show(f, f.stands); } play("moan0", { pan: see(x, z).pan }); yield till(() => see(x, z).aim > .62, 5); if(see(x, z).aim <= .62){ say(T.over); yield till(() => see(x, z).aim > .62, 60); } fright(1); },
  // somebody counting, on the other side of the table, nearer every second, and nobody there; and then there is
  *RUIZ(f, s){ base = .25; yield 1.4; const [x, z] = on(s.lx, -s.side * (C.seatAt - .06)); for(let i = 0; i < 7; i++){ play("count", { pan: see(x, z).pan * .8, gain: .25 + i * .13, rate: .9 }); base = .25 + i * .06; yield 1.05; } yield 1.5; shut(() => { stand(f, x, z); show(f, f.stands); }); yield .34; yield till(() => see(x, z).aim > .6, 60); fright(0); play("knock1", { gain: 1.2 }); hop = 1; },
  // steps, quite steady. She is a long way off, and then not so far, and never moving
  *VANTAA(f, s){ base = .2; yield 1.2; const far = C.comesFrom; for(let i = 0; i < far.length; i++){ const [x, z] = on(s.lx + s.out * far[i][0], s.side * far[i][1]), g = f.stands; feet(2, see(x, z).pan, true); yield 1.25; yield till(() => eyes(g).aim < .5 || !f.here && see(x, z).aim < .5, 2.6); const go = () => { stand(f, x, z); show(f, g); }; if(see(x, z).aim > .5){ shut(go); yield .4; } else go(); base = .2 + i * .14; if(i === far.length - 1){ yield till(() => eyes(g).aim > .6, 60); fright(1); } else yield 1.1; } },
  // feet stop behind him. There is nobody. And when he looks back at the table there is
  *LINDQVIST(f, s){ base = .25; yield 1.3; const [bx, bz] = on(s.lx, s.side * 2.0), [x, z] = on(s.lx, -s.side * C.seatAt), put = () => { f.sits.position.set(x, surface(x, z) + C.lift, z); f.sits.rotation.y = s.turn + Math.PI; show(f); }; feet(4, 0); yield 4.2; play("creak"); say(T.behind); base = .45; yield till(() => see(bx, bz).aim > .4, 6); if(see(bx, bz).aim > .4){ yield .5; put(); say(T.nobody); } else { play("whisper0", { gain: 1.5 }); yield 2.6; shut(put); yield .4; } yield till(() => see(x, z).aim > .7, 60); fright(0); } };
function* taken(s){ const f = folk.find(q => q.s === s); f.look = "him"; yield* WRONG[s.name](f, s); did("lock_c4"); wrong++; yield 1.5; say(T.wrong[s.name]); yield 3.6; if(wrong >= C.hintAfter) say(T.hint); }

/* ------------------------------------------------------------------ the one that was laid --- */
function* laid(){
  const L = T.laid, by = n => folk.find(f => f.name === n), [ra, ru, va, li] = ["RAMAN", "RUIZ", "VANTAA", "LINDQVIST"].map(by);
  base = .08; yield 1.6; say(L.sit); yield 3.4; if(sound) sound.drone("sup_bed", C.level.bed * .5, 6); say(L.hush); base = .22; yield 3.6;
  play("spoon0", { pan: eyes(ra.sits).pan }); yield 2.7; say(L.hello); yield 2.4;
  // Raman, on one side of him
  yield* comes(ra, 2); base = .34; yield till(() => eyes(ra.g).aim > .72, 6.5); fright(0, .55); ra.look = "him"; yield 1.3; say(L.first); yield 3.8;
  // Ruiz, on the other, while he is looking at her
  for(let i = 0; i < 3; i++){ play("count", { pan: eyes(ru.sits).pan, gain: .4 + i * .15, rate: .88 }); yield 1.0; } play("stool", { pan: eyes(ru.sits).pan, gain: 1.2 }); S.jolt = .3; yield till(() => eyes(ru.sits).aim < C.unseen, 2.4); if(eyes(ru.sits).aim >= C.unseen){ shut(() => show(ru)); yield .35; } else show(ru); play("creak", { pan: eyes(ru.sits).pan }); ru.look = "him"; base = .46; yield till(() => eyes(ru.g).aim > .72, 6); fear = Math.max(fear, .8); play("gasp", { gain: .7 }); yield 1.2; say(L.second); yield 3.4;
  // and the other two. She is standing over the table; and then she is sitting at it, as if she had always been
  { const [x, z] = on(0, -seats.find(s => s.laid).side * (C.seatAt - .04)); shut(() => { stand(va, x, z); show(va, va.stands); va.look = "him"; show(li); li.look = "him"; }); yield .33; yield till(() => see(x, z).aim > .5, 12); fright(1); yield 1.15; shut(() => { show(va); }); play("stool", { pan: eyes(va.sits).pan }); }
  if(sound) sound.drone("sup_bed", C.level.bed, 4); base = .55; yield 1.8; say(L.all); folk.forEach(f => { f.look = "plate"; }); yield 2.6; eating = true; yield 2.2; say(L.eat); yield 9;
  // he asks. All the noise stops at once
  yield till(() => up > .97, 7); yield* ask(T.asks.who, L.who); yield till(() => up > .985, 7); stopped = true; eating = false; yield 1.6; for(const f of [li, ra, ru]){ f.look = "him"; f.g.hold = 0; play("creak", { pan: eyes(f.g).pan, gain: .5, rate: 1.5 }); yield .55; } play("whisper0"); yield 3.6;
  yield* ask(T.asks.crew, L.crew); yield 1.3; stopped = false; play("creak", { pan: eyes(va.g).pan }); va.look = "him"; yield 2.3; knock(va); fear = Math.max(fear, .75); yield 2.0; say(L.yes); yield 3.4;
  // how long: and they tell him
  yield* ask(T.asks.long, L.long); yield 2.9; knock(ru); yield 1.1; knock(ra); yield .8; knock(li); yield .6; base = .85; if(sound) sound.drone("sup_bed", C.level.bed * 1.9, 5); { let gap = .46, k = 0; for(let q = 0; q < 6.4; q += gap){ knock(folk[k++ % 4]); if(gap < .13 && k % 3 === 0) knock(folk[(k * 7 + 2) % 4]); gap = Math.max(.075, gap * .93); S.jolt = Math.max(S.jolt, .12 + q * .05); yield gap; if(q < 3.4 && q + gap >= 3.4) say(L.stop); } }
  if(sound) sound.drone("sup_bed", .0001, .06); { const cup = loose.find(l => l.o.userData.cup === "OKONKWO"); if(cup) drop = { o: cup.o, t: 0, y: cup.y, z: cup.o.position.z, s: seats.find(s => s.laid).side }; loose = loose.filter(l => l !== cup); } play("cup"); hold = 2.6; base = .5; yield 4.2;
  // they count themselves
  if(sound) sound.drone("sup_bed", C.level.bed * .6, 5); folk.forEach(f => { f.look = "plate"; });
  for(let round = 0; ; round++){
    for(const f of [va, li, ru, ra]){ f.look = "plate"; yield round ? .75 : 1.25; knock(f); } yield 1.1; folk.forEach(f => { f.look = "him"; f.g.hold = 0; }); if(!round){ play("moan3", { gain: .7 }); yield 1.6; say(L.wait); }
    asking = { label: T.asks.knock, go: false }; const a = asking; yield till(() => a.go, round ? 6 : C.knockWait); asking = null; if(a.go){ did("knock"); break; }
    // it is still four. They do it again, and they are nearer
    if(round < 2){ shut(() => folk.forEach(f => { f.lean = C.nearer * (round + 1); })); yield .3; if(round) fright(0, .7); else play("whisper1", { gain: 1.4 }); base = .6 + round * .15; yield 1.4; } else { say(L.hand); yield 1.7; break; } }
  knock(null); yield 1.5; say(L.five); yield 1.4; { const p = mark(); play("score", { pan: see(p.x, p.z).pan }); } yield 1.6; folk.forEach(f => { f.look = "plate"; f.lean = 0; }); base = .3; yield 1.4; eating = true; yield 5.5; eating = false;
  // and they have gone
  stage = "after"; over = true; did("supper"); shut(() => { clear(); finish(); }, C.dark); if(sound) sound.drone("sup_bed", .0001, 3); for(const [w, p] of [[700, -.8], [1500, .7], [2300, -.3]]) setTimeout(() => sound && sound.shuffle(C.level.drag * .7, p, 3), w); base = .12; yield 1.6; say(L.gone); yield 5; her = person("OKONKWO", "stand"); her.back = true; }
const clear = () => { loose.forEach(l => { l.o.visible = true; }); folk.forEach(f => { scene.remove(f.sits); scene.remove(f.stands); }); folk = []; back(); };

/* ------------------------------------------------------------------ whose place it was --- */
function* behind(s){
  if(!her){ her = person("OKONKWO", "stand"); her.back = true; } const [x, z] = on(s.lx, s.side * (C.stepsBack + C.standsOff)), y = surface(x, z); yield .5; feet(2, 0); base = .45; yield 1.9;
  her.position.set(x, y, z); her.rotation.y = s.turn + Math.PI; her.visible = true; play("whisper1"); const away = () => Math.hypot(x - S.px, z - S.pz) > 20; yield till(() => see(x, z).aim > .55 && her.worn || away(), 240);
  if(away() || !her.worn){ scene.remove(her); her = null; met = "missed"; base = 0; S.quiet = 0; return; }
  fright(2); yield 1.9; say(T.hers); yield 3.4; crumble(her); her = null; if(sound) sound.ash(); base = .15; file(T.herLog, T.herKind, T.herBody, x, z); yield 5; met = "met"; base = 0; }
// once it is over he writes it down (notes.js)
export const due = () => over && !!met && met !== "old" && !S.seat;

/* ------------------------------------------------------------------- sitting --- */
function sit(s){ if(at || over) return; at = s; S.seat = { x: s.x, z: s.z, bx: s.bx, bz: s.bz, up: false, rise, yaw: s.turn - Math.PI / 2 }; bring(true); if(sound){ sound.holdScore(150); play("stool", { gain: .7 }); setTimeout(() => play("creak", { gain: .8 }), 500); }
  others = []; if(s.laid) scene.traverse(o => { if(o.worn && o.visible && !folk.some(f => o === f.sits || o === f.stands)) others.push(o); });
  stage = s.laid ? "laid" : "taken"; run(s.laid ? laid() : taken(s)); }
const run = g => { co = g; pause = waited = 0; };
// He gets up. Whatever was at the table with him is not there by the time he is standing.
export function rise(){
  if(!at || S.seat && S.seat.up) return; const s = at; at = null; S.seat.up = true; asking = null; eating = false; play("stool", { gain: .6 });
  if(stage === "after"){ stage = "her"; run(behind(s)); return; }
  back(); if(folk.some(f => f.here)){ shut(() => folk.forEach(hide)); feet(3, 0); } else folk.forEach(hide); if(sound) sound.drone("sup_bed", .0001, 1.5); co = null; stage = ""; base = 0; }

export function updateSupper(dt){
  if(!C || !table) return;
  if(!over && Math.hypot(table.position.x - S.px, table.position.z - S.pz) < C.ready){ if(!made && sound) sound.need(C.sounds); if((made += dt) > .35){ made = .001; bring(false); } }
  if(co){ waited += dt; if(typeof pause === "number" ? waited >= pause : pause.until() || waited >= pause.most){ waited = 0; const r = co.next(); if(r.done) co = null; else pause = r.value; } }
  const hush = stage === "laid" || stage === "after" || stage === "her" && co ? 1 : 0; if(hush || S.quietly){ S.quiet = Math.max(0, Math.min(1, (S.quiet || 0) + (hush ? dt * .5 : -dt * .2))); S.quietly = S.quiet > 0; if(!hush && !S.quiet) S.quietly = false; }
  if(stage === "her" && !co) stage = "";
  if(stage === "laid") for(const o of others) if(o.visible && (eyes(o).aim < C.unseen || blind)) o.visible = false;
  body(dt); if(eating && Math.random() < dt * C.bites){ const three = folk.filter(q => !q.sits.arm), f = three[Math.random() * three.length | 0]; if(f) play("spoon" + (Math.random() * 2 | 0), { pan: eyes(f.g).pan, rate: .9 + Math.random() * .2 }); if(f) f.nod = .5; }
  for(const f of folk) if(f.here){ const g = f.g, sits = g === f.sits, him = f.look === "him"; stir(g, dt, (him ? S.px : g.position.x + Math.sin(g.rotation.y)) - g.position.x, (him ? S.pz : g.position.z + Math.cos(g.rotation.y)) - g.position.z); f.nod *= Math.exp(-dt * 9); g.rotation.x = f.nod * .06 + (sits ? (f.lean || 0) : f.bow || 0); if(him) g.head.rotation.x -= .10; else if(sits) g.head.rotation.x += .16; if(g.arm) spooning(f, dt); }
  if(her && her.visible) stir(her, dt, S.px - her.position.x, S.pz - her.position.z);
  if(hop > .01 || hop){ hop *= Math.exp(-dt * 7); if(hop < .01) hop = 0; for(const l of loose) l.o.position.y = l.y + hop * C.hop * Math.abs(Math.sin(waited * 41 + l.i * 2.3)) * (.5 + h(l.i)); }
  if(drop){ drop.t += dt; const k = Math.min(1, drop.t / .42); drop.o.position.y = drop.y * (1 - k * k) + .04 * k; drop.o.position.z = drop.z + drop.s * .42 * k; drop.o.rotation.z = k * 1.55; if(k === 1) drop = null; }
}
export const memo = () => ({ over, wrong, met });
export function recall(o){ if(!o) return; over = !!o.over; wrong = o.wrong || 0; met = o.met || (over ? "missed" : ""); if(o.over && o.met === undefined) met = "old"; }
export const settle = () => { if(!over){ over = true; met = "old"; } };       // a save from when this was a box, already open
export const probe = () => ({ stage, met, fear: +fear.toFixed(2), asking: asking && asking.label, folk: folk.map(f => [f.name, !!f.here, f.g === f.sits ? "sits" : "stands", f.look]), her: her && her.visible, waited: +waited.toFixed(1), folkRaw: folk });
export const make = person;
