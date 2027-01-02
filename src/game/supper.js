// game/supper.js — camp four. There is a place laid, and he sits down at it.
//
// "We count ourselves at supper. Twice this month it has come to five." (Vantaa's log, camp four.)
// This is that. Six names are cut in the table; four of those people still come to eat, and a place is
// still laid for Okonkwo, who is dead and some nights comes too.
//
// He walks in and the flap falls shut behind him, and from then on he is not getting out: if he tries, somebody
// is standing at it. He sits. Somebody walks round the outside, and he sees the shadow on the canvas; then four
// of them. They stop, and the flap opens, and one walks in, round the table, and sits down next to him, and does
// what he does. THE OTHER THREE NEVER COME IN. The next time the light goes they are all in front of him, close
// to the cloth. Then they count, one knock each, and wait for his. When he gets up, the one whose place it was
// is standing behind him. He says very little and nobody ever answers.
//
// IT HOLDS HIM. Once he is sitting he stays there until it is over. The only things ever offered are the thing to
// do now: wind the lamp, knock, get up. If nothing is offered there is nothing to do but watch.
//
// Each scene is a generator that yields how long to wait, or what to wait for (till). Nothing here turns
// his head. Words: story.camps_.c4. Numbers and levels: config.supper.
import { wear, stir, step } from "./worn.js?v=63";
import { did } from "./mirror.js?v=63";
import { write } from "../world/hand.js?v=63";
import * as tent from "./tent.js?v=63";
let S, C, T, THREE, scene, surface, sound, say, figure, finish, reach, crumble, file, table = null, seats = [], folk = [], her = null, at = null, stage = "", wrong = 0, over = false, met = "", others = [], made = 0, loose = [];
let co = null, pause = 0, waited = 0, asking = null, may = false, entered = 0, base = 0, fear = 0, beat = 0, puff = 0, inhale = true, fog = 0, hold = 0, hop = 0, cloth = null, mist = null, blind = null;
export function initSupper(config, story, deps){ ({ S, THREE, scene, surface, sound, say, figure, finish, reach, crumble, file } = deps); C = config.supper; T = story.camps_.c4; table = her = at = co = asking = null; seats = []; folk = []; others = []; loose = []; stage = met = ""; wrong = base = fear = 0; over = may = fitted = false; looks = 0; entered = 0; S.seat = null; S.sit = S.jolt = 0; }
const nice = n => n[0] + n.slice(1).toLowerCase(), h = n => { const v = Math.sin(n * 91.7 + 3.1) * 43758.5453; return v - Math.floor(v); };

/* ---------------------------------------------------------------- the table --- */
// Its group; for each name [name, does he still come, is it laid, x, which side]; and what is standing loose on it.
export function lay(group, places, things){
  table = group; group.updateMatrixWorld(true); loose = things.map((o, i) => ({ o, y: o.position.y, i }));
  seats = places.map(([name, comes, laid, x, side], i) => { const s = { i, name, comes, laid, lx: x, side, out: Math.sign(x) || 1 }; [s.x, s.z] = on(x, side * C.seatAt); [s.bx, s.bz] = on(x, side * C.stepsBack); const [mx, mz] = on(x, 0); s.turn = Math.atan2(mx - s.x, mz - s.z); return s; });
}
const on = (x, z) => { const v = new THREE.Vector3(x, 0, z).applyMatrix4(table.matrixWorld); return [v.x, v.z]; };
export const places = () => seats.filter(s => s.comes || s.laid).map(s => ({ x: s.x, z: s.z, r: C.reach, id: "c4", when: () => fitted, label: T.promptSit.replace("{name}", () => nice(s.name)), act: () => sit(s) }));
// the lamp. Nobody sits down until it has been wound, and somebody has taken the key (sleeper.js)
let fitted = false, looks = 0;
export const lampPlace = () => ({ x: table.position.x, z: table.position.z, r: 1.95, get label(){ return S.key ? T.promptFit : T.promptLamp; }, when: () => !fitted && !over, act: () => { if(!S.key){ say(looks++ ? T.lampAgain : T.lamp); return; } fitted = true; tent.fit(true); lamp.held = false; tent.wind(); if(reach) reach(); setTimeout(() => { tent.wind(); lamp.held = false; }, 700); setTimeout(() => { lamp.held = true; }, 1800); say(T.fit); } });
export const quietly = () => !may || dim();
const { lamp, shades } = tent, dim = () => !!at && lamp.shown < C.tent.windBelow && lamp.winding <= 0;
// What he can say, or do, just now
export const asks = () => asking && !asking.go ? { act: () => { asking.go = true; }, x: S.px, z: S.pz, label: asking.label } : dim() && !dead ? { act: () => { tent.wind(); if(reach) reach(); }, x: S.px, z: S.pz, label: T.asks.wind } : null;
let told = false, dead = false;       // the lamp will not take: he cannot wind it just now

