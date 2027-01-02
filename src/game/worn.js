// game/worn.js — what eight hundred turns has done to the crew.
//
// Each time the planet puts one of them back it gets one more thing wrong, and it works from the last
// one, not from the first. So: a back that will not straighten, an arm that has gone on growing, a
// head on the wrong way round, a helmet with no glass in it because there is nothing behind it to look
// out. Nobody in the game says so. Nothing here draws from the world's random numbers.
import { did } from "./mirror.js?v=63";
let THREE = null, S = null, sound = null, surface, laneCentre, scene, figure, crumble, brace, startle, say, T = null, C = null, runner = null, spots = [], clock = 0, next = 30, called = 0;
const h = n => { const v = Math.sin(n * 127.1 + 5.3) * 43758.5453; return v - Math.floor(v); }, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), sm = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// stoop, lean: how far the back has gone, forward and sideways. arms: how long each has grown. neck: metres of it that
// were not there before. tip, nod: how the head hangs. hip: one leg shorter. knee: how far the legs have bowed. lump: how swollen.
const LOOKS = [
  { stoop: .62, lean: .10, arms: [1.34, 1.05], neck: .03, tip: .42, nod: .25, hip: .10, knee: .05, lump: .020 },
  { stoop: .16, lean: -.16, arms: [.80, 1.22], neck: .05, tip: -.12, nod: -.10, hip: -.08, knee: .03, lump: .014, behind: true },
  { stoop: .30, lean: .24, arms: [1.10, 1.42], neck: .15, tip: -.52, nod: .10, hip: .16, knee: .04, lump: .024, shut: true },
  { stoop: .98, lean: -.06, arms: [1.46, 1.40], neck: .06, tip: .16, nod: -.75, hip: .05, knee: .12, lump: .018 },
  { stoop: .40, lean: -.30, arms: [1.24, .72], neck: .08, tip: .66, nod: .05, hip: -.20, knee: .07, lump: .030, shut: true },
  // the commander: hardly anything wrong with her, except how tall she is
  { stoop: .10, lean: .03, arms: [1.10, 1.08], neck: .11, tip: .07, nod: .16, hip: 0, knee: .02, lump: .008 }];

