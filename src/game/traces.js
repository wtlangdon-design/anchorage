// game/traces.js — signs that somebody has been here.
//
// THE RULE THE WHOLE THING HANGS ON: this ground burned to ash ninety days ago and the
// jungle on it came up overnight. Nothing on it can be older than a day. So a boot print
// is not a relic. It is recent.
//
// WHERE they are is config.json (traces); WHAT is said about them is story.json (traces),
// and neither knows about the other except by id. A trace is one of two things:
//   a place with a "prompt"  — he is offered it when he is close and facing it, like a grave
//   a place without one      — the lines simply come to him as he reaches it
// None of it is on the chart, the compass or the map. He has to notice.
//
// Nothing here draws from the world's random numbers.
import { wear, stir, groan } from "./worn.js?v=54";
import { cutout } from "../world/plants.js?v=54";
import { laneCentre, surface } from "../world/floor.js?v=54";
import { stalk } from "./gates.js?v=54";

import { before } from "./mirror.js?v=54";
let THREE, scene, S, C, T, sound, figure, brace, startle, file, list = [], el = null, queue = [], line = null;
let men = [], groups = [], config_ = null, looking = 0;

export function initTraces(config, story, deps){
  ({ THREE, scene, S, sound, figure, file, brace, startle, tempAt } = deps); heat = { level: 0, said: [0, 0], rest: 0 }; feel = config.climate.feel; config_ = config; S.hush = S.focus = 0; S.held = false; S.words = 0; pinned = false; C = config.traces; T = story.traces || {};
  list = Object.keys((C && C.places) || {}).filter(id => T[id]).map(id => Object.assign({ id, done: false }, C.places[id]));
  // a place may be given as metres off the trodden line rather than as a z
  list.forEach(p => { if(!Number.isFinite(p.z)) p.z = laneCentre(p.x) + (p.off || 0); });
}

const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

