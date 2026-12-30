// ui/craft.js — the survey ship. One ship, in metres, standing on zero: it is the one that leaves
// the fleet in the opening film and the one that is waiting at the end of the trail, and they have
// to be the same ship because the whole question at the end is whether it is.
//
// Everything is gathered by material and handed over as a dozen meshes. h() is a fixed scatter; no
// random numbers. The front (+z) carries the windows, the hatch and the name.
let T = null;
const h = n => { const v = Math.sin(n * 127.1 + 2.9) * 43758.5453; return v - Math.floor(v); };
const TAU = Math.PI * 2, lin = c => new T.Color(c).convertSRGBToLinear();
// hull profile: radius at a height
const PROFILE = [[2.42, 2.56], [2.40, 2.9], [2.36, 3.4], [2.26, 3.95], [2.12, 4.5], [1.95, 5.0], [1.72, 5.5], [1.50, 5.85], [1.30, 6.1], [1.24, 6.2]];
export const radiusAt = y => { for(let i = 1; i < PROFILE.length; i++) if(y <= PROFILE[i][1]){ const a = PROFILE[i - 1], b = PROFILE[i]; return a[0] + (b[0] - a[0]) * Math.max(0, (y - a[1]) / (b[1] - a[1])); } return 1.24; };
const slope = y => Math.atan2(radiusAt(y - .06) - radiusAt(y + .06), .12);
// the windows: three big panes, the same three he sits behind (opening.js, deck). For each, the angle of
// its left and right edge at the foot and at the head. GLASS is how high they start and stop.
export const WINDOWS = [[-.90, -.40, -1.00, -.43], [-.31, .31, -.34, .34], [.40, .90, .43, 1.00]], GLASS = [4.44, 5.24];
export const PORTS = [[-.68, 4.84, .40], [0, 4.84, .46], [.68, 4.84, .40]];        // and roughly where each one is: angle from the front, height, half its size

/* ---------------------------------------------------------------- the skin ---
   Panels, rivets, streaks and stencils, drawn once into a picture and once into a height, over a
   photograph of real plate. u goes round, v goes up. */
let skins = null;
function normalFrom(cv, k){ const w = cv.width, hh = cv.height, s = cv.getContext("2d").getImageData(0, 0, w, hh).data, o = document.createElement("canvas"); o.width = w; o.height = hh; const g = o.getContext("2d"), d = g.createImageData(w, hh), at = (x, y) => s[(((y + hh) % hh) * w + (x + w) % w) * 4];
  for(let y = 0; y < hh; y++) for(let x = 0; x < w; x++){ const dx = (at(x - 1, y) - at(x + 1, y)) * k, dy = (at(x, y + 1) - at(x, y - 1)) * k, l = Math.hypot(dx, dy, 255), i = (y * w + x) * 4; d.data[i] = 127.5 + dx / l * 127.5; d.data[i + 1] = 127.5 - dy / l * 127.5; d.data[i + 2] = 255 / l * 255 * .5 + 127.5; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); const t = new T.CanvasTexture(o); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; }
