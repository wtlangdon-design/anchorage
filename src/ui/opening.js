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

let THREE, renderer, worldScene, rand, tex, story, O;
let cam = null, built = {}, el = null;
let film = null;      // { shots, i, t, done }
let held = null;      // a single shot sitting behind the text screens
let clock = 0, calm = false;

export function initOpening(config, storyData, deps){
  THREE = deps.THREE; renderer = deps.renderer; tex = deps.tex; O = config.opening; story = storyData;
  calm = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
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
  held = null; document.body.classList.remove("film-held");
  for(const k in built) built[k].scene && built[k].scene.traverse(o => {
    if(o.geometry) o.geometry.dispose(); if(o.material) (o.material.map && o.material.map.dispose(), o.material.dispose()); });
  built = {};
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
  } else { s = { shot: held }; k = (Math.sin(clock * .05) + 1) / 2; }
  el.black.style.opacity = dim * dim * (3 - 2 * dim);
  if(s.shot === "world"){ world.look(s.at || [0, 0, 0, 0], k); return false; }
  const b = built[s.shot] || (built[s.shot] = MAKE[s.shot]());
  cam.aspect = innerWidth / innerHeight;
  // a tall or narrow window sees the same width of the picture, not a slice of it
  cam.fov = O.fov * Math.max(1, Math.min(1.7, 1.5 / cam.aspect)); cam.updateProjectionMatrix();
  b.update(film ? film.t : clock, k, dt);
  renderer.render(b.scene, cam);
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
   not touch the world's random stream, or watching it would move the trees. */
const h = n => { const v = Math.sin(n * 91.7 + 1.3) * 43758.5453; return v - Math.floor(v); };
const flicker = t => (Math.sin(t * 17) + Math.sin(t * 7.3) + Math.sin(t * 2.1) > .2 ? 1 : .12) * (Math.sin(t * .9) > -.75 ? 1 : .05);
function stage(fog, density){
  const s = new THREE.Scene(); s.background = new THREE.Color(fog); if(density) s.fog = new THREE.FogExp2(fog, density); return s;
}
const lin = c => new THREE.Color(c).convertSRGBToLinear();     // a light is the colour it says it is
const std = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .6, metalness: .5 }, o));
const glow = (c, o = {}) => new THREE.MeshBasicMaterial(Object.assign({ color: lin(c) }, o));
function box(s, m, w, hh, d, x, y, z){ const b = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), m); b.position.set(x, y, z); s.add(b); return b; }
function canvasTexture(w, hh, draw){
  const c = document.createElement("canvas"); c.width = w; c.height = hh; draw(c.getContext("2d"), w, hh);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
}
let soft = null;
const softDot = () => soft || (soft = canvasTexture(64, 64, (g, w) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(.25, "rgba(255,255,255,.45)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, w, w); }));
function lamp(s, color, size, x, y, z, op = 1){
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot().clone(), color: lin(color), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  m.material.map.needsUpdate = true; m.scale.setScalar(size); m.position.set(x, y, z); s.add(m); return m;
}
function stars(s, n, r){
  const p = [], c = []; for(let i = 0; i < n; i++){ const a = h(i) * 6.283, y = h(i + .5) * 2 - 1, q = Math.sqrt(1 - y * y), b = .15 + Math.pow(h(i + .25), 6) * .85;
    p.push(Math.cos(a) * q * r, y * r, Math.sin(a) * q * r); c.push(b, b * .97, b * .92); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, fog: false })); s.add(m); return m;
}

// The planet, lit side to the right: char, then the thin green line, then ice in the dark.
function planet(r){
  const g = new THREE.Group();
  const map = canvasTexture(1024, 512, (x, w, hh) => {
    const im = x.createImageData(w, hh), d = im.data;
    for(let j = 0; j < hh; j++) for(let i = 0; i < w; i++){
      const u = i / w, v = j / hh, n = tex.fbmTile(u * 8, v * 4, 8, 5, 3), f = tex.fbmTile(u * 32, v * 16, 32, 3, 9);
      // the sun is over u=.5; dawn is a quarter turn either side of it
      const sun = Math.cos((u - .5) * 6.283) * Math.sin(v * 3.1416) + (n - .5) * .10;
      const lit = Math.max(0, Math.min(1, sun * 1.15 + .04)), green = Math.exp(-Math.pow((sun - .035) / .042, 2)) * (.55 + f * .7);
      const ash = .20 + n * .30 + f * .10, k = (j * w + i) * 4;
      const ice = .018 + Math.max(0, n - .45) * .06;
      d[k] = 255 * Math.min(1, ash * 1.05 * lit + ice * .7 + green * .13);
      d[k + 1] = 255 * Math.min(1, ash * .88 * lit + ice * .9 + green * .23);
      d[k + 2] = 255 * Math.min(1, ash * .70 * lit + ice * 1.5 + green * .10); d[k + 3] = 255;
    }
    x.putImageData(im, 0, 0);
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 96, 64), glow(0xffffff, { map, fog: false }));
  g.add(ball);
  // air: a rim that is only there where the sun is
  g.add(new THREE.Mesh(new THREE.SphereGeometry(r * 1.025, 64, 48), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec3 n; varying vec3 v; varying vec3 o; void main(){ n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); v = normalize(p.xyz); o = normalize(position); gl_Position = projectionMatrix * p; }",
    fragmentShader: "varying vec3 n; varying vec3 v; varying vec3 o; void main(){ float e = pow(clamp(dot(n, v) * 3.2, 0.0, 1.0), 2.0); float s = smoothstep(-0.25, 0.6, o.x); gl_FragColor = vec4(vec3(0.85, 0.62, 0.38) * e * s, 1.0); }" })));
  g.ball = ball; return g;
}

