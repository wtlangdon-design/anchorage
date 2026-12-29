// world/plants.js — the real plants: photographed leaf by leaf (Poly Haven, CC0), cut down to what a
// phone can draw by tools/plants/make.py, and read back in here before the world is built.
//
// Every kind has two or three individuals, and each of those a close and a far version. jungle.js
// decides where they stand; this file only knows what they look like. If the files do not arrive
// the jungle falls back to the plants that are drawn in code, so nothing here can stop the game.
let index = null, bytes = null, THREE = null, pics = {};
export const ready = () => !!index;

const PICTURES = ["fern", "understory", "splitleaf", "sapling", "shrub", "sprout", "stone", "root", "frond", "spray", "climber", "litter"];
export async function loadPlants(three, config, v){
  const P = config.jungle.scans; if(!P || !P.on || typeof document === "undefined") return false;
  THREE = three;
  const pic = name => new Promise((yes, no) => { const i = new Image(); i.onload = () => yes(pics[name] = i); i.onerror = no; i.src = `assets/plants/${name}.webp${v}`; });
  try{
    const bin = fetch("assets/plants/plants.bin" + v).then(r => { if(!r.ok) throw new Error(r.status); return r.arrayBuffer(); });
    const [j, b] = await Promise.all([fetch("assets/plants/plants.json?v=39" + v).then(r => r.json()), bin, ...PICTURES.map(pic), ...(P.relief ? PICTURES.slice(0, 8).map(n => pic(n + "_nor")) : [])]);
    index = j; bytes = b; return true;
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
export function geometries(name, root){
  return index[name].map(rec => { const o = {}; for(const k of ["near", "far"]) o[k] = read(rec[k], root); return o; });
}
function read(r, root){
  const g = new THREE.BufferGeometry(), q = new Uint16Array(bytes, r.p, r.v * 3), n = new Int8Array(bytes, r.n, r.v * 3), c = new Uint8Array(bytes, r.c, r.v), u = new Uint16Array(bytes, r.u, r.v * 2);
  const P = new Float32Array(r.v * 3), N = new Float32Array(r.v * 3), K = new Float32Array(r.v * 3), U = new Float32Array(r.v * 2);
  for(let i = 0; i < r.v; i++){
    for(let k = 0; k < 3; k++){ P[i * 3 + k] = r.lo[k] + q[i * 3 + k] / 65535 * (r.hi[k] - r.lo[k]); N[i * 3 + k] = n[i * 3 + k] / 127; K[i * 3 + k] = root + (1 - root) * c[i] / 255; }
    for(let k = 0; k < 2; k++) U[i * 2 + k] = r.ul[k] + u[i * 2 + k] / 65535 * (r.uh[k] - r.ul[k]);
  }
  g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(N, 3)); g.setAttribute("color", new THREE.BufferAttribute(K, 3)); g.setAttribute("uv", new THREE.BufferAttribute(U, 2));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes, r.i, r.t * 3).slice(), 1)); return g;
}