// `low` is for one that is sitting down: only the back and the neck have gone, from a waist nearer the ground
function shape(L, T, stride, low){
  const WAIST = .96, bent = .42, v = new T.Vector3(); return (x, y, z, out = v) => { const s = x < 0 ? 0 : 1, sign = s ? 1 : -1;
    if(low){ const x0 = x, y0 = y, z0 = z; if(y > 1.05) y += L.neck * sm(1.08, 1.22, y); const q = cl((y - .62) / .6, 0, 1.2); if(y > .62){ const a = L.stoop * bent * q * Math.max(sm(.88, 1.04, y), 1 - sm(.10, .24, z)), dy = y - .62; y = .62 + dy * Math.cos(a) - z * Math.sin(a); z = z * Math.cos(a) + dy * Math.sin(a); } x += L.lean * q * q * .30;
      // the hands lie on the table, not in it
      if(y0 > .622 && z0 > .10 && Math.abs(x0) > .112){ y += .116 * sm(.10, .34, z0); z -= .02 * sm(.2, .4, z0); }
      return out.set(x, y, z); }
    if(Math.abs(x) > .205 && y < 1.46 && y > .48){ const k = sm(1.44, 1.30, y), l = (1.44 - y) * (L.arms[s] - 1) * k; y -= l; x += sign * k * .03; z += .10 * k * (1.44 - y) * L.stoop; if(stride) z += Math.sin(stride + s * Math.PI) * (1.44 - y) * .55 * k; }
    else if(y < WAIST){ const d = (WAIST - y) / WAIST; if(stride){ const a = Math.sin(stride + (s ? Math.PI : 0)) * .85, up = Math.max(0, Math.cos(stride + (s ? Math.PI : 0))), ly = WAIST - y; z += Math.sin(a) * ly; y = WAIST - Math.cos(a) * ly + up * .30 * sm(.35, 1, d); z -= up * .22 * sm(.4, 1, d); } x += sign * L.knee * Math.sin(Math.PI * d); z += L.knee * 1.6 * Math.sin(Math.PI * d); y += L.hip * .5 * (s ? 1 - d : -(1 - d)) * .4; }
    if(y > 1.46){ y += L.neck * sm(1.46, 1.60, y); }
    const t = cl((y - WAIST) / .75, 0, 1.25), a = L.stoop * t, dy = y - WAIST;
    if(dy > 0 || Math.abs(x) > .2){ const c = Math.cos(a), q = Math.sin(a), y1 = WAIST + dy * c - z * q, z1 = z * c + dy * q; y = y1; z = z1; x += L.lean * t * t * .8 + x * 0; y += x * L.hip * t; }
    return out.set(x, y, z); };
}
// Asleep on her side, and has been for a long time: the knees drawn up, the back round, one hand under the cheek. For a
// standing figure; turns the whole of it over, so that it lies along x with its front to +z.
export function asleep(g, T = THREE){ return (g.ready || Promise.resolve()).then(() => { const v = new T.Vector3(), turn = (y0, z0, a) => { const c = Math.cos(a), s = Math.sin(a), dy = v.y - y0, dz = v.z - z0; v.y = y0 + dy * c - dz * s; v.z = z0 + dy * s + dz * c; }, neck = g.head.position.clone();
    // how much of a place is arm and not side: below the armpit there is a gap between them, above it they run together.
    // whole: a piece that is all arm (a glove, a cuff)
    const of = (x, y, whole) => whole ? 1 : y < .94 || y > 1.47 ? 0 : y < 1.16 ? (Math.abs(x) > .200 ? 1 : 0) : sm(.160, .245, Math.abs(x)) * sm(1.47, 1.40, y), u = new T.Vector3();
    const f = (x, y, z, whole) => { const s = x < 0 ? -1 : 1, w = of(x, y, whole); v.set(x, y, z); if(y < .99 && !whole){ const k = sm(.56, .42, y); turn(.49, 0, k * (s > 0 ? 1.30 : 1.12)); const q = sm(.99, .80, y); turn(.91, 0, -q * (s > 0 ? .98 : .72)); v.x -= s * q * .035; }
      if(w > 0){ u.copy(v); v.set(x, y, z); turn(1.13, .01, -sm(1.20, 1.06, y) * (s > 0 ? 1.72 : 1.50)); const q = sm(1.46, 1.30, y); turn(1.39, 0, -q * (s > 0 ? .42 : .62)); v.x -= s * q * (s > 0 ? .05 : .09); v.lerpVectors(u, v, w); }
      turn(1.0, 0, sm(1.0, 1.5, y) * .26 * (y < .99 && !whole ? 0 : 1)); return v; };
    g.traverse(o => { if(!o.isMesh || o.parent === g.head) return; const p = o.geometry.attributes.position; o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox, whole = b.min.y > .70 && Math.min(Math.abs(b.min.x), Math.abs(b.max.x)) > .17 && b.min.x * b.max.x > 0; for(let i = 0; i < p.count; i++){ f(p.getX(i), p.getY(i), p.getZ(i), whole); p.setXYZ(i, v.x, v.y, v.z); } p.needsUpdate = true; o.geometry.computeVertexNormals(); o.geometry.computeBoundingSphere(); });
    f(neck.x, neck.y, neck.z); g.head.position.copy(v); g.head.rotation.set(.34, 0, .10); return g; }); }
