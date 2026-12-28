// ui/opening.js — the film. Short scenes aboard the ship, cut together, played by the
// game itself: no video file, so it is sharp on every screen and costs nothing to load.
//
// WHAT PLAYS IS CONTENT. A film is a list of shots in story.json, each
//   { "shot": "sleepers", "seconds": 8, "caption": "..." }
// and this module knows how to draw each named shot and nothing about the order. A shot
// under half a second is a FLASH: it cuts in hard, with no caption. Reorder, cut and
// recaption freely; an unknown shot name is skipped.
//
//   fleet      nine ships, running dark
//   sleepers   the hall of pods, lights coming on down its length
//   pod        one of them, close
//   corridor   the survey ship, a lamp that will not stay on
//   suit       what is standing at the end of the corridor
//   cockpit    him, from behind, and the planet
//   planet     the planet alone, and the light on it
//   entry      going down
//   world      the real game world, at "at":[x, z, yaw, pitch]
//   black      nothing
//
// It draws with the game's own renderer. main.js asks frame() first; if it returns true
// the frame is taken and the world is not simulated. Everything built here is thrown away
// when the game starts.

let THREE, draw, renderer, tex, story, O;
let cam = null, built = {}, el = null;
let film = null;      // { shots, i, t, done }
let held = null;      // a single shot sitting behind the text screens
let warm = null, warmT = 0;
let clock = 0, calm = false, baseExposure = 1;

export function initOpening(config, storyData, deps){
  THREE = deps.THREE; draw = deps.draw; renderer = deps.renderer; tex = deps.tex; O = config.opening; story = storyData;
  calm = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  loadMaps(); baseExposure = renderer.toneMappingExposure;
  cam = new THREE.PerspectiveCamera(O.fov, innerWidth / innerHeight, .05, 400);
  el = { root: document.getElementById("film"), cap: document.getElementById("film-cap"),
         black: document.getElementById("film-black"), skip: document.getElementById("film-skip") };
  el.skip.textContent = (story.briefing && story.briefing.skipButton) || "";
  el.skip.onclick = e => { e.stopPropagation(); finish(); };
  addEventListener("keydown", e => { if(film && (e.key === "Escape" || e.key === " ")){ e.preventDefault(); finish(); } });
}

/* ---------------------------------------------------------------- playing --- */

export const active = () => !!(film || held);
export const filming = () => !!film;

export function play(shots, done){
  shots = (shots || []).filter(s => s && MAKE[s.shot]);
  if(!shots.length){ done(); return; }
  film = { shots, i: -1, t: 0, done };
  document.body.classList.add("film");
  startSound(); next();
}
// Leave one shot running behind the text. null clears it.
export function hold(name){
  held = name && MAKE[name] ? name : null;
  document.body.classList.toggle("film-held", !!held);
}
export function dispose(){
  renderer.toneMappingExposure = baseExposure; held = null; document.body.classList.remove("film-held");
  for(const k in built) built[k].scene && built[k].scene.traverse(o => {
    if(o.geometry) o.geometry.dispose(); if(o.material) (o.material.map && o.material.map.dispose(), o.material.dispose()); });
  built = {}; shipParts = null; envs.forEach(e => e.dispose()); envs.length = 0; clones.length = 0;
}

function next(){
  film.i++; film.t = 0;
  if(film.i >= film.shots.length){ finish(); return; }
  const s = film.shots[film.i], flash = s.seconds < .5;
  if(flash && calm){ next(); return; }          // no flashes for anyone who has asked for less motion
  el.cap.classList.remove("on");
  if(s.caption) setTimeout(() => { if(film && film.shots[film.i] === s){ el.cap.innerHTML = s.caption; el.cap.classList.add("on"); } }, O.captionDelayMs);
  hit(flash ? "flash" : s.shot);
}
function finish(){
  if(!film) return;
  const done = film.done; film = null;
  document.body.classList.remove("film"); el.cap.classList.remove("on"); el.black.style.opacity = 0;
  stopSound(); done();
}

// Returns true if the frame has been drawn. `world` is { scene, cam, look } so that a
// "world" shot can put the game's own camera somewhere and let the game draw itself.
export function frame(dt, world){
  if(!film && !held) return false;
  clock += dt;
  let s, k, dim = 0;
  if(film){
    film.t += dt; s = film.shots[film.i];
    if(film.t >= s.seconds){ next(); if(!film) return frame(0, world); s = film.shots[film.i]; }
    k = Math.min(1, film.t / s.seconds);
    if(s.seconds >= .5){
      const left = s.seconds - film.t, f = O.fadeSeconds, after = film.shots[film.i + 1];
      // out of black, and back to it, except into a flash: a flash interrupts
      dim = Math.max(1 - film.t / f, after && after.seconds < .5 ? 0 : 1 - left / f, 0);
      if(s.open) dim = Math.max(1 - film.t / f, 0);
    }
  } else {
    // while the player is reading or typing, build the sets the film is about to need, one
    // at a time, so that no cut has to wait for its scenery
    if(warm === null) warm = [...new Set(((story.briefing && story.briefing.beats) || []).flatMap(b => [...(b.shots || []), ...(b.arrival || [])]).map(q => q.shot))].filter(n => n !== "world" && MAKE[n]);
    warmT += dt; if(warmT > O.warmEverySeconds && warm.length){ warmT = 0; const n = warm.shift(); if(!built[n]){ built[n] = MAKE[n](); renderer.compile(built[n].scene, cam); } }
    s = { shot: held }; k = (Math.sin(clock * .05) + 1) / 2; }
  el.black.style.opacity = dim * dim * (3 - 2 * dim);
  if(s.shot === "world"){ renderer.toneMappingExposure = baseExposure; world.look(s.at || [0, 0, 0, 0], k); return false; }
  const b = built[s.shot] || (built[s.shot] = MAKE[s.shot]());
  cam.aspect = innerWidth / innerHeight;
  // a tall or narrow window sees the same width of the picture, not a slice of it
  cam.fov = O.fov * Math.max(1, Math.min(1.7, 1.5 / cam.aspect)); cam.updateProjectionMatrix();
  renderer.toneMappingExposure = baseExposure * (b.exposure || 1);
  freshen(); b.update(film ? film.t : clock, k, dt);
  draw(b.scene, cam);
  return true;
}

/* ------------------------------------------------------------------ sound ---
   A hull with nobody in it: a low drone that beats against itself, air moving, and a
   knock somewhere aft on every cut. Its own small context, made inside the click that
   signs the commission; if the browser will not give one, the film is silent. */
let ac = null, bus = null;
function startSound(){
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume();
    bus = ac.createGain(); bus.gain.value = 0; bus.connect(ac.destination);
    bus.gain.linearRampToValueAtTime(O.volume, ac.currentTime + 3);
    const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 260; lp.connect(bus);
    for(const [f, g] of [[41, .5], [41.6, .5], [82.4, .28], [123.1, .12], [174.9, .05]]){
      const o = ac.createOscillator(), a = ac.createGain(); o.type = "sawtooth"; o.frequency.value = f; a.gain.value = g * .4;
      o.connect(a); a.connect(lp); o.start(); bus._o = (bus._o || []).concat(o);
    }
    const n = ac.createBufferSource(), nf = ac.createBiquadFilter(), ng = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
    n.buffer = noise(4); n.loop = true; nf.type = "bandpass"; nf.frequency.value = 520; nf.Q.value = .6; ng.gain.value = .05;
    lfo.frequency.value = .22; lg.gain.value = .035; lfo.connect(lg); lg.connect(ng.gain);
    n.connect(nf); nf.connect(ng); ng.connect(bus); n.start(); lfo.start(); bus._o.push(n, lfo);
  } catch(e){ ac = null; bus = null; }
}
function noise(sec){
  const b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate), d = b.getChannelData(0);
  let v = 1; for(let i = 0; i < d.length; i++){ v = (v * 16807) % 2147483647; d[i] = v / 1073741824 - 1; } return b;
}
function hit(kind){
  if(!ac || !bus) return;
  try {
    const t = ac.currentTime, g = ac.createGain(); g.connect(bus);
    if(kind === "flash"){
      const n = ac.createBufferSource(), f = ac.createBiquadFilter(); n.buffer = noise(.4); f.type = "highpass"; f.frequency.value = 1400;
      n.connect(f); f.connect(g); g.gain.setValueAtTime(.5, t); g.gain.exponentialRampToValueAtTime(.001, t + .32); n.start(); return;
    }
    const o = ac.createOscillator(); o.type = "sine"; o.frequency.setValueAtTime(kind === "entry" ? 70 : 96, t); o.frequency.exponentialRampToValueAtTime(34, t + 1.6);
    o.connect(g); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(1.1, t + .03); g.gain.exponentialRampToValueAtTime(.001, t + 2.4);
    o.start(); o.stop(t + 2.5);
    // metal, answering
    const m = ac.createOscillator(), mg = ac.createGain(); m.type = "triangle"; m.frequency.setValueAtTime(311, t + .5); m.frequency.linearRampToValueAtTime(287, t + 3);
    mg.gain.setValueAtTime(.0001, t + .5); mg.gain.exponentialRampToValueAtTime(.05, t + 1.2); mg.gain.exponentialRampToValueAtTime(.0005, t + 3.4);
    m.connect(mg); mg.connect(bus); m.start(t + .5); m.stop(t + 3.5);
    if(kind === "entry"){
      const n = ac.createBufferSource(), f = ac.createBiquadFilter(), eg = ac.createGain(); n.buffer = noise(4); n.loop = true; f.type = "lowpass"; f.frequency.value = 700;
      eg.gain.setValueAtTime(.05, t); eg.gain.linearRampToValueAtTime(1.2, t + 4); n.connect(f); f.connect(eg); eg.connect(bus); n.start(); bus._o.push(n);
    }
  } catch(e){}
}
function stopSound(){
  if(!ac || !bus) return;
  const b = bus; bus = null;
  try { b.gain.cancelScheduledValues(ac.currentTime); b.gain.setValueAtTime(b.gain.value, ac.currentTime);
    b.gain.linearRampToValueAtTime(0, ac.currentTime + 1.2);
    setTimeout(() => { (b._o || []).forEach(o => { try { o.stop(); } catch(e){} }); b.disconnect(); }, 1400); } catch(e){}
}

/* ------------------------------------------------------------------ props ---
   Art, so the shapes and colours are written here. h() is a fixed scatter: the film must
   not touch the world's random stream, or watching it would move the trees.

   Every set was built against a photograph: the station's laboratory with its lamps out
   while the crew slept, a shuttle flight deck during entry, a suit stowed in an airlock,
   the terminator from orbit. What those have in common is what is copied here: one or two
   small light sources and a great deal of black; nothing clean; every surface carrying
   something bolted, taped or tied to it; and metal that shows you the room. */