/* ------------------------------------------------------------------- them --- */
// Two bodies each, sitting and standing, made one at a time as he walks up so that nothing catches.
function bring(all){ if(!figure || over) return; const four = seats.filter(s => s.comes);
  do { const f = folk.find(q => !q.stands), s = f ? f.s : four[folk.length]; if(!s) return; const g = f || s.name === C.guest ? person(s.name, f ? "stand" : "sit") : nobody();
    if(f){ f.stands = g; g.ready.then(() => f.cut = 1); } else { const q = { s, k: folk.length, name: s.name, sits: g, stands: null, g, look: "plate", nod: 0 }; folk.push(q); g.wide = 1.35; home(q); } } while(all); }
const nobody = () => { const g = new THREE.Group(); g.visible = false; g.position.y = -50; return g; };
function person(name, pose){ const P = C.people[name], g = figure({ pose, ruin: true }); g.visible = false; g.cloth.color.multiply(new THREE.Color(P.tint)); tape(g, name, pose === "sit"); scene.add(g); wear(g, P.look, THREE, paint(name, pose === "sit"), pose === "stand"); g.scale.x = g.scale.z = P.wide || 1; return g; }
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
const eyes = g => see(g.position.x, g.position.z), hide = f => { f.sits.visible = f.stands.visible = false; f.g = f.sits; f.here = f.moved = false; f.look = "plate"; f.nod = 0; home(f); };
const show = (f, g = f.sits) => { f.sits.visible = f.stands.visible = false; f.g = g; g.visible = true; f.here = true; f.moved = true; };
// bow: bent down to him, so that it is the face he meets. The feet go into the leaves a little, where he cannot see them
const stand = (f, x, z, bow = 0) => { f.bow = bow; f.stands.position.set(x, surface(x, z) - bow, z); f.stands.rotation.y = Math.atan2(S.px - x, S.pz - z); };
// Whoever was standing about in the trees is not there while they eat. They are five, and no more.
const back = () => { others.forEach(o => { o.visible = true; }); others = []; };

