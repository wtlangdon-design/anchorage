// player/gloves.js — pressure-suit gloves, seen from inside the helmet.
//
// Modelled on a photograph of the glove of an Extravehicular Mobility Unit: ribbed
// blue-grey silicone on every pad of the palm and fingers, smooth bullet-shaped tips,
// cream cord stitched round each pad, white cloth over the back of the hand, a padded bar
// across the knuckles, a metal ring at the wrist and a loose white gauntlet behind it.
//
// Everything is one kind of shape: a tube swept along a bent line, whose surface knows
// which side of the hand it is on. Local axes: fingers point down -y, the back of the
// hand faces -z, the thumb side is -x for a right hand.
//
// Draws nothing from the world's random stream.

let THREE;
const h = n => { const v = Math.sin(n * 91.7 + 4.1) * 43758.5453; return v - Math.floor(v); };
const mix = (a, b, t) => a + (b - a) * t, clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
const sm = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const PAD = [.15, .19, .23], TIP = [.20, .245, .29], CORD = [.50, .43, .30], CLOTH = [.46, .455, .43];

// path: [[x,y,z,halfWidth,halfThickness], ...] smoothed. paint(t, a) -> { bump, col }
function sweep(path, rings, sides, paint, back = [0, 0, -1]){
  const P = [], N = [], C = [], U = [], I = [];
  const at = t => { const f = t * (path.length - 1), i = Math.min(path.length - 2, Math.floor(f)), u = f - i, g = k => path[Math.max(0, Math.min(path.length - 1, k))];
    const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2);
    return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)); };
  let len = 0, prev = null;
  for(let r = 0; r <= rings; r++){
    const t = r / rings, p = at(t), q = at(Math.min(1, t + .01)), o = at(Math.max(0, t - .01));
    const dir = new THREE.Vector3(q[0] - o[0], q[1] - o[1], q[2] - o[2]).normalize();
    // v points out of the back of the hand, u across it
    const u = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(...back)).normalize(), v = new THREE.Vector3().crossVectors(u, dir).normalize();
    if(prev) len += Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]); prev = p;
    for(let s = 0; s <= sides; s++){
      const a = s / sides * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), k = paint(t, a, sa, len), e = 1 + k.bump;
      const w = p[3] * Math.sign(ca) * Math.pow(Math.abs(ca), .88) * e, d = p[4] * Math.sign(sa) * Math.pow(Math.abs(sa), .88) * e;
      P.push(p[0] + u.x * w + v.x * d, p[1] + u.y * w + v.y * d, p[2] + u.z * w + v.z * d);
      C.push(...k.col); U.push(s / sides * 3, len * 22);
      if(r && s){ const b = r * (sides + 1) + s, c = b - sides - 1; I.push(c - 1, b - 1, c, c, b - 1, b); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  // the seam where the tube closes: share the normal so it does not show
  const n = g.attributes.normal; for(let r = 0; r <= rings; r++){ const a = r * (sides + 1), b = a + sides, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); }
  return g;
}
const grime = (c, v) => [c[0] * v, c[1] * v * .985, c[2] * v * .95];

