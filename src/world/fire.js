// world/fire.js — the burn, seen from inside it.
//
// The trail goes to ash behind the dawn. He is never there when it does: the burn follows him
// at his own pace. This is for the one time we stay behind and watch. The front is a single
// number, uFire (world/floor.js), and the leaves, the bark and the ground all read it in their
// shaders; everything here is what is IN the air: flame, smoke, sparks and the light of them.
// Nothing is built until it is first asked for, and nothing draws from the world's random numbers.
import { laneCentre, surface, setFire } from "./floor.js?v=41";
import { ask } from "./lamp.js?v=41";
let THREE, scene, C, R, S_ = null, flames = [], smoke = [], sparks = null, light = null, wide = 1, fog0 = null, dens0 = 0;
const h = n => { const v = Math.sin(n * 91.7 + 4.1) * 43758.5453; return v - Math.floor(v); }, mix = (a, b, t) => a + (b - a) * t, sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export function initFire(config, deps){ ({ THREE, scene } = deps); C = config.fire; R = config.render; light = ask({ x: 0, y: 0, z: 0, colour: 0xff7a28, power: 0, reach: 38, weight: 3 }); }
function tongue(seed){
  const c = document.createElement("canvas"); c.width = 128; c.height = 256; const g = c.getContext("2d"); g.globalCompositeOperation = "lighter";
  for(let i = 0; i < 46; i++){ const t = h(i + seed), y = 186 - t * 150, w = (1 - t) * 27 + 5, x = 64 + (h(i + seed + 50) - .5) * w * 1.5 + Math.sin(t * 7 + seed) * 12 * t, q = g.createRadialGradient(x, y, 0, x, y, w); q.addColorStop(0, `rgba(255,${Math.round(190 - t * 110)},${Math.round(90 - t * 80)},.20)`); q.addColorStop(1, "rgba(200,40,0,0)"); g.fillStyle = q; g.save(); g.translate(x, y); g.scale(1, 1.9); g.translate(-x, -y); g.beginPath(); g.arc(x, y, w, 0, 7); g.fill(); g.restore(); }
  return new THREE.CanvasTexture(c);
}
function puff(){ const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"); for(let i = 0; i < 30; i++){ const x = 64 + (h(i) - .5) * 60, y = 64 + (h(i + 40) - .5) * 60, r = 14 + h(i + 80) * 22, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, "rgba(255,255,255,.13)"); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.fillRect(0, 0, 128, 128); } return new THREE.CanvasTexture(c); }
function build(){
  const T = [0, 100, 200].map(tongue), P = puff(); S_ = new THREE.Group(); scene.add(S_);
  for(let i = 0; i < C.flames + C.extra; i++){ const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T[i % 3], blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); s.center.set(.5, .20); S_.add(s); flames.push(s); }
  for(let i = 0; i < C.smoke; i++){ const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: P, color: 0x2a201a, depthWrite: false, transparent: true, opacity: 0 })); s.renderOrder = 2; S_.add(s); smoke.push(s); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(C.sparks * 3), 3)); const c = document.createElement("canvas"); c.width = c.height = 32; { const q = c.getContext("2d"), r = q.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, "rgba(255,240,200,1)"); r.addColorStop(.4, "rgba(255,140,40,.8)"); r.addColorStop(1, "rgba(255,80,0,0)"); q.fillStyle = r; q.fillRect(0, 0, 32, 32); }
  sparks = new THREE.Points(g, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: .11, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); sparks.frustumCulled = false; S_.add(sparks);
}
// The front itself, standing at x = front, `live` 0 to 1 how much of it there is.
function draw(front, live, x, t){
  if(!S_) build(); S_.visible = true;
  flames.forEach((s, i) => { const side = (h(i) - .5) * 2, z = laneCentre(front) + side * C.width * (1 + (wide - 1) * .55), fx = front + (h(i + 300) - .62) * 7 * wide, beat = t * (5 + h(i + 9) * 4) + i, big = (.5 + h(i + 20)) * (.45 + .55 * Math.min(1, Math.abs(side) * 5)) * C.height * (1 + (wide - 1) * .8) * (.8 + .25 * Math.sin(beat) + .12 * Math.sin(beat * 2.7)) * live;
    s.visible = big > .05 && (i < C.flames || wide > 1.5); s.position.set(fx, surface(fx, z) - .1, z); s.scale.set(big * (.62 + .1 * Math.sin(beat * 1.3)) * (i % 2 ? 1 : -1), big, 1); s.material.opacity = C.bright * live / (1 + (wide - 1) * C.dimmer) * sm(1.5, 7, Math.abs(fx - x)) * (.7 + .3 * h(i + 90)); });
  smoke.forEach((s, i) => { const u = (t * (.10 + h(i) * .07) + h(i + 5)) % 1, z = laneCentre(front) + (h(i + 60) - .5) * 26 * wide, gx = front - 5 + (h(i + 70) - .5) * 9 - u * 4; s.position.set(gx, surface(gx, z) + 2 + u * 9, z); const w = (5 + u * 9) * wide; s.scale.set(w, w, 1); s.material.opacity = Math.sin(u * Math.PI) * .75 * (.35 + .65 * live); });
  const p = sparks.geometry.attributes.position; for(let i = 0; i < C.sparks; i++){ const u = (t * (.22 + h(i) * .3) + h(i + 7)) % 1, z = laneCentre(front) + (h(i + 11) - .5) * C.width * 2; p.setXYZ(i, front + (h(i + 13) - .5) * 8 + u * 5 + Math.sin(t * 2 + i) * .4, surface(front, z) + u * u * 9 + .2, z + Math.sin(t * 1.7 + i * 2) * .5); } p.needsUpdate = true; sparks.material.opacity = live;
  light.x = front + 1; light.z = laneCentre(front); light.y = surface(front, light.z) + 3; light.power = live * C.light * (wide > 1.5 ? 1.5 : 1) * (.85 + .15 * Math.sin(t * 11) + .10 * Math.sin(t * 23));
}
// Over him, and past, and the black afterwards (game/crossing.js). hot and dead are how much of the
// air is fire and how much is ash; thin is how much of the haze is left.
const HOT = 0x7a3512, DEAD = 0x4a4642;
export function stand(front, live, x, t, size, hot, dead, thin){
  if(!C) return; base(); setFire(front); if(live > .01){ wide = size; draw(front, live, x, t); wide = 1; } else rest();
  scene.fog.color.copy(fog0).lerp(new THREE.Color(HOT), hot * .8).lerp(new THREE.Color(DEAD), dead); scene.fog.density = dens0 * thin;
}
export function clearAir(){ if(fog0) scene.fog.density = dens0; }
const rest = () => { if(S_ && S_.visible){ S_.visible = false; light.power = 0; } };
const base = () => { if(!fog0){ fog0 = scene.fog.color.clone(); dens0 = scene.fog.density; } };
// In the film: k is 0..1 through the shot, and it goes right through where the camera stands.
export function burn(k, x, t){
  if(!C) return -1; base(); const front = mix(x - C.from, x + C.to, Math.min(1, k / C.passes)), live = 1 - sm(C.passes * .86, C.passes * 1.12, k); setFire(front); draw(front, live, x, t);
  const near = sm(26, 4, Math.abs(front - x)) * live, done = 1 - live; scene.fog.color.copy(fog0).lerp(new THREE.Color(0x5a2a10), Math.max(near, .35 * live * sm(0, .15, k))).lerp(new THREE.Color(0x2c2826), done); scene.fog.density = dens0 * (1 + near * .5);
  return front;
}
// While he plays: it is really there. Black behind the front, flame at it, and before he can see
// it the air going orange and the sound, further off and then not.
let heard = 0;
export function approach(near, front, x, t, sound){
  if(!C) return; base(); setFire(Number.isFinite(front) ? Math.max(front, -9e4) : -1e5);
  if(Math.abs(front - x) < C.seen) draw(front, 1, x, t); else rest();
  scene.fog.color.copy(fog0).lerp(new THREE.Color(0x6a3416), sm(C.startsAt, 1, near) * C.tint);
  while(heard < C.heardAt.length && near >= C.heardAt[heard]){ sound.fire(.18 + heard * .22, 420 + heard * 900); heard++; } while(heard > 0 && near < C.heardAt[heard - 1] - .12) heard--;
}
export function quench(){ setFire(-1e5); rest(); if(fog0){ scene.fog.color.copy(fog0); scene.fog.density = dens0; } heard = 0; }