function ship(n){
  const g = new THREE.Group(), hull = std(0x5b6168, { roughness: .8, metalness: .35 }), dark = std(0x2b2f34, { roughness: .9 });
  const c = new THREE.Mesh(new THREE.CylinderGeometry(.55, .7, 9, 12), hull); c.rotation.z = Math.PI / 2; g.add(c);
  for(let i = 0; i < 6; i++){ const r = new THREE.Mesh(new THREE.TorusGeometry(1.45, .24, 6, 20), i % 2 ? dark : hull); r.rotation.y = Math.PI / 2; r.position.x = -3 + i * 1.15; g.add(r);
    box(g, dark, .12, 2.9, .12, -3 + i * 1.15, 0, 0); box(g, dark, .12, .12, 2.9, -3 + i * 1.15, 0, 0); }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(.55, 1.6, 12), hull); nose.rotation.z = -Math.PI / 2; nose.position.x = 5.3; g.add(nose);
  for(let i = 0; i < 3; i++){ const a = i / 3 * 6.283, e = new THREE.Mesh(new THREE.CylinderGeometry(.34, .6, 1.5, 10, 1, true), dark); e.rotation.z = -Math.PI / 2; e.position.set(-5.1, Math.cos(a) * .7, Math.sin(a) * .7); g.add(e); }
  for(let i = 0; i < 26; i++) box(g, glow(0xffd9a0), .05, .03, .03, -3.6 + h(i + n) * 7, .3 + h(i + n + 40) * .3, .55 - h(i + n + 80) * .06);
  return g;
}

/* ------------------------------------------------------------------ shots --- */

