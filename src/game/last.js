// game/last.js — the last hundred metres of the first world.
//
// He has read what the physician left, and the other file, and he turns to go, and the fire comes: not creeping, the way
// it has all day, but the way it goes over everywhere else. The ship is ahead of him. So is one more hole in the ground.
// He can run for it, and he will make it if he does not stop. Or he can go down.
//
// GOING DOWN. He lies still beside the thing that is always down there, and its eyes are open, and it goes over them
// both. When he comes up there is nothing, in every direction, and then it all grows back (crossing.js, a second time).
// He has not been burned, so there was nothing of him to put back. But the ground had one of him already; and there are
// fresh prints on the trail, going to his ship. He is not told what that means. It is the only way he is ever offered
// the fourth thing to write (homeward.js): S.did.waited.
//
// Words: story.last. Numbers: config.last. Nothing here draws from the world's random numbers.
import { laneCentre } from "../world/floor.js?v=60";
import { did } from "./mirror.js?v=60";
import { trail } from "./traces.js?v=60";
import { rush, fresh } from "./clock.js?v=60";

let S, C, T, sound, say, file, story, crossing, home, stage = 0, t = 0, rest = 0, roar = null, said = {}, printed = false;
const sm = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
export function initLast(config, st, deps){ ({ S, sound, say, file, crossing, home } = deps); C = config.last; T = st.last; story = st; stage = t = rest = 0; roar = null; said = {}; printed = false; return { C, T: T.hole, things: seen => stage === 2 && t < C.over ? [] : [[C.beast[0], C.beast[1], T.hole.promptBeast, () => { seen.beast = 1; say(T.hole.beast); }]], exit: () => stage !== 2 || t > C.done, tick, went }; }
const once = (k, l) => { if(said[k]) return; said[k] = 1; if(l) say(l); };
// If he burns here it is green again when he wakes, and he has a while before the next one
export function updateLast(dt){
  if(!C) return; if(stage === 0){ rest -= dt; if(rest <= 0 && !S.dead && home.read() && S.px > C.from && !S.below && !document.querySelector(".overlay.on")){ stage = 1; t = 0; rush(C.behind, C.speed); once("comes", T.comes); if(sound){ sound.fire(1, 600); roar = sound.roar(); } } return; }
  if(stage === 1){ t += dt; if(S.dead || S.ended){ hush(); stage = S.ended ? 9 : 0; rest = C.rest; said = {}; return; } if(!roar && sound) roar = sound.roar(); if(roar) roar.level(C.loud * (.25 + .75 * sm(C.heard, 6, S.px - S.front))); if(S.px - S.front < C.close) once("close", T.close); return; }
  if(stage === 3){ t += dt; if(!printed && !crossing.active()){ printed = true; walk(); once("green", T.green); } } }
const hush = () => { if(roar) roar.stop(); roar = null; };
function walk(){ const z = x => laneCentre(x), s = home.shipAt(), pts = []; for(let x = C.x + 3; x < s.x - 4; x += 2) pts.push([x, z(x) + .3]); pts.push([s.x - 3.4, s.z + 3.2]); trail(pts); }
// he has gone down, or come up
function went(below){ if(below && (stage === 1 || stage === 0 && home.read())){ stage = 2; t = 0; fresh(); if(!roar && sound) roar = sound.roar(); } else if(!below && stage === 2){ stage = 3; t = 0; hush(); did("waited"); home.burned(); crossing.again(); if(file) file(T.log, T.logKind, T.logBody, S.px, S.pz); } }
// Down there. d is the den: its lamp, the hole he came in by, and whose eyes they are
function tick(dt, here, d){
  if(!here || stage !== 2){ if(here){ d.eyes = null; d.still = false; d.sky.material.color.setRGB(1, 1, 1); } return; } t += dt; const up = sm(1, C.comes, t), gone = sm(C.over - 6, C.over, t), k = up * (1 - gone); S.held = t < C.done; S.quiet = t > C.over ? 1 : 0; if(roar) roar.level(Math.max(.02, C.loud * (.45 + .75 * k) * (1 - gone))); if(t > C.over) hush();
  d.sky.material.color.setRGB(1 + 2.6 * k - .97 * sm(C.over - 5, C.over, t), 1 - .5 * k - .97 * sm(C.over - 5, C.over, t), 1 - .9 * k - .97 * sm(C.over - 5, C.over, t) * (1 - k)); d.own.colour = k > .1 ? 0xffa060 : 0xffe2bc; d.own.power *= 1 + k * .5 * Math.sin(t * 17) * Math.sin(t * 7.3) - .25 * sm(C.over - 4, C.over, t);
  if(k > .3 && Math.random() < dt * 5 * k) S.jolt = Math.max(S.jolt || 0, .12 + .22 * Math.random() * k); d.eyes = t > 3 && t < C.done - 1 ? 1 : 0; d.still = t < C.over + 2;
  if(t > C.comes) once("awake", T.awake); if(t > C.over + 2.2) once("breathes", T.breathes); if(t > C.done) once("slept", S.log.some(l => l.name === story.sleeper.log) ? T.slept : T.isOver); }
export function targetLast(){ if(stage !== 3 || !printed || said.prints || S.below) return null; const x = C.x + 9, dx = x - S.px, dz = laneCentre(x) - S.pz, d = Math.hypot(dx, dz) || .01; return d < 3 && (d < .9 || (dx * Math.cos(S.camYaw) - dz * Math.sin(S.camYaw)) / d > .3) ? { k: "work", o: { act: () => once("prints", story.traces.prints.lines), x, z: S.pz }, label: story.traces.prints.prompt } : null; }
export const memo = () => ({ done: stage === 3, said: Object.keys(said) });
export function recall(o){ if(o && o.done){ stage = 3; o.said.forEach(k => { said[k] = 1; }); } }
export const probe = () => ({ stage, t: +t.toFixed(1), said: Object.keys(said), printed });
export const skip = v => { t = v; };       // for the picture-taking tools
