// game/road.js — the way to the supper.
//
// Small things on the way to camp four that all count the same thing, and nobody says so: cups on a log, six of them,
// and then five, and then four, each lot worse made than the last; food left standing outside three tents; four knocks a
// long way off, and a gap where there would be a fifth. And the trees close over (S.dusk): it gets dark for the only time
// on this world, and there is one light ahead. When the supper is over the day comes back.
// Words: story.road. Numbers: config.road. Nothing here draws from the world's random numbers.
import { laneCentre, surface } from "../world/floor.js?v=62";
import { mats, add } from "./homeward.js?v=62";
import * as solid from "../world/solid.js?v=62";

let ring = null, THREE, scene, S, C, T, camps, say, sound, over, rows = [], done = {}, queue = [], t = 0;
const h = (a, b = 0) => { const v = Math.sin(a * 91.7 + b * 47.3 + 2.9) * 43758.5453; return v - Math.floor(v); }, sm = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
export function initRoad(config, story, deps){ ({ THREE, scene, S, say, sound, over } = deps); C = config.road; T = story.road; camps = config.camps_; rows = []; done = {}; queue = []; t = 0; S.dusk = 0; ring = null; }
// A cup, turned; bad is how badly it has been remembered: out of round, leaning, the handle in the wrong place, and at last no way in
function cup(m, bad, i){
  const g = new THREE.Group(), r = .046, pts = [[.001, 0], [r * .8, 0], [r * .92, .012], [r, .09], [r * .94, .092], [r * .86, .016], [.001, .014]], shut = bad > .8; if(shut) pts.splice(3, 4, [r * 1.02, .07], [r * .7, .10], [.001, .104]);
  const q = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 36), p = q.attributes.position; for(let k = 0; k < p.count; k++){ const x = p.getX(k), y = p.getY(k), z = p.getZ(k), a = Math.atan2(z, x), w = 1 + bad * (.22 * Math.sin(a * 2 + i) + .13 * Math.sin(a * 3 + y * 50 + i * 2)); p.setXYZ(k, x * w + bad * y * (h(i, 1) - .5) * .9, y * (1 + bad * .35 * Math.sin(a + i)), z * w + bad * y * (h(i, 2) - .5) * .9); } q.computeVertexNormals(); add(g, q, m, 0, 0, 0);
  const n = bad > .8 && i % 2 ? 2 : 1; for(let k = 0; k < n; k++){ const b = bad * (h(i, 5 + k) - .5) * 1.6; add(g, new THREE.TorusGeometry(.026 * (1 - bad * .3 * h(i, 3)), .0062, 8, 20, bad > .3 ? 5.0 - bad : 6.283), m, r * (1.35 - bad * .5) * Math.cos(k * 2.4), .048 + b * .03, r * 1.35 * Math.sin(k * 2.4), b, k * -2.4, b * .8); }
  g.scale.setScalar(1.35); return g; }
