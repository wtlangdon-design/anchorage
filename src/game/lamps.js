// game/lamps.js — past camp five somebody still goes ahead of him and lights the way.
// Seven lamps on stakes. Each one comes on just before he can make it out, and by the time he
// gets there nobody is there. The last is still swinging. Nothing says anything about it.
// config.lamps. Nothing here draws from the world's random numbers.
import { laneCentre, surface } from "../world/floor.js?v=41";
import { mats, add, halo } from "./homeward.js?v=41";
import { ask } from "../world/lamp.js?v=41";
let THREE, scene, S, C, sound, all = [], t = 0;
export function initLamps(config, deps){ ({ THREE, scene, S, sound } = deps); C = config.lamps; all = []; t = 0; }
export function buildLamps(){
  if(!C || typeof document === "undefined") return; const K = mats();
  for(let i = 0; i < C.count; i++){ const x = C.x + i * C.every, z = laneCentre(x) + (i % 2 ? C.off : -C.off), y = surface(x, z), g = new THREE.Group(), side = i % 2 ? -1 : 1; g.position.set(x, y, z); scene.add(g);
    add(g, new THREE.CylinderGeometry(.028, .040, 1.9, 8), K.wood, 0, .9, 0, .03, 0, .02); add(g, new THREE.CylinderGeometry(.012, .012, .42, 6), K.metal, 0, 1.80, side * .19, Math.PI / 2); const s = new THREE.Group(); s.position.set(0, 1.79, side * .37); g.add(s);
    add(s, new THREE.TorusGeometry(.07, .005, 6, 22, Math.PI), K.metal, 0, -.10, 0); add(s, new THREE.CylinderGeometry(.045, .075, .05, 18), K.metal, 0, -.12, 0); add(s, new THREE.CylinderGeometry(.075, .085, .06, 18), K.metal, 0, -.33, 0); for(let k = 0; k < 3; k++) add(s, new THREE.CylinderGeometry(.004, .004, .17, 4), K.metal, Math.cos(k * 2.09) * .062, -.22, Math.sin(k * 2.09) * .062);
    const glass = add(s, new THREE.CylinderGeometry(.052, .056, .16, 18, 1, true), new THREE.MeshPhongMaterial({ color: 0xffe2b0, emissive: 0xc07828, emissiveIntensity: 0, transparent: true, opacity: .34, side: THREE.DoubleSide, depthWrite: false }), 0, -.22, 0); glass.castShadow = false;
    const glow = halo(s, "255,190,110", 0, -.22, 0, 2.2, 0), core = halo(s, "255,240,205", 0, -.22, 0, .30, 0); glow.material.fog = core.material.fog = false;
    all.push({ x, z, s, glass, glow, core, on: false, lit: 0, swing: 0, last: i === C.count - 1, i, light: ask({ x, y: y + 1.6, z: z + side * .37, colour: 0xffb870, power: 0, reach: 11 }) }); }
}
export function updateLamps(dt){
  t += dt; for(const l of all){ const d = l.x - S.px; if(!l.on && d < C.ahead && d > -4){ l.on = true; l.swing = l.last ? .5 : .22; if(sound) sound.strike(l.last ? .5 : .3, d); } if(Math.abs(d) > 70) continue;
    l.lit += ((l.on ? 1 : 0) - l.lit) * Math.min(1, dt * 1.4); l.swing *= Math.exp(-dt * (l.last ? .035 : .16)); l.s.rotation.x = Math.sin(t * 3.4 + l.i) * l.swing; const f = l.lit * (.92 + .08 * Math.sin(t * 9 + l.i * 3) * Math.sin(t * 5.3)); l.glow.material.opacity = f * .62; l.core.material.opacity = f; l.glass.material.emissiveIntensity = f; l.light.power = f * C.power; }
}
export const memo = () => ({ on: all.map(l => l.on) });
export function recall(o){ all.forEach((l, i) => { l.on = !!o.on[i]; }); }
