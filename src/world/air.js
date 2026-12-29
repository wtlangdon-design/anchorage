// world/air.js — what hangs between the trees: low mist along the trail, water coming off the
// leaves, and small things with wings. All of it is a function of where you are and what time it
// is; nothing is stored, nothing draws from the world's random stream, and nothing affects play.
import { laneCentre, baseAt } from "./floor.js?v=33";
let THREE, scene, C, mist = [], drips = null, flies = null, ash = null, thin = false;
const h = n => { const v = Math.sin(n * 91.7 + 11.3) * 43758.5453; return v - Math.floor(v); };

export function initAir(config, deps){ ({ THREE, scene } = deps); C = config.air; }
export function buildAir(){
  if(!C || typeof document === "undefined") return;
  // one soft bank of mist, ragged along the top
  const c = document.createElement("canvas"); c.width = 256; c.height = 128; const g = c.getContext("2d");
  for(let i = 0; i < 46; i++){ const x = 40 + h(i) * 176, y = 74 + (h(i + 50) - .5) * 48, r = 16 + h(i + 90) * 24, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, "rgba(255,255,255,.16)"); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
  const map = new THREE.CanvasTexture(c), M = C.mist;
  for(let i = 0; i < M.count; i++){ const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: Number(M.colour), transparent: true, opacity: 0, depthWrite: false })); s.renderOrder = 3; scene.add(s); mist.push(s); }
  const D = C.drips, dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(D.count * 6), 3));
  drips = new THREE.LineSegments(dg, new THREE.LineBasicMaterial({ color: 0xcfdccb, transparent: true, opacity: D.opacity, depthWrite: false })); drips.frustumCulled = false; scene.add(drips);
  const I = C.insects, ig = new THREE.BufferGeometry(); ig.setAttribute("position", new THREE.BufferAttribute(new Float32Array(I.swarms * I.each * 3), 3));
  const dot = soft => { const c = document.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d"), q = g.createRadialGradient(16, 16, 0, 16, 16, 15); q.addColorStop(0, "#fff"); q.addColorStop(soft, "rgba(255,255,255,.85)"); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); };
  const A = C.ash, ag = new THREE.BufferGeometry(); ag.setAttribute("position", new THREE.BufferAttribute(new Float32Array(A.count * 3), 3)); ash = new THREE.Points(ag, new THREE.PointsMaterial({ map: dot(.55), color: Number(A.colour), size: A.size, transparent: true, opacity: A.opacity, depthWrite: false })); ash.frustumCulled = false; scene.add(ash);
  flies = new THREE.Points(ig, new THREE.PointsMaterial({ map: dot(.3), color: 0xffe2a4, size: I.size, transparent: true, opacity: I.opacity, depthWrite: false })); flies.frustumCulled = false; scene.add(flies);
}
export function updateAir(x, z, y, t, cam, burning, near = 0){
  if(!drips) return;
  const M = C.mist, k0 = Math.round(x / M.every) - (M.count >> 1);
  mist.forEach((s, i) => { const k = k0 + i, mx = k * M.every + Math.sin(t * .05 + k) * M.drift * 4, mz = laneCentre(mx) + (h(k + 300) - .5) * 11;
    s.visible = !thin; const w = M.width * (.7 + h(k + 200) * .6); s.scale.set(w, M.height * (.7 + h(k + 210) * .7), 1); s.position.set(mx, baseAt(mx, mz) + M.height * .28, mz);
    // it thins as you walk into it, so it is always just ahead
    const d = cam ? cam.position.distanceTo(s.position) : 0, f = Math.min(1, Math.max(0, (d - M.near) / 9)) * Math.min(1, Math.max(0, (M.count * M.every * .5 - d) / 10)); s.material.opacity = M.opacity * f * (.6 + .4 * Math.sin(t * .13 + k * 2)); });
  const D = C.drips, p = drips.geometry.attributes.position.array;
  for(let i = 0; i < D.count; i++){ const every = 1.2 + h(i) * 2.6, n = Math.floor(t / every + h(i + 40)), u = t / every + h(i + 40) - n, a = h(n * 1.7 + i * 13) * 6.283, r = 1.2 + Math.sqrt(h(n * 2.3 + i * 7)) * D.radius, dx = x + Math.cos(a) * r, dz = z + Math.sin(a) * r, gy = y - 1.7, yy = gy + D.top - u * every * D.speed, on = yy > gy;
    p.set([dx, on ? yy : -999, dz, dx, on ? yy + D.length : -999, dz], i * 6); }
  drips.geometry.attributes.position.needsUpdate = true;
  // ash, from what is burning behind him: a flake here and there, turning as it falls. Fixed in the air, not to him
  const A = C.ash, f = ash.geometry.attributes.position.array, n = burning ? A.count : A.few + (A.close - A.few) * near * near, W = A.radius * 2, wrap = (v, c) => c + ((v - c) % W + W * 1.5) % W - W / 2;
  for(let i = 0; i < A.count; i++){ const v = A.speed * (.6 + h(i + 21) * .8), yy = A.top - ((t * v + h(i + 31) * A.top) % A.top); f.set(i < n ? [wrap(h(i + 41) * W + t * .16 + Math.sin(t * .7 + i) * .5, x), y - 1.6 + yy, wrap(h(i + 51) * W + Math.sin(t * .53 + i * 2) * .6, z)] : [0, -999, 0], i * 3); }
  ash.geometry.attributes.position.needsUpdate = true; flies.visible = drips.visible = !burning; if(burning) mist.forEach(s => { s.visible = false; });
  const I = C.insects, q = flies.geometry.attributes.position.array, s0 = Math.round(x / I.every) - (I.swarms >> 1) + 1;
  for(let s = 0; s < I.swarms; s++){ const k = s0 + s, sx = k * I.every + h(k) * 6, sz = laneCentre(sx) + (h(k + 5) - .5) * 5, sy = baseAt(sx, sz) + 1.2 + h(k + 9) * .8;
    for(let i = 0; i < I.each; i++){ const a = i * 2.4 + k, w = 1.4 + h(i) * 2.2; q.set([sx + Math.sin(t * w + a) * I.spread * h(i + 3) + Math.sin(t * 5.1 + i) * .06, sy + Math.sin(t * w * .7 + a * 2) * I.spread * .6 * h(i + 7), sz + Math.cos(t * w * .9 + a) * I.spread * h(i + 5)], (s * I.each + i) * 3); } }
  flies.geometry.attributes.position.needsUpdate = true;
}
export function applyDowngrade(){ thin = true; }