const MAKE = {
  black(){ const scene = stage(0x000000); return { scene, update(){} }; },

  world: () => null,

  fleet(){
    const s = stage(0x010204), ships = [], blink = []; stars(s, 1400, 300);
    const key = new THREE.DirectionalLight(0xffe2bd, 1.5); key.position.set(6, 3, -5); s.add(key);
    const rim = new THREE.DirectionalLight(0x47617c, .35); rim.position.set(-4, 2, 6); s.add(rim);
    for(let i = 0; i < 9; i++){
      const g = ship(i * 13); g.position.set(-i * 13.5 + (h(i) - .5) * 4, (h(i + 9) - .5) * 5 - i * .2, -i * 7.5 + (h(i + 5) - .5) * 3); g.rotation.x = h(i + 2) * 6;
      s.add(g); ships.push(g); blink.push(lamp(s, 0xff4a30, 1.1, g.position.x + 5.6, g.position.y + .5, g.position.z + .4));
    }
    return { scene: s, update(t, k){
      blink.forEach((b, i) => { const p = (clock * .36 + h(i + 70)) % 1; b.material.opacity = p < .07 ? .9 : .04; });
      ships.forEach((g, i) => { g.rotation.x += .0006 * (i % 2 ? 1 : -1); });
      cam.position.set(15 - k * 9, 3.4 - k * 1.2, 12 - k * 2.5); cam.lookAt(-24 + k * 6, -1.5, -16); cam.rotation.z += .05; } };
  },

  sleepers(){
    const s = stage(0x010305, .035), rows = 44, tiers = 3, N = rows * tiers * 2;
    s.add(new THREE.HemisphereLight(0x35506a, 0x05070a, .55));
    // someone behind frosted glass: head, shoulders, and not much else
    const map = canvasTexture(128, 320, (g, w, hh) => {
      const bg = g.createLinearGradient(0, 0, 0, hh); bg.addColorStop(0, "#b9dcea"); bg.addColorStop(.5, "#6fa3ba"); bg.addColorStop(1, "#1d3543"); g.fillStyle = bg; g.fillRect(0, 0, w, hh);
      g.filter = "blur(5px)"; g.fillStyle = "rgba(8,20,30,.72)"; g.beginPath(); g.ellipse(64, 82, 21, 28, 0, 0, 7); g.fill();
      g.beginPath(); g.moveTo(52, 104); g.quadraticCurveTo(20, 122, 18, 170); g.lineTo(26, 330); g.lineTo(102, 330); g.lineTo(110, 170); g.quadraticCurveTo(108, 122, 76, 104); g.fill(); g.filter = "none";
      for(let i = 0; i < 260; i++){ g.fillStyle = `rgba(225,245,255,${h(i) * .13})`; g.fillRect(h(i + 1) * w, h(i + 2) * hh, 1 + h(i + 3) * 5, 1 + h(i + 4) * 12); }
      g.strokeStyle = "rgba(0,8,14,.9)"; g.lineWidth = 9; g.strokeRect(0, 0, w, hh); });
    const place = (geo, mat, dx) => { const im = new THREE.InstancedMesh(geo, mat, N), m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), e = new THREE.Euler(); let i = 0;
      for(let r = 0; r < rows; r++) for(let y = 0; y < tiers; y++) for(const d of [-1, 1]){ q.setFromEuler(e.set(0, -d * Math.PI / 2, 0)); v.set(d * (2.35 + dx), 1.2 + y * 2.35, -r * 1.5); im.setMatrixAt(i++, m.compose(v, q, one)); }
      im.frustumCulled = false; s.add(im); return im; };
    place(new THREE.BoxGeometry(1.25, 2.2, .5), std(0x20272d, { roughness: .5 }), .28);
    const glass = place(new THREE.PlaneGeometry(.84, 1.94), glow(0xffffff, { map }), 0), c = new THREE.Color();
    for(let i = 0; i < N; i++) glass.setColorAt(i, c);
    box(s, std(0x0b0f12, { roughness: .28, metalness: .8 }), 5, .1, rows * 1.6, 0, -.05, -30); box(s, std(0x101519), 5, .1, rows * 1.6, 0, 7.6, -30);
    for(let r = 0; r < rows; r += 2) box(s, std(0x161c21), 4.8, .14, .1, 0, 7.4, -r * 1.5 - .75);
    const near = new THREE.PointLight(0x9fd2ea, .9, 14, 2); s.add(near);
    return { scene: s, update(t, k){
      for(let i = 0; i < N; i++){ const r = (i / (tiers * 2)) | 0, on = Math.max(0, Math.min(1, (t * 9 - r) * .7)), dead = h(i + 3) < .035;
        const v = (dead ? .02 : (.28 + h(i) * .3) * (h(i + 7) < .05 ? flicker(t + i) : 1)) * on + .012; glass.setColorAt(i, c.setRGB(v, v, v * 1.05)); }
      glass.instanceColor.needsUpdate = true;
      const z = 2 - k * 7; near.position.set(0, 3, z - 3); cam.position.set(Math.sin(t * .4) * .06, 1.75, z); cam.lookAt(0, 2.2, z - 12); } };
  },

  pod(){
    const s = stage(0x020303, .06);
    // the only warm light on the ship
    const map = canvasTexture(384, 768, (g, w, hh) => {
      const bg = g.createRadialGradient(192, 200, 20, 192, 330, 520); bg.addColorStop(0, "#ffe2b4"); bg.addColorStop(.35, "#c98d52"); bg.addColorStop(1, "#1b100a"); g.fillStyle = bg; g.fillRect(0, 0, w, hh);
      g.filter = "blur(13px)"; g.fillStyle = "rgba(26,13,8,.86)"; g.beginPath(); g.ellipse(192, 250, 54, 72, 0, 0, 7); g.fill();
      g.beginPath(); g.moveTo(140, 225); g.quadraticCurveTo(128, 350, 150, 372); g.lineTo(234, 372); g.quadraticCurveTo(256, 350, 244, 225); g.quadraticCurveTo(192, 140, 140, 225); g.fill();
      g.beginPath(); g.moveTo(166, 310); g.quadraticCurveTo(84, 352, 74, 480); g.lineTo(82, 790); g.lineTo(302, 790); g.lineTo(310, 480); g.quadraticCurveTo(300, 352, 218, 310); g.fill(); g.filter = "none";
      for(let i = 0; i < 900; i++){ const e = Math.pow(h(i + 6), 2) * 190, side = h(i + 7) < .5; g.fillStyle = `rgba(255,240,220,${h(i) * .16})`; g.beginPath(); g.arc(side ? e : w - e, h(i + 2) * hh, 1 + h(i + 3) * 5, 0, 7); g.fill(); } });
    box(s, std(0x23211f, { roughness: .5 }), 2.0, 3.6, .5, 0, 0, -.3);
    for(const d of [-1, 1]){ box(s, std(0x3a3734, { roughness: .35, metalness: .7 }), .12, 3.4, .16, d * .86, 0, .02); box(s, std(0x3a3734, { roughness: .35, metalness: .7 }), 1.84, .12, .16, 0, d * 1.66, .02); }
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 3.24), glow(0xffffff, { map })); s.add(glass);
    // breath on the inside of the glass, once every eleven seconds
    const breath = lamp(s, 0xfff0dc, .7, 0, .36, .03, 0);
    // its neighbours are lit like all the others
    for(const d of [-1, 1]){ box(s, std(0x14181b), 2, 3.6, .5, d * 2.25, 0, -.3); const p = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 3.24), glow(0x16252e)); p.position.set(d * 2.25, 0, 0); s.add(p); }
    const l = new THREE.PointLight(0xffb878, .7, 6, 2); l.position.set(0, .4, 1.4); s.add(l);
    return { scene: s, update(t, k){ const b = Math.pow(Math.max(0, Math.sin((t + .2) * .9)), 3); breath.material.opacity = b * .34; breath.scale.setScalar(.45 + b * .4);
      const v = .8 + Math.sin(t * 1.3) * .03; glass.material.color.setRGB(v, v, v); cam.position.set(.5 - k * .35, .35, 3.7 - k * .9); cam.lookAt(0, .32, 0); } };
  },

  corridor(){ return hall(false); },
  suit(){ return hall(true); },

  cockpit(){
    const s = stage(0x010204); stars(s, 900, 200);
    const p = planet(30); p.position.set(9, -17, -62); p.rotation.set(.25, .1, .28); s.add(p);
    const spot = lamp(s, 0xffd9a0, 1.0, -8.5, 1.5, -36, 0);
    s.add(new THREE.HemisphereLight(0x223040, 0x020304, .22));
    const sun = new THREE.DirectionalLight(0xffc890, 1.1); sun.position.set(7, 1.5, -6); s.add(sun);
    const frame = std(0x15181c, { roughness: .75 });
    // the window: posts leaning in, a sill, a brow
    for(const [x, r] of [[-3.1, .22], [-1.15, .07], [1.15, -.07], [3.1, -.22]]){ const b = box(s, frame, .16, 3.4, .3, x, 1.7, -2.6); b.rotation.z = r; }
    box(s, frame, 8, .55, .5, 0, 3.1, -2.4); box(s, frame, 8, .3, 1.2, 0, .32, -2.3); for(const d of [-1, 1]) box(s, frame, 1.6, 4, 3, d * 4.3, 1.5, -1.6);
    const desk = box(s, std(0x0d1013, { roughness: .5 }), 6, .1, 1.3, 0, .48, -1.75); desk.rotation.x = .35;
    const lights = []; for(let i = 0; i < 90; i++){ const x = (h(i) - .5) * 4.6, z = -2.15 + h(i + 1) * .85; if(Math.abs(x) < .5 && h(i + 4) < .7) continue;
      const b = box(s, glow([0x7fb8c8, 0x7fb8c8, 0xffb860, 0xc4552f][(h(i + 2) * 4) | 0]), .02 + h(i + 3) * .05, .012, .012, x, .56 - (z + 1.75) * .36, z); lights.push([b, i]); }
    // him
    const m = figure(false); m.position.set(0, -.62, -.55); m.rotation.y = Math.PI; s.add(m);
    box(s, std(0x111417, { roughness: .9 }), .74, 1.15, .16, 0, .38, -.24);
    const c = new THREE.PointLight(0x86b9c9, .35, 3, 2); c.position.set(0, .9, -1.6); s.add(c);
    return { scene: s, update(t, k){ lights.forEach(([b, i]) => { b.visible = h(i + 5) > .12 || Math.sin(t * (1 + h(i) * 3) + i) > 0; }); p.ball.rotation.y = -clock * .004;
      spot.material.opacity = 0; m.head.rotation.y = Math.sin(t * .35) * .10; cam.position.set(.55 - k * .3, 1.42, 1.75 - k * .5); cam.lookAt(.15, 1.32, -6); } };
  },

  planet(){
    const s = stage(0x010204); stars(s, 1200, 300);
    const p = planet(30); p.position.set(13, -7, -58); p.rotation.set(.12, .42, .2); s.add(p);
    // on the dark side of the green, where there is nothing to make a light
    const spot = lamp(s, 0xffd9a0, 1.1, 2.4, .6, -29, 0), core = lamp(s, 0xffffff, .28, 2.4, .6, -29, 0);
    return { scene: s, update(t, k){ p.ball.rotation.y = -clock * .003; const on = .55 + .45 * Math.sin(clock * 1.7), up = Math.min(1, Math.max(0, (t - 1.2) / 2)); spot.material.opacity = on * .5 * up; core.material.opacity = on * up;
      cam.position.set(0, 0, 6 - k * 5); cam.lookAt(3 - k * 1.5, -.5, -40); } };
  },

  entry(){
    const s = stage(0x0a0402), N = 260, arr = []; const frame = std(0x0b0c0e, { roughness: .8 });
    const back = lamp(s, 0xff7a30, 46, 0, -2, -26, .9), hot = lamp(s, 0xffe0b0, 16, 0, -4, -24, .8);
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(.035, .035, 3.2), glow(0xffc080, { transparent: true, opacity: .6, blending: THREE.AdditiveBlending, depthWrite: false }), N); im.frustumCulled = false; s.add(im);
    for(let i = 0; i < N; i++){ const a = h(i) * 6.283, r = 1.6 + h(i + 1) * 8; arr.push([Math.cos(a) * r, Math.sin(a) * r, h(i + 2) * 30, .6 + h(i + 3)]); }
    for(const [x, r] of [[-1.9, .22], [-.62, .07], [.62, -.07], [1.9, -.22]]){ const b = box(s, frame, .13, 3.2, .2, x, 0, -1.8); b.rotation.z = r; }
    box(s, frame, 6, .7, .4, 0, 1.45, -1.7); box(s, frame, 6, .9, .6, 0, -1.35, -1.6); for(const d of [-1, 1]) box(s, frame, 1.4, 4, 2, d * 2.9, 0, -1.3);
    const l = new THREE.PointLight(0xff9040, 2.2, 9, 2); l.position.set(0, 0, -3); s.add(l);
    const m = new THREE.Matrix4();
    return { scene: s, update(t, k){ arr.forEach((a, i) => { const z = -28 + ((a[2] + t * 34 * a[3]) % 30); im.setMatrixAt(i, m.makeTranslation(a[0], a[1], z)); }); im.instanceMatrix.needsUpdate = true;
      const f = .5 + k * .5 + Math.sin(t * 31) * .05; back.material.opacity = Math.min(1, f); hot.scale.setScalar(12 + k * 26); l.intensity = 1 + k * 2.4;
      const q = calm ? 0 : .012 + k * .03; cam.position.set(Math.sin(t * 47) * q, Math.sin(t * 59 + 1) * q, 0); cam.lookAt(Math.sin(t * 23) * q, 0, -10); cam.rotation.z += Math.sin(t * 1.1) * .05; } };
  }
};