const h = n => { const v = Math.sin(n * 91.7 + 1.3) * 43758.5453; return v - Math.floor(v); };
const flicker = t => (Math.sin(t * 17) + Math.sin(t * 7.3) + Math.sin(t * 2.1) > .2 ? 1 : .12) * (Math.sin(t * .9) > -.75 ? 1 : .05);
const lin = c => new THREE.Color(c).convertSRGBToLinear();     // a light is the colour it says it is
const V = (x, y, z) => new THREE.Vector3(x, y, z);

let maps = null;
// Two scanned metals, turned into grime: how worn and how dirty, without their own colour.
function loadMaps(){
  if(maps) return maps;
  const blank = (v, enc) => { const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d"); g.fillStyle = v; g.fillRect(0, 0, 512, 512); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if(enc) t.encoding = THREE.sRGBEncoding; return t; };
  maps = { plate: blank("#ccc", true), plateR: blank("#999"), plateN: blank("#8080ff"), hull: blank("#ccc", true), hullR: blank("#999") };
  const L = new THREE.ImageLoader(), into = (t, im, f) => { const g = t.image.getContext("2d"); g.drawImage(im, 0, 0, 512, 512); if(f){ const d = g.getImageData(0, 0, 512, 512); f(d.data); g.putImageData(d, 0, 0); } t.needsUpdate = true; };
  const grime = (mean, gain, base, tint) => d => { for(let i = 0; i < d.length; i += 4){ const l = (d[i] + d[i + 1] + d[i + 2]) / 3, v = base + (l - mean) * gain; d[i] = v + (d[i] - l) * tint; d[i + 1] = v + (d[i + 1] - l) * tint; d[i + 2] = v + (d[i + 2] - l) * tint; } };
  for(const [n, m] of [["plate", 88], ["hull", 72]]) L.load(`assets/textures/${n}_diff.jpg`, im => { into(maps[n], im, grime(m, 2.4, 196, n === "plate" ? .5 : .15)); into(maps[n + "R"], im, grime(m, -2.2, 140, 0)); }, undefined, () => {});
  L.load("assets/textures/plate_nor.jpg", im => into(maps.plateN, im), undefined, () => {});
  return maps;
}
const rep = (t, x, y) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; clones.push([c, t]); return c; };
const clones = [];                                              // clones share a canvas but not its uploads
function freshen(){ for(const [c, t] of clones) if(c._v !== t.version){ c._v = t.version; c.needsUpdate = true; } }

const std = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: lin(c), roughness: .6, metalness: .3 }, o));
// painted metal that has been lived with; k scales the texture
const worn = (c, k = 1, o = {}) => { const m = loadMaps(), [a, b] = Array.isArray(k) ? k : [k, k]; return std(c, Object.assign({ map: rep(m.plate, a, b), roughnessMap: rep(m.plateR, a, b), normalMap: rep(m.plateN, a, b), roughness: 1, metalness: .35 }, o)); };
const sheet = (c, k = 1, o = {}) => { const m = loadMaps(), [a, b] = Array.isArray(k) ? k : [k, k]; return std(c, Object.assign({ map: rep(m.hull, a, b), roughnessMap: rep(m.hullR, a, b), roughness: 1, metalness: .5 }, o)); };
const glow = (c, o = {}) => new THREE.MeshBasicMaterial(Object.assign({ color: lin(c) }, o));

function stage(fog, density){ const s = new THREE.Scene(); s.background = lin(fog); if(density) s.fog = new THREE.FogExp2(lin(fog).getHex(), density); return s; }
function box(s, m, w, hh, d, x, y, z, rx = 0, ry = 0, rz = 0){ const b = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), m); b.position.set(x, y, z); b.rotation.set(rx, ry, rz); s.add(b); return b; }
function cyl(s, m, r1, r2, l, x, y, z, rx = 0, ry = 0, rz = 0, n = 20){ const b = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, l, n), m); b.position.set(x, y, z); b.rotation.set(rx, ry, rz); s.add(b); return b; }
function cable(s, m, pts, r = .012){ const c = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), pts.length * 7, r, 6), m); s.add(c); return c; }
function canvasTexture(w, hh, draw){ const c = document.createElement("canvas"); c.width = w; c.height = hh; draw(c.getContext("2d"), w, hh); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; }
let soft = null;
const softDot = () => soft || (soft = canvasTexture(64, 64, (g, w) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(.25, "rgba(255,255,255,.45)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, w, w); }));
function lamp(s, color, size, x, y, z, op = 1){ const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: lin(color), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.scale.setScalar(size); m.position.set(x, y, z); s.add(m); return m; }
function stars(s, n, r, bright = 1){ const p = [], c = []; for(let i = 0; i < n; i++){ const a = h(i) * 6.283, y = h(i + .5) * 2 - 1, q = Math.sqrt(1 - y * y), b = (.05 + Math.pow(h(i + .25), 9) * .95) * bright, w = h(i + .7); p.push(Math.cos(a) * q * r, y * r, Math.sin(a) * q * r); c.push(b * (.85 + w * .15), b * .93, b * (1.05 - w * .25)); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.5, sizeAttenuation: false, vertexColors: true, fog: false })); s.add(m); return m; }
function stencil(s, text, w, x, y, z, rx, ry, rz, c = "rgba(20,22,24,.85)"){ const t = canvasTexture(512, 128, (g, W, H) => { g.fillStyle = c; g.font = "600 74px monospace"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, W / 2, H / 2, W - 20); g.globalCompositeOperation = "destination-out"; for(let i = 0; i < 260; i++){ g.globalAlpha = h(i) * .8; g.fillRect(h(i + 1) * W, h(i + 2) * H, 1 + h(i + 3) * 9, 1 + h(i + 4) * 2); } });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .9, depthWrite: false })); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); s.add(m); return m; }
// Let the set light itself: what the metal reflects is the room it is in.
function lightFromWithin(s, at, near = .05){ try { const p = new THREE.PMREMGenerator(renderer);
  // it is taken from the origin, so bring the place we want to the origin
  // this three.js stores it as RGBE, which nothing blended can be drawn into: glows and
  // decals would come back as nonsense and turn every metal black
  const off = []; s.traverse(o => { if(o.visible && o.material && (o.isSprite || o.isPoints || o.material.transparent || o.material.isShaderMaterial)){ o.visible = false; off.push(o); } });
  s.position.set(-at[0], -at[1], -at[2]); s.updateMatrixWorld(true); const rt = p.fromScene(s, .02, near, 200); s.position.set(0, 0, 0); s.updateMatrixWorld(true); off.forEach(o => { o.visible = true; }); s.environment = rt.texture; envs.push(rt); p.dispose(); } catch(e){} }
const envs = [];

/* The planet. All of it is worked out per pixel: ground, weather, and light that goes red
   and then out as it comes in lower, the way it does in the photograph. */
const PLANET_GLSL = `
float hs(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float ns(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hs(i), hs(i + vec3(1,0,0)), f.x), mix(hs(i + vec3(0,1,0)), hs(i + vec3(1,1,0)), f.x), f.y), mix(mix(hs(i + vec3(0,0,1)), hs(i + vec3(1,0,1)), f.x), mix(hs(i + vec3(0,1,1)), hs(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fb(vec3 p){ float a = .5, s = 0.0; for(int i = 0; i < 5; i++){ s += a * ns(p); p = p * 2.03 + 7.1; a *= .5; } return s; }`;
function planet(r, sunDir){
  const g = new THREE.Group(), sun = sunDir.clone().normalize(), u = { sun: { value: sun }, t: { value: 0 } };
  const vs = "varying vec3 n, w; void main(){ n = normalize(mat3(modelMatrix) * normal); vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }";
  g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 128, 96), new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: PLANET_GLSL + `
    uniform vec3 sun; uniform float t; varying vec3 n, w;
    void main(){
      vec3 N = normalize(n), v = normalize(cameraPosition - w); float mu = dot(N, sun);
      vec3 q = N * 3.0; float warp = fb(q * 1.3 + 3.0);
      float land = fb(q * 2.2 + warp * 1.6), fine = fb(q * 14.0 + warp * 2.0);
      // craters and wadis: slope of the ground toward the light
      float e = .012, relief = (fb((N + sun * e) * 26.0) - fb((N - sun * e) * 26.0)) * 3.2 + (fb((N + sun * e) * 9.0) - fb((N - sun * e) * 9.0)) * 3.0;
      vec3 ash = mix(vec3(.10, .082, .066), vec3(.30, .245, .19), smoothstep(.30, .68, land)) * (.72 + fine * .55);
      ash = mix(ash, vec3(.045, .04, .038), smoothstep(.56, .70, fb(q * 3.1 + 11.0)) * .8);
      // the green: a strip no wider than the light allows, broken along its length
      float edge = mu - .055 + (warp - .5) * .10; float green = exp(-edge * edge / .0052) * smoothstep(.22, .50, fb(q * 7.0 + 2.0) + .12);
      vec3 ground = mix(ash, vec3(.07, .20, .045) * (.6 + fine), clamp(green * 1.5, 0.0, 1.0));
      vec3 ice = vec3(.30, .34, .40) * (.4 + fine); ground = mix(ground, ice, smoothstep(-.05, -.25, mu));
      // weather boils off the dawn line and trails away over the ash
      vec3 cq = vec3(N.x * 4.0, N.y * 9.0, N.z * 4.0) + vec3(t * .004, 0.0, warp * 2.0); float cl = fb(cq + fb(cq * 2.0) * 1.4);
      float cloud = smoothstep(.50, .78, cl + .16 * exp(-pow((mu - .12) / .16, 2.0))) * .9 * (1.0 - .75 * green);
      float lit = smoothstep(-.06, .34, mu + relief * .10 * (1.0 - cloud));
      // the lower the sun, the more air its light has crossed
      vec3 light = mix(mix(vec3(1.0, .26, .08), vec3(1.0, .93, .84), smoothstep(-.02, .34, mu)), vec3(.9, .95, .8), green * .7) * (lit * 1.5 + green * .22);
      vec3 cloudShade = vec3(.80, .79, .80) * (.55 + .6 * fb(cq * 3.0 + sun));
      vec3 c = mix(ground, cloudShade, cloud) * light;
      c += mix(ground, vec3(.10, .12, .16), cloud) * vec3(.10, .14, .22) * .05;                       // starlight, barely
      float rim = pow(1.0 - max(dot(N, v), 0.0), 3.2); vec3 air = mix(vec3(.9, .34, .12), vec3(.32, .55, 1.0), smoothstep(.0, .30, mu));
      c += air * rim * smoothstep(-.12, .25, mu) * .85;
      gl_FragColor = vec4(pow(clamp(c * 1.05 / (c * .55 + .75), 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
    }` })));
  // air standing up past the edge: thin, and blue only where the sun reaches it
  g.add(new THREE.Mesh(new THREE.SphereGeometry(r * 1.018, 128, 96), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, vertexShader: vs, fragmentShader: `
    uniform vec3 sun; varying vec3 n, w; void main(){ vec3 v = normalize(cameraPosition - w); float d = clamp(-dot(normalize(n), v) / .19, 0.0, 1.0), mu = dot(normalize(n), sun);
      vec3 a = mix(vec3(1.0, .30, .08), vec3(.30, .56, 1.0), smoothstep(-.04, .26, mu)); gl_FragColor = vec4(a * pow(d, 2.6) * smoothstep(-.18, .16, mu) * 1.25, 1.0); }` })));
  g.tick = t => { u.t.value = t; };
  return g;
}

