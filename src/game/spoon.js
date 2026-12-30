// game/spoon.js — an elbow for somebody sitting at the table, and a spoon in that hand.
//
// The bodies are single pieces. Here the glove and its ring are hung from a point at the elbow, and the
// cloth between is cut loose and bent along with them. set(l): 0 is the spoon on the plate, 1 is the bowl of
// it touching the glass of the helmet; where that is, is worked out from the helmet as it really is.
// Everything is in the figure's own measurements, in metres. Numbers: config.supper.spoon.
const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export function elbow(g, THREE, C){
  const V = (x, y, z) => new THREE.Vector3(x, y, z), E = V(...C.elbow), pivot = new THREE.Group(), glove = []; pivot.position.copy(E); let cloth = null;
  g.traverse(o => { if(!o.isMesh || o.parent !== g) return; const k = g.kinds.get(o.material), p = o.geometry.attributes.position; if(k === "cloth" && (!cloth || p.count > cloth.geometry.attributes.position.count)) cloth = o; o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; if((k === "glove" || k === "metal") && b.min.x > .10 && b.min.z > .27) glove.push(o); });
  if(!cloth || glove.length < 2) return null;
  // the hand and its ring, stiff
  const H = V(0, 0, 0); let big = null; for(const o of glove){ if(!big || o.geometry.attributes.position.count > big.geometry.attributes.position.count) big = o; g.remove(o); o.position.sub(E); pivot.add(o); } big.geometry.boundingBox.getCenter(H); g.add(pivot);
  // the sleeve: how much each point of it goes with the hand
  const A = cloth.geometry, P = A.attributes.position, N = A.attributes.normal, w = new Float32Array(P.count), [dy, dz] = C.along;
  for(let i = 0; i < P.count; i++){ const x = P.getX(i), y = P.getY(i) - E.y, z = P.getZ(i) - E.z; if(x < (z > .10 ? .12 : .185) || y < -.12) continue; w[i] = sm(-.02, .13, y * dy + z * dz) * (1 - sm(.075, .125, y * dz - z * dy)); }
  const idx = A.index.array, keep = [], cut = [], map = new Map(), from = []; for(let i = 0; i < idx.length; i += 3){ const t = [idx[i], idx[i + 1], idx[i + 2]]; if(!t.some(q => w[q] > 0)){ keep.push(...t); continue; } for(const q of t){ if(!map.has(q)){ map.set(q, from.length); from.push(q); } cut.push(map.get(q)); } }
  const S = new THREE.BufferGeometry(), n = from.length; for(const name of Object.keys(A.attributes)){ const a = A.attributes[name], b = new Float32Array(n * a.itemSize); from.forEach((q, i) => { for(let k = 0; k < a.itemSize; k++) b[i * a.itemSize + k] = a.array[q * a.itemSize + k]; }); S.setAttribute(name, new THREE.BufferAttribute(b, a.itemSize)); } S.setIndex(cut); A.setIndex(keep);
  const sleeve = new THREE.Mesh(S, cloth.material); sleeve.castShadow = sleeve.receiveShadow = true; sleeve.frustumCulled = false; g.add(sleeve); const p0 = S.attributes.position.array.slice(), n0 = S.attributes.normal.array.slice(), BINS = 24, bin = from.map(q => Math.round(w[q] * BINS));
  // where the glass is when she bows her head to it, and how far the arm has to come up for the spoon to reach
  const bow = new THREE.Euler(g.rest.x + C.bow, g.rest.y, g.rest.z), hq = new THREE.Quaternion().setFromEuler(bow), glass = []; g.head.traverse(o => { if(!o.isMesh || g.kinds.get(o.material) !== "visor") return; const a = o.geometry.attributes.position; for(let i = 0; i < a.count; i += 2) glass.push(V(a.getX(i), a.getY(i), a.getZ(i)).add(o.position).applyQuaternion(hq).add(g.head.position)); });
  const lo = Math.min(...glass.map(v => v.y)), hi = Math.max(...glass.map(v => v.y)), front = Math.max(...glass.map(v => v.z)), mouth = glass.filter(v => Math.abs(v.x - g.head.position.x - .01) < C.mouth[2] && v.y < lo + (hi - lo) * C.mouth[1] && v.y > lo + (hi - lo) * C.mouth[0] && v.z > front - .10);
  const turn = (up, inward) => new THREE.Quaternion().setFromEuler(new THREE.Euler(-up, -inward, 0, "YXZ")), arm = H.clone().sub(E); let best = null;
  for(let up = .75; up < 1.6; up += .04) for(let inward = .05; inward < .75; inward += .05){ const q = turn(up, inward), at = arm.clone().applyQuaternion(q).add(E); for(const v of mouth){ const d = v.distanceTo(at), c = Math.abs(d - C.length) * 8 + Math.abs(up - 1.15) * .2 + Math.abs(inward - .35) * .2 + Math.max(0, .06 - (at.z - v.z)) * 3; if(!best || c < best.c) best = { c, q, v, at, d }; } }
  // the spoon, held at its end: pointing down at the plate, and pointing at the glass
  const spoon = new THREE.Group(), metal = new THREE.MeshStandardMaterial({ color: 0x9a9c9c, roughness: .34, metalness: .85 }), bowl = new THREE.Mesh(new THREE.SphereGeometry(.022, 18, 12), metal), stem = new THREE.Mesh(new THREE.BoxGeometry(.008, .0035, C.length - .02), metal); bowl.scale.set(.86, .26, 1.35); bowl.position.z = C.length - .029; stem.position.z = (C.length - .02) / 2 - .035; spoon.add(bowl, stem); spoon.traverse(o => { o.castShadow = true; }); spoon.position.copy(arm); pivot.add(spoon);
  const aim = d => new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d.normalize()), rest = aim(V(...C.plate).sub(H)), raised = best ? aim(best.v.clone().sub(best.at).applyQuaternion(best.q.clone().invert())) : rest, top = best ? best.q : turn(1, .3), I = new THREE.Quaternion(), qs = Array.from({ length: BINS + 1 }, () => new THREE.Quaternion()), v = V(0, 0, 0); let last = -1;
  return { miss: best ? best.d - C.length : 9, bow, tip: () => bowl.getWorldPosition(V(0, 0, 0)),
    set(l, swing = 0){ const key = l + swing * .37; if(Math.abs(key - last) < 1e-4) return; last = key; pivot.quaternion.copy(I).slerp(top, l); if(swing) pivot.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), swing)); spoon.quaternion.copy(rest).slerp(raised, sm(.05, .85, l));
      for(let b = 0; b <= BINS; b++) qs[b].copy(I).slerp(pivot.quaternion, b / BINS); const a = S.attributes.position, m = S.attributes.normal;
      for(let i = 0; i < n; i++){ const q = qs[bin[i]]; if(!bin[i]) continue; v.set(p0[i * 3] - E.x, p0[i * 3 + 1] - E.y, p0[i * 3 + 2] - E.z).applyQuaternion(q); a.setXYZ(i, v.x + E.x, v.y + E.y, v.z + E.z); v.set(n0[i * 3], n0[i * 3 + 1], n0[i * 3 + 2]).applyQuaternion(q); m.setXYZ(i, v.x, v.y, v.z); } a.needsUpdate = m.needsUpdate = true; } };
}