/* -------------------------------------------------------------------- him --- */
// His heart, his breath, and the breath on the glass. fear goes up at once and comes down slowly.
const play = (n, o = {}) => sound && sound.play(n.startsWith("moan") || n.startsWith("step") ? n : "sup_" + n, { ...o, gain: (o.gain === undefined ? 1 : o.gain) * (C.level[n.replace(/\d+$/, "")] || .3) });
const feet = (n, pan, firm) => { for(let i = 0; i < n; i++) play("step" + ((i * 3 + (Math.random() * 4 | 0)) % 8), { pan, delay: i * (firm ? .62 : 1.0), rate: firm ? .92 : .68, hz: firm ? 2400 : 1000 }); if(!firm && sound) sound.shuffle(C.level.drag, pan, n); };
function body(dt){
  fear += (base - fear) * Math.min(1, dt * (fear > base ? C.calms : 1.2)); S.jolt = Math.max(0, (S.jolt || 0) - dt * 2.1); if(fear < .02 && !co){ if(mist && fog){ fog = 0; mist.style.opacity = 0; } return; }
  if((beat -= dt) <= 0){ beat = 60 / (58 + 84 * fear); play("heart", { gain: Math.max(0, fear - .08), rate: .94 + fear * .16 }); }
  if((hold -= dt) <= 0 && (puff -= dt) <= 0){ play(inhale ? "in" : fear > .55 ? "shake" : "out", { gain: .35 + fear * .75, rate: .92 + fear * .3 }); if(!inhale) fog = Math.min(1, .35 + fear); if(copying) for(const f of folk) if(f.here) echo.push({ t: C.copy.breath + f.k * .11, n: inhale ? "in" : "out", g: 1, f }); puff = (inhale ? 1.15 : 2.7) * (1.15 - fear * .62); inhale = !inhale; }
  for(const e of echo) if((e.t -= dt) <= 0){ e.done = 1; if(copying) for(const f of e.f ? [e.f] : folk) if(f.here) play(e.n, { pan: eyes(f.g).pan, gain: C.copy.gain * e.g, rate: .78 + f.k * .05, hz: 1500 }); } echo = echo.filter(e => !e.done);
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

/* ------------------------------------------------------------------- outside --- */
// Shadow n is folk n, and 4 is Okonkwo. They go round; what he hears is their feet, through cloth.
const spotOf = s => { const [x, z] = tent.spot(s); return on(x, z); };
const gone = () => shades.forEach(q => { q.want = 0; q.go = 0; q.near = 0; q.front = 0; q.lean = 0; });
function shade(n, s, go, size = 1){ const q = shades[n]; Object.assign(q, { s, cell: n, go, want: C.tent.shade, front: 0, near: 0, size, lean: 0, foot: 0 }); return q; }
const wrap = v => { const P = tent.round(); return ((v + P * 1.5) % P) - P / 2; };
const to = (q, s) => { const d = wrap(s - q.s); q.go = Math.sign(d) * Math.abs(q.go || C.tent.walk); return () => Math.abs(wrap(s - q.s)) < .12; };
const stop = q => { q.go = 0; q.front = 1; };
function tread(dt){ for(const q of shades) if(q.want && Math.abs(q.go) > .05 && (q.foot = (q.foot || 0) - dt) <= 0){ q.foot = .95; const [x, z] = spotOf(q.s), a = see(x, z); play("step" + (Math.random() * 8 | 0), { pan: a.pan, gain: .55, rate: .70, hz: 800 }); if(Math.random() < .5) sound && sound.shuffle(C.level.drag * .4, a.pan, 1); } }
// where on the canvas each of them stops: behind their own place
const behindOf = f => { const s = f.s, W = C.tent.wide, D = C.tent.deep; return s.side < 0 ? (s.lx < 0 ? -s.lx + .55 : tent.round() - s.lx - .55) : W / 2 + D + W / 2 + s.lx; };
// the light goes; whoever it is, is not outside any more. Then it is up to him to wind it, unless somebody else does
function* dies(sec = 0){ dead = true; lamp.held = false; if(lamp.charge > .22) lamp.charge = .22; yield till(() => lamp.shown < .03, 9); base = Math.min(.8, base + .08); if(sec) yield sec; }
function* relit(){ dead = false; const won = () => lamp.shown > .5; yield till(won, C.tent.waits); if(!won()){ tent.wind(true); yield .8; tent.wind(true); if(!told){ told = true; say(T.laid.wound); } yield 1.2; } if(lamp.charge < .8) lamp.charge = .8; lamp.held = true; }
// frightened, without anything being thrown at the player: only what his own body does
function start(k = .9){ fear = Math.max(fear, k); S.jolt = Math.max(S.jolt, k * .5); S.focusOn = 1.2; hold = 1.6; inhale = false; puff = 0; play("gasp", { gain: .4 + k * .5 }); echo.push({ t: C.copy.breath, n: "gasp", g: .5 }); }

/* ------------------------------------------------------------------- they copy him --- */
// Where he looks they look, a moment late and not all quite together. It is what they have left of company.
let copying = false, leaning = false, trail = [], echo = [];
function copy(dt){ if(!at) return; const o = wrapA(S.camYaw - S.seat.yaw); trail.push([now, o, S.camPitch]); while(trail.length > 2 && trail[0][0] < now - 2.5) trail.shift(); }
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a)), was = late => { for(let i = trail.length - 1; i > 0; i--) if(trail[i][0] <= now - late) return trail[i]; return trail[0] || [0, 0, 0]; };
let now = 0;
function mimic(f, dt){ const g = f.sits, [, o, p] = was(C.copy.late + f.k * C.copy.apart), y = Math.max(-1.25, Math.min(1.25, o)) * (f.s.side < 0 ? 1 : -1), r = g.head.rotation, k = 1 - Math.exp(-dt * 9); f.cy = (f.cy || 0) + (y - (f.cy || 0)) * k; f.cp = (f.cp || 0) + (Math.max(-.5, Math.min(.6, p)) - (f.cp || 0)) * k; r.set(g.rest.x + f.cp, g.rest.y + f.cy, g.rest.z); }