/* One ship of the nine: pressure drums, a spine, tanks in foil, radiators, and thousands of
   small things bolted on. Built once and shared. */
let shipParts = null;
function shipModel(){
  if(shipParts) return shipParts.clone(true);
  const g = new THREE.Group(), white = worn(0xc9c8c2, 2, { metalness: .15 }), grey = worn(0x6d7075, 3, { metalness: .5 }), dark = sheet(0x2b2d30, 2), foil = std(0xb98a3c, { roughness: .34, metalness: 1, normalMap: foilNormal(), normalScale: new THREE.Vector2(1.6, 1.6) }), black = std(0x0a0b0c, { roughness: .8 });
  const X = [0, 0, Math.PI / 2];
  for(let i = 0; i < 5; i++){ cyl(g, i === 2 ? grey : white, 1.02, 1.02, 1.9, -3.4 + i * 2.15, 0, 0, ...X, 40); for(const d of [-1, 1]){ cyl(g, dark, 1.07, 1.07, .10, -3.4 + i * 2.15 + d * .92, 0, 0, ...X, 40); } cyl(g, grey, .74, .74, .30, -2.32 + i * 2.15, 0, 0, ...X, 28);
    for(let k = 0; k < 12; k++){ const a = k / 12 * 6.283; box(g, grey, 1.7, .05, .05, -3.4 + i * 2.15, Math.cos(a) * 1.04, Math.sin(a) * 1.04, a); } }
  // the wheel where the sleepers are: it turns
  const wheel = new THREE.Group(); wheel.position.x = .9; g.add(wheel); g.wheel = wheel; wheel.name = "wheel";
  const rim = new THREE.Mesh(new THREE.TorusGeometry(3.7, .46, 18, 90), white); rim.rotation.y = Math.PI / 2; wheel.add(rim); const rim2 = new THREE.Mesh(new THREE.TorusGeometry(3.7, .50, 8, 24), dark); rim2.rotation.y = Math.PI / 2; rim2.scale.z = .35; wheel.add(rim2);
  for(let i = 0; i < 6; i++){ const a = i / 6 * 6.283, s = cyl(wheel, grey, .17, .22, 3, 0, Math.cos(a) * 2.1, Math.sin(a) * 2.1, a, 0, 0, 12); box(wheel, foil, .5, .7, .5, 0, Math.cos(a) * 1.35, Math.sin(a) * 1.35, a); }
  for(let i = 0; i < 48; i++){ const a = i / 48 * 6.283; box(wheel, grey, .98, .10, .10, 0, Math.cos(a) * 3.7, Math.sin(a) * 3.7, a); if(h(i) < .5) box(wheel, glow(0xffd8a0), .05, .035, .07, .43, Math.cos(a + .06) * 3.72, Math.sin(a + .06) * 3.72, a); }
  // the open spine and its tanks
  for(let i = 0; i < 9; i++) for(const [y, z] of [[.5, .5], [.5, -.5], [-.5, .5], [-.5, -.5]]){ box(g, grey, 1, .06, .06, -5.2 - i, y, z); if(y > 0) box(g, grey, .05, 1, .05, -5.2 - i, 0, z); if(z > 0) box(g, grey, .05, .05, 1, -5.2 - i, y, 0); box(g, grey, .045, .045, 1.4, -5.2 - i, y, 0, 0, .78 * (i % 2 ? 1 : -1)); }
  for(let i = 0; i < 3; i++) for(let k = 0; k < 4; k++){ const a = k / 4 * 6.283 + .4, t = new THREE.Mesh(new THREE.SphereGeometry(1.02, 28, 20), (i + k) % 3 ? foil : white); t.position.set(-6 - i * 2.4, Math.cos(a) * 1.55, Math.sin(a) * 1.55); g.add(t); }
  for(const d of [-1, 1]) for(let i = 0; i < 4; i++){ const p = box(g, i % 2 ? sheet(0xb9bcc0, 2, { metalness: .1 }) : sheet(0x9a9da2, 2, { metalness: .1 }), 1.7, .05, 4.4, -5.8 - i * 1.85, 0, d * 5.0); box(g, grey, .06, .10, 4.4, -5.0 - i * 1.85, 0, d * 5.0); }
  const eng = new THREE.MeshStandardMaterial({ color: lin(0x3a3530), roughness: .45, metalness: .9, side: THREE.DoubleSide }); cyl(g, dark, 1.6, 1.2, 1.2, -14.2, 0, 0, ...X, 30);
  for(let i = 0; i < 4; i++){ const a = i / 4 * 6.283 + .78, c = new THREE.Mesh(new THREE.CylinderGeometry(.28, .82, 1.8, 26, 1, true), eng); c.rotation.z = -Math.PI / 2; c.position.set(-15.6, Math.cos(a) * 1.05, Math.sin(a) * 1.05); g.add(c); }
  // the nose: docking ring, dishes, whips
  cyl(g, dark, .55, .95, .8, 6.6, 0, 0, 0, 0, -Math.PI / 2, 30); cyl(g, grey, .62, .62, .18, 7.05, 0, 0, ...X, 30); const dish = new THREE.Mesh(new THREE.SphereGeometry(.85, 26, 12, 0, 6.283, 0, .95), white); dish.material.side = THREE.DoubleSide; dish.position.set(5, 1.75, .3); dish.rotation.set(.5, 0, 2.2); g.add(dish); cyl(g, grey, .03, .03, 1.0, 5, 1.4, .2); for(let i = 0; i < 6; i++) cyl(g, grey, .012, .012, 2.2, 5.9 + h(i) * .8, .7 + h(i + 3), (h(i + 6) - .5) * 1.6, h(i) - .5, 0, h(i + 9) - .8, 5);
  // small things
  for(let i = 0; i < 260; i++){ const a = h(i) * 6.283, x = -4.3 + h(i + 300) * 10.8, r = 1.03 + h(i + 600) * .05, m = [white, grey, dark, foil][(h(i + 900) * 4) | 0], s = .05 + Math.pow(h(i + 1200), 3) * .42; box(g, m, s * (1 + h(i + 1) * 2), s * .5 + .03, s, x, Math.cos(a) * r, Math.sin(a) * r, a); }
  for(let i = 0; i < 34; i++){ const a = h(i + 40) * 6.283; box(g, glow(h(i) < .8 ? 0xffd6a0 : 0xcfe8ff), .09, .02, .055, -4 + h(i + 60) * 9.5, Math.cos(a) * 1.045, Math.sin(a) * 1.045, a); }
  g.traverse(o => { if(o.isMesh && !o.material.isMeshBasicMaterial){ o.castShadow = o.receiveShadow = true; } });
  shipParts = g; return g.clone(true);
}
let foilN = null;
const foilNormal = () => foilN || (foilN = tex.normalTexture("filmFoil", 256, (u, v) => tex.ridgeTile(u, v, 7, 4, 5) * .8 + tex.fbmTile(u * 20, v * 20, 20, 2, 9) * .2, 9, { repeat: [3, 2] }));

/* A person behind frosted glass. Painted as a photograph would see them: lit from one side,
   eyes shut, and then put out of focus by the frost. */
