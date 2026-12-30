// game/supper.js — camp four. There is a place laid, and he sits down at it.
//
// Six names are cut in the table. Four of those people still come to eat, and one place has been laid
// for somebody who does not. If he sits in a place that is somebody's, whoever it is comes and stands
// behind him. If he sits in the one that is laid, they come and take their own, one at a time and only
// where he is not looking; they sit with him; and then they are gone. It is the only time that looking
// at them does not finish them, and the only time that they are five.
//
// Nothing here moves his head for him, and nobody says what happened. He can always get up: any step
// does it. What he hears is the feet. Words: story.camps_.c4. Numbers: config.supper.
import { wear, stir } from "./worn.js?v=47";
import { did } from "./mirror.js?v=47";
let S, C, T, THREE, scene, surface, sound, say, figure, finish, table = null, seats = [], folk = [], at = null, stage = "", t = 0, held = 0, wrong = 0, blind = null, cloth = null, over = false, others = [], made = 0;
export function initSupper(config, story, deps){ ({ S, THREE, scene, surface, sound, say, figure, finish } = deps); C = config.supper; T = story.camps_.c4; table = null; seats = []; folk = []; at = null; stage = ""; t = held = wrong = 0; over = false; S.seat = null; S.sit = 0; }
const nice = n => n[0] + n.slice(1).toLowerCase();
// The table, once it stands: its group, and for each name [name, does he still come, is it laid, x, which side].
export function lay(group, places){
  table = group; group.updateMatrixWorld(true); const v = new THREE.Vector3(), w = (x, z) => { v.set(x, 0, z).applyMatrix4(group.matrixWorld); return [v.x, v.z]; };
  seats = places.map(([name, comes, laid, x, side], i) => { const [sx, sz] = w(x, side * C.seatAt), [bx, bz] = w(x, side * C.stepsBack), [wx, wz] = w(x, side * C.waitsAt), [mx, mz] = w(x, 0); return { i, name, comes, laid, x: sx, z: sz, bx, bz, wx, wz, turn: Math.atan2(mx - sx, mz - sz) }; });
}
// where he could sit: for camps.js, which offers them
export const places = () => seats.filter(s => s.comes || s.laid).map(s => ({ x: s.x, z: s.z, r: C.reach, id: "c4", label: T.promptSit.replace("{name}", () => nice(s.name)), act: () => sit(s) }));
export const seated = () => !!at;
export const quietly = () => stage === "laid";        // while they are at the table, nothing is offered him

function sit(s){ if(at || over) return; at = s; S.seat = { x: s.x, z: s.z, bx: s.bx, bz: s.bz, up: false, rise, yaw: s.turn - Math.PI / 2 }; stage = s.laid ? "laid" : "taken"; t = held = 0; bring(true); others = []; if(s.laid) scene.traverse(o => { if(o.worn && o.visible && !folk.some(f => o === f.sits || o === f.stands)) others.push(o); }); if(sound) sound.stepBehind(0, .35); }
// He gets up. Whatever was at the table with him is not there by the time he is standing.
export function rise(){ if(!at || S.seat && S.seat.up) return; back(); if(stage !== "after"){ if(folk.some(f => f.here)) shut(() => folk.forEach(hide)); else folk.forEach(hide); } if(stage === "laid") held = -1; else if(stage !== "after") held = 0; S.seat.up = true; at = null; if(stage === "taken" && sound) sound.shuffle(C.feet, 0, 3); if(stage !== "after") stage = ""; }
// Whoever was standing about in the trees is not there while they eat. They are five, and no more.
const back = () => { others.forEach(o => { o.visible = true; }); others = []; };
const hide = f => { f.here = f.due = f.waiting = f.sure = false; f.g.visible = false; };
// They are made when he is near enough to need them, and not before.
// One body at a time, so that nothing catches as he walks up; if he sits before they are all made, the rest at once.
function bring(all){ if(!figure || over) return; const four = seats.filter(s => s.comes);
  do { const f = folk.find(q => !q.stands), s = f ? f.s : four[folk.length]; if(!s) return; const k = f ? f.k : folk.length, g = figure({ pose: f ? "stand" : "sit", ruin: true }); g.visible = false; scene.add(g); wear(g, C.looks[k], THREE); g.rotation.y = s.turn;
    if(f){ f.stands = g; g.position.set(s.wx, surface(s.wx, s.wz), s.wz); } else { g.position.set(s.x - Math.sin(s.turn) * C.back, surface(s.x, s.z) + C.lift, s.z - Math.cos(s.turn) * C.back); folk.push({ s, k, sits: g, stands: null, g }); } } while(all); }