export function buildRoad(){
  if(!C || typeof document === "undefined") return; const K = mats(), pot = new THREE.MeshPhongMaterial({ color: 0x9a9484, specular: 0x555555, shininess: 46, side: THREE.DoubleSide });
  C.cups.forEach((c, k) => { const z = laneCentre(c.x) + c.off, g = new THREE.Group(); g.position.set(c.x, surface(c.x, z), z); g.rotation.y = c.turn; scene.add(g); const L = c.count * .19 + .35; const log = add(g, new THREE.CylinderGeometry(.15, .17, L, 14), K.wood, 0, .34, 0, 0, 0, Math.PI / 2); log.scale.x = .9; for(const s of [-1, 1]) add(g, new THREE.CylinderGeometry(.07, .09, .36, 9), K.wood, s * (L / 2 - .16), .10, 0, .1 * s, 0, 0); add(g, new THREE.BoxGeometry(L - .06, .02, .17), K.wood, 0, .475, 0);
    for(let i = 0; i < c.count; i++){ const u = cup(pot, c.bad, i + k * 10); u.position.set((i - (c.count - 1) / 2) * .19, .486 + (c.down ? .125 : 0), (h(i, k) - .5) * .03); u.rotation.set(c.down ? Math.PI : 0, h(i, k + 3) * (c.bad > .3 ? 6 : .5) + .6, 0); g.add(u); } solid.add(c.x, z, .35, 1); rows.push({ ...c, z, k }); });
  // past so many metres there is nothing: the trees have closed over, and what is left of the sky with them
  ring = new THREE.Mesh(new THREE.SphereGeometry(C.dusk.ring, 32, 20), new THREE.MeshBasicMaterial({ color: 0x030504, side: THREE.BackSide, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false })); ring.visible = false; ring.renderOrder = 1; scene.add(ring);
  // two bowls outside each of the tents at camp three, and nobody has touched them
  const stew = new THREE.MeshPhongMaterial({ color: 0x2c1f12, shininess: 70, specular: 0x5a5046 }), bowl = new THREE.LatheGeometry([[.001, 0], [.045, 0], [.075, .02], [.098, .052], [.094, .053], [.07, .024], [.001, .010]].map(p => new THREE.Vector2(...p)), 32);
  for(const [dx, off, turn] of camps.c3.tents) for(const s of [-1, 1]){ const u = s * .24, v = C.bowls, x = camps.c3.x + dx + Math.cos(turn) * u + Math.sin(turn) * v, z = laneCentre(camps.c3.x + dx) + off - Math.sin(turn) * u + Math.cos(turn) * v, g = new THREE.Group(); g.position.set(x, surface(x, z) + .02, z); g.scale.setScalar(1.25); scene.add(g); add(g, bowl, pot, 0, 0, 0); const f = add(g, new THREE.CircleGeometry(.083, 28), stew, 0, .043, 0, -Math.PI / 2); f.castShadow = false; } }
export function targetRoad(){ if(S.below || S.seat) return null; for(const r of rows){ if(done["cups" + r.k]) continue; const dx = r.x - S.px, dz = r.z - S.pz, d = Math.hypot(dx, dz) || .01; if(d < C.reach && (dx * Math.cos(S.camYaw) - dz * Math.sin(S.camYaw)) / d > .6) return { k: "work", o: { act: () => { done["cups" + r.k] = 1; say(T.cups[r.k]); }, x: r.x, z: r.z }, label: T.prompt }; } return null; }
export function updateRoad(dt){ if(!C) return; t += dt;
  // four of them, and then the length of time there would be a fifth in
  C.knocks.forEach((k, i) => { if(done["knock" + i] || S.below || S.seat || S.px < k.x || S.px > k.x + 40 || over()) return; done["knock" + i] = 1; const near = i > 0; if(sound) sound.need([0, 1, 2, 3].map(n => "sup_knock" + n)); [3, 1, 2, 0].forEach((n, j) => queue.push({ at: t + 1.2 + j * k.every, n: "sup_knock" + n, g: k.gain, hz: k.hz })); if(T.knocks[i]) queue.push({ at: t + 1.2 + 5 * k.every, words: T.knocks[i] }); if(near) queue.push({ at: t + 1.2 + 5 * k.every, start: 1 }); });
  for(const q of queue) if(t >= q.at){ q.gone = 1; if(q.words) say(q.words); else if(q.n && sound){ const a = S.camYaw; sound.play(q.n, { gain: q.g, hz: q.hz, pan: Math.max(-1, Math.min(1, Math.sin(a) * .8)) }); } } queue = queue.filter(q => !q.gone);
  const D = C.dusk, want = over() ? 0 : sm(D.from, D.to, S.px) * (1 - sm(D.back, D.back + 10, S.px)); S.dusk += (want - S.dusk) * (1 - Math.exp(-dt / (want < S.dusk ? D.lifts : D.falls))); if(S.dusk < .002 && !want) S.dusk = 0; if(ring){ const k = S.dusk * (1 - (S.indoors || 0)); ring.visible = k > .01 && !S.below; ring.material.opacity = Math.min(1, k * 1.04); ring.position.set(S.px, surface(S.px, S.pz) + 1.7, S.pz); } }
export const memo = () => done;
export function recall(o){ done = o || {}; }
