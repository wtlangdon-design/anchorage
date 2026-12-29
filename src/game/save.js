// game/save.js — it remembers where he had got to, in this browser and nowhere else.
//
// Every module that holds a piece of what has happened hands it over (memo) and can take it
// back (recall). Written every few seconds while he plays and whenever the page goes away;
// thrown away when the world is finished or he begins again. If the browser will not keep
// things, the game simply starts from the beginning, as it always did.
const KEY = "anchorage.save", VERSION = 1;
const KEEP = ["name", "ship", "planet", "px", "pz", "camYaw", "camPitch", "integrity", "path", "path2", "report", "did", "stops", "knowTruth", "named", "log", "fp"];
let S, parts = {}, since = 0, every = 8, off = false;

export function initSave(config, deps){ S = deps.S; parts = deps.parts; every = config.timing.saveSeconds; since = 0; off = false;
  if(typeof addEventListener === "function"){ addEventListener("pagehide", () => write()); document.addEventListener("visibilitychange", () => { if(document.hidden) write(); }); } }
export function pack(){
  const o = { v: VERSION, s: {}, p: {} }; for(const k of KEEP) if(S[k] !== undefined) o.s[k] = S[k];
  o.s.walked = (S.walked || []).map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]); o.seen = runs(S.seen); for(const k in parts) o.p[k] = parts[k].memo(); return o;
}
export function unpack(o){
  Object.assign(S, o.s); unrun(o.seen, S.seen); S.seenCount = S.seen.reduce((a, b) => a + b, 0); for(const k in parts) if(o.p[k] !== undefined) parts[k].recall(o.p[k]);
}
// the chart's grid, as lengths of not-seen, seen, not-seen …
function runs(a){ const out = []; let v = 0, n = 0; for(const x of a){ if(x !== v){ out.push(n); n = 0; v = x; } n++; } out.push(n); return out; }
function unrun(r, a){ let i = 0, v = 0; for(const n of r){ a.fill(v, i, i + n); i += n; v = v ? 0 : 1; } }

const may = () => !off && S && S.started && !S.dead && !S.ended;
export function write(){ if(!may()) return; try { localStorage.setItem(KEY, JSON.stringify(pack())); } catch(e){} }
export function peek(){ try { const o = JSON.parse(localStorage.getItem(KEY)); return o && o.v === VERSION && o.s && Number.isFinite(o.s.px) ? o : null; } catch(e){ return null; } }
export function forget(){ try { localStorage.removeItem(KEY); } catch(e){} }
export function stop(){ off = true; forget(); }
export function updateSave(dt){ if((since += dt) >= every){ since = 0; write(); } }
