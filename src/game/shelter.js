// game/shelter.js — the fire goes over, and he is under it.
//
// THE RULE, AND IT IS THE SAME EVERYWHERE: above the ground it burns him, and down any hole it does not. Go down one and the
// fire comes on behind him as it would have, and passes over: the light at the mouth of the hole goes orange, the ground
// shakes, earth comes down, and then it is black out there and quiet. He cannot climb out into it. When he does come up there
// is nothing in any direction, and then it all grows back (crossing.js). Nothing says so beforehand; he is let try.
//
// In a burrow there is nothing to do but wait, so it does not keep him waiting. Where there is something to work out
// (pit.js, chair.js) it goes over at its own pace and he can go on working. The last burrow has its own telling (last.js).
// Words: story.under_fire. Numbers: config.under_fire. Nothing here draws from the world's random numbers.
import { did } from "./mirror.js?v=63";
import { fresh } from "./clock.js?v=63";
let S, C, T, sound, say, file, burrow, crossing, home, on = false, t = 0, roar = null, said = {}, known = false, was = 0;
const sm = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
export function initShelter(config, story, deps){ ({ S, sound, say, file, burrow, crossing, home } = deps); C = config.under_fire; T = story.under_fire; on = known = false; t = was = 0; roar = null; said = {}; }
const once = (k, l) => { if(said[k] || known) return; said[k] = 1; say(l); };
const quiet = () => { if(roar) roar.stop(); roar = null; };
// how much faster than usual it comes, while he waits for it
export const haste = () => S.below && !on && C.waits.includes(S.below) ? C.haste : 1;
export const passing = () => on && t < C.over;
export function updateShelter(dt){
  if(!C) return; const d = S.below && S.below !== C.last ? burrow.here() : null;
  if(!d){ if(was && on){ on = false; quiet(); did("under"); home.burned(); crossing.again(); if(!known){ known = true; file(T.log, T.logKind, T.logBody, S.px, S.pz); } } else if(was) quiet(); was = 0; return; }
  if(!was){ was = S.below; d.sky.material.color.setRGB(1, 1, 1); d.sky.material.uniforms.fire.value = 0; d.shut = false; d.still = false; d.eyes = null; }
  if(!on){ const gap = S.px - S.front, near = crossing.coming(); if(near || gap < C.heard){ if(!roar && sound) roar = sound.roar(); if(roar) roar.level(C.loud * .30 * (near ? 1 : sm(C.heard, C.near, gap))); } else quiet(); if(near || gap < C.near){ on = true; t = 0; crossing.under(); fresh(); } return; }
  t += dt; const up = sm(0, C.up, t), gone = sm(C.over - 6, C.over, t), k = up * (1 - gone), out = sm(C.over - 5, C.over, t); d.shut = t < C.done; if(t > C.over){ quiet(); S.quiet = 1; } else if(!roar && sound) roar = sound.roar(); if(roar) roar.level(Math.max(.02, C.loud * (.30 + .70 * k) * (1 - gone)));
  d.sky.material.uniforms.fire.value = k; d.sky.material.color.setScalar(1 - .96 * out); d.own.colour = k > .1 ? 0xffa060 : 0xffe2bc; d.own.power *= 1 + k * .5 * Math.sin(t * 17) * Math.sin(t * 7.3) - .2 * out; if(k > .3 && Math.random() < dt * 4 * k) S.jolt = Math.max(S.jolt || 0, .08 + .18 * Math.random() * k); d.eyes = t > 2 && t < C.done ? 1 : 0; d.still = t < C.over + 1.5;
  if(t > C.up * .6) once("comes", T.comes); if(t > C.done) once("over", T.over); }
export const memo = () => ({ known });
export function recall(o){ if(o) known = !!o.known; }
export const probe = () => ({ on, t: +t.toFixed(1), known });