function skin(){
  if(skins) return skins; const W = 2048, H = 1024, C = document.createElement("canvas"), B = document.createElement("canvas"); C.width = W; C.height = H; B.width = 1024; B.height = 512;
  const t = new T.CanvasTexture(C); t.encoding = T.sRGBEncoding; t.wrapS = T.RepeatWrapping; t.anisotropy = 8;
  const rows = [0, 118, 262, 430, 590, 742, 880, 1024], cols = [16, 12, 20, 14, 18, 12, 24], panels = [];
  rows.slice(0, -1).forEach((y, r) => { const n = cols[r], w = W / n; for(let i = 0; i < n; i++){ const split = h(r * 31 + i) < .28, x = i * w + (r % 2 ? w * .5 : 0); if(split){ const m = .35 + h(r * 7 + i) * .3; panels.push([x, y, w, (rows[r + 1] - y) * m, r * 100 + i], [x, y + (rows[r + 1] - y) * m, w, (rows[r + 1] - y) * (1 - m), r * 100 + i + 50]); } else panels.push([x, y, w, rows[r + 1] - y, r * 100 + i]); } });
  const draw = photo => {
    const q = C.getContext("2d"); q.globalAlpha = 1; q.globalCompositeOperation = "source-over"; q.fillStyle = "#c4c0b4"; q.fillRect(0, 0, W, H); const both = f => { f(0); f(-W); };
    for(const [x, y, w, hh, s] of panels) both(o => { const v = 176 + h(s) * 34, warm = h(s + 9) * 9; q.fillStyle = h(s + 3) < .07 ? "#6e6f6c" : h(s + 3) < .11 ? "#a34d22" : `rgb(${v + warm},${v + 2},${v - 8 - warm})`; q.fillRect(x + o, y, w, hh); });
    if(photo){ q.globalCompositeOperation = "multiply"; q.globalAlpha = .55; q.filter = "grayscale(.75) brightness(2.1) contrast(1.25)"; for(let i = 0; i < 4; i++) for(let k = 0; k < 2; k++) q.drawImage(photo, i * 512, k * 512, 512, 512); q.filter = "none"; q.globalCompositeOperation = "source-over"; q.globalAlpha = 1; }
    for(const [x, y, w, hh, s] of panels) both(o => { q.strokeStyle = "rgba(24,22,20,.85)"; q.lineWidth = 2.6; q.strokeRect(x + o, y, w, hh); q.strokeStyle = "rgba(255,252,240,.35)"; q.lineWidth = 1; q.strokeRect(x + o + 2.5, y + 2.5, w - 5, hh - 5);
      q.fillStyle = "rgba(40,36,30,.6)"; for(let a = 12; a < w - 6; a += 17) for(const b of [8, hh - 8]){ q.beginPath(); q.arc(x + o + a, y + b, 1.9, 0, 7); q.fill(); } for(let b = 22; b < hh - 14; b += 17) for(const a of [8, w - 8]){ q.beginPath(); q.arc(x + o + a, y + b, 1.9, 0, 7); q.fill(); }
      const k = h(s + 21); if(k < .22){ q.fillStyle = "#3a3a38"; for(let i = 0; i < 7; i++) q.fillRect(x + o + w * .28, y + hh * .28 + i * hh * .065, w * .44, hh * .03); } else if(k < .34){ q.strokeStyle = "rgba(30,28,26,.8)"; q.lineWidth = 2.2; q.beginPath(); q.arc(x + o + w * .5, y + hh * .5, Math.min(w, hh) * .25, 0, 7); q.stroke(); } else if(k < .46){ q.fillStyle = "rgba(20,20,22,.75)"; q.font = "600 11px monospace"; ["NO STEP", "LOX VENT", "GN2 PURGE", "LIFT HERE", "RCS 2-B"].slice((h(s + 4) * 5) | 0, ((h(s + 4) * 5) | 0) + 1).forEach(z => q.fillText(z, x + o + 22, y + hh - 22)); q.fillRect(x + o + 22, y + hh - 18, 46, 1.5); } });
    // hazard band round the hatch line, and what comes down a hull: dust, oil, old weather
    for(let i = 0; i < 700; i++){ const x = h(i) * W, y = h(i + 700) * H, l = 20 + Math.pow(h(i + 1400), 2) * 210, g = q.createLinearGradient(0, y, 0, y + l), a = .05 + h(i + 2100) * .17; g.addColorStop(0, `rgba(58,44,28,${a})`); g.addColorStop(1, "rgba(58,44,28,0)"); q.fillStyle = g; q.fillRect(x, y, 1 + h(i + 2800) * 7, l); }
    const g = q.createLinearGradient(0, H, 0, H - 330); g.addColorStop(0, "rgba(22,17,13,.78)"); g.addColorStop(.35, "rgba(46,34,22,.34)"); g.addColorStop(1, "rgba(46,34,22,0)"); q.fillStyle = g; q.fillRect(0, H - 330, W, 330);
    for(let i = 0; i < 1600; i++){ q.fillStyle = h(i + 50) < .6 ? `rgba(30,26,22,${h(i) * .35})` : `rgba(240,236,224,${h(i) * .3})`; q.fillRect(h(i + 1) * W, h(i + 2) * H, 1 + h(i + 3) * 5, 1 + h(i + 4) * 2); }
    t.needsUpdate = true; };
  { const q = B.getContext("2d"), z = .5; q.fillStyle = "#808080"; q.fillRect(0, 0, 1024, 512); for(const [x, y, w, hh, s] of panels) for(const o of [0, -W]){ const v = 118 + h(s + 60) * 26; q.fillStyle = `rgb(${v},${v},${v})`; q.fillRect((x + o) * z, y * z, w * z, hh * z); q.strokeStyle = "#1c1c1c"; q.lineWidth = 1.8; q.strokeRect((x + o) * z, y * z, w * z, hh * z); q.fillStyle = "#e8e8e8"; for(let a = 12; a < w - 6; a += 17) for(const b of [8, hh - 8]) q.fillRect((x + o + a) * z - 1, (y + b) * z - 1, 2, 2); for(let b = 22; b < hh - 14; b += 17) for(const a of [8, w - 8]) q.fillRect((x + o + a) * z - 1, (y + b) * z - 1, 2, 2); if(h(s + 21) < .22) for(let i = 0; i < 7; i++){ q.fillStyle = "#282828"; q.fillRect((x + o + w * .28) * z, (y + hh * .28 + i * hh * .065) * z, w * .44 * z, Math.max(1, hh * .03 * z)); } }
    for(let i = 0; i < 260; i++){ const r = 8 + h(i + 5) * 46, x = h(i + 6) * 1024, y = h(i + 7) * 512, g = q.createRadialGradient(x, y, 0, x, y, r), a = h(i + 8) * .13; g.addColorStop(0, h(i) < .5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`); g.addColorStop(1, "rgba(128,128,128,0)"); q.fillStyle = g; q.fillRect(x - r, y - r, r * 2, r * 2); } }
  draw(null); new T.ImageLoader().load("assets/textures/plate_diff.jpg", draw, undefined, () => {});
  return skins = { map: t, nor: normalFrom(B, 1.5) };
}
export const hullSkin = T_ => { T = T || T_; return skin(); };

/* What the metal has to reflect. In space: one sun, and the faint blue of nothing much. In the jungle:
   a bright broken roof, dark walls, brown floor. */
const envs = {};
export function surroundings(T_, renderer, kind){
  T = T_; if(envs[kind]) return envs[kind]; try { const s = new T.Scene(), ball = (r, x, y, z, R, G, B) => { const m = new T.Mesh(new T.SphereGeometry(r, 20, 14), new T.MeshBasicMaterial({ color: new T.Color(R, G, B) })); m.position.set(x, y, z); s.add(m); };
    if(kind === "space"){ s.background = new T.Color(.010, .012, .016); ball(3.4, 13, 10, 17, 26, 24, 20); ball(9, -16, -12, 6, .20, .28, .40); ball(6, 4, 18, -14, .16, .17, .20); ball(5, -18, 6, -4, .5, .42, .30); }
    else { s.background = new T.Color(.035, .05, .02); for(let i = 0; i < 26; i++){ const a = h(i) * TAU, r = h(i + 30) * 13; ball(1 + h(i + 60) * 2.2, Math.cos(a) * r, 12 + h(i + 90) * 3, Math.sin(a) * r, 1.6, 1.7, .8); } ball(14, 0, -19, 0, .07, .045, .02); ball(4, 16, 7, 2, 3.2, 2.7, 1.5); }
    const p = new T.PMREMGenerator(renderer), rt = p.fromScene(s, .03); p.dispose(); return envs[kind] = rt.texture; } catch(e){ return null; } }

/* ----------------------------------------------------------------- the ship --- */
// o: { env, envPower, lit (somebody is inside and the ports can be seen into) }
export function buildCraft(T_, o = {}){
  T = T_; const S = skin(), g = new T.Group(), env = { envMap: o.env || null, envMapIntensity: o.envPower || 1 }, std = (c, q = {}) => new T.MeshStandardMaterial(Object.assign({ color: lin(c) }, env, q));
  const M = {
    hull: std(0xffffff, { map: S.map, normalMap: S.nor, normalScale: new T.Vector2(.9, .9), roughness: .62, metalness: .18 }),
    white: std(0xb9b5a8, { roughness: .6, metalness: .15 }), grey: std(0x6f7376, { roughness: .42, metalness: .75 }), steel: std(0xa9adb0, { roughness: .26, metalness: .95 }), dark: std(0x1c1d1f, { roughness: .62, metalness: .35 }), tile: std(0x232120, { roughness: .88, metalness: .05 }),
    foil: std(0xc98f36, { roughness: .24, metalness: 1, flatShading: true }), silver: std(0xb8bcc2, { roughness: .22, metalness: 1, flatShading: true }), bell: std(0x4a3d34, { roughness: .34, metalness: .95, side: T.DoubleSide }), orange: std(0x9a4416, { roughness: .6, metalness: .1 }), red: std(0x7e1f14, { roughness: .5, metalness: .1 }), hose: std(0x0f1011, { roughness: .75, metalness: 0 }),
    glass: std(0x0b1216, { roughness: .04, metalness: .1, transparent: !!o.lit, opacity: o.lit ? .16 : 1, envMapIntensity: (o.envPower || 1) * 2.2 }), lens: new T.MeshBasicMaterial({ color: lin(o.lit ? 0xffe9c4 : 0x2a2620) })
  };
  const bag = {}, m4 = new T.Matrix4(), q4 = new T.Quaternion(), e3 = new T.Euler(), one = new T.Vector3(1, 1, 1), base = [];
  const put = (k, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, order = "XYZ") => { const G = geo.index ? geo.toNonIndexed() : geo.clone(); G.applyMatrix4(m4.compose(new T.Vector3(x, y, z), q4.setFromEuler(e3.set(rx, ry, rz, order)), one)); for(const f of base) G.applyMatrix4(f); (bag[k] = bag[k] || []).push(G); };
  const between = (k, a, b, r0, r1 = r0, n = 14) => { const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), c = new T.CylinderGeometry(r1, r0, d.length(), n); const G = c.toNonIndexed(); G.applyMatrix4(m4.compose(A.clone().add(B).multiplyScalar(.5), q4.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()), one)); for(const f of base) G.applyMatrix4(f); (bag[k] = bag[k] || []).push(G); };
  const hose = (k, pts, r) => put(k, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), pts.length * 8, r, 8));
  const lathe = (k, pts, n = 72) => put(k, new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), n)), ring = (k, r, y, t, n = 96) => put(k, new T.TorusGeometry(r, t, 10, n), 0, y, 0, Math.PI / 2);
  // stand something on the hull at an angle and a height, facing out
  const on = (a, y, f, out = 0) => { const r = radiusAt(y) + out, F = new T.Matrix4().compose(new T.Vector3(Math.sin(a) * r, y, Math.cos(a) * r), new T.Quaternion().setFromEuler(new T.Euler(-slope(y), a, 0, "YXZ")), one); base.unshift(F); f(); base.shift(); };
  const box = (k, w, hh, d, ...at) => put(k, new T.BoxGeometry(w, hh, d), ...at), cyl = (k, a, b, l, n, ...at) => put(k, new T.CylinderGeometry(a, b, l, n), ...at);

  // hull: its own mesh, because the ports are cut through it
  const fine = []; for(let i = 0; i <= 46; i++){ const y = 2.56 + 3.64 * i / 46; fine.push(new T.Vector2(radiusAt(y), y)); } const HG = new T.LatheGeometry(fine, 128);
  if(o.lit){ M.hull.onBeforeCompile = sh => { sh.vertexShader = "varying vec3 vO;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vO = position;"); sh.fragmentShader = "varying vec3 vO;\n" + sh.fragmentShader.replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\n" + [`float wa = atan(vO.x, vO.z), wk = (vO.y - ${GLASS[0].toFixed(3)}) / ${(GLASS[1] - GLASS[0]).toFixed(3)}; if(wk > 0.0 && wk < 1.0){`, ...WINDOWS.map(q => `if(wa > mix(${q[0].toFixed(3)}, ${q[2].toFixed(3)}, wk) && wa < mix(${q[1].toFixed(3)}, ${q[3].toFixed(3)}, wk)) discard;`), "}"].join("\n")); }; }
  const hull = new T.Mesh(HG, M.hull); g.add(hull);

  // the crown: docking ring, latches, petals, a hatch nobody has used
  lathe("grey", [[1.24, 6.20], [1.30, 6.22], [1.30, 6.34], [1.18, 6.40], [1.12, 6.54], [.92, 6.70]]); lathe("dark", [[.92, 6.70], [.90, 6.80], [.70, 6.84], [.01, 6.84]]); ring("steel", .91, 6.80, .045); ring("steel", 1.29, 6.28, .035); for(let i = 0; i < 16; i++){ const a = i / 16 * TAU; box("steel", .09, .10, .12, Math.cos(a) * 1.0, 6.70, Math.sin(a) * 1.0, 0, -a, .5); } for(let i = 0; i < 3; i++){ const a = i / 3 * TAU + .4; box("steel", .30, .26, .04, Math.cos(a) * .72, 6.96, Math.sin(a) * .72, 0, -a + Math.PI / 2, 0); } cyl("white", .52, .56, .10, 36, 0, 6.88, 0); ring("grey", .40, 6.94, .02, 48);
  for(const y of [2.60, 3.42, 4.30, 5.52]) ring(y === 2.60 ? "steel" : "grey", radiusAt(y) + .012, y, y === 2.60 ? .045 : .022);

  // windows: a reveal the thickness of the wall, a heavy frame, a black seal, bolts all the way round
  const skinAt = (a, y, out) => { const r = radiusAt(y) + out; return [Math.sin(a) * r, y, Math.cos(a) * r]; }, panes = WINDOWS.map(q => {
    const edge = (u, v, grow = 0) => { const lo = q[0] + (q[2] - q[0]) * v - grow / 1.9, hi = q[1] + (q[3] - q[1]) * v + grow / 1.9; return [lo + (hi - lo) * u, GLASS[0] - grow + (GLASS[1] - GLASS[0] + grow * 2) * v]; };
    const round = (n, grow) => { const out = []; for(let k = 0; k < 4; k++) for(let i = 0; i < n; i++){ const s = i / n; out.push(edge(...[[s, 0], [1, s], [1 - s, 1], [0, 1 - s]][k], grow)); } return out; };
    const wall = [], L = round(12, 0); L.forEach((p, i) => { const b = L[(i + 1) % L.length], A = skinAt(...p, .01), B = skinAt(...b, .01), C = skinAt(...p, -.16), D = skinAt(...b, -.16); wall.push(...A, ...C, ...B, ...B, ...C, ...D); }); const G = new T.BufferGeometry(); G.setAttribute("position", new T.Float32BufferAttribute(wall, 3)); G.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array(wall.length / 3 * 2), 2)); G.computeVertexNormals(); (bag.bell = bag.bell || []).push(G);
    for(const [k, grow, out, r] of [["grey", .055, .012, .052], ["steel", .018, .042, .022], ["hose", -.012, .020, .016]]){ const P = round(10, grow).map(p => skinAt(...p, out)); P.forEach((a, i) => between(k, a, P[(i + 1) % P.length], r, r, 10)); for(const i of [0, 10, 20, 30]) put(k, new T.SphereGeometry(r, 12, 8), ...P[i]); }
    round(6, .062).forEach(p => put("steel", new T.SphereGeometry(.016, 8, 6), ...skinAt(...p, .064)));
    const n = 14, m = 8, pos = [], ind = []; for(let j = 0; j <= m; j++) for(let i = 0; i <= n; i++) pos.push(...skinAt(...edge(i / n, j / m), .004)); for(let j = 0; j < m; j++) for(let i = 0; i < n; i++){ const a = j * (n + 1) + i; ind.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); } const g2 = new T.BufferGeometry(); g2.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g2.setIndex(ind); g2.computeVertexNormals(); const M2 = new T.Mesh(g2, M.glass); M2.renderOrder = 4; g.add(M2); return M2; });

  // the hatch, with a wheel, hinges and a step under it
  on(.98, 3.34, () => { box("grey", 1.16, 1.62, .10, 0, 0, .0); box("white", .98, 1.44, .10, 0, 0, .055); for(const x of [-.36, .36]) for(const y of [-.58, .58]) cyl("steel", .03, .03, .03, 10, x, y, .115, Math.PI / 2); put("steel", new T.TorusGeometry(.17, .018, 10, 36), .10, -.05, .20); for(let i = 0; i < 3; i++) box("steel", .32, .022, .022, .10, -.05, .20, 0, 0, i * TAU / 6); cyl("steel", .035, .035, .16, 14, .10, -.05, .14, Math.PI / 2); for(const y of [-.48, 0, .48]) cyl("steel", .045, .045, .22, 14, -.56, y, .08); box("orange", .34, .10, .012, 0, .50, .112); box("dark", .30, .22, .02, .28, .28, .112); box("grey", 1.0, .05, .34, 0, -.88, .14); });
  // ladder
  { const a = .98, c = Math.cos(a), s = Math.sin(a), P = (r, y, side) => [s * r + c * side, y, c * r - s * side]; for(const d of [-.26, .26]){ between("steel", P(2.72, .10, d), P(2.62, 2.50, d), .028); } for(let i = 0; i < 8; i++) between("steel", P(2.715 - i * .013, .32 + i * .29, -.26), P(2.715 - i * .013, .32 + i * .29, .26), .019); }

  // handrails, conduits, junction boxes
  for(const [a0, a1, y] of [[-1.35, -.92, 4.05], [1.55, 2.3, 4.6], [-2.6, -1.9, 4.6], [2.5, 3.1, 3.5], [-.30, .30, 5.62]]){ const pts = []; for(let i = 0; i <= 10; i++){ const a = a0 + (a1 - a0) * i / 10, r = radiusAt(y) + (i === 0 || i === 10 ? .02 : .11); pts.push([Math.sin(a) * r, y, Math.cos(a) * r]); } hose("orange", pts, .018); }
  for(const [a, w, y0, y1, k] of [[-1.12, .05, 2.6, 5.4, "grey"], [-1.05, .03, 2.6, 5.9, "hose"], [1.62, .05, 2.6, 6.0, "white"], [1.70, .03, 2.6, 4.9, "hose"], [2.9, .06, 2.6, 5.6, "grey"], [-2.25, .04, 2.6, 6.1, "hose"], [3.05, .03, 2.6, 6.1, "orange"]]){ const pts = []; for(let i = 0; i <= 9; i++){ const y = y0 + (y1 - y0) * i / 9, r = radiusAt(y) + w * .9, b = a + Math.sin(i * 1.7 + a) * .012; pts.push([Math.sin(b) * r, y, Math.cos(b) * r]); } hose(k, pts, w * .55); for(let i = 1; i < 9; i += 2) on(a, y0 + (y1 - y0) * i / 9, () => box("steel", w * 3, .035, w * 2, 0, 0, w * .4)); }
  for(let i = 0; i < 26; i++){ const a = 1.3 + h(i + 11) * 3.6, y = 2.9 + h(i + 12) * 2.7, w = .10 + h(i + 13) * .26, hh = .08 + h(i + 14) * .22, k = ["white", "grey", "dark", "white", "silver"][(h(i + 15) * 5) | 0]; on(a, y, () => { box(k, w, hh, .07 + h(i + 16) * .08, 0, 0, .03); box("steel", w * .7, .012, .10, 0, hh * .3, .06); }); }
  // radiator slats low on either flank
  for(const a of [-1.75, 2.15]) on(a, 3.02, () => { box("dark", 1.0, .60, .05, 0, 0, .0); for(let i = 0; i < 11; i++) box("silver", .94, .012, .09, 0, -.26 + i * .052, .05, .5); });

  // thrusters: four blocks of four
  for(const a of [1.34, -1.34, 2.5, -2.5]) on(a, 5.05, () => { box("dark", .50, .50, .02, 0, 0, .02); box("white", .30, .30, .24, 0, 0, .13); box("grey", .32, .06, .26, 0, .0, .13); for(const [x, y, rz] of [[.24, 0, -Math.PI / 2], [-.24, 0, Math.PI / 2], [0, .24, 0], [0, -.24, Math.PI]]){ put("bell", new T.CylinderGeometry(.085, .030, .17, 20, 1, true), x, y, .15, 0, 0, rz); cyl("steel", .035, .04, .05, 14, x * .62, y * .62, .15, 0, 0, rz); } });

  // the skirt: foil that has been wrapped by hand, taped, and strapped
  { const n = 150, m = 15, p = [], wr = (a, y) => { const s = Math.sin(a * 9 + y * 5) * .4 + Math.sin(a * 23 - y * 13 + 1) * .3 + Math.sin(a * 41 + y * 31) * .25; return s * .022 + (h(Math.round(a * 1000) * 1.3 + Math.round(y * 1000) * .7) - .5) * .052; }, at = (i, k) => { const a = (i % n) / n * TAU + (k % 2) * TAU / n * .5, y = 1.74 + .84 * k / m, r = 2.47 + (k === 0 || k === m ? -.03 : wr((i % n) / n * TAU, y)) + .05 * Math.sin(k / m * Math.PI); return [Math.sin(a) * r, y + (k && k < m ? (h(i * 3.1 % 97 + k * 7) - .5) * .02 : 0), Math.cos(a) * r]; };
    for(let k = 0; k < m; k++) for(let i = 0; i < n; i++){ const A = at(i, k), B = at(i + 1, k), C = at(i, k + 1), D = at(i + 1, k + 1); k % 2 ? p.push(...A, ...B, ...D, ...A, ...D, ...C) : p.push(...A, ...B, ...C, ...B, ...D, ...C); }
    const G = new T.BufferGeometry(); G.setAttribute("position", new T.Float32BufferAttribute(p, 3)); G.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); G.computeVertexNormals(); (bag.foil = bag.foil || []).push(G);
    for(let i = 0; i < 12; i++){ const a = i / 12 * TAU + .13; box("silver", .055, .86, .02, Math.sin(a) * 2.53, 2.16, Math.cos(a) * 2.53, 0, a, 0); } ring("steel", 2.515, 1.98, .012); ring("steel", 2.515, 2.34, .012); }
  // underneath: tiles, engine, plumbing
  lathe("tile", [[2.46, 1.76], [2.40, 1.52], [2.10, 1.34], [1.5, 1.22], [.5, 1.18]]); for(let k = 0; k < 3; k++) ring("dark", [2.41, 2.12, 1.55][k], [1.53, 1.35, 1.23][k], .012); for(let i = 0; i < 28; i++){ const a = i / 28 * TAU; between("dark", [Math.sin(a) * 1.5, 1.215, Math.cos(a) * 1.5], [Math.sin(a) * 2.41, 1.53, Math.cos(a) * 2.41], .010, .010, 5); }
  put("bell", new T.LatheGeometry([[.30, 1.24], [.24, 1.12], [.27, 1.02], [.42, .84], [.60, .66], [.76, .48], [.84, .36]].map(p => new T.Vector2(...p)), 56)); for(const [r, y] of [[.36, .92], [.52, .75], [.70, .555], [.845, .36]]) ring("grey", r, y, .013, 56); for(let i = 0; i < 6; i++){ const a = i / 6 * TAU; hose(i % 2 ? "steel" : "hose", [[Math.sin(a) * .9, 1.26, Math.cos(a) * .9], [Math.sin(a) * .62, 1.05, Math.cos(a) * .62], [Math.sin(a + .3) * .34, 1.0, Math.cos(a + .3) * .34]], .028); }
  // legs
  for(let i = 0; i < 4; i++){ const a = i * TAU / 4 + Math.PI / 4, s = Math.sin(a), c = Math.cos(a), P = (r, y, d = 0) => [s * r + c * d, y, c * r - s * d]; between("foil", P(2.42, 2.30), P(3.02, 1.24), .125, .125, 9); between("white", P(2.98, 1.31), P(3.10, 1.10), .14, .14, 20); between("steel", P(3.04, 1.21), P(3.62, .19), .072); for(const d of [-.85, .85]){ between("grey", P(2.02, 1.50, d), P(3.34, .68, d * .10), .046); between("steel", P(2.02, 1.50, d), P(2.40, 1.26, d * .78), .064); } between("grey", P(2.36, 1.62), P(3.10, 1.10), .036);
    put("grey", new T.SphereGeometry(.10, 16, 12), ...P(3.62, .19)); put("silver", new T.LatheGeometry([[.01, .10], [.16, .10], [.30, .07], [.50, .035], [.58, .06], [.60, .05], [.55, .0], [.01, 0]].map(p => new T.Vector2(...p)), 36), ...P(3.66, 0)); hose("hose", [P(2.46, 2.10, .08), P(2.92, 1.52, .16), P(3.22, .96, .13), P(3.55, .32, .07)], .017); }
  // antennas, lamps
  { base.unshift(new T.Matrix4().compose(new T.Vector3(-.62, 6.62, -.30), new T.Quaternion().setFromEuler(new T.Euler(.7, 2.6, 0, "YXZ")), one)); between("grey", [0, -.35, 0], [0, .28, 0], .03); const D = new T.LatheGeometry([[.02, .30], [.20, .325], [.40, .40], [.56, .52], [.57, .53], [.56, .505], [.40, .38], [.02, .28]].map(p => new T.Vector2(...p)), 44); put("white", D); for(let i = 0; i < 3; i++){ const a = i / 3 * TAU; between("steel", [Math.cos(a) * .42, .42, Math.sin(a) * .42], [0, .78, 0], .010); } cyl("dark", .04, .055, .08, 14, 0, .80, 0); base.shift(); }
  between("steel", [.55, 6.45, .20], [.58, 8.25, .22], .018, .006, 8); between("steel", [-.2, 6.5, -.72], [-.34, 7.7, -.86], .012, .005, 6);
  for(const a of [-.36, .36]) on(a, 5.38, () => { box("grey", .16, .12, .12, 0, 0, .07); cyl("dark", .10, .085, .14, 22, 0, 0, .17, Math.PI / 2 + .25); put("lens", new T.CircleGeometry(.085, 24), 0, -.018, .242, .25); });

  for(const k in bag){ let n = 0; for(const G of bag[k]) n += G.attributes.position.count; const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2); let i = 0; for(const G of bag[k]){ P.set(G.attributes.position.array, i * 3); N.set(G.attributes.normal.array, i * 3); if(G.attributes.uv) U.set(G.attributes.uv.array, i * 2); i += G.attributes.position.count; G.dispose(); }
    const G = new T.BufferGeometry(); G.setAttribute("position", new T.BufferAttribute(P, 3)); G.setAttribute("normal", new T.BufferAttribute(N, 3)); G.setAttribute("uv", new T.BufferAttribute(U, 2)); g.add(new T.Mesh(G, M[k])); }
  g.traverse(m => { if(m.isMesh && m.material !== M.glass && m.material !== M.lens) m.castShadow = m.receiveShadow = true; });

  // the name, painted round the front under the ports. Whoever has the ship says what it is.
  const cv = document.createElement("canvas"); cv.width = 1024; cv.height = 192; const nt = new T.CanvasTexture(cv); nt.encoding = T.sRGBEncoding; nt.anisotropy = 8; const arc = 1.5, mid = -.30, y = 3.86;
  const nm = new T.Mesh(new T.CylinderGeometry(radiusAt(y + .30) + .014, radiusAt(y - .30) + .014, .60, 48, 1, true, mid - arc / 2, arc), std(0xffffff, { map: nt, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, roughness: .7, metalness: .05 })); nm.position.y = y; nm.renderOrder = 1; g.add(nm);
  // somewhere for him to be: a small warm room behind the ports
  if(o.lit){ g.add(new T.Mesh(HG, std(0x241c14, { side: T.BackSide, roughness: .9, metalness: 0 }))); const room = new T.Mesh(new T.CylinderGeometry(1.42, 1.95, 2.3, 40, 1, true), std(0x8a7a62, { side: T.BackSide, map: S.map, roughness: .8, metalness: 0, emissive: lin(0x3a2410) })); room.position.y = 4.55; g.add(room); for(let i = 0; i < 40; i++){ const a = Math.PI * (.62 + h(i) * .76), yy = 4.2 + h(i + 40) * 1.2, l = new T.Mesh(new T.BoxGeometry(.05 + h(i + 80) * .10, .03 + h(i + 81) * .05, .02), new T.MeshBasicMaterial({ color: lin([0xffb45a, 0xffd9a0, 0x7fc8ff, 0xff6a3a, 0x8dffa8][(h(i + 82) * 5) | 0]) })); l.position.set(Math.sin(a) * 1.5, yy, Math.cos(a) * 1.5); l.rotation.y = a; g.add(l); } }
  return { group: g, canvas: cv, texture: nt, materials: M, panes };
}
export function paintName(craft, name, wear = .5){
  const c = craft.canvas, q = c.getContext("2d"), n = String(name || "").toUpperCase(); q.clearRect(0, 0, 1024, 192); q.fillStyle = "rgba(38,58,84,.92)"; q.textAlign = "center"; q.textBaseline = "middle"; let s = 128; do { q.font = `700 ${s}px "Helvetica Neue",Arial,sans-serif`; s -= 4; } while(q.measureText(n).width > 960 && s > 30); q.fillText(n, 512, 92); q.font = "600 24px monospace"; q.fillText("DEEP SURVEY  ·  CS 4", 512, 172);
  q.globalCompositeOperation = "destination-out"; for(let i = 0; i < 420; i++){ q.globalAlpha = h(i) * wear; q.fillRect(h(i + 1) * 1024, h(i + 2) * 192, 1 + h(i + 3) * 12, 1 + h(i + 4) * 3); } q.globalAlpha = 1; q.globalCompositeOperation = "source-over"; craft.texture.needsUpdate = true;
}