/* ---------------------------------------------------------------- four other people's places --- */
// The flap falls. That person's shadow comes round to their own place and stops. The lamp goes, and the shadow with it.
function* taken(s){ const f = folk.find(q => q.s === s); f.look = "him"; base = .2; yield .5; tent.shut(true); if(sound) sound.drone("sup_bed", C.level.bed * .5, 5); yield .8;
  const q = shade(f.k, 0, s.lx < 0 ? C.tent.walk : -C.tent.walk), end = behindOf(f); if(s.side < 0) q.s = tent.round() / 2; yield till(to(q, end), 16); stop(q); base = .4; yield 1.0; q.near = 1; yield 1.0;
  yield* dies(.3); dead = true; q.want = 0; yield .6; play("flapin", { pan: s.out * .6 }); feet(3, s.out * .6, true); yield 1.9; { const [x, z] = on(s.lx + s.out * .92, s.side * (C.seatAt + .18)); stand(f, x, z, .30); show(f, f.stands); play("moan" + f.k, { pan: see(x, z).pan, gain: .8 }); yield 1.3; yield* relit(); yield till(() => see(x, z).aim > .6, 60); start(1); }
  did("lock_c4"); wrong++; yield 1.7; say(T.wrong[s.name]); yield 3.6; if(wrong >= C.hintAfter){ say(T.hint); yield 4.5; } may = true; rise(); }

