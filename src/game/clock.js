// game/clock.js — the burn comes after him, slowly, and it never says how long he has.
//
// THE BURN FOLLOWS HIM. Mission time is not seconds, it is where the dawn line stands: a fixed
// way ahead of the furthest he has walked, plus however far it has crept while he stood about.
// Going on puts it behind him again, never further than the full distance. Standing still lets
// it come up: config.climate.creepSeconds from its full distance to his heels, about three minutes.
// It takes nothing from him but his life, and he gets that back (homeward.fall): no place is
// lost to it, and there is no number for it on the screen. What he gets is ash in the air, a
// colour, and a sound (S.near, 0 to 1), and then the thing itself: S.front is the x the flames
// stand at, and everything behind it is black. It holds its breath while he is reading, and it
// will not come past a place he still has to be able to walk back to (hold).
//
//   S.t      where the day has got to. Everything that asks what the planet is DOING asks
//            this: dawnX(t), tempAt(x, t). It never runs backwards, except in turn().
//   S.animT  wall-clock seconds, always advancing. Everything that makes the world look and
//            sound alive rides this.
//
// Nothing else in the codebase may move S.t; clock.test.js scans for it.

let S, creep = 0, gap = 1, pace = 0, past = 0, lead = 0, dawn0 = 0, speed = 1, held = () => Infinity, easy = () => 1, onStart = null, furthest = -Infinity;

// The last hundred metres (last.js): it stops following and simply comes, at so many metres a second, whatever he does.
let rushing = 0;
export function rush(behind, metres){ rushing = metres; if(metres) creep = Math.max(creep, S.px - behind - furthest + gap); }
export function initClock(config, story, deps){
  S = deps.S; lead = config.climate.dawnLead; dawn0 = config.climate.dawn0; speed = config.climate.dawnVelocity; furthest = -Infinity;
  const C = config.climate; gap = (config.suit.heatDamageThreshold - C.baseTemp) / C.k - lead; pace = gap / C.creepSeconds; past = C.creepPast; creep = 0; S.near = 0; S.front = -Infinity;
  S.t = 0; S.animT = 0; rushing = 0; S.clockStarted = false; S.clockStartReason = null;
}

export function tick(dt, running){
  S.animT += dt;
  if(!running || !Number.isFinite(S.px)) return;
  const on = Math.max(0, S.px - furthest); furthest = Math.max(furthest, S.px); if(!Number.isFinite(on)) creep = 0;
  creep = Math.max(0, creep - (Number.isFinite(on) ? on : 0)); if(rushing) creep = Math.max(creep, Math.min(creep + rushing * dt, S.px + past - furthest + gap)); else creep = Math.max(creep, Math.min(gap + past, creep + pace * easy() * dt, held() - furthest + gap));   // held back, never pushed back
  S.front = furthest + creep - gap; S.near = Math.min(1, creep / gap);
  S.t = Math.max(S.t, (furthest + lead + creep - dawn0) / speed);
}

// A whole turn of the planet has gone by without him: he burned, and it is eighty-eight days
// later, and what woke up where he fell is standing in new growth. The day starts again there.
export function turn(){ rushing = 0; furthest = S.px; creep = 0; S.near = 0; S.front = furthest - gap; S.t = Math.max(0, (furthest + lead - dawn0) / speed); }

// It has gone past him, and what is behind him now is green again (crossing.js).
export function fresh(){ rushing = 0; creep = 0; S.near = 0; S.front = furthest - gap; }

// The survey being handed over: Vantaa's last entry is where the six findings come from.
// Idempotent — returns false if it had already happened.
export function start(reason){
  if(S.clockStarted) return false;
  S.clockStarted = true;
  S.clockStartReason = reason || "unknown";
  if(onStart) onStart(S.clockStartReason);
  return true;
}
// hold: the x it will not come past just now. ease: how fast it comes, 1 or less.
export function hold(f, g){ held = f; if(g) easy = g; }
export function started(){ return !!S.clockStarted; }
export function onClockStart(cb){ onStart = cb; }

// for game/save.js
export const memo = () => ({ furthest, creep, started: S.clockStarted, why: S.clockStartReason });
export function recall(o){ furthest = o.furthest; creep = o.creep; S.t = Math.max(0, (furthest + lead + creep - dawn0) / speed); S.front = furthest + creep - gap; S.near = Math.min(1, creep / gap); if(o.started) start(o.why); }
