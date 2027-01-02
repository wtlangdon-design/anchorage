// world/creatures.js — the bodies of the two animals, as tools/creatures/make.py left them.
//
// Corners, normals and colours in a plain binary file. The colours are the animal's; the grain of the hide comes from a
// photograph laid on from three sides at once, so there is no seam anywhere. Whoever uses one asks body(name).
let THREE = null, index = null, geos = {}, grain = {};
export const ready = () => !!index;
export async function loadCreatures(three, v = ""){
  THREE = three; try { index = await fetch("assets/creatures/creatures.json?v=63" + v).then(r => { if(!r.ok) throw r.status; return r.json(); });
    await Promise.all(Object.entries(index).map(async ([name, d]) => { const b = await fetch(`assets/creatures/${name}.bin${v}`).then(r => { if(!r.ok) throw r.status; return r.arrayBuffer(); }), g = new THREE.BufferGeometry(); let o = 0; const take = (T, k) => { const a = new T(b, o, k); o += a.byteLength; return a; };
      const p = take(Int16Array, d.n * 3), P = new Float32Array(d.n * 3); for(let i = 0; i < P.length; i++) P[i] = p[i] * d.scale; g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(take(Int8Array, d.n * 3).slice(), 3, true));
      const c = take(Uint8Array, d.n * 3), C = new Float32Array(d.n * 3); for(let i = 0; i < C.length; i++) C[i] = Math.pow(c[i] / 255, 2.2); g.setAttribute("color", new THREE.BufferAttribute(C, 3)); if(d.limbs) g.setAttribute("limb", new THREE.BufferAttribute(take(Uint8Array, d.n * 4).slice(), 4, true));
      o = Math.ceil(o / 4) * 4; g.setIndex(new THREE.BufferAttribute(new Uint32Array(b, o, d.t).slice(), 1)); geos[name] = g; }));
  } catch(e){ index = null; } }
export const body = name => geos[name] || null;
const picture = n => grain[n] || (grain[n] = (() => { const t = new THREE.TextureLoader().load(`assets/textures/${n}_diff.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })());
// hide: a picture laid on from three sides (size: how many to a metre; deep: how much of it shows), and bumped by it.
// move: GLSL that may shift `transformed`
export function hide({ name = "bark", size = 1, deep = .6, bump = .02, shine = 6, move = "", head = "", uniforms = {} } = {}){
  const m = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: shine, specular: 0x14120e });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, uniforms, { grainMap: { value: picture(name) } }); s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 vHere, vWay;\n${head}`).replace("#include <begin_vertex>", `#include <begin_vertex>\nvHere = position; vWay = normal;\n${move}`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nuniform sampler2D grainMap; varying vec3 vHere, vWay; float grainAt(vec3 p){ vec3 w = pow(abs(vWay), vec3(4.0)); w /= w.x + w.y + w.z + 1e-5; p *= ${size.toFixed(3)}; return dot(texture2D(grainMap, p.zy).rgb, vec3(.333)) * w.x + dot(texture2D(grainMap, p.xz).rgb, vec3(.333)) * w.y + dot(texture2D(grainMap, p.xy).rgb, vec3(.333)) * w.z; }`)
      .replace("#include <color_fragment>", `#include <color_fragment>\nfloat grain = grainAt(vHere); diffuseColor.rgb *= mix(1.0, .25 + grain * 2.1, ${deep.toFixed(2)});`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n{ vec3 a = dFdx(-vViewPosition), b = dFdy(-vViewPosition), r1 = cross(b, normal), r2 = cross(normal, a); float det = dot(a, r1); vec3 g = sign(det) * (dFdx(grain) * r1 + dFdy(grain) * r2); normal = normalize(abs(det) * normal - ${bump.toFixed(4)} * g); }`); };
  m.customProgramCacheKey = () => name + size + deep + bump + move.length; return m; }