// A pressure suit. Empty, or not.
function figure(empty){
  const g = new THREE.Group(), cloth = std(0x9a968c, { roughness: .92, metalness: 0 }), dark = std(0x34363a, { roughness: .8, metalness: .2 });
  const lathe = (pts, m, x, y, z) => { const o = new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 18), m); o.position.set(x, y, z); g.add(o); return o; };
  const torso = lathe([[.17, 0], [.22, .06], [.21, .22], [.25, .42], [.25, .56], [.17, .66], [.13, .7]], cloth, 0, .95, 0); torso.scale.z = .74;
  box(g, dark, .24, .17, .08, 0, 1.36, .2); box(g, std(0x77736a, { roughness: .9, metalness: 0 }), .42, .56, .2, 0, 1.36, -.25);
  for(const d of [-1, 1]){
    const arm = lathe([[.05, -.66], [.066, -.6], [.066, -.36], [.078, -.32], [.09, -.1], [.1, 0], [.05, .06]], cloth, d * .31, 1.55, 0); arm.rotation.z = d * .10;
    const glove = new THREE.Mesh(new THREE.SphereGeometry(.068, 12, 10), dark); glove.scale.set(.8, 1.35, 1); glove.position.set(d * .385, .84, .02); g.add(glove);
    lathe([[.1, 0], [.085, .1], [.09, .42], [.115, .5], [.12, .88], [.1, .95]], cloth, d * .125, .06, 0); box(g, dark, .17, .13, .32, d * .125, .065, .04);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.15, .03, 8, 20), dark); ring.rotation.x = Math.PI / 2; ring.position.y = 1.65; g.add(ring);
  const head = new THREE.Group(); head.position.y = 1.83; g.add(head); g.head = head;
  const shell = new THREE.Mesh(new THREE.SphereGeometry(.205, 24, 18), std(0xb4b0a6, { roughness: .55, metalness: 0 })); shell.scale.set(1, 1.06, 1.05); head.add(shell);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(.2, 24, 16, 0, Math.PI, .95, 1.2), std(0x030405, { roughness: .08, metalness: .9 })); visor.scale.set(.97, 1.04, 1.16); head.add(visor);
  return g;
}