/* ---------------------------------------------------------------- prints --- */
function sole(){
  const c = document.createElement("canvas"); c.width = 64; c.height = 160; const g = c.getContext("2d");
  const outline = () => { g.beginPath(); g.moveTo(32, 5); g.bezierCurveTo(58, 5, 61, 40, 53, 72); g.bezierCurveTo(48, 92, 54, 108, 52, 128); g.bezierCurveTo(50, 160, 14, 160, 12, 128); g.bezierCurveTo(10, 106, 16, 92, 10, 70); g.bezierCurveTo(2, 38, 8, 5, 32, 5); g.closePath(); };
  // mud pushed up round the edge, catching the light on the far side
  g.save(); g.shadowColor = "rgba(66,54,36,.85)"; g.shadowBlur = 4; g.shadowOffsetY = 3; g.shadowOffsetX = 2; outline(); g.fillStyle = "rgba(2,1,1,.90)"; g.fill(); g.restore();
  outline(); g.clip(); 
  g.fillStyle = "rgba(34,27,17,.62)"; for(let y = 12; y < 84; y += 11){ g.save(); g.translate(32, y); g.fillRect(-20, 0, 17, 5); g.fillRect(3, 0, 17, 5); g.restore(); } for(let y = 106; y < 146; y += 10) g.fillRect(17, y, 30, 5);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
function layPrints(){
  // x, z, heading, left or right, size: one list for prints that are always there, and one
  // each for those that are only there if he went the other way
  const kinds = {};
  for(const [n, w] of C.walkers.entries()){
    const at = kinds[w.path || ""] = kinds[w.path || ""] || [];
    const way = x => { if(!w.way) return w.off; let i = 0; while(i < w.way.length - 2 && x > w.way[i + 1][0]) i++; const [a, b] = [w.way[i], w.way[i + 1]], t = Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * t * t * (3 - 2 * t); };
    const stop = w.pauses || [], line = x => { let o = way(x) + Math.sin(x * .11 + n * 2) * .22; for(const p of stop){ const d = Math.abs(x - p.x); if(d < p.reach) o += (p.off - w.off) * (.5 + .5 * Math.cos(d / p.reach * Math.PI)); }
      if(w.from !== undefined && x < w.x0 + w.join) o += (w.from - w.off) * Math.pow(1 - (x - w.x0) / w.join, 2); return laneCentre(x) + o; };
    let x = w.x0, foot = 0;
    while(x < w.x1){ const z = line(x), dz = line(x + .3) - line(x - .3), a = Math.atan2(dz, .6), side = foot % 2 ? 1 : -1;
      if(hash(foot, n) > .05) at.push([x - Math.sin(a) * side * .12, z + Math.cos(a) * side * .12, a + side * .10 + (hash(foot, n + 9) - .5) * .12, side, w.size]);
      x += Math.cos(a) * w.stride * (.94 + hash(foot, n + 4) * .12); foot++; }
    // a pair side by side, where they stood
    for(const q of [...stop.map(p => [p.x, laneCentre(p.x) + p.off, p.face]), ...(w.end ? [[w.end.x, laneCentre(w.end.x) + w.end.off, w.end.face]] : [])])
      for(const side of [-1, 1]) at.push([q[0] - Math.sin(q[2]) * side * .16, q[1] + Math.cos(q[2]) * side * .16, q[2] + side * .13, side, w.size]);
  }
  // and if he has walked this world to the end before, the prints of whoever that was
  { const b = before(); if(b) steps(b.walked, b.stops, kinds[""] = kinds[""] || []); }
  press(kinds);
}
// Prints along a line he really walked, and a pair side by side wherever he stood.
function steps(walked, stops, at){
  let foot = 0, left = .4; for(let i = 1; i < walked.length; i++){ const [x0, z0] = walked[i - 1], [x1, z1] = walked[i], d = Math.hypot(x1 - x0, z1 - z0); if(d > 12 || d < 1e-3) continue; const a = Math.atan2(z1 - z0, x1 - x0);
    for(; left < d; left += .76){ const x = x0 + (x1 - x0) * left / d, z = z0 + (z1 - z0) * left / d, side = foot++ % 2 ? 1 : -1; if(Math.abs(surface(x + .4, z) - surface(x - .4, z)) > .5) continue; at.push([x - Math.sin(a) * side * .12, z + Math.cos(a) * side * .12, a + side * .10 + (hash(foot, 77) - .5) * .12, side, 1.04]); } left -= d; }
  for(const [x, z, yaw] of stops || []) for(const side of [-1, 1]) at.push([x + Math.sin(yaw) * side * .16, z + Math.cos(yaw) * side * .16, -yaw + side * .13, side, 1.04]);
}
// He burned, and it all grew back, with the prints that led up to it.
export function trail(walked){ const at = []; steps(walked, [], at); if(at.length) press({ "": at }); }
function press(kinds){
  const geo = new THREE.PlaneGeometry(.135, .335); geo.rotateX(-Math.PI / 2); geo.rotateY(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ map: sole(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  // a left foot is a right foot with its picture turned over, not its geometry: a mirrored
  // instance faces the wrong way and takes no light
  const other = geo.clone(); { const u = other.attributes.uv; for(let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i)); }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), k = C.printScale;
  for(const path in kinds) for(const foot of [1, -1]){ const at = kinds[path], mine = at.filter(p => p[3] === foot), im = new THREE.InstancedMesh(foot > 0 ? geo : other, mat, mine.length);
    mine.forEach(([x, z, a, , s], i) => { const e = .11, y = surface(x, z); n.set(surface(x - e, z) - surface(x + e, z), e * 2, surface(x, z - e) - surface(x, z + e)).normalize();
      q.setFromUnitVectors(up, n).multiply(q2.setFromAxisAngle(up, -a)); im.setMatrixAt(i, m.compose(new THREE.Vector3(x + n.x * C.printLift, y + n.y * C.printLift, z + n.z * C.printLift), q, new THREE.Vector3(s * k, 1, s * k))); });
    im.frustumCulled = false; im.renderOrder = 1; im.visible = !path; if(path) groups.push([im, path]); scene.add(im); }
}

/* ------------------------------------------------- something cut and laid --- */
function layCutting(){
  const p = C.places.cutting; if(!p) return;
  const c = document.createElement("canvas"); c.width = 64; c.height = 256; const g = c.getContext("2d"); g.lineCap = "round";
  g.strokeStyle = "#a9bd6e"; g.lineWidth = 4; g.beginPath(); g.moveTo(32, 254); g.lineTo(32, 8); g.stroke();
  for(let y = 200; y > 10; y -= 9) for(const d of [-1, 1]){ const l = 28 * Math.sin((210 - y) / 210 * 2.6 + .35); g.fillStyle = y % 2 ? "#6f9a3a" : "#82ad48"; g.beginPath(); g.moveTo(32, y); g.quadraticCurveTo(32 + d * l * .6, y - 9, 32 + d * l, y - 12); g.quadraticCurveTo(32 + d * l * .5, y + 1, 32, y + 4); g.fill(); }
  const real = cutout("cutfern"), t = real || new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; const mat = new THREE.MeshLambertMaterial({ map: t, alphaTest: .4, side: THREE.DoubleSide, color: real ? 0xdcebc8 : 0xffffff, emissive: real ? 0x050803 : 0x1c2a0c });
  const geo = new THREE.PlaneGeometry(.20, .78, 1, 6); { const q = geo.attributes.position; for(let i = 0; i < q.count; i++) q.setZ(i, -.10 * Math.pow(q.getY(i) / .39, 2)); } geo.rotateX(-Math.PI / 2); geo.computeVertexNormals();
  for(let i = 0; i < 5; i++){ const f = new THREE.Mesh(geo, mat); f.position.set(p.x + (i - 2) * .09, surface(p.x, p.z) + p.lift + i * .012, p.z + (i - 2) * .07); f.rotation.set(0, p.turn + (i - 2) * .27, .10); f.castShadow = f.receiveShadow = true; scene.add(f); }
}

export function buildTraces(){
  if(!C || typeof document === "undefined") return;
  el = document.getElementById("voice"); layPrints(); layCutting(); pinDrawings(); cutBoard(config_);
  if(figure) for(const F of C.figures || []){ const m = { F, g: figure({ pose: "stand", ruin: true }), seen: 0, gone: false }, z = laneCentre(F.x) + F.off; m.g.position.set(F.x, surface(F.x, z), z); m.g.rotation.y = F.turn; m.g.visible = false; scene.add(m.g); wear(m.g, F.look || 0, THREE); men.push(m); }
}

// A board with four stalks cut into it, tall and short, in the order they are sung.
function cutBoard(config){
  const p = C.places.board, G = config.gates && config.gates.tune; if(!p || !G) return;
  const c = document.createElement("canvas"); c.width = 512; c.height = 320; const g = c.getContext("2d"); g.fillStyle = "#6b5a45"; g.fillRect(0, 0, 512, 320);
  for(let i = 0; i < 150; i++){ const y = hash(i, 1) * 320; g.strokeStyle = `rgba(${hash(i, 2) > .5 ? "30,22,14" : "150,130,104"},${.08 + hash(i, 3) * .16})`; g.lineWidth = 1 + hash(i, 4) * 2; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(170, y + (hash(i, 5) - .5) * 14, 340, y + (hash(i, 6) - .5) * 14, 512, y + (hash(i, 7) - .5) * 10); g.stroke(); }
  // five lines, one for each of the things that sing, so that a height can be read off and not guessed
  for(const [d, col, w] of [[2, "rgba(208,180,134,.6)", 2], [0, "rgba(24,16,9,.85)", 3]]){ g.strokeStyle = col; g.lineWidth = w; G.scale.forEach((_, n) => { const y = 286 - stalk(n) * 92 + 20 + d; g.beginPath(); g.moveTo(22, y + (hash(n, 9) - .5) * 5); g.lineTo(260, y + (hash(n, 10) - .5) * 4); g.lineTo(492, y + (hash(n, 11) - .5) * 5); g.stroke(); }); }
  g.lineCap = "round"; const cut = (dx, dy, col) => { g.strokeStyle = g.fillStyle = col; G.phrase.forEach((n, i) => { const x = 86 + i * 113 + dx, h = stalk(n) * 92, top = 286 - h + dy; g.lineWidth = 9; g.beginPath(); g.moveTo(x, 286 + dy); g.quadraticCurveTo(x + 9, 286 - h * .5 + dy, x - 3, top + 34); g.stroke(); g.beginPath(); g.ellipse(x - 5, top + 20, 15, 25, .15, 0, 7); g.fill(); }); };
  cut(3, 3, "#c9ad80"); cut(0, 0, "#120c07");
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
  const wood = new THREE.MeshPhongMaterial({ color: 0x3a3022, shininess: 6 }), o = new THREE.Group(), z = laneCentre(p.x) + p.off; o.position.set(p.x, surface(p.x, z), z); o.rotation.set(.05, p.turn, -.05); o.scale.setScalar(1.4);
  for(const s of [-1, 1]){ const st = new THREE.Mesh(new THREE.CylinderGeometry(.03, .04, 1.6, 7), wood); st.position.set(s * .36, .6, -.03); st.castShadow = true; o.add(st); }
  const face = new THREE.MeshPhongMaterial({ map: t, specular: 0x181410, shininess: 10, emissive: 0x2c241a, emissiveMap: t }), b = new THREE.Mesh(new THREE.BoxGeometry(.98, .61, .035), [wood, wood, wood, wood, face, wood]); b.position.y = 1.12; b.castShadow = b.receiveShadow = true; o.add(b); scene.add(o);
}

// Raman's clearing, the nth time (assets/drawings, made by tools/drawings/draw.py). It is a real place: the trail just
// below camp four, which he walks into straight after. 0 to 10 are on the stakes and there is somebody in the last of
// them; 11 to 13 are at camp four, and in those somebody is getting nearer.
const sheets = {};      // each is on show in more than one place and only wants loading once
export function clearing(n){ if(sheets[n]) return sheets[n]; const t = sheets[n] = new THREE.TextureLoader().load(`assets/drawings/${String(n).padStart(2, "0")}.jpg${new URL(import.meta.url).search}`); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t; }

/* ------------------------------------------------------------ the drawings ---
   Eleven of them, on stakes. The same clearing each time, and never quite. */
function pinDrawings(){
  const D = C.drawings; if(!D) return;
  const wood = new THREE.MeshPhongMaterial({ color: 0x2b2419, shininess: 6 }), stake = new THREE.CylinderGeometry(.022, .030, 1.5, 6), sheet = new THREE.PlaneGeometry(.60, .46, 6, 4);
  { const q = sheet.attributes.position; for(let i = 0; i < q.count; i++) q.setZ(i, .035 * Math.sin(q.getX(i) * 6 + 1) + .02 * Math.sin(q.getY(i) * 9)); sheet.computeVertexNormals(); }
  for(let n = 0; n < D.count; n++){
    const t = clearing(n), r = (a, b) => (hash(a + n * 17, b) - .5);
    const x = D.x + n * D.every, z = laneCentre(x) + D.off + r(8, 8) * .3, y = surface(x, z), post = new THREE.Group(); post.position.set(x, y, z); post.rotation.set(r(5, 9) * .16, D.turn + r(6, 9) * .25, r(7, 9) * .16);
    const st = new THREE.Mesh(stake, wood); st.position.y = .62; st.castShadow = true; post.add(st); const sh = new THREE.Mesh(sheet, new THREE.MeshPhongMaterial({ map: t, side: THREE.DoubleSide, specular: 0x111111, shininess: 4, color: 0xb0a998, emissive: 0x1c1a16, emissiveMap: t })); sh.position.set(0, 1.16, .035); sh.castShadow = sh.receiveShadow = true; post.add(sh); scene.add(post);
  }
}

/* --------------------------------------------------------------- reading --- */
const facing = (o, near) => { const dx = o.x - S.px, dz = o.z - S.pz, d = Math.hypot(dx, dz); return d <= near || (dx * Math.cos(S.camYaw) - dz * Math.sin(S.camYaw)) / d > .45; };
const open = p => !p.done && (!p.path || p.path === S.path) && (!p.after || list.some(q => q.id === p.after && q.done));
export function targetTrace(){
  for(const p of list) if(T[p.id].prompt && open(p) && Math.hypot(p.x - S.px, p.z - S.pz) <= p.r && facing(p, .9)) return { k: "trace", o: p, label: T[p.id].prompt };
  return null;
}
export function readTrace(p){ if(p.done) return; p.done = true; const t = T[p.id];
  if(t.prompt){ for(const m of men) m.after = 0; looking = C.look.seconds; queue.length = 0; if(line) line.t = 0; wait = 0; }      // he has chosen to look: that comes first
  if(t.entry && S.path) S.log.push({ name: fill(t.entry.title), kind: fill(t.entry.kind), desc: fill(t.entry[S.path]), h: S.t / 60, x: p.x, z: p.z });
  say(p.id === "halt" && !(men[0] && men[0].seen > 0) ? t.lines.slice(0, 1) : t.lines); if(C.holds.includes(p.id)){ stay(); pinned = true; } else if(C.slows.includes(p.id)) stay(1); if(sound && C.cues && C.cues[p.id]) sound.cue(C.cues[p.id]); if(t.log && file) file(t.log, T.logKind || "", t.lines.filter(l => !/\{named\}/.test(l) || named()).map(fill).join(" "), p.x, p.z); }

const safe = s => String(s || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const fill = s => s.replace(/\{ship\}/g, () => safe(S.ship)).replace(/\{surveyor\}/g, () => safe(S.name)).replace(/\{planet\}/g, () => safe(S.planet)).replace(/\{named\}/g, () => safe(named())).replace(/\{last\}/g, () => safe((before() || {}).ship || S.ship));
// the last place he put a name to himself
const named = () => { const b = before(); if(b && b.named && b.named.length) return b.named[b.named.length - 1]; const l = S.log.filter(e => S.named && S.named.includes(e.name)); return l.length ? l[l.length - 1].name : ""; };
// something he has just done: what it says about that does not wait its turn
export function sayNow(lines){ queue.length = 0; if(line) line.t = 0; wait = 0; say(lines); }
export function say(lines){ if(!lines) return; if(queue.length > 2) queue.length = 0; queue.push(...lines.map(l => /\{named\}/.test(l) && !named() ? null : l).filter(Boolean).map(fill)); }     // if he has outrun the words, let them go

// WORDS STAY WITH THE THING THEY ARE ABOUT. He used to be fifty metres on by the time the last of them came up. If he has
// chosen to look at something he stands there until it has been said (and can move it on: goOn). For a few that come to him
// by themselves he only slows down (config.traces.slows), and at one he stops whether he likes it or not (config.traces.holds).
let pinned = false;
export const stay = (how = 2) => { if(queue.length && !S.seat){ S.words = how; } };
export const goOn = () => S.words === 2 && !pinned && queue.length && line && line.age > C.goOnAfter ? { k: "go", o: { x: S.px, z: S.pz }, label: T.goOn } : null;
export const next = () => { if(line) line.t = 0; wait = C.gapSeconds * .3; };

// It comes apart into dust. Most of it is fine and heavy and runs down where it stood, from the head
// first, into a low heap with a tail downwind; the rest hangs, and drifts, and thins to nothing.
// All of it is a function of t, so that it can be run backwards.
const falling = [];
export function crumble(g, held = false, fine = 1){
  const A = C.ash, pts = [], wild = [], v = new THREE.Vector3(), n3 = new THREE.Vector3(), N = A.flakes; g.updateMatrixWorld(true); let total = 0; g.traverse(o => { if(o.isMesh) total += o.geometry.attributes.position.count; }); const step = total / N; let k = 0, i = 0;
  g.traverse(o => { if(!o.isMesh) return; const a = o.geometry.attributes.position, b = o.geometry.attributes.normal; for(; k < a.count; k += step, i++){ const q = Math.floor(k); v.fromBufferAttribute(a, q); const lit = b ? n3.fromBufferAttribute(b, q).transformDirection(o.matrixWorld).y * .5 + .5 : .6; if(step < 1){ v.x += (hash(i, 4) - .5) * .02; v.y += (hash(i, 5) - .5) * .02; v.z += (hash(i, 6) - .5) * .02; } v.applyMatrix4(o.matrixWorld); pts.push(v.x, v.y, v.z); wild.push(hash(i, 1), hash(i, 2) - .5, hash(i, 3) - .5, i % A.haze ? lit : -1); } k -= a.count; });
  scene.remove(g); if(!pts.length) return null; const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)); geo.setAttribute("wild", new THREE.Float32BufferAttribute(wild, 4));
  const m = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, mid: { value: g.position.clone() }, col: { value: new THREE.Color(Number(A.colour)) }, wind: { value: new THREE.Vector2(...A.wind) }, fog: { value: scene.fog.color }, den: { value: scene.fog.density }, px: { value: innerHeight * Math.min(devicePixelRatio, 2) * .5 * fine } }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 wild; uniform float t, den, px; uniform vec3 mid; uniform vec2 wind; varying float f, a, lit;
      void main(){ vec3 p = position; float h = max(0.0, p.y - mid.y), at = max(0.0, 1.95 - h) * .85 + wild.x * .40, u = max(0.0, t - at), size; lit = wild.w;
        if(wild.w < 0.0){ float s = u / 3.6; a = u > 0.0 ? .050 * smoothstep(0.0, .14, s) * (1.0 - smoothstep(.2, 1.0, s)) : 0.0; size = .22 + .85 * s;
          p.y = max(mid.y + .10, p.y - 1.1 * h * (1.0 - exp(-u * 1.3)) * (.15 + .95 * wild.x)) + .22 * s; p.xz += wind * u * (.5 + wild.x) + wild.yz * s * 1.1; }
        else { float v = 1.25 + wild.x * 1.1, land = h / v + .30, w = min(u, land); p.y = mid.y + max(0.0, h - v * (w - .30 * (1.0 - exp(-w / .30)))); float k = w / land, tail = wild.x * wild.x * wild.x;
          p.xz += wind * w * (.10 + .75 * tail) + wild.yz * k * (.22 + .30 * tail) + vec2(sin(h * 9.0 + u * 5.0), cos(h * 7.0 + u * 4.0)) * .035 * k * (1.0 - k) * 4.0;
          vec2 c = p.xz - mid.xz; float heap = .13 * exp(-dot(c, c) / .10) * (.3 + .7 * abs(wild.y) * 2.0); p.y = max(p.y, mid.y + .012 + heap * smoothstep(.6, 1.0, k)); size = mix(.034, .013 + .008 * wild.x, smoothstep(0.0, .25, u)); a = mix(1.0, .85, k); }
        vec4 e = viewMatrix * vec4(p, 1.0); f = 1.0 - exp(-den * den * e.z * e.z); gl_Position = projectionMatrix * e; gl_PointSize = clamp(px * size * 1.7 / -e.z, 1.0, 220.0); }`,
    fragmentShader: `uniform vec3 col, fog; varying float f, a, lit; void main(){ float r = length(gl_PointCoord - .5) * 2.0, soft = lit < 0.0 ? exp(-r * r * 3.2) - .04 : 1.0 - smoothstep(.55, 1.0, r); if(r > 1.0 || a <= 0.0) discard; vec3 c = lit < 0.0 ? col * 1.05 : col * (.62 + .42 * lit); gl_FragColor = vec4(mix(c, fog, f), a * max(0.0, soft)); }` });
  const o = new THREE.Points(geo, m); o.frustumCulled = false; o.renderOrder = 3; scene.add(o); const c = { get t(){ return m.uniforms.t.value; }, set t(q){ m.uniforms.t.value = q; } }; if(!held){ falling.push(c); if(sound) sound.ash(); } return { o, c };
}
// The same thing the other way: out of the ash on the ground, feet first, and standing.
export function gather(g, seconds, then){ g.visible = true; const p = crumble(g, true); g.visible = false; scene.add(g); if(!p){ then(); return; } p.c.t = 4.2; if(sound) sound.ash(); rising.push({ p, left: seconds, all: seconds, then }); }
const rising = [];

// THE HEAT. The first he says of it is when the number in the corner turns, and again when it turns red. The number and
// the words use the same marks (config.climate.feel). He says it once each time it happens, not over anything else.
let heat = { level: 0, said: [0, 0], rest: 0 }, feel = null, tempAt = null;
function warmth(dt){
  if(!feel || !tempAt || !T.heat) return; const c = tempAt(S.px, S.t, S.shade), now = c > feel.hot ? 2 : c > feel.warm ? 1 : c < feel.cool ? 0 : Math.min(heat.level, 1); heat.rest -= dt; if(now < heat.level){ heat.level = now; return; }
  if(now === heat.level || heat.rest > 0 || line || queue.length || S.held || S.words || S.seat || S.quiet || S.ended) return;
  const l = T.heat[now === 2 ? "hot" : "warm"]; say([l[heat.said[now - 1]++ % l.length]]); heat.level = now; heat.rest = feel.rest;
}

const under = { n: 0, now: null, again: false, had: false };
let tick = 0, wait = 0, notes = 0, stillFor = 0, moved = 0;
export function updateTraces(dt, cam){
  if(!C || !el) return;
  // one line at a time, each up for as long as it takes to read
  if(S.words && !queue.length && (!line || line.age > (pinned ? C.settlesHeld : C.settles))){ S.words = 0; pinned = false; }
  warmth(dt);
  if(line){ line.t -= dt; line.age = (line.age || 0) + dt; if(line.t <= 0){ el.classList.remove("on"); line = null; wait = C.gapSeconds; } }
  else if((wait -= dt) <= 0 && queue.length){ const s = queue.shift(); line = { t: C.baseSeconds + s.replace(/<[^>]+>/g, "").length * C.secondsPerLetter }; el.innerHTML = s; el.classList.add("on"); }
  for(const p of list) if(!T[p.id].prompt && !p.done && (p.x0 === undefined ? Math.hypot(p.x - S.px, p.z - S.pz) <= p.r : S.px >= p.x0) && open(p)){ p.wait = (p.wait || 0) + dt; if(p.wait >= (p.delay || 0)) readTrace(p); }

  // four notes, off in the growth. They stop when he comes near them.
  const N = C.notes; if(N && sound){ const z = laneCentre(N.x) + N.off, dx = N.x - S.px, dz = z - S.pz, d = Math.hypot(dx, dz);
    notes -= dt; if(d < N.range && d > N.shy && notes <= 0){ notes = N.everySeconds; const pan = Math.max(-1, Math.min(1, (dx * Math.sin(S.camYaw) + dz * Math.cos(S.camYaw)) / d)); sound.phrase(N.gain * Math.min(1, 16 / d), pan); } }

  // his own steps, a little late. Only in one stretch, and only when he stops.
  const E = C.echo; if(E && sound){ if(S.speed > 1){ moved += dt; stillFor = 0; } else { stillFor += dt; if(moved > E.afterWalking && stillFor > .12 && S.px > E.x0 && S.px < E.x1){ moved = 0; for(let i = 0; i < E.steps; i++) sound.stepBehind((.42 + i * .56), E.gain * (1 - i * .18)); const p = list.find(q => q.id === "echo"); if(p && !p.done){ p.wait = 0; setTimeout(() => readTrace(p), 2600); } } } }

  // what the other one left, once there is another one
  if(S.path) for(const [im, path] of groups) im.visible = path === S.path;

  // Ruiz, counting, under the ground. One number after another. If he is stood on he stops; and then he starts again
  const K = C.counting; if(K && sound && S.path === K.path){ const z = laneCentre(K.x) + K.off, d = Math.hypot(K.x - S.px, z - S.pz); if(d < K.range + 25 && !under.had){ under.had = true; sound.need(Array.from({ length: K.all }, (_, i) => "under_" + String(i).padStart(2, "0"))); }
    const loud = Math.pow(Math.max(0, 1 - d / K.range), 1.5) * K.gain, pan = d < 2 ? 0 : ((K.x - S.px) * Math.sin(S.camYaw) + (z - S.pz) * Math.cos(S.camYaw)) / d; tick -= dt;
    if(under.now){ under.now.g.gain.value += (loud - under.now.g.gain.value) * Math.min(1, dt * 4); if(d < K.stops && !under.again){ under.again = true; under.n = K.first; sound.fade(under.now, .12); under.now = null; tick = K.silence; } }
    if(d < K.range && tick <= 0){ const p = sound.play("under_" + String(under.n).padStart(2, "0"), { gain: loud, pan }); under.now = p; if(p){ tick = p.s.buffer.duration - .55 + K.gap; under.n = under.n + 1 >= (under.again ? K.all : K.first) ? (under.again ? K.first : 0) : under.n + 1; } else tick = .5; } }

  // THE FIGURE WAITS TO BE SEEN. The camera is never taken from him. The jungle goes quiet first,
  // which makes people look up; it stays where it is until he has looked straight at it; and
  // when he does his eyes narrow on it, a little, as eyes do. Then it is not there.
  if(S.focusOn){ looking = S.focusOn; S.focusOn = 0; }
  let hush = 0, focus = looking > 0 ? 1 : 0; looking -= dt;
  // and he has something to say about it: he calls to them, and then they are not there to answer
  for(const man of men) if(man.holds > 0 && (man.holds -= dt) <= 0){ S.held = false; man.holds = 0; const A = (T.figures || [])[men.indexOf(man)].after; say([A[S.did && S.did.behind ? A.length - 1 : 0]]); }
  for(const man of men){ const W = (T.figures || [])[men.indexOf(man)]; if(man.gone && man.after > 0 && (man.after -= dt) <= 0 && W) say([W.after[S.did && S.did.behind ? W.after.length - 1 : 0]]); if(man.gone) continue; const F = man.F; if(F.needsPath && !S.path) continue;
    const p = man.g.position, dx = p.x - S.px, dz = p.z - S.pz, d = Math.hypot(dx, dz), aim = (dx * Math.cos(S.camYaw) - dz * Math.sin(S.camYaw)) / (d || 1), ahead = aim > .45;
    if(!man.ready && d < F.range){ man.ready = true; if(brace) brace(); } man.g.visible = d < F.range; if(d < F.hush && dx > 0) hush = Math.max(hush, man.seen > 0 ? .5 : 1);
    if(man.g.visible){ stir(man.g, dt, -dx, -dz); if(!F.meet && !man.said && d < F.groan){ man.said = true; groan(F.look || 0, d, (dx * Math.sin(S.camYaw) + dz * Math.cos(S.camYaw)) / (d || 1)); } }
    if(F.meet && W){ focusNow = 0; if(man.g.visible) meet(man, W, dt, d, aim, (dx * Math.sin(S.camYaw) + dz * Math.cos(S.camYaw)) / (d || 1)); focus = Math.max(focus, focusNow); continue; }
    if(man.g.visible && aim > F.aim && d < F.clear){ if(!man.seen && sound) sound.cue("figure"); const was = man.seen; man.seen += dt; focus = 1; if(W && was < F.callsAt && man.seen >= F.callsAt){ man.called = true; sayNow(W.call); if(startle) startle(.35); } }
    // it does not hold up to being looked at: it is ash, standing the way he stood, and it goes from the top
    if(d < 4 || S.px > p.x || man.seen > F.minSeconds || d < F.reach && man.seen > (F.callsAt || 0) + 1.5){ man.gone = true; crumble(man.g); if(man.seen > 0){ if(startle) startle(.85); if(W){ sayNow(W.fall); man.after = F.afterSeconds; } } } }
  for(const c of falling) c.t += dt;
  for(let i = rising.length - 1; i >= 0; i--){ const q = rising[i]; q.left -= dt; q.p.c.t = 4.2 * Math.max(0, q.left / q.all); if(q.left <= 0){ rising.splice(i, 1); scene.remove(q.p.o); q.then(); } }
  hush = Math.max(hush, S.quiet || 0);
  S.hush += (hush - S.hush) * Math.min(1, dt * (hush > S.hush ? .9 : .35)); S.focus += (focus - S.focus) * Math.min(1, dt * C.look.speed);
}

// for game/save.js. The lines he has already had do not come again, and what has fallen stays fallen.
// The first person he sees. He stops dead, whoever is playing, and it happens at its own pace: he calls, and calls again;
// they turn round; he asks; and they go. It waits for him to be looking, though not for ever. Only his feet are held.
function meet(man, W, dt, d, aim, pan){
  const F = man.F, M = F.meet; if(!man.t){ if(!(d < M.stopsAt && (aim > .8 || d < M.stopsAt * .7))) return; man.t = .001; man.beat = 0; man.grace = 0; man.seen = Math.max(man.seen, .001); S.held = true; if(sound) sound.cue("figure"); }
  const looking_ = aim > .82; if(!looking_ && !man.gone && (man.grace += dt) < M.grace) { focusNow = 0; return; } if(looking_) man.grace = 0; man.t += dt; focusNow = 1; const t = man.t, due = n => man.beat === n && t > M.at[n] && ++man.beat;
  if(due(0)){ sayNow(W.call); if(!M.turns && sound) groan(F.look || 0, d, pan); if(startle) startle(.35); } if(due(1)) say(W.again); if(due(2) && sound && M.turns) sound.shuffle(M.drag, pan, 4);
  if(M.turns && t > M.at[2]){ const k = Math.min(1, (t - M.at[2]) / M.turns), e = k * k * (3 - 2 * k), step = Math.floor(e * 5) + Math.min(1, (e * 5 % 1) * 2.2); man.g.rotation.y = F.turn + M.about * step / 5; }
  if(due(3) && M.turns) groan(F.look || 0, d, pan); if(due(4)) say(W.asks);
  if(due(5)){ man.gone = true; crumble(man.g); if(startle) startle(.9); sayNow(W.fall); man.holds = M.after; } }
let focusNow = 0;
export const memo = () => ({ done: list.filter(p => p.done).map(p => p.id), gone: men.map(m => m.gone) });
export function recall(o){ list.forEach(p => { p.done = o.done.includes(p.id); }); men.forEach((m, i) => { if(o.gone[i]){ m.gone = true; scene.remove(m.g); } }); queue.length = 0; line = null; if(el) el.classList.remove("on"); }
