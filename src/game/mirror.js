// game/mirror.js — it remembers what he did.
//
// The report in the shelter was filed two hundred and sixty-four days ago, by somebody who is him.
// So it says what he did today: the tune he copied, the breakers he tripped, the grave he stood
// at, how often he looked behind him. Only the turnings are different. Every line is true of the
// person holding the controls, because this counts. The words are story.homeward.file.did.
//
// And once he has left the world, it keeps where he walked and stopped (in this browser and
// nowhere else), so that the next time there are prints on the trail, they are his.
import { laneCentre } from "../world/floor.js?v=62";
const KEY = "anchorage.before"; let S, C, T, still = 0, spot = null, back = 0, was = null, before_;
export function initMirror(config, story, deps){ S = deps.S; C = config.mirror; T = story.homeward.file.did; S.did = {}; S.stops = []; still = back = 0; spot = null; was = null; }
export function did(what, n = 1){ if(S && S.did) S.did[what] = (S.did[what] || 0) + n; }

// all of it, the reading and the listening too
export function pass(dt){ did("seconds", Math.min(1, dt)); }
export function updateMirror(dt){
  if(!C) return;
  // where he stands about
  if(S.speed > .4) { if(spot && still > C.stop) S.stops.push([+S.px.toFixed(1), +S.pz.toFixed(1), +S.camYaw.toFixed(2)]); still = 0; spot = [S.px, S.pz]; }
  else { still += dt; for(const [id, x, z, near] of C.places) if(Math.hypot(S.px - x, S.pz - (z === null ? laneCentre(x) : z)) < near){ did("at_" + id, dt); break; } }
  // and how often he turns round to see who is there: away from the trail, and back to it, soon
  const a = Math.cos(S.camYaw); if(Math.abs(S.pz - laneCentre(S.px)) < 9){ if(a < -.55 && !back){ back = 1e-6; was = S.px; } else if(back){ back += dt; if(a > .3){ if(back < C.glance && Math.abs(S.px - was) < 5) did("looked"); back = 0; } } } else back = 0;
}
const many = n => T.numbers[Math.min(n, T.numbers.length - 1)].replace("{n}", n);
// What he did, in the first person, most particular first.
export function lines(){
  const d = S.did || {}, out = [], put = (k, v) => { if(T[k]) out.push(T[k].replace("{times}", many(v)).replace("{n}", v)); };
  if(d.copied) put("copied", 1); else if(d.tune > 0) put("tune", d.tune); else if(d.opened) put("tuneRight", 1);
  for(const k of ["c2", "c3", "c4"]) if(d["lock_" + k]) put("lock_" + k, d["lock_" + k]);
  for(const k of ["peg", "chair", "soil", "rad", "bio", "site", "season"]) if(d["miss_" + k]) put("miss_" + k, d["miss_" + k]);
  let best = null; for(const [id] of C.places) if((d["at_" + id] || 0) > C.stood && (!best || d["at_" + id] > d["at_" + best]) && T.stood[id]) best = id;
  const keep = out.slice(0, C.most); if(best) keep.push(T.stood[best]); if(d.pit) keep.push(T.pit); if(d.chair) keep.push(d.gave ? T.gave : T.kept); if(d.supper) keep.push(T.supper); if(d.cup) keep.push(T.cup);
  if(d.looked >= 2) keep.push((d.behind ? T.lookedSeen : T.looked).replace("{times}", many(d.looked)));
  const m = Math.max(1, Math.round((d.seconds || 0) / 60)); keep.push(T.took.replace("{minutes}", m === 1 ? T.minute : T.minutes.replace("{n}", m))); return keep;
}

// the one before him
export function before(){ if(before_ === undefined) try { before_ = JSON.parse(localStorage.getItem(KEY)); if(!before_ || !Array.isArray(before_.walked)) before_ = null; } catch(e){ before_ = null; } return before_; }
export function keep(){ try { const r = v => Math.round(v * 10) / 10, named = S.log.filter(e => S.named && S.named.includes(e.name)).map(e => e.name); localStorage.setItem(KEY, JSON.stringify({ walked: (S.walked || []).map(p => [r(p[0]), r(p[1])]), stops: S.stops.slice(-C.kept), ship: S.ship, named })); } catch(e){} }