function sleeper(w, hh, warm, seed, blur){
  return canvasTexture(w, hh, (g, W, H) => {
    const c = document.createElement("canvas"); c.width = W; c.height = H; const p = c.getContext("2d"), cx = W * (.5 + (h(seed) - .5) * .05), fy = H * .235, fr = W * (.150 + h(seed + 1) * .015);
    const bg = p.createLinearGradient(0, 0, W, H); bg.addColorStop(0, warm ? "#d9a063" : "#8fb3bd"); bg.addColorStop(.45, warm ? "#8a5327" : "#46646d"); bg.addColorStop(1, warm ? "#1f0f06" : "#0b1519"); p.fillStyle = bg; p.fillRect(0, 0, W, H);
    const skin = warm ? ["#ffe0b8", "#d39a68", "#5e3318"] : [["#c9d2cf", "#8d9c9b", "#2f3d40"], ["#a59d92", "#6d6a64", "#22282a"], ["#d4dad8", "#99a5a5", "#354246"]][(h(seed + 2) * 3) | 0], hair = warm ? "#2a140a" : ["#11171a", "#2b2621", "#59564f"][(h(seed + 3) * 3) | 0], long = warm || h(seed + 4) < .5;
    // hair behind, shoulders in a thin white shirt, neck, face
    p.fillStyle = hair; p.beginPath(); p.ellipse(cx, fy - fr * .12, fr * 1.16, fr * 1.42, 0, 0, 7); p.fill(); if(long){ p.beginPath(); p.moveTo(cx - fr * 1.16, fy); p.quadraticCurveTo(cx - fr * 1.45, fy + fr * 1.9, cx - fr * .8, fy + fr * 2.5); p.lineTo(cx + fr * .8, fy + fr * 2.5); p.quadraticCurveTo(cx + fr * 1.45, fy + fr * 1.9, cx + fr * 1.16, fy); p.fill(); }
    const sg = p.createLinearGradient(cx - W * .34, 0, cx + W * .36, 0); sg.addColorStop(0, warm ? "#f4dcb8" : "#c6d6d8"); sg.addColorStop(.55, warm ? "#a87a50" : "#6d8288"); sg.addColorStop(1, warm ? "#3a2010" : "#1c292d"); p.fillStyle = sg; p.beginPath(); p.moveTo(cx - fr * .5, fy + fr * 1.65); p.bezierCurveTo(cx - W * .30, fy + fr * 2.0, cx - W * .345, fy + fr * 2.5, cx - W * .345, H * .62); p.lineTo(cx - W * .30, H * 1.05); p.lineTo(cx + W * .30, H * 1.05); p.lineTo(cx + W * .345, H * .62); p.bezierCurveTo(cx + W * .345, fy + fr * 2.5, cx + W * .30, fy + fr * 2.0, cx + fr * .5, fy + fr * 1.65); p.fill();
    p.strokeStyle = "rgba(0,0,0,.22)"; p.lineWidth = W * .012; for(const d of [-1, 1]){ p.beginPath(); p.moveTo(cx + d * W * .225, H * .47); p.quadraticCurveTo(cx + d * W * .205, H * .7, cx + d * W * .22, H); p.stroke(); }
    const ng = p.createLinearGradient(cx - fr, 0, cx + fr, 0); ng.addColorStop(0, skin[1]); ng.addColorStop(1, skin[2]); p.fillStyle = ng; p.fillRect(cx - fr * .44, fy + fr * .8, fr * .88, fr * 1.1);
    const f = p.createRadialGradient(cx - fr * .45, fy - fr * .3, fr * .1, cx, fy, fr * 1.5); f.addColorStop(0, skin[0]); f.addColorStop(.5, skin[1]); f.addColorStop(1, skin[2]); p.fillStyle = f; p.beginPath(); p.moveTo(cx - fr * .92, fy - fr * .45); p.bezierCurveTo(cx - fr * .98, fy + fr * .5, cx - fr * .55, fy + fr * 1.2, cx, fy + fr * 1.28); p.bezierCurveTo(cx + fr * .55, fy + fr * 1.2, cx + fr * .98, fy + fr * .5, cx + fr * .92, fy - fr * .45); p.bezierCurveTo(cx + fr * .8, fy - fr * 1.35, cx - fr * .8, fy - fr * 1.35, cx - fr * .92, fy - fr * .45); p.fill();
    p.fillStyle = hair; p.beginPath(); p.moveTo(cx - fr * 1.05, fy - fr * .2); p.quadraticCurveTo(cx - fr * .9, fy - fr * 1.6, cx + fr * .1, fy - fr * 1.5); p.quadraticCurveTo(cx + fr * 1.15, fy - fr * 1.4, cx + fr * 1.05, fy - fr * .1); p.quadraticCurveTo(cx + fr * .8, fy - fr * .85, cx + fr * .1, fy - fr * .92); p.quadraticCurveTo(cx - fr * .75, fy - fr * .85, cx - fr * 1.05, fy - fr * .2); p.fill();
    const dk = (x, y, rx, ry, a) => { const q = p.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(20,8,4,${a})`); q.addColorStop(1, "rgba(20,8,4,0)"); p.save(); p.translate(cx + x * fr, fy + y * fr); p.scale(rx * fr, ry * fr); p.fillStyle = q; p.beginPath(); p.arc(0, 0, 1, 0, 7); p.fill(); p.restore(); };
    dk(-.38, -.14, .34, .20, .38); dk(.40, -.14, .36, .22, .55); dk(.14, .32, .22, .34, .45); dk(0, .47, .24, .09, .6); dk(0, .92, .34, .12, .4); dk(.62, .45, .45, .8, .5);
    p.strokeStyle = "rgba(25,10,6,.75)"; p.lineWidth = fr * .055; for(const d of [-1, 1]){ p.beginPath(); p.arc(cx + d * fr * .39, fy - fr * .20, fr * .20, .45, 2.69); p.stroke(); } p.strokeStyle = "rgba(120,50,36,.7)"; p.lineWidth = fr * .085; p.beginPath(); p.moveTo(cx - fr * .25, fy + fr * .74); p.quadraticCurveTo(cx, fy + fr * .79, cx + fr * .25, fy + fr * .74); p.stroke();
    // the glass: out of focus everywhere, less so where a hand might have wiped it
    g.filter = `blur(${blur}px)`; g.drawImage(c, 0, 0); g.filter = `blur(${blur * .42}px)`; g.save(); const m = document.createElement("canvas"); m.width = W; m.height = H; const mg = m.getContext("2d"); mg.filter = `blur(${blur * .42}px)`; mg.drawImage(c, 0, 0); mg.filter = "none"; mg.globalCompositeOperation = "destination-in"; const mk = mg.createRadialGradient(cx, fy + fr * .2, fr * .3, cx, fy + fr * .3, fr * 2.3); mk.addColorStop(0, "rgba(0,0,0,.9)"); mk.addColorStop(1, "rgba(0,0,0,0)"); mg.fillStyle = mk; mg.fillRect(0, 0, W, H); g.restore(); g.filter = "none"; g.drawImage(m, 0, 0);
    // frost creeping from the edges, and beads that have run
    const d = g.getImageData(0, 0, W, H), q = d.data, tint = warm ? [255, 226, 190] : [205, 228, 236];
    for(let y = 0; y < H; y++) for(let x = 0; x < W; x++){ const ex = Math.min(x, W - x) / W, ey = Math.min(y, H - y) / H, n = tex.fbmTile(x / W * 9, y / H * 18, 18, 4, 31 + (seed | 0)), fz = Math.max(0, Math.min(1, (.17 - Math.min(ex, ey * 1.5) + (n - .5) * .40) * 4)) * .72 + (n - .4) * .10, i = (y * W + x) * 4; for(let k = 0; k < 3; k++) q[i + k] = q[i + k] * (1 - fz) + tint[k] * (.42 + n * .55) * fz * (warm ? .95 : .8) + (h(i + k) - .5) * 5; }
    g.putImageData(d, 0, 0);
    for(let i = 0; i < W * .55; i++){ const x = h(i + seed) * W, y = h(i + seed + 500) * H, r = (.5 + Math.pow(h(i + 900), 6) * 4) * W / 380; g.fillStyle = "rgba(0,0,0,.22)"; g.beginPath(); g.arc(x + r * .3, y + r * .4, r, 0, 7); g.fill(); g.fillStyle = warm ? "rgba(255,240,215,.5)" : "rgba(230,245,250,.45)"; g.beginPath(); g.arc(x - r * .25, y - r * .3, r * .45, 0, 7); g.fill(); if(h(i + 77) < .07){ const s = g.createLinearGradient(0, y - H * .16, 0, y); s.addColorStop(0, "rgba(255,255,255,0)"); s.addColorStop(1, "rgba(255,255,255,.13)"); g.fillStyle = s; g.fillRect(x - r * .5, y - H * .16, r, H * .16); } }
  });
}

/* A pressure suit, after the stowed one in the photograph: a hard white torso, a clear dome
   with a gold visor over it, a control box on the chest, straps, hoses, and cloth that has
   been folded and unfolded for years. */
function figure(o = {}){
  const g = new THREE.Group(), cloth = std(0xcfccc3, { roughness: .95, metalness: 0, normalMap: clothNormal(), normalScale: new THREE.Vector2(.35, .35) }), hard = std(0xdad8d0, { roughness: 1, roughnessMap: rep(loadMaps().hullR, 1, 1), metalness: .04 }), metal = std(0xa9adb2, { roughness: .25, metalness: 1 }), dark = std(0x17191b, { roughness: .6 }), strap = std(0x8a6a3a, { roughness: .95, metalness: 0 }), red = std(0x9a2418, { roughness: .5 });
  const lathe = (pts, m, x, y, z, folds = 0, seed = 0) => { const geo = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 40); if(folds){ const p = geo.attributes.position; for(let i = 0; i < p.count; i++){ const px = p.getX(i), py = p.getY(i), pz = p.getZ(i), a = Math.atan2(pz, px), k = 1 + folds * (Math.pow(Math.max(0, Math.sin(py * 74 + Math.sin(a * 2 + seed) * 2.1 + Math.sin(a * 3 + py * 9) * .9)), 1.6) - .3); p.setX(i, px * k); p.setZ(i, pz * k); } geo.computeVertexNormals(); } const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); g.add(q); return q; };
  const dense = (pts, n = 6) => { const c = new THREE.SplineCurve(pts.map(p => new THREE.Vector2(p[0], p[1]))).getPoints(pts.length * n); return c.map(v => [Math.max(.001, v.x), v.y]); };
  const torso = lathe(dense([[.20, 0], [.265, .05], [.275, .20], [.29, .36], [.30, .50], [.27, .62], [.19, .70], [.17, .72]]), hard, 0, .98, 0); torso.scale.z = .78;
  const waist = lathe(dense([[.24, 0], [.26, .08], [.25, .16], [.22, .22]], 10), cloth, 0, .84, 0, .05, 2); waist.scale.z = .8;
  const belt = new THREE.Mesh(new THREE.TorusGeometry(.262, .022, 10, 48), metal); belt.rotation.x = Math.PI / 2; belt.scale.y = .8; belt.position.y = 1.03; g.add(belt);
  // the pack
  box(g, hard, .56, .82, .24, 0, 1.36, -.33); box(g, dark, .50, .10, .26, 0, 1.80, -.32); cable(g, dark, [[-.2, 1.72, -.24], [-.34, 1.62, -.02], [-.27, 1.44, .19], [-.12, 1.38, .25]], .017); cable(g, std(0x2a3f66, { roughness: .7 }), [[.2, 1.70, -.24], [.35, 1.56, .0], [.27, 1.36, .20], [.12, 1.32, .25]], .015);
  // the box on the chest
  const dcm = box(g, hard, .30, .19, .10, 0, 1.36, .255); box(g, dark, .13, .045, .01, -.045, 1.425, .308); const read = box(g, glow(o.live ? 0xff5a30 : 0x3a0f08), .10, .022, .004, -.045, 1.425, .3145); for(let i = 0; i < 5; i++) cyl(g, i === 4 ? red : metal, .013, .015, .022, -.11 + i * .055, 1.345, .312, Math.PI / 2, 0, 0, 14); box(g, red, .035, .02, .02, .105, 1.425, .312); for(let i = 0; i < 3; i++) box(g, metal, .016, .035, .012, .07 + i * .03, 1.39, .309);
  for(const d of [-1, 1]){ cable(g, strap, [[d * .13, 1.70, .13], [d * .155, 1.55, .235], [d * .14, 1.30, .25], [d * .16, 1.08, .22]], .013); box(g, metal, .05, .035, .02, d * .148, 1.47, .25);
    const a = lathe(dense([[.075, -.62], [.090, -.52], [.098, -.36], [.112, -.24], [.125, -.08], [.135, .02], [.09, .10]], 9), cloth, d * .375, 1.56, 0, .075, d); a.rotation.z = d * .13; cyl(g, metal, .083, .083, .035, d * .456, .965, 0, 0, 0, d * .13, 28); const ring = new THREE.Mesh(new THREE.TorusGeometry(.135, .016, 10, 32), metal); ring.position.set(d * .335, 1.58, 0); ring.rotation.y = Math.PI / 2; g.add(ring);
    lathe(dense([[.115, 0], [.108, .10], [.118, .32], [.135, .44], [.142, .66], [.15, .80]], 9), cloth, d * .145, .08, 0, .07, d * 2); box(g, hard, .19, .11, .34, d * .145, .06, .045); box(g, dark, .20, .035, .36, d * .145, .015, .045); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.185, .024, 12, 48), metal); ring.rotation.x = Math.PI / 2; ring.position.y = 1.705; g.add(ring); for(const x of [-.17, .17]) box(g, red, .03, .03, .035, x, 1.715, .09);
  const head = new THREE.Group(); head.position.y = 1.90; g.add(head); g.head = head;
  const shell = new THREE.Mesh(new THREE.SphereGeometry(.232, 48, 36, 0, 6.283, 0, 2.35), hard); shell.rotation.x = -.42; shell.scale.set(1, 1.02, 1.08); head.add(shell);
  const vis = new THREE.Mesh(new THREE.SphereGeometry(.226, 64, 40, 0, Math.PI, .62, 1.62), new THREE.MeshStandardMaterial({ color: lin(o.dark ? 0x5a4a30 : 0xc79a52), roughness: .04, metalness: 1, envMapIntensity: 1.6 })); vis.scale.set(1, 1.03, 1.18); head.add(vis); g.visor = vis;
  const lip = new THREE.Mesh(new THREE.TorusGeometry(.216, .011, 10, 64), metal); lip.position.z = .055; lip.scale.y = 1.05; head.add(lip); for(const d of [-1, 1]){ cyl(head, metal, .035, .035, .03, d * .234, .02, .03, 0, 0, Math.PI / 2, 24); const pod = box(head, hard, .055, .085, .11, d * .235, .125, .06); for(const y of [-.018, .022]){ cyl(head, metal, .018, .018, .012, d * .235, .125 + y, .118, Math.PI / 2, 0, 0, 18); } } box(head, hard, .10, .05, .10, 0, .235, .07, -.5);
  g.traverse(q => { if(q.isMesh && !q.material.isMeshBasicMaterial) q.castShadow = q.receiveShadow = true; });
  return g;
}
let clothN = null;
const clothNormal = () => clothN || (clothN = tex.normalTexture("filmCloth", 256, (u, v) => tex.fbmTile(u * 5, v * 9, 9, 4, 12) * .7 + (Math.sin(u * 6.283 * 60) * Math.sin(v * 6.283 * 60) * .5 + .5) * .10, 5, { repeat: [2, 2] }));

/* Everything that ends up on the wall of a ship: lockers, vents, valves, boxes, lights,
   bags and cable. Instanced by kind. side is -1 or 1; the wall stands at x = side * at. */
function clutter(s, side, at, y0, y1, z0, z1, n, seed, leds, loose = true){
  const mats = [worn(0xaeb0ab, .6), worn(0x7a7e80, .8), sheet(0x34383b, .7), worn(0xc9c4b4, .5), sheet(0x23262a, .5), std(0xb8b39f, { roughness: .95, metalness: 0, normalMap: clothNormal() })], lists = mats.map(() => []);
  if(loose) for(let i = 0; i < n; i++){ const a = h(i + seed), k = Math.min(mats.length - 1, (h(i + seed + 50) * mats.length) | 0), w = .10 + Math.pow(a, 2) * .55, hh = .07 + Math.pow(h(i + seed + 100), 2) * .42, d = .03 + h(i + seed + 150) * (k === 5 ? .30 : .20), y = y0 + h(i + seed + 200) * (y1 - y0), z = z0 + h(i + seed + 250) * (z1 - z0); lists[k].push([side * (at - d / 2), y, z, d, hh, w, k === 5 ? (h(i) - .5) * .35 : 0]);
    if(h(i + seed + 300) < leds){ const c = [0x36ff6a, 0x36ff6a, 0xffb040, 0x59a8ff, 0xff4028][(h(i + seed + 350) * 5) | 0]; const b = box(s, glow(c), .006, .010, .016, side * (at - d - .004), y + hh * .2, z + w * .3); lamp(s, c, .10, side * (at - d - .02), y + hh * .2, z + w * .3, .5); } }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  lists.forEach((l, k) => { if(!l.length) return; const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mats[k], l.length); l.forEach((b, i) => im.setMatrixAt(i, m4.compose(V(b[0], b[1], b[2]), q.setFromEuler(e.set(b[6], 0, b[6] * .6)), V(b[3], b[4], b[5])))); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; s.add(im); });
  const cm = [std(0x101214, { roughness: .8, metalness: 0 }), std(0xc9c5b8, { roughness: .8, metalness: 0 }), std(0x24477e, { roughness: .7, metalness: 0 }), std(0x6b2a1a, { roughness: .7, metalness: 0 })];
  for(let i = 0; i < n * .35; i++){ const z = z0 + h(i + seed + 400) * (z1 - z0), y = y0 + h(i + seed + 430) * (y1 - y0), L = .5 + h(i + seed + 460) * 1.8, sag = .08 + h(i + seed + 490) * .32, x = side * (at - .10 - h(i + seed + 520) * .14); cable(s, cm[(h(i + seed + 550) * 4) | 0], [[side * (at - .02), y, z], [x, y - sag * .7, z - L * .25], [x + side * .03, y - sag, z - L * .55], [side * (at - .03), y + (h(i) - .5) * .35, z - L]], .005 + h(i + seed + 580) * .010); }
}
// The wall itself: lockers and instrument drawers set edge to edge, each with its own
// fasteners, handles, vents or lights. Clutter goes on top of this, sparingly.
function racks(s, side, at, y0, y1, z0, z1, seed){
  const M = [worn(0x9a9c96, .5, { metalness: .35 }), worn(0x74787a, .5, { metalness: .4 }), sheet(0x3a3e41, .6), worn(0xb5b1a2, .5, { metalness: .2 })], T = { face: [[], [], [], []], seam: [], bolt: [], vent: [], handle: [] };
  for(let z = z0, i = seed; z < z1; ){ const w = .34 + h(i) * .42; let y = y0; for(let k = 0; y < y1 - .05; k++, i++){ const hh = Math.min(y1 - y, .16 + h(i + 7) * .50), d = .07 + h(i + 3) * .09, cy = y + hh / 2, cz = z + w / 2, x = side * (at - d / 2), f = side * (at - d); T.face[(h(i + 5) * 4) | 0].push([x, cy, cz, d, hh - .012, w - .012]);
      for(const a of [-1, 1]) for(const b of [-1, 1]) T.bolt.push([f, cy + a * (hh / 2 - .03), cz + b * (w / 2 - .03), .010, .014, .014]);
      const kind = h(i + 9); if(kind < .34) for(let v = 0; v < Math.floor(hh / .028) - 2; v++) T.vent.push([f, y + .04 + v * .028, cz, .006, .010, w * .62]); else if(kind < .66) for(const a of [-1, 1]) T.handle.push([f - side * .018, cy, cz + a * w * .30, .012, Math.min(.16, hh * .55), .014], [f - side * .008, cy + hh * .22, cz + a * w * .30, .022, .012, .014], [f - side * .008, cy - hh * .22, cz + a * w * .30, .022, .012, .014]); else { T.seam.push([f, cy, cz, .004, hh * .55, w * .55]); if(h(i + 11) < .55){ const c = [0x36ff6a, 0xffb040, 0x59a8ff][(h(i + 13) * 3) | 0]; for(let v = 0; v < 3; v++) box(s, glow(c), .005, .008, .012, f - side * .004, cy + .02, cz - .05 + v * .05); lamp(s, c, .12, f - side * .02, cy + .02, cz, .30); } }
      y += hh; } z += w; i++; }
  const q = new THREE.Matrix4(), I = new THREE.Quaternion(), put = (l, m) => { if(!l.length) return; const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), m, l.length); l.forEach((b, i) => im.setMatrixAt(i, q.compose(V(b[0], b[1], b[2]), I, V(b[3], b[4], b[5])))); im.frustumCulled = false; im.castShadow = im.receiveShadow = true; s.add(im); };
  T.face.forEach((l, i) => put(l, M[i])); put(T.bolt, std(0xb0b4b6, { roughness: .3, metalness: 1 })); put(T.vent, std(0x08090a, { roughness: .9 })); put(T.handle, std(0x8d9296, { roughness: .3, metalness: 1 })); put(T.seam, std(0x0f1112, { roughness: .35, metalness: .2 }));
}
function rail(s, x, y, z, l, m, vertical){ const a = vertical ? [0, 0, 0] : [Math.PI / 2, 0, 0]; cyl(s, m, .017, .017, l, x, y, z, ...a, 12); for(const d of [-1, 1]) box(s, m, .05, .035, .035, x + Math.sign(x) * .03, y + (vertical ? d * l * .46 : 0), z + (vertical ? 0 : d * l * .46)); }
function screenTexture(kind, seed){ return canvasTexture(256, 192, (g, w, hh) => { g.fillStyle = "#020603"; g.fillRect(0, 0, w, hh); const c = kind === "amber" ? "#ffb45a" : "#4dff86"; g.strokeStyle = g.fillStyle = c; g.shadowColor = c; g.shadowBlur = 5; g.lineWidth = 1.6; g.font = "9px monospace";
  for(let i = 0; i < 11; i++){ g.globalAlpha = .9; for(let k = 0, x = 8; x < (seed % 2 ? 246 : 90); k++){ const l = 5 + h(i * 9 + k + seed) * 22; g.fillRect(x, 14 + i * 15, l, 5); x += l + 6; } }
  if(seed % 2 === 0){ g.globalAlpha = .45; for(let i = 0; i < 6; i++){ g.beginPath(); g.moveTo(104, 24 + i * 28); g.lineTo(246, 24 + i * 28); g.stroke(); } g.globalAlpha = 1; for(const k of [.6, 1, 1.5]){ g.beginPath(); for(let i = 0; i <= 40; i++){ const x = 104 + i * 3.5, y = 26 + Math.pow(i / 40, k * 1.6) * 140; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); } g.fillRect(188, 74, 6, 6); }
  g.shadowBlur = 0; g.globalAlpha = .22; g.fillStyle = "#000"; for(let y = 0; y < hh; y += 3) g.fillRect(0, y, w, 1); }); }

/* ------------------------------------------------------------------ shots --- */
const shadowed = (l, d, n = 1024, near = .5, far = 90) => { l.castShadow = true; l.shadow.mapSize.set(n, n); const c = l.shadow.camera; if(l.isDirectionalLight){ c.left = c.bottom = -d; c.right = c.top = d; } c.near = near; c.far = far; l.shadow.bias = -.0008; l.shadow.normalBias = .05; l.shadow.autoUpdate = true; return l; };
const drift = (t, k = 1) => { cam.position.x += (Math.sin(t * .63) + Math.sin(t * 1.37 + 1) * .5) * .006 * k; cam.position.y += (Math.sin(t * .81 + 2) + Math.sin(t * 1.71) * .4) * .005 * k; };

const MAKE = {
  black(){ return { scene: stage(0x000000), update(){} }; },

  world: () => null,

  fleet(){
    const s = stage(0x000000), ships = [], blink = []; stars(s, 1500, 380, .55);
    // one sun, no air: the lit side is nearly white and the other side is not there at all
    const key = shadowed(new THREE.DirectionalLight(lin(0xfff0dc), 5.2), 17, 2048, 1, 120); key.position.set(22, 20, 26); s.add(key); s.add(key.target); s.add(new THREE.HemisphereLight(lin(0x30425a), 0x000000, .10));
    const at = [[0, 0, 0], [-31, 3.5, -20], [-52, -7, -44], [-88, 6, -52], [-104, -4, -86], [-140, 11, -92], [-150, -13, -130], [-196, 2, -140], [-214, 13, -176]];
    at.forEach((p, i) => { const g = shipModel(); g.position.set(...p); g.rotation.set(h(i + 2) * 6, (h(i) - .5) * .05, 0); if(i > 1) g.traverse(o => { o.castShadow = false; }); s.add(g); ships.push(g); for(const d of [-1, 1]) blink.push([lamp(s, d < 0 ? 0xff3a22 : 0xffffff, 1.5, p[0] - 5, p[1] + d * .3, p[2] + d * 7.3, 0), i + (d < 0 ? 0 : .5)]); });
    const flare = lamp(s, 0xfff2dc, 90, 200, 150, -260, .0);
    lightFromWithin(s, [9, 1, 12]);
    return { scene: s, update(t, k){ blink.forEach(([b, i]) => { const p = (clock * .42 + h(i * 7)) % 1; b.material.opacity = p < .05 ? 1 : 0; });
      ships.forEach((g, i) => { const w = g.getObjectByName("wheel"); if(w) w.rotation.x = clock * .10 + i; });
      cam.position.set(13.5 - k * 7, 2.0 - k * .8, 12.5 - k * 1.2); cam.lookAt(-22 + k * 5, -.5 + k * .5, -17); cam.rotation.z += .07 - k * .02; } };
  },

  sleepers(){
    const s = stage(0x030608, .062), rows = 30, tiers = 3, N = rows * tiers * 2, kinds = 6;
    s.add(new THREE.HemisphereLight(lin(0x39525c), lin(0x05080a), .7));
    const frameM = worn(0x5d666a, 1, { metalness: .6 }), deck = sheet(0x2a3034, 1, { metalness: .85, roughness: .55 }), pipe = std(0x7c8488, { roughness: .35, metalness: .9 }), hose = std(0x0d1012, { roughness: .6, metalness: 0 });
    const inst = (geo, mat, list) => { const im = new THREE.InstancedMesh(geo, mat, list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); list.forEach((l, i) => im.setMatrixAt(i, m.compose(V(l[0], l[1], l[2]), q.setFromEuler(e.set(l[3] || 0, l[4] || 0, l[5] || 0)), V(1, 1, 1)))); im.frustumCulled = false; im.receiveShadow = true; s.add(im); return im; };
    const cells = []; for(let r = 0; r < rows; r++) for(let y = 0; y < tiers; y++) for(const d of [-1, 1]) cells.push([d, .30 + y * 2.35, -r * 1.42, r, y]);
    const put = (dx, dy, dz, rz = 0) => cells.map(c => [c[0] * (2.15 + dx), c[1] + dy, c[2] + dz, 0, -c[0] * Math.PI / 2, rz]);
    inst(new THREE.BoxGeometry(1.30, 2.28, .5), frameM, put(.36, 1.05, 0));
    // the lid: a raised frame, rounded at the corners, with clamps
    const sh = new THREE.Shape(), rr = (q, w, hh, r) => { q.moveTo(-w + r, -hh); q.lineTo(w - r, -hh); q.quadraticCurveTo(w, -hh, w, -hh + r); q.lineTo(w, hh - r); q.quadraticCurveTo(w, hh, w - r, hh); q.lineTo(-w + r, hh); q.quadraticCurveTo(-w, hh, -w, hh - r); q.lineTo(-w, -hh + r); q.quadraticCurveTo(-w, -hh, -w + r, -hh); }; rr(sh, .54, 1.06, .16); const hole = new THREE.Path(); rr(hole, .43, .95, .11); sh.holes.push(hole);
    const lid = new THREE.ExtrudeGeometry(sh, { depth: .07, bevelEnabled: true, bevelSize: .014, bevelThickness: .014, bevelSegments: 2, curveSegments: 6 }); inst(lid, worn(0xa9aeae, 2, { metalness: .5 }), put(.10, 1.05, 0));
    inst(new THREE.BoxGeometry(.09, .13, .10), pipe, [...put(.06, .45, -.52), ...put(.06, 1.65, -.52), ...put(.06, .45, .52), ...put(.06, 1.65, .52)]);
    inst(new THREE.BoxGeometry(.22, .10, .03), std(0x0b0d0e, { roughness: .3 }), put(.08, -.02, -.30));
    inst(new THREE.CylinderGeometry(.035, .035, 2.3, 10), pipe, put(.12, 1.05, .69)); inst(new THREE.CylinderGeometry(.022, .022, 2.3, 8), hose, put(.07, 1.05, .74));
    // glass, six different people in it
    const c = new THREE.Color(), glass = []; for(let k = 0; k < kinds; k++){ const list = [], ids = []; put(.09, 1.05, 0).forEach((p, i) => { if(((h(i + 3) * kinds) | 0) === k){ list.push(p); ids.push(i); } }); if(!list.length) continue; const im = inst(new THREE.PlaneGeometry(.88, 1.92), glow(0xffffff, { map: sleeper(192, 420, false, 11 + k * 17, 9.5) }), list); im.setColorAt(0, c); glass.push([im, ids]); for(let i = 0; i < list.length; i++) im.setColorAt(i, c); }
    const status = inst(new THREE.BoxGeometry(.05, .016, .008), glow(0xffffff), put(.06, -.02, -.24)); for(let i = 0; i < N; i++) status.setColorAt(i, c);
    // the deck: gratings with a gutter down the middle, wet with what has dripped
    for(let r = 0; r < rows; r++){ for(const d of [-1, 1]) box(s, deck, 1.5, .06, 1.36, d * .93, -.04, -r * 1.42); if(r % 2 === 0){ box(s, frameM, 4.2, .16, .14, 0, 7.42, -r * 1.42); box(s, frameM, 3.9, .05, .07, 0, .0, -r * 1.42 - .7); } } box(s, std(0x050708, { roughness: .06, metalness: .9 }), .40, .05, rows * 1.42, 0, -.06, -rows * .71);
    for(let i = 0; i < 7; i++) cyl(s, i % 3 ? pipe : hose, .05 + h(i) * .05, .05 + h(i) * .05, rows * 1.42, -1.3 + i * .43, 7.15 - h(i + 3) * .25, -rows * .71, Math.PI / 2, 0, 0, 10);
    for(let i = 0; i < 26; i++){ const d = i % 2 ? 1 : -1, z = -h(i) * 34; cable(s, hose, [[d * 1.9, 7.1, z], [d * (1.5 - h(i + 2) * .4), 5.6 - h(i + 1), z - .3], [d * 1.95, 4.6 - h(i + 4) * 2, z - .5]], .014 + h(i + 5) * .012); }
    for(let r = 0; r < rows; r += 5) stencil(s, "ROW " + String(212 + r), .5, -2.02, 2.52, -r * 1.42 - .71, 0, Math.PI / 2, 0, "rgba(225,232,232,.8)");
    // cold air lying along the floor
    const fogM = []; for(let i = 0; i < 26; i++){ const f = lamp(s, 0x7fa9b8, 3.2 + h(i) * 2.6, (h(i + 1) - .5) * 2.6, .10 + h(i + 2) * .35, -i * 1.05 - .6, .05); f.scale.y *= .28; fogM.push(f); }
    const near = new THREE.PointLight(lin(0xaadcee), 4, 8, 1.6), far = new THREE.PointLight(lin(0xaadcee), 6, 14, 1.6); s.add(near, far); lightFromWithin(s, [0, 2, -7]);
    return { scene: s, exposure: 1.5, update(t, k){
      const on = r => Math.max(0, Math.min(1, (t * 6.5 - r + 3) * .9)) * (t * 6.5 - r + 3 < .8 ? flicker(t * 3 + r) : 1);
      glass.forEach(([im, ids]) => { ids.forEach((id, i) => { const r = cells[id][3], dead = h(id + 3.3) < .045, v = (dead ? .03 : (.26 + h(id) * .18) * (h(id + 7) < .05 ? flicker(t + id) : 1)) * on(r) + .010; im.setColorAt(i, c.setRGB(v, v, v)); }); im.instanceColor.needsUpdate = true; });
      for(let i = 0; i < N; i++){ const dead = h(i + 3.3) < .045, v = on(cells[i][3]) * .9; dead ? c.setRGB(v * (Math.sin(clock * 5) > 0 ? 1 : .1), .03 * v, .01) : c.setRGB(.05 * v, .75 * v, .35 * v); status.setColorAt(i, c); } status.instanceColor.needsUpdate = true;
      fogM.forEach((f, i) => { f.material.opacity = .055 * on(i * .8); f.position.x += Math.sin(clock * .2 + i) * .0009; });
      const z = 1.6 - k * 5.2; near.position.set(.3, 2.2, z - 3.2); far.position.set(-.3, 3.2, z - 9); near.intensity = 4 * on(3); far.intensity = 6 * on(9); cam.position.set(.38, 1.52, z); cam.lookAt(-.25, 2.05, z - 9); drift(t); } };
  },

  pod(){
    const s = stage(0x020202, .05); s.add(new THREE.HemisphereLight(lin(0x2c3c44), 0x000000, .16));
    const frameM = worn(0x8d8f8b, 1, { metalness: .6 }), pipe = std(0x8a8f91, { roughness: .3, metalness: 1 }), hose = std(0x0c0d0e, { roughness: .5, metalness: 0 });
    const pane = (x, map, col) => { box(s, sheet(0x22272a, .6), 1.92, 3.9, .5, x, 0, -.42); const sh = new THREE.Shape(), rr = (q, w, hh, r) => { q.moveTo(-w + r, -hh); q.lineTo(w - r, -hh); q.quadraticCurveTo(w, -hh, w, -hh + r); q.lineTo(w, hh - r); q.quadraticCurveTo(w, hh, w - r, hh); q.lineTo(-w + r, hh); q.quadraticCurveTo(-w, hh, -w, hh - r); q.lineTo(-w, -hh + r); q.quadraticCurveTo(-w, -hh, -w + r, -hh); }; rr(sh, .92, 1.80, .27); const hole = new THREE.Path(); rr(hole, .74, 1.62, .19); sh.holes.push(hole);
      const f = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .12, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 4, curveSegments: 14 }), frameM); f.position.set(x, 0, -.08); f.castShadow = f.receiveShadow = true; s.add(f); const gasket = f.clone(); gasket.material = hose; gasket.scale.set(.865, .93, .8); gasket.position.z = -.07; s.add(gasket);
      const g = new THREE.Mesh(new THREE.PlaneGeometry(1.54, 3.30), glow(col, { map })); g.position.set(x, 0, -.045); s.add(g);
      for(const y of [-1.2, 0, 1.2]) for(const d of [-1, 1]){ box(s, pipe, .16, .20, .10, x + d * .94, y, .04); cyl(s, pipe, .035, .035, .05, x + d * .94, y, .11, Math.PI / 2, 0, 0, 18); } for(let i = 0; i < 28; i++){ const y = -1.7 + (i % 14) * .262; cyl(s, pipe, .014, .014, .016, x + (i < 14 ? -1 : 1) * .855, y, .068, Math.PI / 2, 0, 0, 6); } return g; };
    const glass = pane(0, sleeper(512, 1096, true, 5, 17), 0xffffff); const cold = [pane(-2.12, sleeper(256, 548, false, 40, 13), 0x3c4a50), pane(2.12, sleeper(256, 548, false, 73, 13), 0x3c4a50)];
    for(let i = 0; i < 7; i++) cable(s, i % 2 ? hose : pipe, [[-1.02 + i * .02, 2.2, -.05], [-1.06 - h(i) * .05, .8, .06 + h(i + 1) * .08], [-1.05 + h(i + 2) * .05, -.6, .05 + h(i + 3) * .06], [-1.03, -2.2, .0]], .014 + h(i + 4) * .016); for(let i = 0; i < 5; i++) cable(s, i % 2 ? hose : pipe, [[1.04, 2.2, -.05], [1.09 + h(i) * .04, .3, .06 + h(i + 1) * .07], [1.05, -2.2, 0]], .013 + h(i + 6) * .015);
    // a plate with no name on it that anyone could read from here
    box(s, std(0xb9b4a4, { roughness: .4, metalness: .8 }), .34, .10, .01, .48, -1.70, .075); box(s, glow(0x4dff86), .05, .012, .006, -.42, -1.70, .078); lamp(s, 0x4dff86, .22, -.42, -1.70, .10, .35);
    const breath = lamp(s, 0xffe9cf, .7, .0, .42, .01, 0), l = shadowed(new THREE.PointLight(lin(0xffb066), 1.6, 7, 2), 0, 512, .05, 8); l.position.set(-.25, .7, 1.1); s.add(l); const back = new THREE.PointLight(lin(0x86b6c6), .5, 6, 2); back.position.set(2.6, 1.8, 1.6); s.add(back); lightFromWithin(s, [0, .5, 2.4]);
    return { scene: s, update(t, k){ const b = Math.pow(Math.max(0, Math.sin((t + .2) * .9)), 3); breath.material.opacity = b * .30; breath.scale.set(.5 + b * .45, .35 + b * .3, 1); const v = .74 + Math.sin(t * 1.3) * .02; glass.material.color.setRGB(v, v, v); cam.position.set(.62 - k * .42, .55, 3.35 - k * .95); cam.lookAt(.02, .58, 0); drift(t); } };
  },

  corridor(){ return hall(false); },
  suit(){ return hall(true); },
  cockpit(){ return deck(false); },
  entry(){ return deck(true); },

  planet(){
    const s = stage(0x000000); stars(s, 1500, 380, .8); const p = planet(30, V(1, .16, -.30)); p.position.set(15, -8, -56); s.add(p);
    // on the dark side of the green, where there is nothing to make a light
    const at = V(-13.6, 9.6, 25.4).normalize().multiplyScalar(30.7).add(p.position), spot = lamp(s, 0xffd9a0, 1.5, at.x, at.y, at.z, 0), core = lamp(s, 0xffffff, .34, at.x, at.y, at.z, 0);
    return { scene: s, update(t, k){ p.tick(clock); const on = .62 + .38 * Math.sin(clock * 1.7), up = Math.min(1, Math.max(0, (t - 1.2) / 2)); spot.material.opacity = on * .5 * up; core.material.opacity = on * up; cam.position.set(0, 0, 6 - k * 5); cam.lookAt(2.4 - k * 1.2, -.3, -40); drift(t, .5); } };
  }
};

/* The survey ship's one corridor, with the lamps out. Somebody has left a suit standing at
   the end of it. The light is what the photograph had: green from an exit panel close by,
   blue rails catching it, and one lit hatch a long way off. */
function hall(close){
  const s = stage(0x010203, close ? .05 : .045), L = 15, W = 1.12, panel = worn(0x7c807c, [13, .6], { metalness: .4 }), roof = sheet(0x33373a, [1, 9]), side = sheet(0x2a2e31, [11, 1]), dark = sheet(0x2a2e31, .8), rib = worn(0xb5b6af, .5, { metalness: .35 }), blue = std(0x1f4fa8, { roughness: .35, metalness: .6 }), deckM = worn(0x50555a, [1, 12], { metalness: .7 });
  box(s, deckM, 1.5, .08, L + 4, 0, -.04, -L / 2); box(s, roof, 1.5, .08, L + 4, 0, 2.60, -L / 2);
  for(const d of [-1, 1]){ box(s, side, .08, 1.7, L + 4, d * (W + .20), 1.25, -L / 2); box(s, panel, .08, .80, L + 4, d * 1.02, .27, -L / 2, 0, 0, -d * .72); box(s, panel, .08, .80, L + 4, d * 1.02, 2.33, -L / 2, 0, 0, d * .72); racks(s, d, W + .17, .52, 2.12, -L + .4, 2.2, d * 400 + 900); clutter(s, d, W + .07, .75, 2.05, -L + 1.2, -.2, 120, d * 500 + 1000, 0, false); clutter(s, d, 1.02, 2.0, 2.42, -L + 1.2, -2.5, 16, d * 300 + 3000, .05);
    for(let i = 0; i < 6; i++) rail(s, d * (W - .02), 1.25 + (i % 2) * .5, -i * 2.5 - 1.1, .85, blue, i % 3 === 0); }
  // ring frames, with bolts, closing down the view the way real hatchways do
  for(let i = 0; i <= 5; i++){ const z = -i * 2.9 + .55; for(const d of [-1, 1]){ box(s, rib, .30, 1.75, .13, d * (W + .16), 1.28, z); box(s, rib, .16, .72, .13, d * .93, .30, z, 0, 0, -d * .78); box(s, rib, .16, .72, .13, d * .93, 2.30, z, 0, 0, d * .78); for(let b = 0; b < 6; b++) cyl(s, dark, .016, .016, .02, d * (W + .07), .55 + b * .29, z + .07, Math.PI / 2, 0, 0, 6); } box(s, rib, 1.4, .13, .13, 0, 2.53, z); box(s, rib, 1.4, .06, .13, 0, .02, z); }
  stencil(s, "FWD", .26, -W - .0, 1.78, .625, 0, 0, 0); stencil(s, "AIRLOCK", .30, W + .10, 1.95, .625, 0, 0, 0);
  // papers taped up, a laptop somebody did not close, a bag that has come loose
  const paper = std(0xd8d3c2, { roughness: .95, metalness: 0, side: THREE.DoubleSide }); for(let i = 0; i < 16; i++){ const d = i % 2 ? 1 : -1; box(s, paper, .004, .15 + h(i) * .10, .11 + h(i + 1) * .07, d * (W - .02 - h(i + 2) * .06), .95 + h(i + 3) * .95, -.4 - h(i + 4) * 11, 0, 0, (h(i + 5) - .5) * .25); }
  for(const [x, y, z] of [[W - .10, 1.42, -2.4], [-W + .10, 1.30, -5.6]]){ const d = Math.sign(x), m = new THREE.Mesh(new THREE.PlaneGeometry(.30, .21), glow(0x8fb6c9, { map: screenTexture("green", 3) })); m.position.set(x - d * .02, y, z); m.rotation.y = -d * 1.25; s.add(m); const kb = box(s, dark, .30, .015, .22, x - d * .12, y - .13, z + .05, .15, -d * 1.25); const l = new THREE.PointLight(lin(0x9fe0b8), .5, 2.4, 1.6); l.position.set(x - d * .3, y, z); s.add(l); }
  // the green lamp, near, low on the left
  const exit = new THREE.Mesh(new THREE.PlaneGeometry(.26, .13), glow(0x39ffa0, { map: canvasTexture(128, 64, (g, w, hh) => { g.fillStyle = "#04140b"; g.fillRect(0, 0, w, hh); g.fillStyle = "#7dffc0"; g.font = "700 34px monospace"; g.textAlign = "center"; g.fillText("EXIT", w / 2, 44); g.fillRect(8, 6, w - 16, 3); g.fillRect(8, hh - 9, w - 16, 3); }) })); exit.position.set(-.86, .50, -1.0); exit.rotation.set(-.4, .9, .2); s.add(exit);
  const green = new THREE.PointLight(lin(0x2bff7c), .5, 4.6, 1.8); green.position.set(-.62, .72, -.8); s.add(green); lamp(s, 0x2bff7c, .8, -.84, .52, -.96, .25);
  // the door at the end, and the light behind it
  for(const d of [-1, 1]) box(s, rib, .78, 2.6, .18, d * 1.0, 1.3, -L); box(s, rib, 2.4, .55, .18, 0, 2.42, -L); const lip = new THREE.Mesh(new THREE.TorusGeometry(.90, .05, 10, 40), blue); lip.scale.set(.72, 1.18, 1); lip.position.set(0, 1.12, -L + .1); s.add(lip);
  const beyond = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.2), glow(0xf4dcee, { map: canvasTexture(256, 384, (g, w, hh) => { const q = g.createRadialGradient(130, 150, 10, 128, 190, 230); q.addColorStop(0, "#ffffff"); q.addColorStop(.5, "#c9b2cf"); q.addColorStop(1, "#3a3350"); g.fillStyle = q; g.fillRect(0, 0, w, hh); for(let i = 0; i < 40; i++){ g.fillStyle = `rgba(${40 + h(i) * 80},${40 + h(i) * 60},${70 + h(i) * 80},.55)`; const x = h(i + 1) < .5 ? h(i + 2) * 70 : w - h(i + 2) * 70; g.fillRect(x - 20, h(i + 3) * hh, 14 + h(i + 4) * 46, 8 + h(i + 5) * 46); } }) })); beyond.position.set(0, 1.12, -L - 1.6); s.add(beyond); const halo = lamp(s, 0xe9d4f0, 3.6, 0, 1.4, -L - .4, .25);
  const back = shadowed(new THREE.SpotLight(lin(0xeedcf4), 1.5, 20, .80, .7, 1.3), 0, 1024, .3, 16); back.position.set(.12, 1.95, -L - 1.1); back.target.position.set(0, .8, -L + 6); s.add(back, back.target);
  s.add(new THREE.HemisphereLight(lin(0x26323a), lin(0x040506), .10));
  const m = figure({ live: true }); m.position.set(.03, 0, -L + 1.15); m.rotation.y = .06; s.add(m);
  // enough light in front to find the edges of it
  const front = new THREE.PointLight(lin(0x86a8b8), close ? .95 : .30, 4.5, 1.6); front.position.set(-.75, 2.1, -L + 3.1); s.add(front); const red = new THREE.PointLight(lin(0xff3416), 1, 4, 1.6); red.position.set(.82, 2.05, -L + 2.4); s.add(red); const redLamp = lamp(s, 0xff3416, .3, .86, 2.06, -L + 2.36, 1);
  lightFromWithin(s, [0, 1.5, close ? -L + 2.6 : -5]);
  if(close){ // what the visor sees is this corridor, from where he is standing
    try { const rt = new THREE.WebGLCubeRenderTarget(256), cc = new THREE.CubeCamera(.3, 40, rt); cc.position.set(0, 1.9, -L + 1.5); m.visible = false; s.add(cc); cc.update(renderer, s); m.visible = true; const p = new THREE.PMREMGenerator(renderer); m.visor.material.envMap = p.fromCubemap(rt.texture).texture; m.visor.material.envMapIntensity = 2.2; m.visor.material.needsUpdate = true; } catch(e){} }
  return { scene: s, exposure: 1.05, update(t){
    const k = arguments[1], f = flicker(t * (close ? 1.4 : 1)), r = .3 + .7 * Math.max(0, Math.sin(clock * 1.9)), b = close ? .65 + f * .35 : .25 + f * .75;
    back.intensity = (close ? 2.4 : 1.5) * b; beyond.material.color.setRGB(b, b, b); halo.material.opacity = .25 * b; red.intensity = r * .45; redLamp.material.opacity = r; green.intensity = .5 * (Math.sin(t * 41) > .96 ? .5 : 1);
    // the head follows, a little, and only when you are near
    m.head.rotation.y = close ? -.50 + Math.min(1, Math.max(0, (t - 1.6) / 2.2)) * .56 : -.50;
    if(close){ cam.position.set(.44 - k * .24, 1.80, -L + 2.75 - k * .62); cam.lookAt(.03, 1.74, -L + 1.15); } else { const z = 1.9 - k * 5.4; cam.position.set(-.08, 1.50, z); cam.lookAt(.04, 1.36, z - 9); }
    drift(t, 1.5); } };
}

/* The flight deck, him in it. The same set twice: once at rest above the planet, once on
   the way down with fire in the windows. */
function deck(entry){
  const s = stage(0x000000), blackM = sheet(0x1b1d1f, .8, { metalness: .4 }), frame = worn(0x2f3235, .6), knob = std(0x9a9c98, { roughness: .35, metalness: .8 }); let p = null, sky = null, sun = null;
  if(!entry){ stars(s, 900, 300, .8); p = planet(30, V(1, .22, -.12)); p.position.set(9, -19, -60); s.add(p); sun = shadowed(new THREE.DirectionalLight(lin(0xffd9ae), 2.4), 4, 1024, .1, 20); sun.position.set(7, 2.6, -5); s.add(sun); }
  else { sky = new THREE.Mesh(new THREE.PlaneGeometry(26, 14), new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, k: { value: 0 } }, vertexShader: "varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: PLANET_GLSL + "varying vec2 u; uniform float t, k; void main(){ vec2 p = (u - vec2(.5, .34)) * vec2(1.9, 1.0); float r = length(p), a = atan(p.y, p.x); float f = fb(vec3(a * 3.5, r * 3.0 - t * 5.5, t * .8)), g = fb(vec3(a * 11.0, r * 2.0 - t * 9.0, t)); vec3 c = mix(vec3(.55, .10, .16), vec3(1.0, .46, .20), smoothstep(.25, .75, f)); c = mix(c, vec3(1.0, .80, .86), smoothstep(.45, .0, r) * (.55 + f * .6)); c += vec3(1.0, .7, .5) * pow(g, 5.0) * 3.0; gl_FragColor = vec4(c * (.35 + k * .95) * (.8 + f * .5), 1.0); }" })); sky.position.set(0, 1.6, -7); s.add(sky); sun = shadowed(new THREE.SpotLight(lin(0xffb0a0), 3, 14, .9, .8, 1), 0, 1024, .2, 14); sun.position.set(0, 2.0, -5); sun.target.position.set(0, 1.0, 1); s.add(sun, sun.target); }
  // window frames: thick, layered, splayed
  for(const [x, r, w] of [[-2.35, .30, .34], [-.80, .10, .20], [.80, -.10, .20], [2.35, -.30, .34]]){ box(s, frame, w, 1.55, .36, x, 1.62, -2.5, 0, x * .10, r); box(s, blackM, w + .10, 1.6, .10, x, 1.62, -2.36, 0, x * .10, r); }
  box(s, blackM, 6.6, .42, .7, 0, .82, -2.3, .25); box(s, frame, 6.6, .60, .7, 0, 2.52, -2.2, -.35); for(const d of [-1, 1]){ box(s, blackM, 1.5, 3.2, 3.4, d * 3.35, 1.4, -1.3); racks(s, d, 2.60, .45, 2.5, -2.0, 2.0, d * 70 + 5000); }
  box(s, blackM, 7.4, 1.5, .5, 0, .10, -2.15); box(s, blackM, 7.4, .1, 4, 0, -.45, -.6);
  // overhead: rows and rows of switches with their legends lit
  const over = new THREE.Group(); over.position.set(0, 2.70, -1.05); over.rotation.x = -.48; s.add(over); box(over, blackM, 3.4, .10, 1.9, 0, .06, 0); const sw = [], lg = []; for(let r = 0; r < 9; r++) for(let i = 0; i < 40; i++){ if(h(r * 40 + i) < .24) continue; const x = -1.56 + i * .08 + (i % 8 === 7 ? .02 : 0), z = -.84 + r * .20; sw.push([x, -.005, z]); if(h(r * 40 + i + 9) < .75) lg.push([x, .006, z + .045]); }
  const inst = (g, m, l, par = s) => { const im = new THREE.InstancedMesh(g, m, l.length), q = new THREE.Matrix4(); l.forEach((v, i) => im.setMatrixAt(i, q.makeTranslation(...v))); im.frustumCulled = false; par.add(im); return im; };
  inst(new THREE.CylinderGeometry(.007, .010, .036, 8), knob, sw, over); const legend = inst(new THREE.BoxGeometry(.030, .004, .008), glow(0xffc27a), lg, over);
  // the main panel: three tubes, gauges, more switches
  const main = new THREE.Group(); main.position.set(0, .80, -1.78); main.rotation.x = -.30; s.add(main); box(main, blackM, 3.6, .80, .12, 0, 0, 0); const crts = []; [[-.62, .14, 2], [.62, .14, 5], [0, -.08, 4]].forEach(([x, y, k], i) => { box(main, sheet(0x0d0f10, .5), .52, .42, .08, x, y, .05); const m = new THREE.Mesh(new THREE.PlaneGeometry(.42, .32), glow(0xffffff, { map: screenTexture("green", k) })); m.position.set(x, y, .095); main.add(m); crts.push(m); });
  for(let i = 0; i < 8; i++){ const x = (i < 4 ? -1 : 1) * (1.05 + (i % 4) * .19), y = i % 2 ? .18 : -.06; cyl(main, knob, .075, .075, .03, x, y, .07, Math.PI / 2, 0, 0, 24); const f = new THREE.Mesh(new THREE.CircleGeometry(.064, 24), glow(0xffe2b8, { map: canvasTexture(64, 64, (g) => { g.fillStyle = "#0a0a08"; g.fillRect(0, 0, 64, 64); g.strokeStyle = "#ffd9a0"; for(let a = 0; a < 12; a++){ g.beginPath(); g.moveTo(32 + Math.cos(a * .52) * 28, 32 + Math.sin(a * .52) * 28); g.lineTo(32 + Math.cos(a * .52) * 23, 32 + Math.sin(a * .52) * 23); g.stroke(); } g.lineWidth = 2.4; g.beginPath(); g.moveTo(32, 32); g.lineTo(32 + Math.cos(i * 1.7) * 21, 32 + Math.sin(i * 1.7) * 21); g.stroke(); }) })); f.position.set(x, y, .0865); main.add(f); }
  const s2 = [], l2 = []; for(let i = 0; i < 90; i++){ const x = -1.7 + (i % 45) * .078, y = i < 45 ? -.32 : .345; if(h(i) < .2) continue; s2.push([x, y, .075]); if(h(i + 4) < .5) l2.push([x, y + .03, .064]); } inst(new THREE.SphereGeometry(.011, 8, 6), knob, s2, main); inst(new THREE.BoxGeometry(.026, .008, .004), glow(0xffc27a), l2, main);
  // the pedestal between the seats, and checklists clipped wherever they would hold
  box(s, worn(0x9c9a90, .5, { metalness: .2 }), .66, .30, 1.2, 0, .38, -1.02, .20); const s3 = []; for(let i = 0; i < 77; i++) if(h(i + 8) > .25) s3.push([-.24 + (i % 11) * .048, .545 + ((i / 11) | 0) * -.014, -1.46 + ((i / 11) | 0) * .125]); inst(new THREE.BoxGeometry(.022, .03, .022), knob, s3); const page = std(0xcfc6ac, { roughness: .95, metalness: 0, map: canvasTexture(128, 180, (g, w, hh) => { g.fillStyle = "#efe6cf"; g.fillRect(0, 0, w, hh); g.fillStyle = "#4a463c"; for(let i = 0; i < 22; i++){ let x = 8; for(let k = 0; x < 112; k++){ const l = 4 + h(i * 7 + k) * 18; g.fillRect(x, 10 + i * 7.4, Math.min(l, 118 - x), 2.4); x += l + 4; } } }) });
  for(const [x, y, z, r] of [[-1.12, 1.18, -1.86, .05], [1.24, 1.20, -1.86, -.07], [1.46, 1.16, -1.83, .04]]){ const q = new THREE.Mesh(new THREE.PlaneGeometry(.26, .36), page); q.position.set(x, y, z); q.rotation.set(-.12, 0, r); q.castShadow = true; s.add(q); } for(let i = 0; i < 10; i++) cable(s, std(0x0b0c0d, { roughness: .7 }), [[-2 + h(i) * 4, 2.95, -.6], [-1.8 + h(i + 1) * 3.6, 2.55 - h(i + 2) * .16, 0], [-2 + h(i + 3) * 4, 2.9, .8]], .008 + h(i + 4) * .012);
  // him, from behind and to one side
  const m = figure({}); m.scale.setScalar(.80); m.position.set(-.02, -.44, -.42); m.rotation.y = Math.PI - .12; s.add(m); const seat = sheet(0x24272a, .6, { metalness: .2 }); box(s, seat, .52, .72, .13, -.02, .56, -.02, -.10); for(const d of [-1, 1]) box(s, knob, .03, .8, .03, -.02 + d * .28, .56, -.0, -.10);
  const amber = new THREE.PointLight(lin(0xffa655), .9, 3.4, 1.6); amber.position.set(0, 2.15, -.5); s.add(amber); const crt = new THREE.PointLight(lin(0x4dff86), .9, 3, 1.6); crt.position.set(0, .98, -1.42); s.add(crt); s.add(new THREE.HemisphereLight(lin(0x2a3440), 0x000000, .16)); const fill = new THREE.PointLight(lin(0x8fb0c4), .55, 4, 1.6); fill.position.set(-1.5, 2.0, 1.4); s.add(fill);
  lightFromWithin(s, [0, 1.4, .3]);
  return { scene: s, exposure: 1.3, update(t, k){
    crts.forEach((c, i) => { const v = 1.0 * (Math.sin(t * 60 + i) * .03 + .97) * (h(Math.floor(t * 9) + i * 5) < .03 ? .4 : 1); c.material.color.setRGB(v, v, v); });
    m.head.rotation.y = Math.sin(t * .35) * .16; m.head.rotation.x = Math.sin(t * .22 + 1) * .05;
    if(p) p.tick(clock);
    if(entry){ const f = .75 + .25 * Math.sin(t * 13) * Math.sin(t * 7.7); sky.material.uniforms.t.value = t; sky.material.uniforms.k.value = .35 + k * .9; sun.intensity = (1.2 + k * 6) * f; const q = calm ? 0 : .004 + k * .016; cam.position.set(.62 + Math.sin(t * 47) * q, 1.46 + Math.sin(t * 59 + 1) * q, 1.72 - k * .10); cam.lookAt(.02 + Math.sin(t * 31) * q, 1.52, -3); cam.rotation.z += Math.sin(t * 1.1) * .035 + Math.sin(t * 41) * q * .5; }
    else { cam.position.set(.78 - k * .30, 1.50, 1.95 - k * .42); cam.lookAt(.10, 1.62, -5); drift(t); } } };
}