// A finger's surface. joints: where along it the pads break. sa > 0 is the back.
const fingerPaint = (joints, seed) => (t, a, sa, len) => {
  const tip = joints[joints.length - 1];
  let gap = 9; for(const j of joints) gap = Math.min(gap, Math.abs(t - j) / .022);
  const atJoint = Math.exp(-gap * gap), side = Math.abs(sa + .12);
  const cap = t > tip;
  if(cap){ const w = .92 + .08 * h(seed + Math.floor(a * 3)); return { bump: atJoint * -.03 + .03, col: grime(mix3(TIP, CORD, atJoint * .8), w) }; }
  if(sa < -.12){                                   // the palm side: ribs of silicone inside a corded edge
    const edge = sm(.16, 0, side), rib = Math.pow(.5 + .5 * Math.sin(len * 1450), .6);
    return { bump: .05 + rib * .06 * (1 - edge) - atJoint * .13, col: grime(mix3(PAD, CORD, Math.max(edge, atJoint)), .72 + rib * .34 * (1 - edge) + edge * .2) };
  }
  // the back: cloth, gathered at every joint, a flat seam down the middle
  let fold = 0; for(const j of joints) fold += Math.exp(-Math.pow((t - j) / .055, 2)) * Math.sin((t - j) * 230);
  const seam = Math.exp(-Math.pow((a - Math.PI / 2) / .10, 2)), edge = sm(.16, 0, side);
  return { bump: fold * .06 - atJoint * .11 + seam * .03 + edge * .05, col: grime(mix3(CLOTH, CORD, Math.max(edge, seam * .6)), .80 + fold * .22 - atJoint * .38) };
};
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

// base point, direction across, lengths, and how far it is curled
function finger(x, y, z, lens, r, curl, splay, seed){
  const path = [[x, y + .016, z, r * 1.05, r * .98], [x, y, z, r * 1.10, r]]; let a = curl[0], px = x, py = y, pz = z, k = 0;
  const total = lens.reduce((p, c) => p + c, 0) + .016; let run = .016; const joints = [run / total];
  lens.forEach((l, i) => { if(i){ a += curl[i]; }
    for(const f of [.5, 1]){ px += splay * l * .5; py -= Math.cos(a) * l * .5; pz += Math.sin(a) * l * .5; const n = ++k / (lens.length * 2); const w = r * (1.06 - n * .16) * (f === 1 && i < lens.length - 1 ? .97 : 1.04); path.push([px, py, pz, w, w * .94]); }
    run += l; if(i < lens.length - 1) joints.push(run / total); });
  // a bullet tip
  const last = path.pop(); for(const [d, w] of [[0, .93], [.42, .74], [.70, .42], [.80, .05]]){ path.push([last[0], last[1] - Math.cos(a) * r * d, last[2] + Math.sin(a) * r * d, last[3] * w, last[4] * w]); }
  // the path is walked evenly by point and not by length, so find each joint's place along it
  const n = path.length - 1, js = [1 / n]; for(let i = 1; i < lens.length; i++) js.push((1 + i * 2) / n);
  return sweep(path, 58, 18, fingerPaint(js, seed));
}

