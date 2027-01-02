// game/tent.js — the mess tent at camp four: canvas on four sides, a lamp that has to be wound, one way out.
//
// The lamp and the canvas work against each other. While the lamp is up he sees the table and whoever is at
// it. When it runs down the daylight comes through the cloth, and he sees who is outside. A shadow that has
// gone from the canvas is somebody who has come in; nothing says so. supper.js decides who is where.
//
// Places on the canvas are one number, s, in metres round the tent from the middle of the doorway. The
// shadows are the real shapes of the crew, taken once from their bodies. Numbers: config.supper.tent.
import { ask } from "../world/lamp.js?v=63";
import { step } from "./worn.js?v=63";
let THREE, S, C, scene, renderer, sound, g = null, inner = null, flap = null, glow = null, lampAt = null, light = null, key = null, sheet = null, cells = 0;
export const lamp = { charge: .85, shown: .85, held: true, winding: 0 };
export const shades = Array.from({ length: 5 }, () => ({ s: 0, cell: 0, front: 0, power: 0, want: 0, near: 0, go: 0, step: 0, size: 1 }));
let level = {}, open = 1, dark = 0, closed = false;
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), h = n => { const v = Math.sin(n * 91.7 + 3.1) * 43758.5453; return v - Math.floor(v); };
export function initTent(config, deps){ ({ THREE, S, scene, renderer, sound } = deps); C = config.supper.tent; level = config.supper.level; g = null; cells = 0; sheet = null; open = 1; dark = 0; closed = false; Object.assign(lamp, { charge: .85, shown: .85, held: true, winding: 0 }); shades.forEach(q => { q.power = q.want = 0; }); S.indoors = 0; }
export const round = () => 2 * (C.wide + C.deep);
// s to a place on the ground just outside, in the table's own measurements, and which way is in
export function spot(s){ const W = C.wide / 2, D = C.deep / 2, P = round(); s = ((s % P) + P) % P; if(s < W) return [-s, -D]; s -= W; if(s < C.deep) return [-W, -D + s]; s -= C.deep; if(s < C.wide) return [-W + s, D]; s -= C.wide; if(s < C.deep) return [W, D - s]; s -= C.deep; return [W - s, -D]; }