// Ruin a figure for good. Works once the suit has arrived; look is which of the five.
// `paint(x, y, z, material, up)` may give a colour to lay over the suit at that point, before it is bent.
export function wear(g, look, T = THREE, paint = null, walks = false){
  const L = LOOKS[look % LOOKS.length]; return (g.ready || Promise.resolve()).then(() => {
    if(g.worn) return g; g.worn = L; const f = shape(L, T, 0, g.pose === "sit"), strides = walks ? [0, 1, 2, 3].map(i => shape(L, T, i * Math.PI / 2 + 1e-4)) : [], neck = g.head.position.clone(), to = f(0, neck.y, neck.z, new T.Vector3()).clone();
    if(paint) g.traverse(o => { if(!o.isMesh || !o.geometry.attributes.color) return; const p = o.geometry.attributes.position, n = o.geometry.attributes.normal, c = o.geometry.attributes.color, m = o.material === g.cloth ? "cloth" : g.kinds && g.kinds.get(o.material); for(let i = 0; i < p.count; i++){ const q = paint(p.getX(i), p.getY(i), p.getZ(i), m, n ? n.getY(i) : 0); if(q) c.setXYZ(i, c.getX(i) * q[0], c.getY(i) * q[1], c.getZ(i) * q[2]); } c.needsUpdate = true; });
    g.traverse(o => { if(!o.isMesh) return; if(L.shut && g.visor && o.material === g.visor.material) o.material = g.cloth || o.material; const p = o.geometry.attributes.position, n = o.geometry.attributes.normal, onHead = o.parent === g.head, M = onHead ? [] : strides.map(() => new Float32Array(p.count * 3)); const q1 = new T.Vector3();
      for(let i = 0; i < p.count; i++){ let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const b = L.lump * Math.max(0, Math.sin(x * 23 + 1) * Math.sin(y * 17 + 2) * Math.sin(z * 19 + x * 7) + .25) * (onHead ? .5 : 1); if(n){ x += n.getX(i) * b; y += n.getY(i) * b; z += n.getZ(i) * b; }
        if(onHead) p.setXYZ(i, x - neck.x, y - neck.y + (y > neck.y ? 0 : 0), z - neck.z); else { const q = f(x, y, z), a = q.x, b_ = q.y, c_ = q.z; M.forEach((m, k) => { strides[k](x, y, z, q1); m[i * 3] = q1.x - a; m[i * 3 + 1] = q1.y - b_; m[i * 3 + 2] = q1.z - c_; }); p.setXYZ(i, a, b_, c_); } } if(M.length){ o.geometry.morphAttributes.position = M.map(m => new T.BufferAttribute(m, 3)); o.geometry.morphTargetsRelative = true; o.updateMorphTargets(); o.material.morphTargets = true; o.material.needsUpdate = true; (g.legs = g.legs || []).push(o); } p.needsUpdate = true; o.geometry.computeBoundingSphere(); if(onHead) o.position.set(0, 0, 0); });
    g.head.position.copy(to); g.rest = { x: L.nod + L.stoop * .55, y: L.behind ? Math.PI : 0, z: L.tip }; g.head.rotation.set(g.rest.x, g.rest.y, g.rest.z); return g; });
}
// Where in its stride it is: phase in quarters of a whole one (two steps), and how long the steps are, 0 to 1
export function step(g, phase, k){ if(!g.legs) return; const u = ((phase % 4) + 4) % 4, i = Math.floor(u), f = u - i; for(const o of g.legs) for(let n = 0; n < 4; n++) o.morphTargetInfluences[n] = k * (n === i ? 1 - f : n === (i + 1) % 4 ? f : 0); }
// It breathes, badly, and its head comes round to him in jerks. bearing is where he is from it, in its own terms.
export function stir(g, dt, toX, toZ){
  if(!g.worn) return; g.t = (g.t === undefined ? h(g.id) * 20 : g.t) + dt; const t = g.t, b = Math.sin(t * 1.7) + .5 * Math.sin(t * 2.9 + 1); g.scale.y = 1 + .010 * b; g.rotation.z = .022 * Math.sin(t * .63) + .010 * Math.sin(t * 3.7) * Math.max(0, Math.sin(t * .41));
  let a = Math.atan2(toX, toZ) - g.rotation.y - (g.back ? Math.PI : 0); a = Math.atan2(Math.sin(a), Math.cos(a)); g.want = cl(a, -(g.wide || .95), g.wide || .95); if(!(g.hold > 0)){ g.hold = .35 + h(Math.floor(t * 7)) * 1.5; g.aim = (g.aim || 0) + (g.want - (g.aim || 0)) * (.35 + h(Math.floor(t * 5)) * .5); } g.hold -= dt; g.now = (g.now || 0) + (g.aim - (g.now || 0)) * Math.min(1, dt * 13); g.head.rotation.y = g.rest.y + g.now; g.head.rotation.x = g.rest.x + .03 * b;
}