// side: 1 right, -1 left. Returns { group, wrist } with the wrist ring at the origin.
export function buildGlove(T, side, mats){
  THREE = T;
  const g = new THREE.Group(), hand = new THREE.Group(); g.add(hand); hand.scale.x = 1;
  const add = (geo, m, to = hand) => { const o = new THREE.Mesh(geo, m); to.add(o); return o; };
  const s = -side;                                    // which way the thumb lies

  // the palm and the back of the hand, one closed shape from the ring to the knuckles
  const palm = [[0, .034, 0, .041, .040], [0, .012, 0, .037, .032], [0, -.012, 0, .037, .029], [s * .002, -.040, .001, .046, .029], [s * .002, -.068, .002, .052, .028], [s * .000, -.094, .003, .053, .026], [0, -.112, .004, .048, .021], [0, -.121, .005, .036, .013], [0, -.124, .005, .008, .004]];
  add(sweep(palm, 60, 34, (t, a, sa, len) => {
    const ca = Math.cos(a);
    if(sa < -.25){ const pad = sm(.10, .2, t) * sm(.93, .86, t), rib = Math.pow(.5 + .5 * Math.sin(len * 1150 + ca * 5), .6), crease = Math.exp(-Math.pow((t - .62 + ca * .05) / .02, 2)); return { bump: pad * (.03 + rib * .035) - crease * .05, col: grime(mix3(CORD, PAD, pad * (1 - crease)), .75 + rib * .3 * pad) }; }
    // padded bar over the knuckles, and gathers behind it
    const bar = sm(.62, .68, t) * sm(.86, .80, t) * sm(.05, .5, sa), quilt = Math.pow(Math.abs(Math.sin(ca * 6.0)), .35), fold = Math.sin(t * 46 + ca * 2.2) * sm(.5, .2, t) * .5;
    const edge = Math.max(Math.exp(-Math.pow((t - .625) / .014, 2)), Math.exp(-Math.pow((t - .855) / .014, 2))) * sm(.0, .4, sa);
    return { bump: bar * (.10 + .10 * quilt) + fold * .03 - edge * .03, col: grime(mix3(CLOTH, CORD, edge), .70 + bar * .26 * quilt + fold * .22 - edge * .28) };
  }), mats.glove);

  const R = .0128, bend = [.30, .42, .34];
  [[ .0375, -.106, [.042, .027, .022], .95, .10], [ .0128, -.116, [.047, .031, .023], 1.0, .02], [-.0125, -.114, [.044, .029, .023], .98, -.05], [-.0365, -.102, [.034, .022, .020], .88, -.13]].forEach(([x, y, l, r, sp], i) => {
    const k = side > 0 ? 1 + i * .16 : 1.12 + i * .13;    // the two hands do not hold themselves alike
    add(finger(s * x, y, .003, l, R * r, bend.map((b, j) => b * k + (h(i * 3 + j + (side > 0 ? 0 : 40)) - .5) * .10), s * sp, i * 17), mats.glove);
  });
  // the thumb leaves the side of the palm, low, and turns in across it
  {
    const q = new THREE.Group(); q.position.set(s * .036, -.034, .012); q.rotation.set(.30, s * .50, s * .34); hand.add(q);
    add(finger(0, 0, 0, [.040, .032, .027], R * 1.14, [.12, .28, .24], 0, 91), mats.glove, q);
    const mound = add(new THREE.SphereGeometry(.0225, 20, 14), mats.pad, q); mound.scale.set(.95, 1.6, .9); mound.position.set(0, .004, .001);
  }
  // a strap over the back of the hand, with its buckle
  const strap = add(new THREE.TorusGeometry(.0455, .0042, 8, 40), mats.strap); strap.rotation.x = Math.PI / 2; strap.scale.set(1.05, .74, 1.9); strap.position.y = -.050;
  const buckle = add(new THREE.BoxGeometry(.020, .015, .005), mats.metal); buckle.position.set(s * .008, -.050, -.0345);
  for(const d of [-1, 1]){ const b = add(new THREE.BoxGeometry(.003, .019, .007), mats.metal); b.position.set(s * .008 + d * .0105, -.050, -.0345); }

  // the wrist disconnect: two machined rings, a groove, and the latch
  const ring = (y, r, hh, m) => { const o = add(new THREE.CylinderGeometry(r, r, hh, 40, 1), m, g); o.position.y = y; return o; };
  ring(.030, .0465, .007, mats.metal); ring(.0365, .0435, .006, mats.dark); ring(.0445, .0480, .010, mats.metal); ring(.053, .0445, .007, mats.dark); ring(.0595, .0495, .006, mats.blue);
  for(let i = 0; i < 12; i++){ const a = i / 12 * 6.283, b = add(new THREE.CylinderGeometry(.0018, .0018, .002, 8), mats.dark, g); b.position.set(Math.cos(a) * .0482, .0445, Math.sin(a) * .0482); b.rotation.set(Math.PI / 2, 0, 0); b.rotation.order = "YXZ"; b.rotation.y = Math.PI / 2 - a; }
  for(const a of [-1.9, 1.2]){ const l = add(new THREE.BoxGeometry(.013, .017, .007), mats.red, g); l.position.set(Math.cos(a) * .0505, .0445, Math.sin(a) * .0505); l.rotation.y = -a + Math.PI / 2; }

  // the gauntlet: loose cloth, creased where the arm bends, a hem turned under at the ring
  const arm = []; for(let i = 0; i <= 9; i++){ const t = i / 9; arm.push([0, .058 + t * .27, 0, mix(.0530, .0720, sm(0, .8, t)), mix(.0510, .0690, sm(0, .8, t))]); }
  const sleeve = add(sweep(arm, 90, 48, (t, a, sa, len) => {
    const n = Math.sin(a * 2 + t * 9) * .5 + Math.sin(a * 3 - t * 21 + 1.3) * .35, ring = Math.sin(t * 58 + n * 2.6), crease = Math.pow(Math.max(0, ring), 2.2), hem = sm(.035, .0, t) + Math.exp(-Math.pow((t - .055) / .006, 2));
    const seam = Math.exp(-Math.pow((a - (side > 0 ? 1.0 : 2.1)) / .035, 2));
    return { bump: crease * .085 * sm(.03, .16, t) + n * .02 + seam * .02 - Math.exp(-Math.pow((t - .055) / .006, 2)) * .03, col: grime(mix3(CLOTH, CORD, seam * .8), .62 + crease * .42 - hem * .10 + (h(Math.floor(t * 14) * 7 + Math.floor(a * 3)) - .5) * .05) };
  }), mats.glove, g);
  // a band of worn orange, so that he can tell his own hands from a crewmate's in a photograph
  const band = add(new THREE.CylinderGeometry(.0655, .0635, .016, 44, 1, true), mats.accent, g); band.position.y = .120;

  if(side < 0){
    // cuff checklist: a little book of cards strapped to the left arm
    const book = new THREE.Group(); book.position.set(.004, .165, -.0665); book.rotation.x = -.05; g.add(book);
    add(new THREE.BoxGeometry(.078, .094, .006), mats.dark, book); for(let i = 0; i < 4; i++){ const c = add(new THREE.BoxGeometry(.074, .088, .0012), mats.card, book); c.position.set(0, .001 * i, -.0045 - i * .0016); c.rotation.x = i * .012; }
    const top = add(new THREE.PlaneGeometry(.073, .087), mats.page, book); top.rotation.y = Math.PI; top.rotation.z = Math.PI; top.position.set(0, .003, -.0112); top.rotation.x += .036;
    for(let i = 0; i < 5; i++){ const w = add(new THREE.TorusGeometry(.0045, .0009, 6, 14), mats.metal, book); w.position.set(-.028 + i * .014, .046, -.006); w.rotation.y = Math.PI / 2; }
  } else {
    // the survey instrument, worn on the right arm so that a gloved hand need not grip it
    const box = new THREE.Group(); box.position.set(0, .160, -.0700); g.add(box); g.userData.device = box;
    add(new THREE.BoxGeometry(.074, .108, .018), mats.dark, box); const lip = add(new THREE.BoxGeometry(.068, .102, .004), mats.metal, box); lip.position.z = -.0100;
    const face = add(new THREE.PlaneGeometry(.058, .062), mats.display, box); face.rotation.y = Math.PI; face.rotation.z = Math.PI; face.position.set(0, .013, -.0124);
    for(let i = 0; i < 4; i++){ const b = add(new THREE.CylinderGeometry(.0050, .0056, .005, 14), i === 3 ? mats.red : mats.strap, box); b.rotation.x = Math.PI / 2; b.position.set(-.0225 + i * .015, -.034, -.0140); }
    for(const [x, y] of [[-.031, .047], [.031, .047], [-.031, -.047], [.031, -.047]]){ const b = add(new THREE.CylinderGeometry(.0018, .0018, .002, 6), mats.dark, box); b.rotation.x = Math.PI / 2; b.position.set(x, y, -.0125); }
    for(const y of [-.040, .040]){ const st = add(new THREE.CylinderGeometry(.0715, .0705, .013, 40, 1, true), mats.strap, g); st.position.y = .160 + y; }
  }
  g.userData.hand = hand;
  return g;
}