/* ------------------------------------------------------------------ the one that was laid --- */
function* laid(){
  const L = T.laid, by = n => folk.find(f => f.name === n), one = by(C.guest), rest = ["LINDQVIST", "RUIZ", "VANTAA"].map(by), all = [one, ...rest], [li, ru, va] = rest, W = C.tent.walk, P = tent.round();
  base = .06; copying = false; yield 1.0; say(L.sit); yield 1.8; tent.shut(true); base = .16; if(sound) sound.drone("sup_bed", C.level.bed * .5, 6); yield .9; say(L.hush); yield 2.0;
  // four of them, walking, one behind another across the cloth in front of him. Three stop where their places are, and the other goes on round to the door
  const a = shade(one.k, P * .5 + 1.5, -W); base = .3; yield 1.1; const from = [P * .5 + 2.4, P * .5 - 3.4, P * .5 + 3.2], t3 = rest.map((f, i) => { const q = shade(f.k, from[i], i === 1 ? W * .9 : -W * .95); return to(q, behindOf(f)); }), left = new Set([0, 1, 2]); base = .45;
  yield till(() => { for(const i of [...left]) if(t3[i]()){ stop(shades[rest[i].k]); left.delete(i); } return !left.size && a.s < .3; }, 12); for(const i of left) stop(shades[rest[i].k]); stop(a); say(L.out); yield 1.5;
  // and it opens, and he comes in, and all the way round the table, and sits down
  tent.shut(false); base = .6; yield .5; a.want = 0; yield* comes(one); start(.8); copying = true; base = .5; yield C.beside;
  // The light goes. When he has wound it the three outside have come round to where he is looking, and what is beside him has moved up
  yield* dies(.4); play("canvas", { pan: 0 }); one.lean = C.nearer; one.look = "him"; copying = false; rest.forEach((f, i) => { const q = shade(f.k, P * .5 + (i - 1) * C.apart, 0, 1.06); q.front = 1; q.near = 1; }); yield .8; yield* relit(); start(.7); base = .55; yield 1.2; leaning = true; yield C.outside;
  // they count themselves: the one at the table, and then the three through the cloth
  leaning = false; lamp.held = true; one.look = "plate"; if(sound) sound.drone("sup_bed", .0001, 2.5); base = .6; yield 1.0;
  for(let round = 0; ; round++){
    knock(one); yield 1.3; for(const f of rest){ const [x, z] = spotOf(shades[f.k].s); play("knock" + f.k, { pan: see(x, z).pan * .8, gain: .85, hz: 1300, rate: .9 }); shades[f.k].lean = .10; yield .3; shades[f.k].lean = 0; yield .9; }
    one.look = "him"; one.g.hold = 0; hold = 3.0; base = .7; yield .6; if(!round) say(L.wait);
    asking = { label: T.asks.knock, go: false }; const k = asking; yield till(() => k.go, round ? 6 : C.knockWait); asking = null; if(k.go){ did("knock"); break; }
    // it is still four. They do it again, and they are nearer
    if(round < 1){ one.look = "plate"; shut(() => { one.lean = C.nearer * 2; rest.forEach(f => { shades[f.k].size = 1.22; }); }); play("whisper1", { gain: 1.2 }); base = .75; yield 1.6; } else { say(L.hand); yield 1.5; break; } }
  knock(null); yield 1.8;
  // the light goes out by itself, and there is nobody at the table or on the canvas, and then there is one, in the doorway, behind him
  dead = true; lamp.held = false; lamp.charge = .10; yield till(() => lamp.shown < .03, 6); gone(); yield 1.0; stage = "after"; over = true; did("supper"); clear(); base = .3; yield 1.6; { const q = shade(4, 0, 0); q.front = 1; q.near = 1; } feet(1, 0); yield 1.4; yield* relit(); base = .22; finish(); her = her || okonkwo(); yield .6; may = true; }
// In at the door, past the back of him, round the end of the table, along the far side of it with his face to him, round the
// other end and into the seat. Every step of it can be seen and heard.
function* comes(f){ const s = f.s, g = Math.sign(s.lx) || 1, D = C.tent.deep / 2, E = C.tent.wide / 2 - .40, F = D - .58; f.walk = { i: 1, pts: [[0, -D - .45], [0, -D + .42], [-g * E, -C.stepsBack], [-g * E, F], [g * E, F], [g * E, -C.stepsBack], [s.lx, s.side * C.stepsBack]].map(q => on(...q)), phase: 0, foot: 0 }; const [x, z] = f.walk.pts[0]; f.bow = 0; f.stands.position.set(x, surface(x, z), z); show(f, f.stands); f.look = "ahead";
  yield 1.3; tent.shut(true); yield till(() => !f.walk, 20); play("stool", { pan: eyes(f.stands).pan }); tent.gutter(); yield .12; show(f); f.look = "plate"; play("creak", { pan: eyes(f.sits).pan, gain: 1.3 }); yield .7; }
function walking(f, dt){ const w = f.walk, g = f.stands, p = g.position, [x, z] = w.pts[w.i], dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), v = C.comesAt * dt; if(d < .22 + v){ if(++w.i >= w.pts.length){ f.walk = null; step(g, 0, 0); } return; } const turn = wrapA(Math.atan2(dx, dz) - g.rotation.y); g.rotation.y += Math.max(-1, Math.min(1, turn)) * Math.min(1, dt * 5); const yaw = g.rotation.y, go = v * Math.max(.35, Math.cos(turn)); p.x += (Math.sin(yaw) * .5 + dx / d * .5) * go; p.z += (Math.cos(yaw) * .5 + dz / d * .5) * go; w.phase += go / 1.85 * 4; step(g, w.phase, .62); p.y = surface(p.x, p.z) + .018 * Math.abs(Math.sin(w.phase * Math.PI / 2)); if(w.phase - w.foot > 2){ w.foot = w.phase; const a = eyes(g); play("step" + (Math.random() * 8 | 0), { pan: a.pan, gain: Math.min(1, 1.6 / Math.max(1, a.d)), rate: .74, hz: 1500 }); } }
const okonkwo = () => { const g = person("OKONKWO", "stand"); g.back = true; g.ready.then(() => { g.cut = 1; }); return g; };
const clear = () => { loose.forEach(l => { l.o.visible = true; }); folk.forEach(f => { scene.remove(f.sits); scene.remove(f.stands); }); folk = []; back(); };

