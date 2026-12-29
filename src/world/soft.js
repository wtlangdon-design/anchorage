// world/soft.js — the light that is NOT there: how much of the sky each patch of ground has lost to
// what is growing round it. Worked out once, when the world is built, from where every plant
// really stands, and kept as one small picture laid along the trail. The ground and the leaves
// read it in their shaders (floor.js DAPPLE_GLSL), so ferns sit in their own shade instead of on
// top of the ground, and the low leaves of anything are darker and greener than the high ones.
//
// red: the low growth. green: trees and roof. Numbers: config.soft. No random numbers.
let C = null;
export function initSoft(config){ C = config.soft || null; }
export function bakeSoft(THREE, layers, lane, length, uniforms){
  if(!C || !(C.strength > 0)) return null;
  const W = Math.round(length / C.metres), H = Math.round(C.across / C.metres), low = new Float32Array(W * H).fill(1), high = new Float32Array(W * H).fill(1), x0 = -length / 2, lanes = new Float32Array(W); for(let i = 0; i < W; i++) lanes[i] = lane(x0 + (i + .5) * C.metres);
  const blot = (a, x, z, r, k) => { const ci = (x - x0) / C.metres - .5, n = Math.ceil(r / C.metres) + 1, i0 = Math.max(0, Math.floor(ci - n)), i1 = Math.min(W - 1, Math.ceil(ci + n)); for(let i = i0; i <= i1; i++){ const cj = (z - lanes[i]) / C.metres + H / 2 - .5, j0 = Math.max(0, Math.floor(cj - n)), j1 = Math.min(H - 1, Math.ceil(cj + n)); for(let j = j0; j <= j1; j++){ const d = Math.hypot(i - ci, j - cj) * C.metres / r; if(d < 1){ const q = 1 - d * d; a[j * W + i] *= 1 - k * q * q; } } } };
  let n = 0; for(const l of layers){ const p = C.plants[l.name]; if(!p) continue; for(const o of l.items){ if(Math.abs(o.z - lane(o.x)) > C.across / 2 + 4) continue; blot(p[2] ? high : low, o.x, o.z, Math.max(C.metres * 1.2, o.sx * p[0]), p[1]); n++; } }
  const d = new Uint8Array(W * H * 4); for(let i = 0; i < W * H; i++){ d[i * 4] = 255 * (1 - low[i]); d[i * 4 + 1] = 255 * (1 - high[i]); d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
  uniforms.uSoft.value = t; uniforms.uSoftAt.value.set(x0, length, C.across, C.strength); return { W, H, n };
}
