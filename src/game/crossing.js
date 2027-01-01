// game/crossing.js — the one time the fire goes over him.
//
// Everywhere else it is behind him. At the foot of the long drop there is open ground with
// nothing on it to burn, and that is where it catches him up: it comes over the edge above, down
// the bank, round him and on to the west, and everything goes black. Then it all comes back, from
// his boots outward, in about a minute, and one of the things that comes back is a person.
//
// He cannot die here and nothing takes the camera from him. It waits, a while, for him to look.
// The burn he can die of (game/clock.js) is held off until it is over. WHERE and how long is
// config.crossing; the words are story.crossing. Nothing here draws from the world's random numbers.
import { wear, stir, groan } from "./worn.js?v=60";
import { laneCentre, surface, setGrow, setBare } from "../world/floor.js?v=60";

let S, C, T, fire, sound, say, file, scene, figure, crumble, gather, refresh, ashen, man = null, stage = 0, t = 0, front = 0, r = 0, at = [0, 0], roar = null, seen = 0, stood = 0, told = false, rang = 0;
const sm = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
export function initCrossing(config, story, deps){ ({ S, fire, sound, say, file, scene, figure, crumble, gather, refresh, ashen } = deps); C = config.crossing; T = story.crossing; stage = 0; t = r = seen = stood = rang = 0; told = second = false; man = null; roar = null; S.quiet = 0; }
export function buildCrossing(){ if(!C || typeof document === "undefined" || !figure) return; man = figure({ pose: "stand", ruin: true }); man.visible = false; scene.add(man); wear(man, C.look); }

// from the edge until the green is back
export const active = () => stage > 0 && stage < 5;
export const hold = () => active() || stage === 0 && S.px > C.lip - 20 ? S.px - 90 : null;
export const ash = () => stage === 2 && t > 2 || stage === 3;
const looking = (x, z, k) => { const dx = x - S.px, dz = z - S.pz, d = Math.hypot(dx, dz) || 1; return (dx * Math.cos(S.camYaw) - dz * Math.sin(S.camYaw)) / d > k; };
function to(n){ stage = n; t = 0; }

// it has gone over him again, and he was not here (last.js): nothing in every direction, and then all of it back. Nobody comes back with it
let second = false;
export function again(){ second = told = true; man = null; if(roar) roar.stop(); roar = null; stage = 3; t = 4; front = S.px + 80; ashen(true); }

// for the picture-taking tools: go to a moment and stay there
export const probe = { still: false, go(n, at_, r_ = 0){ stage = n; t = at_; r = r_; at = [S.px, S.pz]; } };
export function updateCrossing(dt){
  if(!C || stage === 5) return; if(probe.still) dt = 0; t += dt;
  if(stage === 0){
    if(S.px > C.lip - 6 && !roar && sound) roar = sound.roar(); if(roar) roar.level(.35 * sm(C.lip - 6, C.at, S.px));
    if(S.px > C.at){ to(1); front = C.lip; rang = 0; if(sound) sound.fire(1, 1400); } return; }
  if(stage === 1){                                   // along the edge, high over his head. The birds have stopped
    S.quiet = .4; if(roar) roar.level(.35 + .45 * sm(0, 5, t)); front = C.lip + (S.px - C.short - C.lip) * sm(0, C.down, t);
    if(t > C.down * .6 && looking(C.lip, laneCentre(C.lip), .75)){ seen += dt; S.focusOn = .3; } if(seen > C.look && t > C.least || t > C.patience){ to(2); if(sound){ sound.fire(1, 0); sound.cue("figure"); } } return; }
  if(stage === 2){                                   // and over
    const from = Math.min(S.px, C.at + 6) - C.short; front = from + (Math.max(C.to, S.px + 80) - from) * Math.pow(Math.min(1, t / C.over), 1.25); if(roar) roar.level(.8 + .2 * sm(0, 3, t) - .9 * sm(C.over * .6, C.over, t)); if(t > 2) ashen(true); if(t >= C.over) to(3); return; }
  if(stage === 3){                                   // nothing, in every direction
    S.quiet = 1; front = Math.max(front, S.px + 80); if(roar){ roar.stop(); roar = null; } if(t > 6 && !told){ told = true; say(T.after); }
    if(t > C.silence){ at = [S.px, S.pz]; r = 0; seen = stood = 0; to(4); ashen(false); if(sound) sound.cue("open"); if(man){ const x = S.px + Math.cos(S.camYaw) * C.man, z0 = S.pz - Math.sin(S.camYaw) * C.man, m = laneCentre(x), z = Math.max(m - 6, Math.min(m + 6, z0)); man.position.set(x, surface(x, z), z); man.rotation.y = Math.atan2(S.px - x, S.pz - z) + C.facing; man.state = "ground"; } } return; }
  // it starts at his boots
  S.quiet = Math.max(0, .8 - t * .03); front = Math.max(front, S.px + 80); r = .9 * t + C.quicken * t * t; if(sound && t > rang){ rang += .5 + .4 * Math.sin(t * 5.1) ** 2; sound.sprout(.5 * (1 - t / 60)); }
  if(man && man.state === "ground" && r > C.man - 1.5){ man.state = "coming"; gather(man, C.gather, () => { man.visible = true; man.state = "stands"; if(sound){ sound.cue("figure"); groan(C.look, 8, 0); } }); }
  if(man && man.state === "stands"){ stood += dt; stir(man, dt, S.px - man.position.x, S.pz - man.position.z); const p = man.position, d = Math.hypot(p.x - S.px, p.z - S.pz); if(looking(p.x, p.z, .95)){ seen += dt; S.focusOn = .3; } if(seen > 1.6 || d < 3 || stood > 16){ man.state = "gone"; crumble(man); } }
  if(r > C.reach && (!man || man.state === "gone" || man.state === "ground")){ end(); if(second) return; say(T.back); if(file) file(T.log, T.logKind, T.logBody, at[0], at[1]); }
}
function end(){ stage = 5; S.quiet = 0; setGrow(0, 0, 0); setBare(0); refresh(); if(roar) roar.stop(); roar = null; }

// What the burn looks like this frame, in place of the one that is behind him. Returns the x that
// things growing on other things should go by.
export function show(x, clock){
  if(!active()) return null;
  const over = stage === 2 ? 1 - sm(C.over * .75, C.over, t) : 0, dead = stage === 1 ? 0 : stage === 2 ? sm(1, C.over * .8, t) : stage === 3 ? 1 : 1 - sm(8, 34, t), hot = stage === 1 ? .25 + .3 * sm(0, 6, t) : over;
  setGrow(at[0], at[1], stage === 4 ? r : 0); setBare(dead);
  fire.stand(front, stage === 1 ? sm(0, 2.5, t) : over, x, clock, stage === 1 ? C.wide : C.wide - (C.wide - 1.3) * sm(1.5, C.over, t), hot, dead, stage === 1 ? 1 - .72 * sm(0, 3, t) : .28 + .72 * (1 - Math.max(dead, stage < 4 ? 1 : 0)));
  return stage === 4 ? -1e5 : front;
}

export const memo = () => ({ over: stage === 5 });
export function recall(o){ stage = o.over ? 5 : 0; t = 0; }