const cloth = () => { const c = document.createElement("canvas"); c.width = c.height = 512; const q = c.getContext("2d"); q.fillStyle = "#8d8468"; q.fillRect(0, 0, 512, 512); for(let i = 0; i < 9000; i++){ q.fillStyle = `rgba(${h(i) > .5 ? "255,246,214" : "0,0,0"},.045)`; q.fillRect(h(i + 1) * 512, h(i + 2) * 512, i % 2 ? 5 : 1, i % 2 ? 1 : 5); }
  for(let i = 0; i < 260; i++){ const x = h(i * 1.7 + 5) * 512, y = h(i * 2.3 + 6) * 512, r = 6 + h(i) * 46, G = q.createRadialGradient(x, y, 0, x, y, r); G.addColorStop(0, "rgba(34,34,16,.055)"); G.addColorStop(1, "rgba(34,34,16,0)"); q.fillStyle = G; q.fillRect(x - r, y - r, r * 2, r * 2); }
  for(const x of [2, 258]){ q.fillStyle = "rgba(20,17,8,.42)"; q.fillRect(x, 0, 3, 512); q.fillStyle = "rgba(20,17,8,.18)"; q.fillRect(x + 14, 0, 2, 512); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; };
export function buildTent(table, wood){
  const W = C.wide / 2, D = C.deep / 2, H = C.eave, R = C.ridge, door = C.door / 2, tex = cloth(), P = round(); g = new THREE.Group(); g.position.copy(table.position); g.rotation.y = table.rotation.y; scene.add(g);
  outer = new THREE.MeshPhongMaterial({ map: tex, emissive: 0x000000, emissiveMap: tex, side: THREE.DoubleSide, shininess: 4, specular: 0x0c0c0a });
  sheet = new THREE.WebGLRenderTarget(25 * CELL, CELL * 2, { depthBuffer: true }); sheet.texture.generateMipmaps = false;
  inner = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { map: { value: tex }, men: { value: sheet.texture }, lampAt: { value: new THREE.Vector3(...C.lampAt) }, lampPower: { value: 1 }, day: { value: 1 }, P: { value: P }, t: { value: 0 }, a: { value: shades.map(() => new THREE.Vector4()) }, b: { value: shades.map(() => new THREE.Vector4()) }, w: { value: shades.map(() => new THREE.Vector4()) } },
    vertexShader: "attribute float s; varying float vs; varying vec3 vp, vn; varying vec2 u; void main(){ vs = s; vp = position; vn = normal; u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform sampler2D map, men; uniform vec3 lampAt; uniform float lampPower, day, P, t; uniform vec4 a[5], b[5], w[5]; varying float vs; varying vec3 vp, vn; varying vec2 u;
      float one(vec2 q, vec3 cell, float soft){ if(q.x < .02 || q.x > .98 || q.y < 0.0 || q.y > .99) return 0.0; float m = 0.0, j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.283; for(int i = 0; i < 9; i++){ float e = float(i) * 2.4 + j; vec2 o = vec2(cos(e), sin(e) * .5) * sqrt((float(i) + .5) / 9.0) * soft * 1.5; vec2 r = clamp(q + o, vec2(.01, .0), vec2(.99, .995)); m += mix(texture2D(men, vec2((r.x + cell.x) / 25.0, r.y)).r, texture2D(men, vec2((r.x + cell.y) / 25.0, r.y)).r, cell.z); } return m / 9.0; }
      void main(){ vec3 c = pow(texture2D(map, u).rgb, vec3(2.2)), L = lampAt - vp; float d2 = dot(L, L), lit = abs(dot(normalize(L), normalize(vn))) / (1.0 + d2 * 1.5) * lampPower;
        float sh = 1.0; if(vs > -1.0) for(int i = 0; i < 5; i++){ if(a[i].z <= 0.0) continue; float x = mod(vs - a[i].x + P * 1.5, P) - P * .5, wd = 1.02 * a[i].w; float y = (vp.y + .02) / (2.04 * a[i].w); x += b[i].z * (y - .2); vec2 q = vec2(x * b[i].x / wd + .5, y); sh *= 1.0 - a[i].z * one(q, w[i].xyz, b[i].w); }
        float stain = .84 + .16 * sin(vp.x * 1.1 + 2.0 * sin(vp.y * .9 + vp.z * .7)) * sin(vp.z * 1.3 + vp.y * 1.7), leaf = .74 + .26 * sin(vp.x * 2.3 + 1.7 * sin(vp.y * 1.9 + t * .23) + vp.z * 2.9) * sin(vp.y * 3.1 + 1.3 * sin(vp.x * 1.4 - t * .17)), low = smoothstep(-.2, 1.1, vp.y);
        vec3 o = c * stain * (vec3(1.0, .60, .27) * lit * 1.5 + vec3(.62, .66, .40) * day * leaf * (.45 + .55 * low) * (vs > -1.0 ? sh : .8)); gl_FragColor = vec4(o, 1.0);
        #include <tonemapping_fragment>
        #include <encodings_fragment>
      }` });
  // a piece of canvas between two points of the plan, from below the leaves to the eave; the cloth hangs in a little
  const wall = (x0, z0, x1, z1, s0, top0 = H, top1 = H, into = g, ox = 0, oz = 0) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(3, Math.round(l * 7)), k = 12, geo = new THREE.PlaneGeometry(1, 1, n, k), p = geo.attributes.position, uv = geo.attributes.uv, s = new Float32Array(p.count), nx = -(z1 - z0) / l, nz = (x1 - x0) / l; for(let i = 0; i < p.count; i++){ const a = p.getX(i) + .5, b = p.getY(i) + .5, y = -.35 + b * ((top0 + (top1 - top0) * a) + .35), sag = .05 * Math.sin(b * Math.PI) * Math.sin(a * Math.PI) + .022 * Math.sin(a * l * 5 + b * 2) * b * (1 - b) * 4; s[i] = s0 + a * l; p.setXYZ(i, x0 + (x1 - x0) * a + nx * sag - ox, y, z0 + (z1 - z0) * a + nz * sag - oz); uv.setXY(i, s[i] / 1.7, y / 1.7); } geo.setAttribute("s", new THREE.BufferAttribute(s, 1)); geo.computeVertexNormals(); both(geo, into); };
  const both = (geo, into) => { const i = new THREE.Mesh(geo, inner), o = new THREE.Mesh(geo, outer); for(const m of [i, o]) into.add(m); o.castShadow = o.receiveShadow = true; skins.push([i, o]); };
  skins = []; wall(-door, -D, -W, -D, door); wall(-W, -D, -W, D, W); wall(-W, D, W, D, W + C.deep); wall(W, D, W, -D, W + C.deep + C.wide); wall(W, -D, door, -D, P - W); 
  // the ends up to the ridge, the lintel over the door, and the roof, which takes no shadows
  const tri = pts => { const b = new THREE.BufferGeometry(); b.setAttribute("position", new THREE.Float32BufferAttribute(pts.flat(), 3)); b.setAttribute("uv", new THREE.Float32BufferAttribute(pts.map(q => [(q[0] + q[2]) / 1.7, q[1] / 1.7]).flat(), 2)); b.setAttribute("s", new THREE.Float32BufferAttribute(pts.map(() => -9), 1)); b.computeVertexNormals(); both(b, g); };
  for(const x of [-W, W]) tri([[x, H, -D], [x, H, D], [x, R, 0]]);
  for(const z of [-D, D]){ const n = 16, k = 8, geo = new THREE.PlaneGeometry(1, 1, n, k), p = geo.attributes.position, uv = geo.attributes.uv, s = new Float32Array(p.count).fill(-9), e = z * 1.10; for(let i = 0; i < p.count; i++){ const a = p.getX(i) + .5, b = p.getY(i) + .5; p.setXYZ(i, -W - .12 + a * (C.wide + .24), R + (H - .06 - R) * b - .10 * Math.sin(b * Math.PI) * (.55 + .45 * Math.sin(a * Math.PI)), e * b); uv.setXY(i, a * C.wide / 1.7, b * 1.4); } geo.setAttribute("s", new THREE.BufferAttribute(s, 1)); geo.computeVertexNormals(); both(geo, g); }
  // the way in: a flap hung from one side, tied back until he sits down
  flap = new THREE.Group(); flap.position.set(-door, 0, -D); g.add(flap); wall(door, -D, -door, -D, P - door, H - .02, H - .02, flap, -door, -D);
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0, to = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; to.add(o); return o; };
  for(const x of [-W + .06, W - .06]) add(new THREE.CylinderGeometry(.035, .042, R + .2, 10), wood, x, R / 2, 0); add(new THREE.CylinderGeometry(.03, .03, C.wide, 8), wood, 0, R - .03, 0, 0, 0, Math.PI / 2); for(const x of [-W, W]) for(const z of [-D, D]) add(new THREE.CylinderGeometry(.026, .03, H + .1, 8), wood, x, H / 2, z);
  const rope = new THREE.MeshPhongMaterial({ color: 0x3a3122 }); for(const x of [-W, W]) for(const z of [-D, D]){ const a = new THREE.Vector3(x, H, z), b = new THREE.Vector3(x * 1.30, 0, z * 1.42), l = a.distanceTo(b), r = add(new THREE.CylinderGeometry(.008, .008, l, 5), rope, 0, 0, 0); r.position.copy(a).add(b).multiplyScalar(.5); r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize()); }
  // the lamp: a clockwork one, with a key in the side of it
  const L = new THREE.Group(); L.position.set(C.lampAt[0], C.lampAt[1] - .235, C.lampAt[2]); g.add(L); const brass = new THREE.MeshStandardMaterial({ color: 0x8a6a34, roughness: .42, metalness: .75 }), lathe = (pts, m) => { const o = new THREE.Mesh(new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(...q)), 36), m); L.add(o); return o; };
  lathe([[0, 0], [.078, 0], [.080, .012], [.066, .024], [.062, .100], [.068, .112], [.040, .124], [.034, .140], [.044, .150], [0, .150]], brass); glow = new THREE.MeshBasicMaterial({ color: 0xffb060 }); add(new THREE.CylinderGeometry(.007, .010, .040, 8), glow, 0, .200, 0, 0, 0, 0, L);
  const glass = lathe([[.040, .150], [.054, .185], [.055, .225], [.040, .270], [.030, .300]], new THREE.MeshStandardMaterial({ color: 0xffe2b8, transparent: true, opacity: .20, roughness: .1, depthWrite: false, side: THREE.DoubleSide })); glass.renderOrder = 2; lathe([[.030, .298], [.038, .302], [.036, .318], [.012, .330], [0, .330]], brass); for(let i = 0; i < 3; i++){ const a = i / 3 * 6.283 + .5; add(new THREE.CylinderGeometry(.003, .003, .16, 5), brass, Math.cos(a) * .060, .226, Math.sin(a) * .060, 0, 0, 0, L); }
  key = new THREE.Group(); key.position.set(0, .062, -.064); L.add(key); add(new THREE.CylinderGeometry(.005, .005, .034, 8), brass, 0, 0, -.015, Math.PI / 2, 0, 0, key); for(const s of [-1, 1]) add(new THREE.TorusGeometry(.012, .0038, 6, 16), brass, s * .015, 0, -.034, 0, 0, 0, key);
  g.updateMatrixWorld(true); const v = new THREE.Vector3(...C.lampAt).applyMatrix4(g.matrixWorld); lampAt = v; light = ask({ x: v.x, y: v.y + .02, z: v.z, colour: 0xffa552, power: 0, reach: C.reach, weight: 3 }); fit(false); look();
}
// each of them in five pictures: four parts of a stride, from the side, and one from the front
const CELL = 128, LONG = .62, METRES = 1.85;
let skins = [], outer = null;
// the shape of somebody, from the side and from the front, to be a shadow. n is which of them
export function shape(n, body){ if(!sheet || !renderer) return; const s = new THREE.Scene(), was = body.parent, vis = body.visible, p = body.position.clone(), r = body.rotation.clone(), rt = renderer.getRenderTarget(), auto = renderer.autoClear, sm = renderer.shadowMap.autoUpdate, cam = new THREE.OrthographicCamera(-.51, .51, 2.04, 0, .1, 10), c0 = renderer.getClearColor(new THREE.Color()).clone(), a0 = renderer.getClearAlpha();
  s.overrideMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, morphTargets: true }); s.add(body); body.visible = true; body.position.set(0, 0, 0); cam.position.set(0, 0, 4); renderer.setRenderTarget(sheet); renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; renderer.setClearColor(0x000000, 1); sheet.scissorTest = true;
  for(let k = 0; k < 5; k++){ const x = (n * 5 + k) * CELL; step(body, k, k < 4 ? LONG : 0); sheet.viewport.set(x, 0, CELL, CELL * 2); sheet.scissor.set(x, 0, CELL, CELL * 2); renderer.setRenderTarget(sheet); body.rotation.set(0, k > 3 ? 0 : Math.PI / 2, 0); renderer.clear(); renderer.render(s, cam); }
  step(body, 0, 0); renderer.setRenderTarget(rt); renderer.autoClear = auto; renderer.shadowMap.autoUpdate = sm; renderer.setClearColor(c0, a0); body.position.copy(p); body.rotation.copy(r); body.visible = vis; if(was) was.add(body); cells++; }
export const shut = v => { if(v !== closed){ closed = v; if(sound) sound.play("sup_flap", { gain: level.flap }); } };
// the key is not in it until he puts it there; until then it is burning on what it has left
export function fit(v){ if(key) key.visible = v; if(!v) Object.assign(lamp, { charge: C.low, shown: C.low, held: true }); }
export function wind(by){ lamp.held = false; lamp.winding = .75; if(sound) sound.play("sup_wind", { gain: level.wind, rate: by ? .82 : 1 }); }
const local = (x, z) => { const dx = x - g.position.x, dz = z - g.position.z, c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y); return [dx * c - dz * s, dx * s + dz * c]; };
export const inside = () => { if(!g) return false; const [x, z] = local(S.px, S.pz); return Math.abs(x) < C.wide / 2 && Math.abs(z) < C.deep / 2; };
// how far in from the doorway he is
export const fromDoor = () => g ? local(S.px, S.pz)[1] + C.deep / 2 : 99;
// what stops him: four walls with a doorway in one, and the table
export function blocked(x, z){ if(!g || Math.hypot(x - g.position.x, z - g.position.z) > 6) return false; const [u, v] = local(x, z), [u0, v0] = local(S.px, S.pz), W = C.wide / 2, D = C.deep / 2, b = .24, door = C.door / 2 - .08, hit = (p, q) => { const ap = Math.abs(p), aq = Math.abs(q); return ap < W + b && aq < D + b && (ap > W - b || aq > D - b) && !(q < 0 && ap < door && ap < W - b && !closed) || ap < 1.30 && aq < .60; };
  if(closed && v < v0 && v > -D && v < -D + C.keepsBack && Math.abs(u) < C.door) return true;      // shut: he will not go right up to it
  return hit(u, v) && !hit(u0, v0); }
function look(){ const k = lamp.shown, f = k > 0 ? k * (1 - (1 - cl(k * 2.4)) * .5 * Math.abs(Math.sin(performance.now() * .021) * Math.sin(performance.now() * .0137))) : 0; light.power = f * C.power; glow.color.setRGB(1.6 * f + .03, .8 * f + .01, .32 * f); inner.uniforms.lampPower.value = f * C.onCanvas; }
export function updateTent(dt, seated, dt0){
  if(!g) return; const here = Math.hypot(S.px - g.position.x, S.pz - g.position.z) < 45; g.visible = here; { const k = S.dusk || 0; outer.emissive.setRGB(1.0 * k * C.canvas, .47 * k * C.canvas, .13 * k * C.canvas); } if(!here){ if(S.indoors && !S.below){ S.indoors = 0; } light.power = 0; return; }
  const ins = inside(), want = ins ? (closed ? 1 : C.halfDark) : 0; dark += (want - dark) * (1 - Math.exp(-dt * (want > dark ? 1.5 : 3))); if(dark < .004) dark = 0; S.indoors = dark;
  for(const [i, o] of skins){ i.visible = ins; o.visible = true; o.material.visible = true; o.visible = !ins || !closed; if(ins && !closed) o.visible = false; }
  open += ((closed ? 0 : 1) - open) * (1 - Math.exp(-dt * 5)); flap.rotation.y = open * 1.95 + Math.sin(performance.now() * .0011) * .02 * (1 - open);
  // it runs down, unless somebody is winding it
  if(lamp.winding > 0){ lamp.winding -= dt; lamp.charge = cl(lamp.charge + dt * C.windRate); key.rotation.z += dt * 9; } else if(!lamp.held) lamp.charge = cl(lamp.charge - dt / C.lasts); lamp.shown += (cl(lamp.charge * 1.5) - lamp.shown) * (1 - Math.exp(-dt * 6)); look();
  const U = inner.uniforms; U.t.value += dt; U.day.value = C.day * (1 - .55 * cl(lamp.shown * 1.2)) * (closed ? 1 : 1.4);
  shades.forEach((q, i) => { q.power += (q.want - q.power) * (1 - Math.exp(-dt * (q.want > q.power ? 1.4 : 2.6))); if(q.power < .01 && !q.want) q.power = 0; q.s += q.go * dt; const walk = Math.abs(q.go) > .05 ? 1 : 0; if(walk) q.step += dt * Math.abs(q.go) / METRES * 4; const lurch = walk * Math.sin(q.step * Math.PI / 2), u = q.step % 4, f0 = Math.floor(u), n5 = q.cell * 5; if(walk || !q.front) U.w.value[i].set(n5 + f0, n5 + (f0 + 1) % 4, walk ? u - f0 : 0, 0); else U.w.value[i].set(n5 + 4, n5 + 4, 0, 0); U.a.value[i].set(q.s, 0, q.power, q.size * (1 + q.near * .16 + walk * .010 * Math.abs(lurch))); U.b.value[i].set(q.go < 0 ? -1 : 1, 0, (q.lean || 0) + lurch * .018 + .012 * Math.sin(U.t.value * .8 + i * 2), .030 * (1 - q.near) + .006); });
}
// the flame dips, for a moment
export function gutter(){ lamp.shown *= .12; }
export const probe = () => ({ inside: g && inside(), closed, dark: +dark.toFixed(2), charge: +lamp.charge.toFixed(2), shades: shades.map(q => [+q.s.toFixed(1), +q.power.toFixed(2)]), cells });
