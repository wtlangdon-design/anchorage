// world/lamp.js — one point light, shared. Every light in the scene is paid for by every leaf in
// it, and a new one appearing makes the machine stop and think. So there is one, made at the
// start and never removed, and whatever is burning nearest to him gets it.
let lamp = null, asks = [];
export function initLamp(deps){ lamp = new deps.THREE.PointLight(0xffc98a, 0, 12, 2); deps.scene.add(lamp); asks = []; return lamp; }
// ask({ x, y, z, colour, power, reach, weight }) — keep the object and change it as you like; power 0 is out
export function ask(o){ asks.push(o); return o; }
export function updateLamp(x, z){
  if(!lamp) return; let best = null, bd = Infinity; for(const o of asks){ if(!(o.power > 0)) continue; const d = Math.hypot(o.x - x, o.z - z) / (o.weight || 1); if(d < bd){ bd = d; best = o; } }
  if(!best || bd > 60){ lamp.intensity = 0; return; } lamp.position.set(best.x, best.y, best.z); lamp.color.set(best.colour); lamp.intensity = best.power; lamp.distance = best.reach;
}
