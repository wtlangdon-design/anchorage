// game/burrow.js — a hole in the ground, and what is asleep in it.
//
// WHAT IS ABOVE THE GROUND COMES BACK WRONG. WHAT IS UNDER IT STAYS TRUE. The ashwaiters dig in and let the fire go
// over, so they are never burned and never put back: the one thing on this planet that is not a copy. Nobody says so.
// The wall's tune has gone a little further wrong with every fire, and the only place it was ever written down where
// the fire could not get at it is down here, on three days, eighty-eight apart. The first is the one it began with.
//
// It is never dangerous. It breathes, about once in nine seconds; if he stands and looks at it, it opens an eye.
// The room is built under the hole, config.burrow.depth metres down, and closed all round: floor() says what he is
// standing on while he is in it (S.below), and main.js hands that to whatever asks for the ground.
// Words: story.burrow. Numbers: config.burrow. Nothing here draws from the world's random numbers.
import { laneCentre, surface } from "../world/floor.js?v=63";
import { mats, add, halo } from "./homeward.js?v=63";
import { ask } from "../world/lamp.js?v=63";
import { write } from "../world/hand.js?v=63";
import * as solid from "../world/solid.js?v=63";
import { stalk } from "./gates.js?v=63";
import { did } from "./mirror.js?v=63";
import * as creatures from "../world/creatures.js?v=63";