const see = (x, z) => { const dx = x - S.px, dz = z - S.pz, d = Math.hypot(dx, dz) || 1; return { d, aim: (dx * Math.cos(S.camYaw) - dz * Math.sin(S.camYaw)) / d, pan: Math.max(-1, Math.min(1, (dx * Math.sin(S.camYaw) + dz * Math.cos(S.camYaw)) / d)) }; };
// He shuts his eyes for a moment. It is the only thing that is ever done for him.
function shut(then, long = 0){ if(typeof document === "undefined"){ then(); return; } if(!cloth){ cloth = document.createElement("div"); cloth.id = "blink"; document.body.appendChild(cloth); } if(blind) clearTimeout(blind); cloth.classList.add("on"); blind = setTimeout(() => { then(); blind = setTimeout(() => { cloth.classList.remove("on"); blind = null; }, 90 + long * 1000); }, 170); }
const arrive = f => { f.g.visible = true; f.here = true; f.waiting = false; if(sound){ const p = see(f.g.position.x, f.g.position.z).pan; if(f.g === f.sits) setTimeout(() => sound.cup(p), 500); if(f.k % 2) setTimeout(() => sound.moan(f.k, C.moan, p), 1500); } };

export function updateSupper(dt){
  if(!C || !table) return;
  if(!over && Math.hypot(table.position.x - S.px, table.position.z - S.pz) < C.ready && (made += dt) > .35){ made = 0; bring(false); }
  if(stage === "after"){ held += dt; S.quiet = Math.max(0, 1 - held / C.fades); if(held > C.fades){ stage = ""; S.quiet = 0; } return; }
  if(!stage){ if(S.quiet && held < 0){ held += dt; S.quiet = Math.max(0, -held); if(held >= 0) S.quiet = held = 0; } return; }
  t += dt;
  if(stage === "taken"){
    const f = folk.find(q => q.s === at); if(!f) return; f.g = f.stands;
    if(!f.due && t > C.taken[0]){ f.due = true; if(sound) sound.shuffle(C.feet, 0, 3); }
    if(f.due && !f.here && t > C.taken[1] && see(f.g.position.x, f.g.position.z).aim < C.unseen){ arrive(f); if(sound) sound.moan(f.k, C.moan, 0); held = 0; }
    if(f.here){ stir(f.g, dt, S.px - f.g.position.x, S.pz - f.g.position.z); if(held >= 0 && (held += dt) > 1.6){ held = -1e9; did("lock_c4"); wrong++; say(wrong >= C.hintAfter ? T.hint : T.taken); } }
    return;
  }
  // the one that was laid
  S.quiet = Math.min(1, t / 2); let here = 0; for(const o of others) if(o.visible && (see(o.position.x, o.position.z).aim < C.unseen || blind)) o.visible = false;
  folk.forEach((f, n) => { f.g = f.sits; const p = f.g.position, a = see(p.x, p.z), when = C.first + n * C.apart;
    if(!f.due && t > when){ f.due = true; if(sound) sound.shuffle(C.feet, a.pan, 3); }
    if(f.due && !f.here && t > when + C.walks){ if(a.aim < C.unseen) arrive(f); else if(t > when + C.walks + C.patience && !f.waiting){ f.waiting = true; shut(() => { if(stage === "laid") arrive(f); }); } }
    if(f.here){ here++; const him = held > C.turns; stir(f.g, dt, (him ? S.px : f.s.x + Math.sin(f.s.turn)) - p.x, (him ? S.pz : f.s.z + Math.cos(f.s.turn)) - p.z); if(him && !f.sure){ f.sure = true; f.g.hold = 0; } } });
  if(here === folk.length){ const was = held; held += dt; if(was <= C.turns && held > C.turns && sound) sound.cue("figure"); if(held > C.stays){ stage = "after"; held = 0; over = true; did("supper"); shut(() => { folk.forEach(f => { scene.remove(f.sits); scene.remove(f.stands); }); folk = []; back(); finish(); }, C.dark); if(sound) for(const [w, p] of [[500, -.8], [1100, .7], [1900, -.3]]) setTimeout(() => sound.shuffle(C.feet * .8, p, 3), w); } }
}
export const memo = () => ({ over, wrong });
export function recall(o){ if(!o) return; over = !!o.over; wrong = o.wrong || 0; }
export const settle = () => { over = true; };       // a save from when this was a box, already open