/* ------------------------------------------------------------------ whose place it was --- */
function* behind(s){
  if(!her){ her = okonkwo(); } const [x, z] = on(s.lx, s.side * (C.stepsBack + C.standsOff)), y = surface(x, z); base = .45; yield .9; shades[4].want = 0; tent.shut(false); yield .5; feet(1, 0); yield 1.0;
  her.position.set(x, y, z); her.rotation.y = s.turn + Math.PI; her.visible = true; play("whisper1"); const away = () => Math.hypot(x - S.px, z - S.pz) > 20; yield till(() => see(x, z).aim > .55 && her.worn || away(), 240);
  if(away() || !her.worn){ scene.remove(her); her = null; met = "missed"; base = 0; S.quiet = 0; gone(); return; }
  fright(2); yield 1.9; say(T.hers); yield 3.4; crumble(her); her = null; if(sound) sound.ash(); base = .15; file(T.herLog, T.herKind, T.herBody, x, z); yield 5; met = "met"; base = 0; }
// once it is over he writes it down (notes.js)
export const eaten = () => over;
export const due = () => over && !!met && met !== "old" && !S.seat;

/* ------------------------------------------------------------------- sitting --- */
function sit(s){ if(at || over) return; at = s; may = leaning = false; S.seat = { x: s.x, z: s.z, bx: s.bx, bz: s.bz, up: false, rise: () => { if(may && !dim()) rise(); }, yaw: s.turn - Math.PI / 2 }; bring(true); if(!her) her = okonkwo(); if(sound){ sound.holdScore(200); play("stool", { gain: .7 }); setTimeout(() => play("creak", { gain: .8 }), 500); }
  others = []; scene.traverse(o => { if(o.worn && o.visible && !folk.some(f => o === f.sits || o === f.stands)) others.push(o); }); dead = copying = false; trail = []; echo = []; guard = 0; gone(); lamp.held = true; if(lamp.charge < .7) lamp.charge = .7;
  stage = s.laid ? "laid" : "taken"; run(s.laid ? laid() : taken(s)); }
const run = g => { co = g; pause = waited = 0; };
// He gets up. Whatever was at the table with him is not there by the time he is standing.
export function rise(){
  if(!at || !may || S.seat && S.seat.up) return; const s = at; at = null; S.seat.up = true; asking = null; may = leaning = false; play("stool", { gain: .6 });
  if(stage === "after"){ stage = "her"; run(behind(s)); return; }
  back(); if(folk.some(f => f.here)){ shut(() => folk.forEach(hide)); feet(3, 0); } else folk.forEach(hide); if(sound) sound.drone("sup_bed", .0001, 1.5); co = null; stage = ""; base = 0; copying = dead = false; gone(); lamp.held = false; if(lamp.charge < .6) tent.wind(true); lamp.held = true; if(lamp.charge < .8) lamp.charge = .8; }

// He is well inside, and it falls shut. After that there is no going back out until they have eaten: walk up to it
// and one of them is there, on the other side of the cloth, the height of him.
let guard = 0;
function threshold(dt){
  if(over || at){ guard = 0; return; } const ins = tent.inside(), d = tent.fromDoor(); if(!ins){ entered = 0; if(tent.probe().closed && !co) tent.shut(false); return; }
  if(!fitted) return;
  if(!entered){ if(d > C.tent.fallsAt){ entered = 1; tent.shut(true); S.jolt = Math.max(S.jolt || 0, .3); base = .15; say(T.shuts); } return; }
  const q = shades[1], way = spotOf(0), by = d < C.tent.guards && see(way[0], way[1]).aim > .3; if(by && !guard){ guard = 1; shade(1, 0, 0, 1.04); q.front = 1; q.near = 1; play("canvas", { pan: 0 }); start(.6); if(entered === 1){ entered = 2; say(T.door); } else say(T.doorAgain); }
  if(guard && !by && d > C.tent.guards + .7){ guard = 0; q.want = 0; } }