/* ------------------------------------------------------------ off the trail ---
   There are always some of them near him. Mostly he hears one: a foot dragged through leaves, that
   stops when he stops. Now and then something is standing in the growth until he looks straight at
   it, and then it is gone the other way. And in a few places, if he turns round, there is somebody
   on the trail behind him, where he has just been. */
export function initWorn(config, deps){ ({ THREE, S, sound, surface, laneCentre, scene, figure, crumble, brace, startle, say, words: T } = deps); C = config.worn; spots = []; next = C.shuffle.first; clock = 0; runner = null; }
export function buildWorn(){
  if(!C || typeof document === "undefined" || !figure) return; const L = LOOKS[C.runner];
  // three of it, one for each part of a stride; only one is ever there
  runner = [0, 1, 2, 3].map(i => { const g = figure({ pose: "stand", ruin: true }); g.visible = false; scene.add(g); g.ready.then(() => { const f = shape(L, THREE, i * Math.PI / 2 + .6), neck = g.head.position.clone(), to = f(0, neck.y, neck.z, new THREE.Vector3()).clone(); g.traverse(o => { if(!o.isMesh || o.parent === g.head) return; const p = o.geometry.attributes.position; for(let k = 0; k < p.count; k++){ const q = f(p.getX(k), p.getY(k), p.getZ(k)); p.setXYZ(k, q.x, q.y, q.z); } p.needsUpdate = true; }); g.head.position.copy(to); g.head.rotation.set(L.nod + L.stoop * .5, 0, L.tip); }); return g; });
  spots = C.spots.map((p, i) => ({ ...p, i, state: 0, t: 0, seen: 0, g: null }));
}
const aimAt = (x, z) => { const dx = x - S.px, dz = z - S.pz, d = Math.hypot(dx, dz) || 1; return { d, aim: (dx * Math.cos(S.camYaw) - dz * Math.sin(S.camYaw)) / d, pan: cl((dx * Math.sin(S.camYaw) + dz * Math.cos(S.camYaw)) / d, -1, 1) }; };
const show = (k, x, z, yaw) => runner.forEach((g, i) => { g.visible = i === k; if(i === k){ g.position.set(x, surface(x, z), z); g.rotation.y = yaw; } });
export function updateWorn(dt){ if(S && (S.seat || S.indoors)) return;       // not while he is at the table
 
  for(const p of spots) if(p.lets > 0 && (p.lets -= dt) <= 0) S.held = false;       // the first of these stops him, too
  if(probe.still) return;
  if(!C || !runner || !S.clockStarted && S.px < C.from) return; clock += dt;
  const free = S.px > C.from && S.px < C.to && !(S.quiet > .3) && !S.surveying;
  // feet in the leaves, to one side of him or behind, while he walks; when he stops, they go on for one more
  if(free && S.speed > 1){ next -= dt; if(next <= 0){ next = C.shuffle.every[0] + Math.random() * (C.shuffle.every[1] - C.shuffle.every[0]); if(sound) sound.shuffle(C.shuffle.gain * (.6 + Math.random() * .4), (Math.random() < .5 ? -1 : 1) * (.45 + Math.random() * .5), 2 + (Math.random() * 3 | 0)); if(sound && Math.random() < C.shuffle.voice) setTimeout(() => sound.moan((Math.random() * 6) | 0, C.moan * .45, Math.random() * 1.6 - .8), 2400); } }
  for(const p of spots){ if(p.state === 9) continue;
    if(p.kind === "dart"){
      if(p.state === 0){ if(S.px > p.x - C.dart.ahead && S.px < p.x){ p.state = 1; p.px = p.x; p.pz = laneCentre(p.x) + p.off; } else if(S.px >= p.x) p.state = 9; }
      if(p.state === 1){ const a = aimAt(p.px, p.pz); show(0, p.px, p.pz, Math.atan2(S.px - p.px, S.pz - p.pz)); if(a.aim > C.dart.aim && a.d < C.dart.sees) p.seen += dt; if(p.seen > C.dart.seconds || a.d < C.dart.near || S.px > p.x - 1){ p.state = 2; p.t = 0; const out = Math.sign(p.off); p.vx = p.cross ? .28 : .62; p.vz = out * (p.cross ? -.96 : .78); if(sound) sound.scurry(C.dart.gain * cl(12 / a.d, .3, 1), a.pan); } }
      if(p.state === 2){ p.t += dt; if(p.t > probe.hold) probe.still = true; const v = C.dart.speed * Math.min(1, p.t * 5); p.px += p.vx * v * dt; p.pz += p.vz * v * dt; show(((p.t * C.dart.beat) | 0) % 4, p.px, p.pz, Math.atan2(p.vx, p.vz)); runner.forEach(g => { g.rotation.z = .12 * Math.sin(p.t * 14); }); if(p.t > C.dart.runs * (p.cross ? 1.25 : 1)){ p.state = 9; show(-1, 0, 0, 0); } } }
    else {
      if(p.state === 0 && S.px > p.x){ const x = S.px - C.behind.back, a = aimAt(x, laneCentre(x)); if(a.aim < -.2){ p.g = figure({ pose: "stand", ruin: true }); p.g.position.set(x, surface(x, laneCentre(x)), laneCentre(x)); p.g.rotation.y = Math.PI / 2; scene.add(p.g); wear(p.g, p.look || 0); p.state = 1; if(brace) brace(); if(sound) sound.shuffle(C.shuffle.gain, 0, 3); } }
      else if(p.state === 1){ const q = p.g.position, a = aimAt(q.x, q.z); stir(p.g, dt, S.px - q.x, S.pz - q.z); if(a.aim > .93){ if(!p.seen){ did("behind"); p.first = S.did && S.did.behind === 1; if(startle) startle(.6); if(p.first && T){ say(T.call); S.held = true; p.lets = C.behind.holds; } if(sound) sound.moan(p.i % 6, C.moan, a.pan); } p.seen += dt; S.focusOn = .3; } if(p.seen > (p.first ? C.behind.firstSeconds : C.behind.seconds) || p.seen && a.d < 9 && !(p.first && p.seen < 1.5)){ p.state = 9; crumble(p.g); if(p.first && T){ say(T.fall); if(startle) startle(.5); } } else if(a.d > C.behind.lost && a.aim < 0 || a.d > 60){ p.state = 9; scene.remove(p.g); } } } }
}
// for the ones that stand on the trail (traces.js): once, as he gets near
export const groan = (k, d, pan) => { if(sound && C && clock - called > 4){ called = clock; sound.moan(k % 6, C.moan * cl(14 / d, .25, 1), pan); } };
export const memo = () => ({ gone: spots.map(p => p.state === 9) });
export function recall(o){ spots.forEach((p, i) => { if(o && o.gone && o.gone[i]) p.state = 9; }); }
export const probe = () => ({ g: runner, spots: spots.map(p => [p.kind, p.x, p.state, +p.seen.toFixed(2), p.g && p.g.position.toArray().map(v => +v.toFixed(1)), p.px]), run: runner && runner.map(g => [g.visible, g.children.length, g.position.x]), clock });