let THREE, scene, S, cam, G, sound, say, file, draw = null, pelt = null, cloth = null, dens = [];
const h = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + 9.3) * 43758.5453; return v - Math.floor(v); };
// more: the other holes, each { C, T, dress, things, tick } (sleeper.js)
export function initBurrow(config, story, deps){ ({ THREE, scene, S, cam, sound, say, file, draw } = deps); pelt = null; G = config.gates.tune; S.below = 0; dens = config.burrow ? [{ C: config.burrow, T: story.burrow, dress: deps.first && deps.first.dress, extra: deps.first && deps.first.things }, ...(deps.more || [])].map((d, i) => den(d, i + 1)) : []; }
const down_ = () => dens[(S && S.below || 0) - 1] || null;
export const buildBurrow = () => dens.forEach(d => d.build());
export const under = () => dens[0] && dens[0].room();
export const targetBurrow = () => { const d = down_(); if(d) return d.target(); for(const q of dens){ const t = q.target(); if(t) return t; } return null; };
export const floor = () => { const d = down_(); return d ? d.floor() : null; };
export const here = () => { const d = down_(); return d && d.api; };
export const blocked = (x, z) => { const d = down_(); return !!d && d.blocked(x, z); };
export const updateBurrow = dt => dens.forEach(d => d.update(dt));
export const memo = () => ({ ...dens[0].memo(), more: dens.slice(1).map(d => d.memo()) });
export function recall(o){ if(!o) return; dens.forEach((d, i) => d.recall(i ? (o.more || [])[i - 1] : o)); }
export const probe = i => dens[i || 0].probe();
export const go = i => dens[i].go();
const tex = (n, u, v) => { const t = new THREE.TextureLoader().load(`assets/textures/${n}_diff.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(u, v); t.encoding = THREE.sRGBEncoding; return t; };
const rough = (geo, k, f) => { const p = geo.attributes.position; for(let i = 0; i < p.count; i++){ const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + k * (Math.sin(x * f + 1.3 * Math.sin(z * f * .7)) * Math.sin(y * f * 1.2 + 2) + .5 * Math.sin(x * f * 2.3 + z * f * 1.9)); p.setXYZ(i, x * n, y * n, z * n); } geo.computeVertexNormals(); return geo; };

// WHAT IS OUTSIDE, FROM INSIDE. Not a picture of leaves: as he goes down, the real place is looked at once from the mouth of
// the hole, and what he sees through it is that, by the direction he is looking in, so it slides behind the edge as he moves.
const WIDE = 112, SEES = 768;
function pane(){ const colour = new THREE.Color(1, 1, 1), m = new THREE.ShaderMaterial({ uniforms: { view: { value: null }, tint: { value: colour }, fire: { value: 0 }, into: { value: new THREE.Matrix3() }, k: { value: 1 / Math.tan(WIDE * Math.PI / 360) }, t: { value: 0 } }, side: THREE.DoubleSide,
    vertexShader: "varying vec3 way; varying vec2 q; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); way = w.xyz - cameraPosition; q = uv - .5; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: "uniform sampler2D view; uniform vec3 tint; uniform mat3 into; uniform float k, t, fire; varying vec3 way; varying vec2 q; float n1(vec2 p){ vec2 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7)), dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7)), dot(i + 1.0, vec2(127.1, 311.7)))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); } void main(){ vec3 d = into * normalize(way); vec2 u = d.xy / max(.05, -d.z) * k * .5 + .5; u += vec2(sin(t * .7 + u.y * 9.0), sin(t * .9 + u.x * 7.0)) * .0016; vec3 c = vec3(0.0); for(int i = 0; i < 5; i++){ float a = float(i) * 2.4; c += texture2D(view, clamp(u + vec2(cos(a), sin(a)) * .0011 * float(i), .002, .998)).rgb; } c /= 5.0; if(fire > .001){ vec2 p = vec2(u.x * 9.0, u.y * 4.0 - t * 3.4); p.x += (n1(p * .7 + t) - .5) * 1.6; float f = n1(p) * .5 + n1(p * 2.3 + vec2(0.0, -t * 2.0)) * .32 + n1(p * 5.1 + vec2(0.0, -t * 3.6)) * .18; f = smoothstep(.22, .72, f + (.62 - u.y) * .35); vec3 w = mix(vec3(.20, .035, .01), vec3(.98, .36, .06), smoothstep(.05, .55, f)); w = mix(w, vec3(1.0, .80, .36), smoothstep(.5, .85, f)); w = mix(w, vec3(1.0, .97, .82), smoothstep(.85, 1.0, f)); c = mix(c, w + c * vec3(.25, .08, .0), fire); } gl_FragColor = vec4(c * tint * (1.0 - smoothstep(.30, .52, length(q)) * .55), 1.0); }" }); m.color = colour; return m; }
// draw(camera, target): main.js, which knows what else has to be out of the way
function glimpse(sky, x, y, z, yaw){ if(!draw || !sky) return; const U = sky.material.uniforms, D = sky.userData; if(!D.rt){ D.rt = new THREE.WebGLRenderTarget(SEES, SEES, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); D.rt.texture.encoding = THREE.sRGBEncoding; U.view.value = D.rt.texture; }
  const c = new THREE.PerspectiveCamera(WIDE, 1, .25, 140); c.position.set(x, y, z); c.rotation.set(.34, yaw, 0, "YXZ"); c.updateMatrixWorld(true); U.into.value.setFromMatrix4(c.matrixWorldInverse); draw(c, D.rt); }

function den({ C, T, dress, things, tick, exit, went, front, extra, name }, nth){
let at = { x: C.x, z: laneCentre(C.x) + C.off, y: 0 }, room = null, own = null, beast = null, beasts = [], seen = {}, breath = 2, stare = 0, busy = false, clock = 0; const api = { sky: null, own: null, eyes: null, still: false };
function build(){
  if(typeof document === "undefined") return; at.y = surface(at.x, at.z);
  // bare ash, where everything round it has come up green
  if(C.bare){ const c = document.createElement("canvas"); c.width = c.height = 256; const q = c.getContext("2d"); for(let i = 0; i < 2600; i++){ const a = h(i) * 6.283, r = Math.sqrt(h(i, 1)) * 126, e = Math.pow(Math.max(0, 1 - r / (74 + 50 * Math.abs(Math.sin(a * 2.5 + 1) * Math.cos(a * 1.5)))), .6), g = 38 + h(i, 2) * 46; q.fillStyle = `rgba(${g},${g * .93},${g * .84},${.5 * e})`; q.beginPath(); q.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 2 + h(i, 3) * 11 * e, 0, 7); q.fill(); }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; const geo = new THREE.PlaneGeometry(C.bare * 2, C.bare * 2, 26, 26); geo.rotateX(-Math.PI / 2); const p = geo.attributes.position; for(let i = 0; i < p.count; i++){ const y = surface(at.x + p.getX(i), at.z + p.getZ(i)) - at.y; p.setY(i, y > .5 ? -.6 : y + .035); } geo.computeVertexNormals();
    const o = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ map: t, transparent: true, depthWrite: false, shininess: 3, polygonOffset: true, polygonOffsetFactor: -2 })); o.position.set(at.x, at.y, at.z); o.receiveShadow = true; scene.add(o); }
  // what was thrown up in digging it, and the way in, on the side toward the trail
  const g = new THREE.Group(), earth = new THREE.MeshPhongMaterial({ map: tex("mud", 5, 4), color: 0x8a7d68, shininess: 3 }); g.position.set(at.x, at.y, at.z); g.rotation.y = (at.z > laneCentre(at.x) ? Math.PI : 0) + (C.mouth || 0); scene.add(g); if(front){ front(g); solid.add(at.x, at.z + Math.cos(g.rotation.y) * .1, .85, 1); below(); return; }
  { const o = add(g, rough(new THREE.SphereGeometry(1, 40, 24), .05, 5), earth, 0, -.12, -.72); o.scale.set(2.15, .88, 1.86); const rim = add(g, rough(new THREE.TorusGeometry(.60, .15, 12, 34), .05, 9), earth, 0, .37, .93, -.42); rim.scale.set(1.08, .80, 1); const hole = add(g, new THREE.CircleGeometry(.60, 30), new THREE.MeshBasicMaterial({ color: 0x020202, side: THREE.DoubleSide }), 0, .40, 1.03, -.42); hole.scale.set(1.08, .80, 1); hole.castShadow = false;
    for(let i = 0; i < 16; i++){ const a = h(i, 5) * 6.283, r = 1.4 + h(i, 6) * 1.2, s = .05 + h(i, 7) * .10; add(g, new THREE.DodecahedronGeometry(s), earth, Math.cos(a) * r, .03, Math.sin(a) * r, h(i) * 6, h(i, 1) * 6).scale.y = .6; } }
  solid.add(at.x, at.z - Math.cos(g.rotation.y) * .4, 1.15, 1);
  below();
}
// Underneath: earth all round, roots through the roof, one flat stone in the back wall, and it, against the side.
function below(){
  room = new THREE.Group(); room.position.set(at.x, at.y - C.depth, at.z); scene.add(room); const K = mats(), [W, H, D] = C.room, side = at.z > laneCentre(at.x) ? -1 : 1; room.rotation.y = side < 0 ? Math.PI : 0; room.visible = false;
  const dirt = new THREE.MeshPhongMaterial({ map: tex("mud", 6, 4), color: 0xb0a08a, shininess: 4, side: THREE.BackSide }), shell = rough(new THREE.SphereGeometry(1, 56, 36), .035, 7), s = new THREE.Mesh(shell, dirt); s.scale.set(W, H, D); s.position.y = C.sunk; room.add(s);
  { const f = new THREE.PlaneGeometry(W * 2, D * 2, 40, 40); f.rotateX(-Math.PI / 2); const p = f.attributes.position; for(let i = 0; i < p.count; i++) p.setY(i, .04 * Math.sin(p.getX(i) * 4) * Math.sin(p.getZ(i) * 5 + 1) + .02 * Math.sin(p.getX(i) * 11 + p.getZ(i) * 9)); f.computeVertexNormals(); add(room, f, new THREE.MeshPhongMaterial({ map: tex("mud", 4, 4), color: 0x9b917f, shininess: 3 }), 0, 0, 0); }
  const root = new THREE.MeshPhongMaterial({ color: 0x3b2c1c, shininess: 6 }); for(let i = 0; i < 26; i++){ const a = h(i, 20) * 6.283, r = h(i, 21) * .8, x = Math.cos(a) * r * W, z = Math.sin(a) * r * D, back = front ? z < .5 * D && Math.abs(x) < 2.1 : z < -.1 * D && Math.abs(x) < 1.5, y = C.sunk + H * Math.sqrt(Math.max(.05, 1 - r * r)) + .05, l = .18 + h(i, 22) * .5, P = [[0, 0, 0], [(h(i, 23) - .5) * .2, -l * .4, (h(i, 24) - .5) * .2], [(h(i, 25) - .5) * .4, -l, (h(i, 26) - .5) * .4]].map(q => new THREE.Vector3(...q)); if(!back) add(room, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 10, .006 + h(i, 27) * .014, 5), root, x, y, z); }
  // the daylight, such as it is, behind him
  { const o = api.sky = add(room, new THREE.CircleGeometry(.56, 48), pane(), 0, 1.36, D * .735, .5); o.scale.y = .8; o.castShadow = false; const lip = new THREE.MeshPhongMaterial({ map: tex("mud", 5, 2), color: 0xb0a08a, shininess: 3 }), e = add(room, rough(rough(new THREE.TorusGeometry(.66, .20, 30, 120), .06, 6), .022, 19), lip, 0, 1.36, D * .725, .5); e.scale.y = .8;
    // roots and old grass across the edge of it, black against the light
    const thin = new THREE.MeshPhongMaterial({ color: 0x1a140c, side: THREE.DoubleSide, shininess: 2 }), ring = new THREE.Group(); ring.position.set(0, 1.36, D * .715); ring.rotation.x = .5; ring.scale.y = .8; room.add(ring); for(let i = 0; i < 46; i++){ const a = h(i, 80) * 6.283, up = Math.max(0, Math.sin(a)), l = (.07 + h(i, 81) * .17) * (.55 + up * .9), r = .55, x = Math.cos(a) * r, y = Math.sin(a) * r, n = [[x, y, 0], [x * (1 - l * .8) + (h(i, 82) - .5) * .08, y * (1 - l * .8) - l * .25, -.02], [x * (1 - l * 1.5) + (h(i, 83) - .5) * .16, y * (1 - l * 1.5) - l * .7, -.03]].map(q => new THREE.Vector3(...q)); const q = add(ring, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(n), 7, .0022 + h(i, 84) * .0045, 5), thin, 0, 0, 0); q.castShadow = false; } halo(room, "150,170,120", 0, 1.36, D * .70, 1.3, .10); }
  if(C.days) stone(D); for(const b of C.beasts || (C.beast ? [[...C.beast, C.faces]] : [])) animal(b); beast = beasts[0]; if(dress) dress({ room, side: place, at, lamp: ask, seen });
  own = api.own = ask({ x: at.x, y: 0, z: at.z, colour: 0xffe2bc, power: 0, reach: C.reach, weight: 12 });
}
// Three days' whistling, the way the things at the wall stand: five heights, four stalks.
function stone(D){
  const c = document.createElement("canvas"); c.width = 1536; c.height = 768; const q = c.getContext("2d"), t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
  const go = im => { q.globalCompositeOperation = "source-over"; q.clearRect(0, 0, 1536, 768); if(im){ for(let x = 0; x < 1536; x += 768) q.drawImage(im, x, 0, 768, 768); q.fillStyle = "rgba(176,164,136,.42)"; q.fillRect(0, 0, 1536, 768); } else { q.fillStyle = "#a39a84"; q.fillRect(0, 0, 1536, 768); }
    const lip = "#f0e6cc", ink = "#0c0906"; C.days.forEach(([day, tune], k) => { const x0 = 90 + k * 480, base = 560, up = 128;
      write(q, `${T.day} ${day}`, x0 + 185, 222, 60, { kind: "knife", who: 6 + k, align: "center", weight: .85, lip, colour: ink });
      for(let n = 0; n < 5; n++){ const y = base - stalk(n) * up; for(const [d, col, w] of [[2, "rgba(217,206,180,.45)", 2], [0, "rgba(21,17,12,.8)", 3]]){ q.strokeStyle = col; q.lineWidth = w; q.beginPath(); q.moveTo(x0 - 10, y + d + (h(n, k) - .5) * 5); q.lineTo(x0 + 380, y + d + (h(n, k + 5) - .5) * 5); q.stroke(); } }
      for(const [dx, dy, col] of [[3, 3, lip], [0, 0, ink]]){ q.strokeStyle = q.fillStyle = col; q.lineCap = "round"; tune.forEach((n, i) => { const x = x0 + 40 + i * 98 + dx, top = base - stalk(n) * up + dy; q.lineWidth = 12; q.beginPath(); q.moveTo(x, base + dy); q.quadraticCurveTo(x + 8, (base + top) / 2, x - 2, top + 12); q.stroke(); q.beginPath(); q.ellipse(x - 3, top, 15, 24, .15, 0, 7); q.fill(); }); } });
    T.cut.forEach((l, i) => write(q, l, 768, 654 + i * 58, 42, { kind: "knife", who: 6, align: "center", weight: .75, lip, colour: ink }));
    // the stone has no straight edges
    q.globalCompositeOperation = "destination-in"; q.beginPath(); for(let i = 0; i <= 60; i++){ const a = i / 60 * 6.283, k = Math.pow(Math.pow(Math.abs(Math.cos(a)), 5) + Math.pow(Math.abs(Math.sin(a)), 5), -.2), j = .965 + .03 * h(i % 60, 40); q[i ? "lineTo" : "moveTo"](768 + Math.cos(a) * k * 760 * j, 384 + Math.sin(a) * k * 378 * j); } q.fill(); t.needsUpdate = true; };
  go(null); new THREE.ImageLoader().load("assets/textures/rock_diff.jpg", go, undefined, () => {});
  const geo = new THREE.PlaneGeometry(2.7, 1.35, 20, 6), p = geo.attributes.position; for(let i = 0; i < p.count; i++) p.setZ(i, .10 * p.getX(i) * p.getX(i)); geo.computeVertexNormals(); const o = add(room, geo, new THREE.MeshPhongMaterial({ map: t, alphaTest: .5, shininess: 8, specular: 0x1c1a16 }), 0, 1.08, -D * .68, -.06); o.castShadow = false;
}
// As long as a big dog, curled up in plates, with the ash of a great many fires on its back (world/creatures.js)
function animal([x, z, faces]){
  const shape = creatures.body("ashwaiter"); if(!shape) return; const g = new THREE.Group(); g.position.set(x, .012, z); g.rotation.y = faces; room.add(g); g.scale.setScalar(C.large || 1.12);
  const hide = pelt || (pelt = creatures.hide({ name: "bark", size: 3.1, deep: .55, bump: .0035, shine: 9 })), body = add(g, shape, hide, 0, 0, 0), head = new THREE.Group(); body.receiveShadow = true; head.position.set(-.17, .145, .445); g.add(head); add(head, creatures.body("ashwaiter_head"), hide, 0, 0, 0).receiveShadow = true;
  const wet = (c, e = 0) => new THREE.MeshPhongMaterial({ color: c, emissive: e, specular: 0xffffff, shininess: 170 }); let lid = null;
  for(const s of [1, -1]){ const eye = new THREE.Group(); eye.position.set(.043, .041, s * .083); eye.rotation.set(-.16 * s, s > 0 ? .18 : Math.PI - .18, 0); head.add(eye); const bits = [add(eye, new THREE.SphereGeometry(.0285, 24, 16), wet(0x0a0603), 0, 0, 0), add(eye, new THREE.SphereGeometry(.0289, 28, 14, 0, 6.283, 0, .78), wet(0xb06a18, 0x3a1e05), 0, 0, 0, Math.PI / 2), add(eye, new THREE.SphereGeometry(.0294, 20, 10, 0, 6.283, 0, .36), wet(0x020101), 0, 0, 0, Math.PI / 2)]; bits[2].scale.x = .42; for(const b of bits) b.castShadow = false;
    const l = add(eye, new THREE.SphereGeometry(.0318, 24, 14, 0, 6.283, 0, 1.75), new THREE.MeshPhongMaterial({ color: 0x2c1d15, side: THREE.DoubleSide, shininess: 12, specular: 0x1a140e }), 0, 0, 0); l.rotation.x = 1.1; l.castShadow = false; if(s > 0) lid = l; else lid.userData.other = l; }
  beasts.push({ g, body, head, lid, open: 0 });
}

/* -------------------------------------------------------------- in and out --- */
function blink(then){ if(busy) return; busy = true; S.held = true; if(!cloth){ cloth = document.createElement("div"); cloth.id = "blink"; document.body.appendChild(cloth); } cloth.classList.add("on"); setTimeout(() => { then(); setTimeout(() => { cloth.classList.remove("on"); S.held = false; busy = false; }, C.dark * 1000); }, 220); }
const side = () => at.z > laneCentre(at.x) ? -1 : 1;
const place = (u, v) => [at.x + u * side(), at.z + v * side()];
const earth = n => { if(sound) for(let i = 0; i < n; i++) sound.play("step" + ((i * 3 + 1) % 8), { gain: .3, rate: .62, hz: 700, delay: i * .24 }); };
// seen once, before he is under it
function peer(){ const s = side(); glimpse(api.sky, at.x, at.y + .75, at.z + s * (front ? 1.0 : 1.25), s > 0 ? Math.PI : 0); }
function down(){ blink(() => { peer(); S.below = nth; if(went) went(true); room.visible = true; [S.px, S.pz] = place(0, C.stands); S.camYaw = side() > 0 ? Math.PI / 2 : -Math.PI / 2; S.camPitch = .06; }); earth(4); if(!seen.down){ seen.down = 1; did(name || (nth > 1 ? "sleeper" : "burrow")); setTimeout(() => say(T.down), 1500); } }
function up(){ blink(() => { S.below = 0; if(went) went(false); S.indoors = 0; room.visible = false; own.power = 0; [S.px, S.pz] = place(0, C.outside); S.camYaw = side() > 0 ? -Math.PI / 2 : Math.PI / 2; S.camPitch = .03; }); earth(4); }
const look = (u, v) => { const [x, z] = place(u, v), dx = x - S.px, dz = z - S.pz, d = Math.hypot(dx, dz) || .01; return { x, z, d, aim: (dx * Math.cos(S.camYaw) - dz * Math.sin(S.camYaw)) / d }; };
const read = () => { const first = !seen.stone; seen.stone = 1; if(first){ did("stone"); if(file) file(T.log, T.logKind, T.logBody, at.x, at.z); } say(T.stone); };
function target(){
  if(busy || !room) return null; const it = (label, act, q) => ({ k: "work", o: { act, x: q.x, z: q.z, label }, label });
  if(!S.below){ const q = look(Math.sin(C.mouth || 0), Math.cos(C.mouth || 0)); return q.d < C.near && q.aim > .5 ? it(T.promptDown, down, q) : null; }
  let best = null; for(const [u, v, label, act] of [...(things ? things(seen) : [[0, -C.room[2] * .84, T.promptStone, read], [C.beast[0], C.beast[1], T.promptBeast, () => { seen.beast = 1; say(T.beast); }], ...(extra ? extra() : [])]), ...(!api.shut && (!exit || exit()) ? [[0, C.room[2] * .8, T.promptUp, up]] : [])]){ const q = look(u, v); if(q.aim > .72 && (!best || q.aim > best.aim)) best = Object.assign(q, { i: it(label, act, q) }); } return best && best.i; }
const floor = () => at.y - C.depth;       // what he stands on, down there
function blocked(x, z){ const f = (a, b) => { const u = (a - at.x) * side(), v = (b - at.z) * side(); return Math.max(Math.hypot(u / C.walk[0], v / C.walk[1]), ...(C.solid || [[...C.beast, C.keeps]]).map(([a, b, r]) => 1 + r - Math.hypot(u - a, v - b))); }; const n = f(x, z); return n > 1 && n > f(S.px, S.pz); }

function update(dt){
  if(!room) return; clock += dt; const d = Math.hypot(S.px - at.x, S.pz - at.z); if(d > 30 && S.below !== nth || S.below && S.below !== nth) return;
  // one breath, and then a long while when there is not one
  if(api.still) breath = 5; else breath += dt; const t = breath % C.breath, k = t < 1.9 ? Math.sin(t / 1.9 * Math.PI / 2) : t < 4.6 ? 1 - Math.pow((t - 1.9) / 2.7, .7) : 0; for(const b of beasts) b.body.scale.set(1 + k * .012, 1 + k * .045, 1 + k * .018); if(api.sky) api.sky.material.uniforms.t.value = clock;
  if(beast && t < dt && sound && (S.below || d < (C.earshot || C.heard))){ const g = S.below ? C.loud : C.loud * .5 * (1 - d / (C.earshot || C.heard)), q = look(...C.beast), pan = S.below ? Math.max(-1, Math.min(1, ((q.x - S.px) * Math.sin(S.camYaw) + (q.z - S.pz) * Math.cos(S.camYaw)) / q.d)) : 0; sound.need(["sup_in", "sup_out"]); sound.play("sup_in", { gain: g, rate: .46, pan, hz: 1100 }); sound.play("sup_out", { gain: g * 1.1, rate: .42, pan, hz: 900, delay: 2.0 }); }
  if(!S.below) return;
  if(!api.sky.material.uniforms.view.value) peer(); S.indoors = 1; own.power = C.power; own.x = cam.position.x + Math.cos(S.camYaw) * .12; own.y = cam.position.y + .12; own.z = cam.position.z - Math.sin(S.camYaw) * .12;
  if(!beast) return;
  // it knows he is there
  const q = look(...C.beast); stare = q.aim > .90 && q.d < C.stare[0] ? stare + dt : Math.max(0, stare - dt * .6); if(tick) tick(dt, true, api); const want = api.eyes !== null ? api.eyes : stare > C.stare[1] ? 1 : 0; if(want && !seen.eye && T.eye){ seen.eye = 1; if(!seen.said) { seen.said = 1; setTimeout(() => S.below && say(T.eye), 1800); } }
  beast.open += (want - beast.open) * Math.min(1, dt * (want ? .9 : 2)); beast.lid.rotation.x = 1.1 - beast.open * 1.75; if(beast.lid.userData.other) beast.lid.userData.other.rotation.x = beast.lid.rotation.x;
}
return { api, build, target, floor, blocked, update, room: () => room, go: down, memo: () => ({ seen: Object.keys(seen) }), recall: o => { (o && o.seen || []).forEach(k => { seen[k] = 1; }); }, probe: () => ({ below: S.below, seen, open: beast && beast.open }) };
}
