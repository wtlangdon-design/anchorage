// world/plants.js — the real plants: photographed leaf by leaf (Poly Haven, CC0), cut down to what a
// phone can draw by tools/plants/make.py, and read back in here before the world is built.
//
// Every kind has two or three individuals, and each of those a close and a far version. jungle.js
// decides where they stand; this file only knows what they look like. If the files do not arrive
// the jungle falls back to the plants that are drawn in code, so nothing here can stop the game.
let index = null, bytes = null, lying = null, lyingBytes = null, THREE = null, pics = {};
export const ready = () => !!index;

// what people left (assets/things, cut by tools/plants/things.py); the two boots are off one picture
const THINGS = ["boot", "lantern", "crate", "toolbox", "radio", "instrument", "thermos", "jug", "notebook", "spade", "camp_stool", "wrench", "bucket"], FACE = { boot_l: "boot", boot_r: "boot" };
const PICTURES = ["fern", "understory", "splitleaf", "sapling", "shrub", "sprout", "stone", "root", "blades", "log", "stool", "frond", "spray", "climber", "litter", "leaf", "cutfern"];
export async function loadPlants(three, config, v){
  const P = config.jungle.scans; if(!P || !P.on || typeof document === "undefined") return false;
  THREE = three;
  const pic = (name, from = "plants") => new Promise((yes, no) => { const i = new Image(); i.onload = () => yes(pics[name] = i); i.onerror = no; i.src = `assets/${from}/${name}.webp${v}`; });
  const theirs = Promise.all([fetch(`assets/things/things.json${v}`).then(r => r.json()), fetch("assets/things/things.bin" + v).then(r => { if(!r.ok) throw new Error(r.status); return r.arrayBuffer(); }), ...THINGS.map(n => pic(n, "things")), ...THINGS.map(n => pic(n + "_nor", "things"))]).then(([j, b]) => { lying = j; lyingBytes = b; }).catch(e => console.warn("the scanned things did not load; making simple ones", e));
  try{
    const bin = fetch("assets/plants/plants.bin" + v).then(r => { if(!r.ok) throw new Error(r.status); return r.arrayBuffer(); });
    const [j, b] = await Promise.all([fetch(`assets/plants/plants.json${v}`).then(r => r.json()), bin, ...PICTURES.map(n => pic(n)), ...(P.relief ? PICTURES.slice(0, 11).map(n => pic(n + "_nor")) : [])]);
    index = j; bytes = b; await theirs; return true;
  }catch(e){ console.warn("the scanned plants did not load; drawing the simple ones", e); index = null; return false; }
}

export function picture(name, solid){
  const t = new THREE.Texture(pics[name]); t.anisotropy = 4;
  if(solid){ t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = name.endsWith("_nor") ? THREE.LinearEncoding : THREE.sRGBEncoding; }
  else t.premultiplyAlpha = true;                    // the leaf shader divides it out again and reads the colour itself
  t.flipY = name === "frond" || name === "spray" || name === "climber" || name === "litter";      // those are laid out like the drawn ones, foot at v = 0
  t.needsUpdate = true; return t;
}

// [{ near, far }] for a layer. `root` is how dark the least-lit corner of the plant is.
const plantBytes = () => bytes;
export function geometries(name, root){
  return index[name].map(rec => { const o = {}; for(const k of ["near", "far"]) o[k] = read(rec[k], root); return o; });
}
function read(r, root, bytes_){
  const bytes = bytes_ || plantBytes();
  const g = new THREE.BufferGeometry(), q = new Uint16Array(bytes, r.p, r.v * 3), n = new Int8Array(bytes, r.n, r.v * 3), c = new Uint8Array(bytes, r.c, r.v), u = new Uint16Array(bytes, r.u, r.v * 2);
  const P = new Float32Array(r.v * 3), N = new Float32Array(r.v * 3), K = new Float32Array(r.v * 3), U = new Float32Array(r.v * 2);
  for(let i = 0; i < r.v; i++){
    for(let k = 0; k < 3; k++){ P[i * 3 + k] = r.lo[k] + q[i * 3 + k] / 65535 * (r.hi[k] - r.lo[k]); N[i * 3 + k] = n[i * 3 + k] / 127; K[i * 3 + k] = root + (1 - root) * c[i] / 255; }
    for(let k = 0; k < 2; k++) U[i * 2 + k] = r.ul[k] + u[i * 2 + k] / 65535 * (r.uh[k] - r.ul[k]);
  }
  g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(N, 3)); g.setAttribute("color", new THREE.BufferAttribute(K, 3)); g.setAttribute("uv", new THREE.BufferAttribute(U, 2));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes, r.i, r.t * 3).slice(), 1)); return g;
}

// One scanned thing on its own, for a camp: a mesh, or null if the files are not there.
const made = {};
export function thing(name, root = .3){
  const mine = lying && lying[name], face = FACE[name] || name; if(!mine && (!index || !index[name])) return null;
  const m = made[name] || (made[name] = { g: mine ? read(lying[name][0].near, root, lyingBytes) : geometries(name, root)[0].near, m: new THREE.MeshPhongMaterial({ vertexColors: true, map: picture(face, true), normalMap: pics[face + "_nor"] ? picture(face + "_nor", true) : null, specular: mine ? 0x100f0d : 0x1c1a16, shininess: mine ? 10 : 16 }) });
  const o = new THREE.Mesh(m.g, m.m); o.castShadow = o.receiveShadow = true; return o;
}
// A photographed leaf as an ordinary cut-out, for things that are not part of the jungle. Null if there is none.
export function cutout(name){ if(!index || !pics[name]) return null; const t = new THREE.Texture(pics[name]); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; t.needsUpdate = true; return t; }
