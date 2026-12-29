// player/suit.js — per-frame life-support drain, refill, ashwaiter damage, and the
// three failure checks. Ported verbatim from the reference animate loop (ref 1133-1147).

import { LETHAL } from "../world/climate.js?v=33";

let config, story;
let S, tempAt, toast, fail, getDens, waterPos, oxyPositions;

export function initSuit(cfg, st, deps){
  config = cfg;
  story = st;
  S = deps.S;
  tempAt = deps.tempAt;
  toast = deps.toast;
  fail = deps.fail;
  getDens = deps.getDens;
  waterPos = deps.waterPos;
  oxyPositions = deps.oxyPositions;
}

// ref 1133-1147
export function update(dt, now){
  const su=config.suit;
  // Water and air used to run down. They were a second stopwatch, so they went with the first.
  // What is left is the fire behind him (clock.js, S.front). Close to it, it hurts; in it, he has
  // a breath or two; away from it, he mends.
  const gap=S.px-(Number.isFinite(S.front)?S.front:-1e9);
  if(gap<0)S.integrity-=dt*su.burnRate;
  else if(gap<su.scorchRange)S.integrity=Math.max(1,S.integrity-dt*su.scorchRate*(1-gap/su.scorchRange));
  else S.integrity=Math.min(100,S.integrity+dt*su.mendRate);
  if(S.integrity<=0)fail();
}