export function updateSupper(dt){
  if(!C || !table) return;
  if(!over && Math.hypot(table.position.x - S.px, table.position.z - S.pz) < C.ready){ if(!made && sound) sound.need(C.sounds); if((made += dt) > .35){ made = .001; bring(false); } }
  threshold(dt);
  if(leaning){ const o = Math.max(-1, Math.min(1, was(C.copy.late * 2)[1])); shades.forEach((q, i) => { if(q.want && i < 4) q.lean += (o * .16 - q.lean) * Math.min(1, dt * 5); }); }
  if(co){ waited += dt; if(typeof pause === "number" ? waited >= pause : pause.until() || waited >= pause.most){ waited = 0; const r = co.next(); if(r.done) co = null; else pause = r.value; } }
  const hush = stage === "laid" && tent.probe().closed || stage === "after" || stage === "her" && co ? 1 : 0; if(hush || S.quietly){ S.quiet = Math.max(0, Math.min(1, (S.quiet || 0) + (hush ? dt * .5 : -dt * .2))); S.quietly = S.quiet > 0; if(!hush && !S.quiet) S.quietly = false; }
  if(stage === "her" && !co) stage = "";
  now += dt; tent.updateTent(dt); tread(dt); copy(dt); { const all = [...folk, ...(her ? [{ k: 4, stands: her, sits: null }] : [])]; const f = all.find(q => q.stands && q.stands.worn && !q.stands.cutout); if(f && Math.hypot(table.position.x - S.px, table.position.z - S.pz) < C.ready){ f.stands.cutout = true; tent.shape(f.k, f.stands); } }
  if(stage === "laid") for(const o of others) if(o.visible && (eyes(o).aim < C.unseen || blind)) o.visible = false;
  body(dt);
  for(const f of folk) if(f.walk) walking(f, dt);
  for(const f of folk) if(f.here){ const g = f.g, sits = g === f.sits, him = f.look === "him"; stir(g, dt, (him ? S.px : g.position.x + Math.sin(g.rotation.y)) - g.position.x, (him ? S.pz : g.position.z + Math.cos(g.rotation.y)) - g.position.z); f.nod *= Math.exp(-dt * 9); g.rotation.x = f.nod * .06 + (sits ? (f.lean || 0) : f.bow || 0); if(him) g.head.rotation.x -= .10; else if(sits) g.head.rotation.x += .16; if(copying && sits) mimic(f, dt); }
  if(her && her.visible) stir(her, dt, S.px - her.position.x, S.pz - her.position.z);
  if(hop > .01 || hop){ hop *= Math.exp(-dt * 7); if(hop < .01) hop = 0; for(const l of loose) l.o.position.y = l.y + hop * C.hop * Math.abs(Math.sin(waited * 41 + l.i * 2.3)) * (.5 + h(l.i)); }
}
export const memo = () => ({ over, wrong, met, fitted });
export function recall(o){ if(!o) return; over = !!o.over; fitted = !!o.fitted || over; tent.fit(fitted); wrong = o.wrong || 0; met = o.met || (over ? "missed" : ""); if(o.over && o.met === undefined) met = "old"; }
export const settle = () => { fitted = true; tent.fit(true); if(!over){ over = true; met = "old"; } };       // a save from when this was a box, already open
export const probe = () => ({ stage, met, fear: +fear.toFixed(2), asking: asking && asking.label, lamp: +lamp.shown.toFixed(2), copying, folk: folk.map(f => [f.name, !!f.here, f.g === f.sits ? "sits" : "stands", f.look]), her: her && her.visible, waited: +waited.toFixed(1), folkRaw: folk });
export const make = person;