// The survey ship's one corridor. Somebody has left a suit standing at the end of it.
function hall(close){
  const s = stage(0x010202, close ? .10 : .085), wall = std(0x2a2e31, { roughness: .7 }), rib = std(0x3d4245, { roughness: .5 }), floor = std(0x14171a, { roughness: .35, metalness: .7 });
  const L = 17; box(s, floor, 2.4, .1, L + 4, 0, -.05, -L / 2); box(s, wall, 2.4, .1, L + 4, 0, 2.55, -L / 2);
  for(const d of [-1, 1]){ const w = box(s, wall, .1, 1.5, L + 4, d * 1.2, 1.15, -L / 2); w.rotation.z = 0; const a = box(s, wall, .1, .8, L + 4, d * 1.0, 2.2, -L / 2); a.rotation.z = d * .6; const b = box(s, wall, .1, .7, L + 4, d * 1.04, .28, -L / 2); b.rotation.z = -d * .55;
    for(let i = 0; i < 3; i++){ const pipe = new THREE.Mesh(new THREE.CylinderGeometry(.03 + i * .01, .03 + i * .01, L + 4, 6), rib); pipe.rotation.x = Math.PI / 2; pipe.position.set(d * 1.1, 1.55 + i * .13, -L / 2); s.add(pipe); } }
  for(let i = 0; i <= 8; i++){ const z = -i * 2.1; for(const d of [-1, 1]) box(s, rib, .14, 1.9, .16, d * 1.12, 1.2, z); box(s, rib, 2.2, .12, .16, 0, 2.45, z); }
  // the door at the end, and one lamp behind it
  for(const d of [-1, 1]) box(s, rib, .6, 2.6, .2, d * .92, 1.3, -L); box(s, rib, 2.4, .5, .2, 0, 2.4, -L);
  const back = new THREE.PointLight(0xbfe0ea, 2.2, 9, 1.6); back.position.set(.15, 1.9, -L - 1.3); s.add(back);
  const panel = box(s, glow(0x9fc4d0), 1.3, 1.9, .05, 0, 1.2, -L - 2.4);
  const red = [], strips = [];
  for(const z of [-3, -9.3]){ const l = new THREE.PointLight(0xff3a20, 1, 6, 2); l.position.set(-.85, 2.1, z); s.add(l); red.push(l); strips.push(box(s, glow(0xff4a2c), .05, .05, .5, -.98, 2.22, z)); }
  s.add(new THREE.HemisphereLight(0x2a3238, 0x050505, .35));
  const m = figure(true); m.position.set(.02, 0, -L + .9); s.add(m);
  return { scene: s, update(t, k){
    const f = flicker(t * (close ? 1.4 : 1)), r = .35 + .65 * Math.max(0, Math.sin(clock * 1.9));
    back.intensity = 2.4 * (close ? .6 + f * .4 : f); panel.material.color.setHex(0x9fc4d0).multiplyScalar(close ? .5 + f * .4 : .12 + f * .8);
    red.forEach((l, i) => { l.intensity = r * (i ? .9 : 1.1); strips[i].material.color.setRGB(r, r * .22, r * .12); });
    // the head follows, a little, and only when you are near
    m.head.rotation.y = close ? -.55 + Math.min(1, Math.max(0, (t - 1.6) / 2.2)) * .55 : -.55;
    if(close){ cam.position.set(.42 - k * .22, 1.72, -L + 3.1 - k * .75); cam.lookAt(0, 1.7, -L + .9); }
    else { const z = 1.2 - k * 6.2; cam.position.set(Math.sin(t * .8) * .05, 1.55 + Math.sin(t * 1.6) * .015, z); cam.lookAt(0, 1.4, z - 9); } } };
}
