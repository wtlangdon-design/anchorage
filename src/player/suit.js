// player/suit.js — per-frame life-support drain, refill, ashwaiter damage, and the
// three failure checks. Ported verbatim from the reference animate loop (ref 1133-1147).

import { LETHAL } from "../world/climate.js?v=32";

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
  const T=tempAt(S.px,S.t,S.shade);   // the rock is what is keeping you alive
  // Water and air used to run down. They were a second stopwatch, so they went with the first.
  // What is left is the burn behind him: walk back into it and it hurts, come out and it mends.
  if(T>su.heatDamageThreshold)S.integrity=Math.max(0,S.integrity-dt*(T-su.heatDamageThreshold)*su.heatDamageRate);
  else S.integrity=Math.min(100,S.integrity+dt*su.mendRate);
  if(S.integrity<=0)fail(story.failure.integrity);
}
