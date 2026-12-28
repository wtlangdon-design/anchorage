// game/clock.js — there is no countdown.
//
// There used to be: the dawn line swept forward in real seconds and took places away from a
// player who was slow. This is a mystery, and a stopwatch makes people run past the things
// they are meant to notice. So now THE BURN FOLLOWS HIM. Mission time is not seconds any
// more, it is how far along the trail he has been: the dawn line stays the same distance
// ahead of the furthest he has walked, and the ground a few hundred metres behind that has
// caught fire. Stand still for an hour and nothing changes. Go on, and there is no going
// back. What closes a path to him is having chosen the other one.
//
//   S.t      where the day has got to. Everything that asks what the planet is DOING asks
//            this: dawnX(t), tempAt(x, t). It never runs backwards.
//   S.animT  wall-clock seconds, always advancing. Everything that makes the world look and
//            sound alive rides this.
//
// Nothing else in the codebase may move S.t; clock.test.js scans for it.

let S, lead = 0, dawn0 = 0, speed = 1, onStart = null, furthest = -Infinity;

export function initClock(config, story, deps){
  S = deps.S; lead = config.climate.dawnLead; dawn0 = config.climate.dawn0; speed = config.climate.dawnVelocity; furthest = -Infinity;
  S.t = 0; S.animT = 0; S.clockStarted = false; S.clockStartReason = null;
}

export function tick(dt, running){
  S.animT += dt;
  if(!running || !Number.isFinite(S.px)) return;
  furthest = Math.max(furthest, S.px);
  S.t = Math.max(S.t, (furthest + lead - dawn0) / speed);
}

// The survey being handed over: Vantaa's last entry is where the six findings come from.
// Idempotent — returns false if it had already happened.
export function start(reason){
  if(S.clockStarted) return false;
  S.clockStarted = true;
  S.clockStartReason = reason || "unknown";
  if(onStart) onStart(S.clockStartReason);
  return true;
}
export function started(){ return !!S.clockStarted; }
export function onClockStart(cb){ onStart = cb; }
