// player/slide.js — ground too steep to run down: he loses his footing and goes down it.
//
// Three places on the trail drop away like this. Walk off the edge of one and he slides, on his
// back, gathering speed; pushing left or right steers, looking about is still his, and it ends
// when the ground levels out. Numbers: config.player.slide. The physics is here and pure
// (slide.test.js runs it over the real ground); what it looks and sounds like is at the bottom.
let C, heightAt, blocked, climb, THREE, scene, cam, sound, S, on = false, vx = 0, vz = 0, low = 0, roll = 0, t = 0, bits = [], hiss = null;
export function initSlide(config, deps){ ({ heightAt, blocked, THREE, scene, cam, sound, S } = deps); C = config.player.slide; climb = config.player.maxClimbGrade; on = false; vx = vz = low = roll = t = 0; bits = []; }
export const sliding = () => on;
// which way is down from here, and how steep
function down(x, z){ const e = C.feel, gx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), gz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e), g = Math.hypot(gx, gz) || 1e-9; return { x: -gx / g, z: -gz / g, g }; }
// He is walking along (wx, wz), a unit vector. Is this where his feet go?
export function tryStart(wx, wz, speed){
  if(on || !C) return on; const here = heightAt(S.px, S.pz), a = down(S.px + wx * C.feel, S.pz + wz * C.feel); if(a.g < C.starts || a.x * wx + a.z * wz < .35) return false;
  if(here - heightAt(S.px + a.x * C.ahead, S.pz + a.z * C.ahead) < C.drop) return false;
  on = true; t = 0; vx = wx * speed; vz = wz * speed; start(); return true;
}
// steer is -1 to 1, across the way he is facing
export function tickSlide(dt, sx, sz){
  if(!on) return; for(let left = Math.min(dt, .25); left > 1e-6; left -= .02){ const h = Math.min(.02, left); t += h; const a = down(S.px, S.pz), pull = C.pull * a.g / Math.sqrt(1 + a.g * a.g), v = Math.hypot(vx, vz) || 1e-9, drag = (C.scrape + C.air * v) * h;
    const nx = -vz / v, nz = vx / v, push = (sx * nx + sz * nz) * C.steer * h; vx += a.x * pull * h + nx * push; vz += a.z * pull * h + nz * push; const v2 = Math.hypot(vx, vz) || 1e-9, k = Math.max(0, Math.min(C.top, v2) - drag) / v2; vx *= k; vz *= k;
    const y = heightAt(S.px, S.pz), can = (x, z) => { const r = Math.hypot(x - S.px, z - S.pz); return r < 1e-6 || (!(blocked && blocked(x, z)) && (heightAt(x, z) - y) / r <= climb); }, x = S.px + vx * h, z = S.pz + vz * h;
    if(can(x, z)){ S.px = x; S.pz = z; } else if(can(x, S.pz)){ S.px = x; vz *= .6; } else if(can(S.px, z)){ S.pz = z; vx *= .6; } else { vx *= .3; vz *= .3; }
    if((down(S.px, S.pz).g < C.ends && Math.hypot(vx, vz) < C.up) || (t > .5 && Math.hypot(vx, vz) < .4)){ on = false; stop(); break; } }
}
export const speed = () => on ? Math.hypot(vx, vz) : 0;

/* ------------------------------------------------- what it looks and sounds like --- */
function start(){ if(sound && sound.scrape) hiss = sound.scrape(); if(!THREE || !scene || bits.length) return;
  const g = new THREE.PlaneGeometry(.09, .05), m = [0x5a3a1c, 0x3b2a18, 0x6a5a2a].map(c => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide })); for(let i = 0; i < C.bits; i++){ const b = new THREE.Mesh(g, m[i % 3]); b.visible = false; b.userData = { life: 0 }; scene.add(b); bits.push(b); } }
function stop(){ if(hiss) hiss.stop(); hiss = null; }
export const drop = () => low;      // how far his eyes have come down
export function dress(dt){          // after the camera has been put where it goes
  const v = speed(), want = on ? 1 : 0; low += (want - low) * Math.min(1, dt * (on ? 5 : 3.2)); const side = on ? (vx * Math.sin(S.camYaw) + vz * Math.cos(S.camYaw)) / C.top : 0; roll += (side * C.lean - roll) * Math.min(1, dt * 4); if(Math.abs(roll) > 1e-4) cam.rotateZ(-roll); if(on) cam.position.y += (Math.sin(t * 31) + Math.sin(t * 47)) * C.shake * v / C.top; if(hiss) hiss.level(v / C.top);
  for(const b of bits){ const u = b.userData; if(u.life <= 0){ if(on && v > 2 && Math.random() < dt * 9){ const a = Math.random() * 6.28; b.position.set(S.px + vx * .16 + Math.cos(a) * .7, heightAt(S.px, S.pz) + .1, S.pz + vz * .16 + Math.sin(a) * .7); u.v = [vx * .9 + (Math.random() - .5) * 3, 1.6 + Math.random() * 2.2, vz * .9 + (Math.random() - .5) * 3]; u.life = .9; b.visible = true; } continue; }
    u.life -= dt; if(u.life <= 0){ b.visible = false; continue; } u.v[1] -= 7 * dt; b.position.x += u.v[0] * dt; b.position.y = Math.max(heightAt(b.position.x, b.position.z) + .03, b.position.y + u.v[1] * dt); b.position.z += u.v[2] * dt; b.rotation.x += dt * 9; b.rotation.y += dt * 6; }
}
