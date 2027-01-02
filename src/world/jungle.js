import { add as solid } from "./solid.js?v=63";
import * as tex from "./textures.js?v=63";
import * as plants from "./plants.js?v=63";
import * as earth from "./floor.js?v=63";
import { toLane, laneAt, baseAt as footing } from "./floor.js?v=63";

// world/jungle.js — what fills the trail.
//
// The habitable band is 300 km of twilight sweeping west. Water arrives at dawn and
// growth here is explosive and brief: the jungle comes up in the hours after the
// dawn line passes, grows violently for one local day, and burns as the heat
// arrives. The player is walking inside that one day. Ahead of them it is still
// coming up; behind them it is burning.
//
// LAYERS AND CHUNKS. Each kind of plant is one geometry and one material, built once
// and instanced. Each layer is cut into chunks along the trail, and only the chunks
// inside the fog are drawn: the fog closes at about sixty metres and the trail is
// 2.8 km long, so a chunk that is not drawn is a chunk nobody could have seen. That
// is what pays for real leaves instead of flat cards.
//
//   canopy, vine      the roof, and the shade mechanic
//   trunk, crown      what holds it up
//   treefern, broadleaf, shrub   the WALL, from the lane's edge outward
//   fern              knee-high growth spilling onto the lane
//   litter            fallen leaves flat on the ground
//   stone, root       underfoot
// The ground itself, and the water on it, are world/floor.js.
//
// THE LANE. The floor of the trail is up to twenty metres wide; laneAt() is the
// trodden line down it, three or four metres across, and nothing standing is placed
// on it. Plants have no collision, so this narrows what you see and not what you can
// walk on.
//
// THE CANOPY IS THE SHADE. A rock wall cannot shade a corridor whose sun sits at +x
// along it; a roof can. canopyAt() is what terrain.shadeAt folds into its occlusion,
// and climate.js never learns about any of it — it takes occlusion as a parameter
// and always did.
//
// PRNG: every draw comes off the one shared stream in the order buildJungle() runs,
// exactly like every other world module. Do not reorder the layers.

let THREE, scene, rand, heightAt, fbm, config, plan;
let J, LX, LZ;
const layers = [];          // every chunk of every layer: { name, mesh, full, x, tints, dawn }
const PASS = { me: { value: null }, wake: { value: null } };      // where he is, and where he was a moment ago
const shaders = [];         // every compiled foliage shader, so the wind can be driven

export function initJungle(cfg, story, deps){
  THREE = deps.THREE; scene = deps.scene; rand = deps.rand;
  heightAt = deps.heightAt; fbm = deps.fbm; plan = deps.pathPlan;
  config = cfg;
  J = config.jungle; if(THREE.Vector4){ PASS.me.value = new THREE.Vector4(0, 0, -99, 0); PASS.wake.value = new THREE.Vector4(0, 0, 0, 0); }
  LX = config.world.lengthX || config.world.size;
  // The z half-width. This was missing, and the out-of-bounds test below compared a
  // z coordinate against LX — the world's LENGTH, 2800 — so it never fired and the
  // vegetation was scattered past the terrain edge and over the tops of the walls,
  // outside the corridor the player walks in. That is why the trail looked bare.
  LZ = (config.world.widthZ || config.world.size) / 2;
  earth.initFloor(cfg, deps);
}

/* ---------------------------------------------------------------- canopy ---
   How much of the sky is closed over this point, 0..1. The segment's own canopy
   value, punched through by a gap field so a nominally closed stretch still has
   sun coming through in places. Two noise samples, and shadeAt calls it once per
   march step, so it stays cheap. */
export function canopyAt(x, z){
  if(!plan) return 0;
  const p = plan(x);
  // THE TRAIL IS WHERE THE ROOF IS THINNEST, and that is not a detail — it is why
  // the trail is a trail. The herd breaks the growth down along it every ninety days,
  // so the canopy over it is torn and the sun gets in. Step off it, into growth
  // nothing has walked through, and the roof closes over your head. Which means the
  // detours are the SHADED places and the main line is the exposed one: the safe
  // forward progress is the hot progress. offBoost is that gradient.
  const off = Math.abs(z - p.centre) - p.halfWidth - p.fork;
  const deep = off <= 0 ? 0 : off >= J.offFull ? 1 : off / J.offFull;
  let base = p.canopy + J.offBoost * deep;
  if(base <= 0) return 0;
  if(base > 1) base = 1;
  const g = fbm(x * J.gapFrequency, z * J.gapFrequency, J.gapOctaves) * J.gapGain;
  const gap = g > 1 ? 1 : g < -1 ? -1 : g;
  const c = base - J.gapDepth * (gap * 0.5 + 0.5);
  return c < 0 ? 0 : c > 1 ? 1 : c;
}

/* ------------------------------------------------------------- what you hear ---
   Two more pure queries, for the soundfield. They are here rather than in the
   audio module because they are facts about the planet, not about the mix, and
   because growthAt has to agree with ageTint below — if
   the insects are loud where the plants are drawn black, the world is lying. */

// How alive the growth is at this x, 0..1. The burn ageTint paints:
// nothing ahead of growthRise, rising to full at the dawn line, browning after
// growthFull, gone by growthBurn. `behind` is metres BEHIND the dawn line, so it is
// negative ahead of it.
export function growthAt(x, dawnLineX){
  if(!J) return 0;
  const behind = dawnLineX - x;
  const rise = clamp01((behind - J.growthRise) / Math.max(0.001, -J.growthRise));
  const age = clamp01((behind - J.growthFull) / Math.max(1, J.growthBurn - J.growthFull));
  return rise * (1 - age);
}

// How wet the ground is here, 0..1. The SAME test the water layer places ponds by —
// how far this ground dips below the trail's own floor line — so the sound of water
// and the sight of it cannot disagree. Off the trail the bank rises, so it dries out.
export function wetnessAt(x, z){
  if(!J || !plan) return 0;
  const p = plan(x);
  const depth = (p.floor - J.water.pondBelow) - heightAt(x, z);
  return clamp01(depth / J.water.wetDepth);
}

const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;

// Things the player has to be able to see and stand at: never grow over them.
let CLEAR = [];
function collectClear(){
  const c = J.clear, out = [];
  const all = (o, r) => { for(const k in o || {}) if(o[k] && Number.isFinite(o[k].x) && Number.isFinite(o[k].z)) out.push([o[k].x, o[k].z, r]); };
  const D = config.traces && config.traces.drawings; if(D) for(let i = 0; i < D.count; i++) out.push([D.x + i * D.every, plan(D.x + i * D.every).centre + D.off, .7]);
  const B = config.burrow; if(B){ const l = laneAt(B.x, plan(B.x)).z; out.push([B.x, l + B.off, B.bare], [B.x, l + B.off * .5, 2.2]); }
  const DC = config.chair; if(DC){ const l = laneAt(DC.x, plan(DC.x)).z, k = laneAt(DC.now[0], plan(DC.now[0])).z; out.push([DC.x, l + DC.off, 2.6], [DC.x, l + DC.off * .5, 1.9], [DC.now[0] + .4, k + DC.now[1] + .2, 2.1], [DC.puts[0], laneAt(DC.puts[0], plan(DC.puts[0])).z + DC.puts[1], 2.0]); }
  const HO = config.hollow; if(HO){ const l = laneAt(HO.x, plan(HO.x)).z; out.push([HO.x, l + HO.off, HO.bare], [HO.x, l + HO.off * .5, 2.2]); }
  const P = config.pit; if(P){ const l = laneAt(P.x, plan(P.x)).z, k = laneAt(P.tin[0], plan(P.tin[0])).z; out.push([P.x, l + P.off, 2.6], [P.x, l + P.off * .5, 2.0], [P.tin[0], k + P.tin[1], 1.2]); }
  const W2 = config.last; if(W2){ const l = laneAt(W2.x, plan(W2.x)).z; out.push([W2.x, l + W2.off, W2.bare], [W2.x, l + W2.off * .5, 2.2]); }
  const W = config.sleeper; if(W){ const l = laneAt(W.x, plan(W.x)).z; out.push([W.x, l + W.off, W.bare], [W.x, l + W.off * .5, 2.2]); }
  if(config.road) for(const q of config.road.cups) for(const k of [0, .6]) out.push([q.x - k * 2, laneAt(q.x, plan(q.x)).z + q.off * (1 - k * .5), 1.1]);
  const Z = config.traces.places.sheet; if(Z) for(const k of [0, .6, 1.2]) out.push([Z.x + .5 - k * 2, laneAt(Z.x, plan(Z.x)).z + Z.off * (1 - k * .4), 1.2]);
  const A = config.ahead; if(A) for(const n of A.notes) for(const k of [0, .5, 1]) out.push([n.x - k * 2.4 * Math.sign(-n.turn), laneAt(n.x, plan(n.x)).z + n.off * (1 - k * .5), 1.0]);
  const H = config.homeward; if(H){ for(const p of H.suits) for(const t of [0, .5, 1]) out.push([p.x - t * 2, laneAt(p.x, plan(p.x)).z + p.off * (1 - t * .5), 1.25]); out.push([H.ship.x, laneAt(H.ship.x, plan(H.ship.x)).z + H.ship.off, H.ship.clear]); out.push([H.ship.x - 6, laneAt(H.ship.x, plan(H.ship.x)).z + H.ship.off * .6, H.ship.clear * .7]); }
  for(const k in config.discs || {}){ const o = config.discs[k]; if(o && Number.isFinite(o.x)) for(const t of [0, .5, 1]) out.push([o.x - t * .8, laneAt(o.x, plan(o.x)).z + o.off * (1 - t * .4), o.kind ? 1.15 : .8]); }     // and a line of sight to each
  all(config.camps, c.camp); all(config.graves, c.grave); for(const k in config.sites){ const o = config.sites[k]; if(o && Number.isFinite(o.x)) out.push([o.x, o.z, o.clear || c.site]); }
  const M = config.camps_; if(M) for(const k of ["c1", "c2", "c3", "c4"]) for(const [dx, off, r] of M[k].clear) out.push([M[k].x + dx, laneAt(M[k].x + dx, plan(M[k].x + dx)).z + off, r]);
  const Q = config.parting; if(Q){ for(let i = 0; i < Q.roll.count; i++){ const x = Q.roll.x + i * Q.roll.every; out.push([x, plan(x).centre + Q.offset + Q.roll.off, 1.0]); } out.push([Q.book.x, plan(Q.book.x).centre + Q.offset + Q.book.off, 1.1], [Q.case.x, plan(Q.case.x).centre - Q.offset + Q.case.off, 1.6]); }
  const X = config.crossing; if(X) for(const [x, r] of X.clear) out.push([x, laneAt(x, plan(x)).z, r]);
  const Y = config.lamps; if(Y) for(let i = 0; i < Y.count; i++){ const x = Y.x + i * Y.every, o = i % 2 ? Y.off : -Y.off; for(const b of [0, .5, 1]) out.push([x - b * 3, laneAt(x, plan(x)).z + o * (1 - b * .5), .9]); }
  out.push([config.shelter.x, config.shelter.z, c.shelter]);
  out.push([config.player.spawn.x, config.player.spawn.z, c.spawn]);
  return out;
}
// `pad` is how far the plant itself reaches.
function blocked(x, z, p, pad){
  for(const c of CLEAR){ const dx = x - c[0], dz = z - c[1], r = c[2] + pad; if(dx * dx + dz * dz < r * r) return true; }
  const l = laneAt(x, p);
  if(earth.offLane(x, z) < l.half + pad) return true;
  // a grave beside the trail can be seen from it
  for(const k in config.graves){ const g = config.graves[k];
    if(g && Number.isFinite(g.x) && Math.abs(g.z - l.z) < 12 && x > g.x - 7 - pad && x < g.x + 1.5 + pad && (z - l.z) * (z - g.z) < 0) return true; }
  // the walk out to a finding at the head of a pocket
  for(const k in config.sites){ const s = config.sites[k];
    if(s && Number.isFinite(s.x) && Math.abs(x - s.x) < l.half + pad && (z - l.z) * (z - s.z) < 0) return true; }
  return false;
}

/* -------------------------------------------------------------- textures ---
   White leaves on nothing, with their own shading, so the vertex colour decides the
   green. Drawn with the base at the bottom of the canvas: canvas textures are flipped,
   so the bottom of the drawing is v=0, which is where a leaf joins its stem. */

const grey = v => `rgb(${v},${v},${v})`;
// one pointed leaf from (x,y) along angle a
function drawLeaf(ctx, x, y, a, len, wid, v){
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.fillStyle = grey(v); ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * .25, -wid, len * .7, -wid * .8, len, 0);
  ctx.bezierCurveTo(len * .7, wid * .8, len * .25, wid, 0, 0); ctx.fill();
  // half the leaf is turned from the light, and the vein catches it
  ctx.fillStyle = grey(Math.round(v * .78)); ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * .25, wid, len * .7, wid * .8, len, 0); ctx.fill();
  ctx.restore();
}
const STRIP = .07;
const leafTexture = (name, size, draw) => {
  const t = tex.drawTexture(name, tex.sizeFor(name, size), (ctx, s) => {
    // the bottom strip is kept for bark: a tube on a leaf material samples the solid
    // patch there, and a leaf starts just above it (STRIP)
    ctx.save(); ctx.scale(1, 1 - STRIP); draw(ctx, s); ctx.restore();
    ctx.fillStyle = grey(200); ctx.fillRect(0, s * (1 - STRIP * .8), s, s * STRIP);
  }, {});
  if(t){ t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.premultiplyAlpha = true; t.needsUpdate = true; }
  return t;
};

// A fern frond: paired leaflets swept toward the tip, longest a third of the way up.
const frondTexture = () => leafTexture("frond", 256, (ctx, s) => {
  const n = 17;
  for(let i = 0; i < n; i++){
    const t = i / n, y = s * (.97 - t * .9);
    const len = s * .49 * Math.pow(Math.sin(Math.PI * Math.min(1, .2 + t * .82)), .8);
    const wid = s * .030 * (1 - t * .35), v = 205 + (i * 37 % 50);
    drawLeaf(ctx, s / 2, y, -.42 - t * .35, len, wid, v);
    drawLeaf(ctx, s / 2, y, Math.PI + .42 + t * .35, len, wid, v - 18);
  }
  ctx.strokeStyle = grey(170); ctx.lineWidth = s * .018; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(s / 2, s); ctx.lineTo(s / 2, s * .05); ctx.stroke();
});

// A broad leaf: one blade, ribbed, torn at the edge the way wind tears a banana leaf.
const broadTexture = () => leafTexture("broadleaf", 256, (ctx, s) => {
  const m = s / 2;
  ctx.fillStyle = grey(215); ctx.beginPath(); ctx.moveTo(m, s);
  ctx.bezierCurveTo(s * -.08, s * .78, s * .02, s * .3, m, s * .01);
  ctx.bezierCurveTo(s * .98, s * .3, s * 1.08, s * .78, m, s); ctx.fill();
  ctx.globalCompositeOperation = "source-atop";
  for(let i = 0; i < 26; i++){
    const y = s * (1.02 - i * .042);
    ctx.strokeStyle = i % 2 ? grey(178) : grey(240); ctx.lineWidth = s * .011;
    for(const d of [-1, 1]){ ctx.beginPath(); ctx.moveTo(m, y);
      ctx.quadraticCurveTo(m + d * s * .25, y - s * .07, m + d * s * .52, y - s * .2); ctx.stroke(); }
  }
  ctx.fillStyle = "rgba(0,0,0,.16)"; ctx.fillRect(m, 0, m, s);
  ctx.strokeStyle = grey(255); ctx.lineWidth = s * .022;
  ctx.beginPath(); ctx.moveTo(m, s); ctx.lineTo(m, s * .03); ctx.stroke();
  ctx.globalCompositeOperation = "destination-out";
  for(const [d, y, w] of [[-1, .30, .10], [-1, .52, .15], [-1, .70, .08], [1, .24, .09], [1, .44, .13], [1, .63, .16]]){
    ctx.beginPath(); ctx.moveTo(m + d * s * .16, s * (y + .07));
    ctx.lineTo(m + d * s * .55, s * (y - .12)); ctx.lineTo(m + d * s * .55, s * (y - .12 + w)); ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
});

// A spray: a twig with many small leaves. Shrubs, canopy and vines are made of these.
const sprayTexture = () => leafTexture("spray", 256, (ctx, s) => {
  ctx.strokeStyle = grey(120); ctx.lineWidth = s * .012;
  const twig = (x0, y0, a, len, n) => {
    const x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    for(let i = 1; i <= n; i++){
      const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
      const v = 165 + ((i * 53 + Math.round(a * 40)) % 85 + 85) % 85;
      drawLeaf(ctx, x, y, a - .85, s * .17, s * .042, v);
      drawLeaf(ctx, x, y, a + .85, s * .16, s * .042, v - 22);
    }
    drawLeaf(ctx, x1, y1, a, s * .15, s * .04, 235);
  };
  const m = s / 2, up = -Math.PI / 2;
  twig(m, s * .80, up - .95, s * .36, 4); twig(m, s * .80, up + .95, s * .36, 4);
  twig(m, s * .60, up - .75, s * .38, 4); twig(m, s * .60, up + .75, s * .38, 4);
  twig(m, s * .98, up, s * .80, 7);
});

// A heart with slots torn between the ribs, and holes.
const splitTexture = () => leafTexture("splitleaf", 256, (ctx, s) => {
  const m = s / 2; ctx.fillStyle = grey(205); ctx.beginPath(); ctx.moveTo(m, s * .92);
  ctx.bezierCurveTo(s * .30, s * 1.06, s * -.06, s * .86, s * .03, s * .55); ctx.bezierCurveTo(s * .08, s * .28, s * .36, s * .16, m, s * .01);
  ctx.bezierCurveTo(s * .64, s * .16, s * .92, s * .28, s * .97, s * .55); ctx.bezierCurveTo(s * 1.06, s * .86, s * .70, s * 1.06, m, s * .92); ctx.fill();
  ctx.globalCompositeOperation = "source-atop"; ctx.lineCap = "round";
  for(let i = 0; i < 9; i++) for(const d of [-1, 1]){ const y = s * (.90 - i * .092); ctx.strokeStyle = grey(245); ctx.lineWidth = s * .010; ctx.beginPath(); ctx.moveTo(m, y); ctx.quadraticCurveTo(m + d * s * .24, y - s * .05, m + d * s * .5, y - s * .02 - i * s * .012); ctx.stroke();
    ctx.strokeStyle = "rgba(0,0,0,.22)"; ctx.lineWidth = s * .03; ctx.beginPath(); ctx.moveTo(m, y + s * .035); ctx.quadraticCurveTo(m + d * s * .24, y - s * .012, m + d * s * .5, y + s * .02 - i * s * .012); ctx.stroke(); }
  ctx.fillStyle = "rgba(0,0,0,.14)"; ctx.fillRect(m, 0, m, s); ctx.strokeStyle = grey(255); ctx.lineWidth = s * .022; ctx.beginPath(); ctx.moveTo(m, s); ctx.lineTo(m, s * .03); ctx.stroke();
  ctx.globalCompositeOperation = "destination-out";
  for(let i = 0; i < 6; i++) for(const d of [-1, 1]){ const y = s * (.80 - i * .105 + (d > 0 ? .02 : 0)), x0 = m + d * s * (.20 + h(i + d) * .07); ctx.beginPath(); ctx.moveTo(x0, y - s * .012); ctx.quadraticCurveTo(m + d * s * .36, y - s * .05, m + d * s * .60, y - s * .055); ctx.lineTo(m + d * s * .60, y + s * .018); ctx.quadraticCurveTo(m + d * s * .36, y + s * .002, x0, y - s * .012); ctx.fill();
    if(i < 5 && h(i * 3 + d) > .4){ ctx.beginPath(); ctx.ellipse(m + d * s * .11, y - s * .045, s * .026, s * .012, -d * .3, 0, 7); ctx.fill(); } }
  ctx.globalCompositeOperation = "source-over";
});

/* -------------------------------------------------------------- material ---
   Stock Phong, with a few edits: wind, light through the leaf, the broken sunlight, and
   thinning out the leaf right in front of the visor. Every edit is a string replace
   against a named three.js chunk; if one ever fails to match, that effect is lost and the
   plant still draws. (An earlier shader here made every plant invisible for thirteen
   builds because nobody looked. Look at it after you change it.)

   kind: a leaf map for foliage, or { map, normalMap } for bark and stone. */
const scan = f => { const t = new THREE.TextureLoader().load(f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; };
function solidMaterial(name, tint){
  const m = new THREE.MeshPhongMaterial({ vertexColors: true, color: tint, specular: 0x15150f, shininess: 14, side: THREE.DoubleSide });
  if(typeof document !== "undefined" && config.textures.enabled !== false){ m.map = scan(`assets/textures/${name}_diff.jpg`); m.normalMap = scan(`assets/textures/${name}_nor.jpg`); m.normalMap.encoding = THREE.LinearEncoding; }
  return edit(m, 0, false);
}
// A leaf from a photograph: the picture carries the colour, the corners carry only the shade.
function scanned(name, wind, near){
  const S = J.scans, L = S.layers[name], solid = !!L.solid, m = new THREE.MeshPhongMaterial({ vertexColors: true, side: solid ? THREE.FrontSide : THREE.DoubleSide, color: new THREE.Color(L.tint[0], L.tint[1], L.tint[2]), specular: solid ? 0x15150f : Number(S.sheen), shininess: solid ? 14 : S.gloss });
  const pic = shared[name] || (shared[name] = { map: plants.picture(name, solid), nor: S.relief && index8(name) ? plants.picture(name + "_nor", true) : null });
  m.map = pic.map; if(near && pic.nor){ m.normalMap = pic.nor; m.normalScale = new THREE.Vector2(S.relief, S.relief); }
  if(solid) return edit(m, 0, false);
  m.alphaTest = J.alphaTest; m.alphaToCoverage = !!J.smoothEdges; m.extensions = { derivatives: true }; m.userData.photo = true;
  return edit(m, wind, true);
}
const shared = {}, index8 = n => !["frond", "spray", "climber", "litter"].includes(n);
function foliageMaterial(map, wind){
  const m = new THREE.MeshPhongMaterial({ vertexColors: true, side: THREE.DoubleSide, specular: Number(J.sheen), shininess: 26 });
  if(map){ m.map = map; m.alphaTest = J.alphaTest; m.alphaToCoverage = !!J.smoothEdges; m.extensions = { derivatives: true }; }
  return edit(m, wind, !!map);
}
function edit(m, wind, leafy){
  const W = J.wind, g = n => Number(n).toFixed(5);
  m.onBeforeCompile = sh => {
    sh.uniforms.uT = { value: 0 }; sh.uniforms.uLow = { value: m.userData.low === false ? 0 : 1 }; Object.assign(sh.uniforms, earth.lightUniforms());
    // coming back after the fire: nothing, and then up, a little too far, and settled
    sh.vertexShader = "varying vec3 vW; varying float vGrown; uniform vec4 uGrow; uniform float uFire; uniform float uLow; varying float vLost;\n" + earth.DAPPLE_GLSL.replace("uniform float uSway, uCover, uGain, uFire; uniform vec4 uSun, uGrow;", "uniform float uSway, uCover, uGain; uniform vec4 uSun;") + sh.vertexShader.replace("#include <project_vertex>", `
       vGrown = 0.0;
       #ifdef USE_INSTANCING
         if(uGrow.z > 0.0){ vec3 root = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float gd = distance(root.xz, uGrow.xy) + fract(sin(dot(root.xz, vec2(12.9898, 78.233))) * 43758.5453) * 5.0;
           vGrown = root.x > uFire ? 1.0 : 1.0 - smoothstep(uGrow.z - uGrow.w, uGrow.z, gd);
           ${leafy ? "float up = vGrown * (1.0 + .16 * sin(vGrown * 3.1416)); transformed *= vec3(up * up, up, up * up);" : ""} }
       #endif
       #include <project_vertex>
       vLost = 0.0;
       #ifdef USE_INSTANCING
         vW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
         { vec3 rt = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; vec2 lo = lost(vec3(vW.x, 0.0, vW.z)); float up = vW.y - rt.y; vLost = uLow > .5 ? (lo.r * .9 + .22 * step(.001, uSoftAt.w)) * (1.0 - smoothstep(.05, 1.9, up)) + lo.g * .25 : 0.0; }
       #else
         vW = (modelMatrix * vec4(transformed, 1.0)).xyz;
       #endif`);
    if(wind > 0){
      sh.uniforms.uMe = PASS.me; sh.uniforms.uWake = PASS.wake;
      // a gust is a slow swell that travels down the trail, so one side of the view stirs before the other
      sh.vertexShader = "uniform float uT; uniform vec4 uMe; uniform vec4 uWake;\n" + sh.vertexShader.replace("#include <begin_vertex>",
      `#include <begin_vertex>
       #ifdef USE_INSTANCING
         float ph = instanceMatrix[3][0] * 0.31 + instanceMatrix[3][2] * 0.23;
         float swell = sin(instanceMatrix[3][0] * ${g(W.gust.across)} + instanceMatrix[3][2] * ${g(W.gust.across * .6)} + uT * ${g(W.gust.speed)}) * sin(uT * ${g(W.gust.speed * .37)} + 1.3) * .5 + .5;
         float gust = ${g(W.gust.calm)} + ${g(W.gust.strength)} * swell * swell * swell;
         float bend = ${g(wind)} * dot(position, position) * gust;
         transformed.x += sin(uT * ${g(W.speed)} + ph + position.z * 2.0) * bend - bend * (gust - ${g(W.gust.calm)}) * .5;
         transformed.y += sin(uT * ${g(W.speed * 1.7)} + ph * 1.7 + position.x * 3.0) * bend * 0.5;
         transformed.z += cos(uT * ${g(W.speed * .8)} + ph * 1.3) * bend * 0.7;
         transformed += normal * sin(uT * ${g(W.flutter.speed)} + ph * 9.0 + position.x * 23.0 + position.z * 19.0) * ${g(W.flutter.size)} * (gust - ${g(W.gust.calm * .6)}) * length(position);
       #endif`).replace("#include <project_vertex>", `vec4 mvPosition = vec4(transformed, 1.0);
       #ifdef USE_INSTANCING
         mvPosition = instanceMatrix * mvPosition;
         { // whatever hangs over the way is pushed aside by him, and swings back behind him
           float foot = instanceMatrix[3][1], up = clamp((mvPosition.y - foot) * 1.4, 0.0, 1.0); vec2 a = uWake.xy, ab = uMe.xy - a, q = mvPosition.xz; float k = clamp(dot(q - a, ab) / max(dot(ab, ab), .0001), 0.0, 1.0); vec2 off = q - (a + ab * k); float d = length(off), near = 1.0 - smoothstep(0.0, ${g(W.part.reach)}, d);
           near *= up * step(mvPosition.y, uMe.z + 2.4) * mix(uWake.w, uMe.w, k); vec2 way = d > .01 ? off / d : vec2(0.0, 1.0); mvPosition.xz += way * near * ${g(W.part.push)}; mvPosition.y -= near * ${g(W.part.push * .55)}; }
         vec3 moved = (modelMatrix * mvPosition).xyz;
       #endif
       mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`).replace("vW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;", "vW = moved;");
    }
    let fs = "varying vec3 vW; varying float vGrown; varying float vLost;\n" + earth.DAPPLE_GLSL + sh.fragmentShader;
    if(leafy){
      // the map is premultiplied so its edges do not go dark as it shrinks with distance
      fs = fs.replace("#include <map_fragment>",
        `vec4 leaf = texture2D(map, vUv);
         vec3 bare = leaf.rgb / max(leaf.a, 0.02); ${m.userData.photo ? "bare = pow(min(bare, vec3(1.0)), vec3(2.2));" : ""}
         diffuseColor *= vec4(bare, leaf.a);
         #ifdef USE_FOG
           if(fogDepth < ${g(J.nearFade)} && fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) > fogDepth / ${g(J.nearFade)}) discard;
         #endif`);
      // the edge of a leaf is part-covered, not there or not there: the samples share it out
      if(m.alphaToCoverage) fs = fs.replace("#include <alphatest_fragment>", `{ float ae = (diffuseColor.a - ${g(J.alphaTest)}) / max(fwidth(diffuseColor.a), .0001) + .5; if(ae < .06) discard; diffuseColor.a = clamp(ae, 0.0, 1.0); }`);
      // a leaf is lit the same from either face: its normals already lean up toward the sky
      fs = fs.replace("#include <normal_fragment_begin>", "float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 geometryNormal = normal;");
      // the vein and the blade do not shine alike
      fs = fs.replace("#include <specularmap_fragment>", m.userData.photo ? "float specularStrength = smoothstep(.0, .5, leaf.g / max(leaf.a, .02)) * smoothstep(.2, .9, vColor.g);" : "float specularStrength = smoothstep(.35, 1.0, leaf.r / max(leaf.a, .02)) * 1.6;");
    }
    // the burn: a leaf goes brown, then black, then goes; wood blackens and holds a line of ember
    fs = fs.replace("#include <color_fragment>", `#include <color_fragment>
      float ch = charred(vW) * ${leafy ? "(vGrown > .02 ? 0.0 : 1.0)" : "(1.0 - vGrown)"}, sp = speck(vW);
      ${leafy ? "if(sp < (ch - .5) * 2.1) discard; diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(.4)) * vec3(1.5, .95, .45), smoothstep(.0, .3, ch));" : ""}
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012), smoothstep(.25, .6, ch));`)
      .replace("#include <specularmap_fragment>", "#include <specularmap_fragment>\n specularStrength *= 1.0 - smoothstep(.2, .6, ch);")      // charcoal does not shine
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(1.0, .28, .04) * smoothstep(.22, .42, ch) * (1.0 - smoothstep(.55, ${leafy ? ".8" : "1.0"}, ch)) * step(.62, sp) * 1.1 * step(vGrown, .001);`);
    // the same broken light that falls on the ground falls on the leaves; and a leaf
    // between you and the sun is a lamp
    fs = fs.replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
      float dp = dapple(vW); reflectedLight.directDiffuse *= dp; reflectedLight.directSpecular *= dp;
      { float lo = clamp(vLost, 0.0, 1.0); reflectedLight.indirectDiffuse *= (1.0 - lo * .85) * mix(vec3(1.0), vec3(.86, 1.06, .70), lo); reflectedLight.directDiffuse *= 1.0 - lo * .5; reflectedLight.directSpecular *= 1.0 - lo * .8; }
      ${leafy ? `#if NUM_DIR_LIGHTS > 0
        vec3 sunV = directionalLights[0].direction; float through = max(dot(-normal, sunV), 0.0) * .6 + pow(max(dot(-normalize(vViewPosition), sunV), 0.0), 3.0) * .8;
        reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * vec3(${J.throughLeaf.map(g).join(",")}) * through * dp * ${g(J.translucency)};
      #endif` : ""}`);
    sh.fragmentShader = fs;
    shaders.push(sh);
  };
  m.customProgramCacheKey = () => "jungle" + (leafy ? 1 : 0) + "/" + wind + "i" + (m.alphaToCoverage ? 1 : 0) + (m.userData.photo ? "p" : "");
  return m;
}

/* -------------------------------------------------------------- geometry ---
   Built once each and instanced. Everything is made of one thing: a leaf that leaves
   its stem at an angle and bends over under its own weight. The shapes are art, so
   they are written here and not in config; h() is a fixed scatter for arranging the
   leaves of one plant, not a random stream. */

const h = n => { const v = Math.sin(n * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };
const mesh = () => ({ p: [], n: [], c: [], u: [], i: [] });
function finish(o){
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(o.p, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(o.n, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(o.c, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(o.u, 2));
  g.setIndex(o.i); return g;
}
const rgb = v => new THREE.Color(Number(v)).convertSRGBToLinear();

// o: x,y,z root · az heading · pitch angle off the horizon at the root · droop how far
// it bends by the tip · len · wid · segs · fold how far the edges lift · dark 0..1 shade at the root
function leaf(m, base, tip, o){
  const { x = 0, y = 0, z = 0, az, pitch, droop, len, wid, segs = 4, fold = .25, dark = .45, v = 1, sick = 0 } = o;     // sick: how far a leaf has gone brown, tip first
  const ca = Math.cos(az), sa = Math.sin(az), start = m.p.length / 3;
  let r = 0, up = 0;
  for(let k = 0; k <= segs; k++){
    const t = k / segs, a = pitch - droop * t;
    if(k){ const am = pitch - droop * (t - .5 / segs); r += Math.cos(am) * len / segs; up += Math.sin(am) * len / segs; }
    const nr = -Math.sin(a), ny = Math.cos(a);          // out of the leaf's upper face
    const shade = (dark + (1 - dark) * Math.min(1, t * 1.6)) * v;
    for(const e of [-1, 0, 1]){
      const w = e * wid * .5, lift = Math.abs(e) * wid * fold * .5;
      const rr = r + nr * lift, yy = up + ny * lift;
      m.p.push(x + ca * rr - sa * w, y + yy, z + sa * rr + ca * w);
      let nx = ca * nr + sa * e * fold, nyy = ny + .55, nz = sa * nr - ca * e * fold;
      const l = Math.hypot(nx, nyy, nz) || 1; m.n.push(nx / l, nyy / l, nz / l);
      const q = Math.pow(t, .8), d = Math.min(1, sick * (.35 + t * 1.3)), mixed = k => { const c = base[k] + (tip[k] - base[k]) * q; return (c + (DEAD[k] - c) * d) * shade; };
      m.c.push(mixed("r"), mixed("g"), mixed("b"));
      m.u.push((e + 1) / 2, STRIP + .012 + t * (.985 - STRIP));
    }
    if(k) for(const e of [0, 1]){ const b = start + k * 3 + e, d = b - 3; m.i.push(d, d + 1, b, d + 1, b + 1, b); }
  }
}
// A tapered tube through points [x,y,z,r]. On a scanned leaf sheet the bottom strip is a photograph of bark, running lengthways.
let BARKED = false;
function tube(m, col, pts, sides, dark = 1, uv = null){
  const start = m.p.length / 3;
  pts.forEach((q, k) => { for(let s = 0; s <= sides; s++){
    const a = s / sides * Math.PI * 2, rib = 1 + .1 * Math.sin(a * 3 + 1);
    m.p.push(q[0] + Math.cos(a) * q[3] * rib, q[1], q[2] + Math.sin(a) * q[3] * rib);
    m.n.push(Math.cos(a), .15, Math.sin(a));
    const v = (.72 + .28 * h(s % sides + 11) ) * (k === 0 ? dark : 1) * (.85 + .3 * h(k * 7 + s % sides));
    m.c.push(col.r * v, col.g * v, col.b * v); uv ? m.u.push(s / sides * uv[0], q[1] * uv[1]) : BARKED ? m.u.push(.02 + .96 * k / (pts.length - 1), STRIP * (.08 + .6 * Math.abs(2 * s / sides - 1))) : m.u.push(.5, STRIP * .3);
    if(k && s){ const b = start + k * (sides + 1) + s, d = b - sides - 1; m.i.push(d - 1, b - 1, d, d, b - 1, b); }
  } });
}

let DEAD = { r: .085, g: .066, b: .030 };
const ill = i => h(i + 77) < .13 ? .4 + h(i + 78) * .6 : 0;
function fernGeometry(a, b){
  const m = mesh(), n = 9;
  for(let i = 0; i < n; i++) leaf(m, a, b, { az: i * 2.4 + h(i) * .5, pitch: 1.25 - (i / n) * .55, droop: 1.35 + h(i + 20) * .6,
    len: .85 + h(i + 40) * .35, wid: .36, segs: 4, dark: .22, sick: ill(i), v: .6 + h(i + 60) * .6 });
  return finish(m);
}
function treefernGeometry(a, b, bark, dead){
  const m = mesh(), n = 13, top = .62;
  const rings = []; for(let k = 0; k <= 13; k++){ const t = k / 13; rings.push([Math.sin(t * 3.1) * .015, t * top, Math.sin(t * 3.1) * .01, (.048 - t * .016 + (k % 2 ? .0045 : 0)) * (k === 0 ? 1.25 : 1)]); }
  tube(m, bark, rings, 7, .5);
  for(let i = 0; i < n; i++) leaf(m, a, b, { y: top - .01, az: i * 2.4 + h(i) * .4, pitch: 1.15 - (i / n) * .85, droop: 1.15 + h(i + 5) * .5,
    len: .62 + h(i + 9) * .2, wid: .22, segs: 5, dark: .3, sick: i > 8 ? ill(i + 3) : 0, v: .6 + h(i + 3) * .6 });
  // last season's, hanging against the stem
  for(let i = 0; i < 4; i++) leaf(m, dead, dead, { y: top - .03, az: i * 1.7 + .6, pitch: -.35 - h(i + 60) * .4, droop: .9, len: .36 + h(i + 61) * .16, wid: .15, segs: 3, fold: .5, v: .5 + h(i + 62) * .5 });
  return finish(m);
}
function broadleafGeometry(a, b){
  const m = mesh(), n = 9;
  for(let i = 0; i < n; i++){
    const az = i * 2.4 + h(i) * .6, st = .12 + h(i + 8) * .30, r = .05 + h(i + 2) * .05;
    const x = Math.cos(az) * r, z = Math.sin(az) * r;
    tube(m, a, [[0, 0, 0, .012], [x, st, z, .008]], 3, .5);
    leaf(m, a, b, { x, y: st, z, az, pitch: 1.35 - (i / n) * .7, droop: 1.3 + h(i + 30) * .7,
      len: .55 + h(i + 50) * .25, wid: .20 + h(i + 70) * .07, segs: 5, fold: .3, dark: .35, sick: ill(i + 5), v: .55 + h(i + 90) * .65 });
  }
  return finish(m);
}
function shrubGeometry(a, b){
  const m = mesh(), n = 20;
  for(let i = 0; i < n; i++){
    const az = i * 2.4, lv = i / n, r = .22 * (1 - lv * .6) * h(i + 4);
    leaf(m, a, b, { x: Math.cos(az) * r, y: lv * .55, z: Math.sin(az) * r, az: az + h(i) - .5,
      pitch: .35 + lv * .9 + h(i + 6) * .3, droop: .5 + h(i + 7) * .5, len: .46 + h(i + 15) * .16, wid: .42, segs: 2,
      dark: .2 + lv * .4, sick: ill(i + 9) * .8, v: .45 + lv * .5 + h(i + 33) * .3 });
  }
  return finish(m);
}
// The low stuff that fills every gap: a few leafy stems, ankle to knee.
function sproutGeometry(a, b){
  const m = mesh();
  for(let i = 0; i < 7; i++) leaf(m, a, b, { x: (h(i) - .5) * .5, z: (h(i + 9) - .5) * .5, az: i * 2.4 + h(i + 2), pitch: 1.35 - h(i + 4) * .7, droop: .7 + h(i + 5) * .7, len: .7 + h(i + 6) * .45, wid: .62, segs: 2, dark: .22, sick: ill(i + 1), v: .5 + h(i + 7) * .7 });
  return finish(m);
}
// Unit height, foot at the origin, ending where the crown sits.
// `fine` is the one he walks past: ridged, knotted and round, where the far one is a column.
function trunkGeometry(col, moss, fine){
  const m = mesh(), pts = [0, .014, .028, .042, .056, .07, .085].map(t => [0, t, 0, 1.02 + .5 * Math.pow(1 - t / .085, 2)]);
  for(let k = 1; k <= 5; k++){ const t = .085 + k * .183; pts.push([Math.sin(t * 2.6) * .9, t, Math.sin(t * 3.7 + 1) * .5 - .42, 1 - t * .5]); }
  const last = pts[pts.length - 1]; for(const q of pts){ q[0] -= last[0] * q[1]; q[2] -= last[2] * q[1]; }
  let rows = pts;
  if(fine){ rows = []; const ys = []; for(let k = 0; k < 16; k++) ys.push(.085 * Math.pow(k / 16, 1.25)); for(let k = 0; k <= 30; k++) ys.push(.085 + .915 * Math.pow(k / 30, 1.5));
    for(const y of ys){ let i = 0; while(i < pts.length - 2 && pts[i + 1][1] < y) i++; const a = pts[i], b = pts[i + 1], f = Math.min(1, (y - a[1]) / (b[1] - a[1])); rows.push([0, 1, 2, 3].map(n => n === 1 ? y : a[n] + (b[n] - a[n]) * f)); } }
  // it stands on roots, not on its end: five fins that run out into the soil, and moss as far up as the damp goes
  const sides = fine ? 44 : 18; rows.forEach((q, k) => { const low = Math.pow(Math.max(0, 1 - q[1] / .085), 1.7); for(let s = 0; s <= sides; s++){
    const a = s / sides * Math.PI * 2, y = q[1], w = a * 2.5 + .4 + Math.sin(a) * .5, fin = Math.pow(Math.max(0, Math.cos(w)), 2); let rr = q[3] * (1 + .08 * Math.sin(a * 3 + 1)) * (1 - low * .42 + low * fin * .95), dip = 1;
    if(fine){ const r1 = Math.sin(a * 5 + y * 9 + Math.sin(y * 31) * .8), r2 = Math.sin(a * 11 - y * 17 + Math.sin(a * 3) * 1.4), knot = Math.exp(-(Math.pow((y - .13) / .012, 2) + Math.pow((Math.cos(a - 1.1) - 1) * 5, 2))) + Math.exp(-(Math.pow((y - .21) / .01, 2) + Math.pow((Math.cos(a - 3.9) - 1) * 5, 2))); rr *= 1 + r1 * .035 + r2 * .022 + knot * .22; dip = .82 + .12 * r1 + .10 * r2; }
    m.p.push(q[0] + Math.cos(a) * rr, y, q[2] + Math.sin(a) * rr); m.n.push(Math.cos(a), .15 + low * .5, Math.sin(a));
    const spot = fine ? h(Math.floor(k / 3) * 7 + Math.floor(s % sides / 3)) : h(k * 7 + s % sides), v = (fine ? dip * (.86 + .14 * spot) : .5 + .5 * spot) * (.45 + .55 * Math.min(1, y / .06 + fin * .4)), g = clamp01((.30 - y) * 4 * (.35 + (fine ? .5 + .4 * Math.sin(a * 2 + y * 25) : h(s % sides + k * 3 + 40))) ) * .8;
    m.c.push((col.r + (moss.r - col.r) * g) * v, (col.g + (moss.g - col.g) * g) * v, (col.b + (moss.b - col.b) * g) * v); m.u.push(s / sides * 2, y * 6);
    if(k && s){ const b = k * (sides + 1) + s, d = b - sides - 1; m.i.push(d - 1, b - 1, d, d, b - 1, b); } } });
  const g = finish(m); if(fine){      // light it by its real shape, and close the seam
    g.computeVertexNormals(); const n = g.attributes.normal; for(let k = 0; k < rows.length; k++){ const a = k * (sides + 1), b = a + sides, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); } }
  return g;
}
// Big split leaves on long stalks, each hung facing you.
function splitleafGeometry(a, b){
  const m = mesh(), n = 8;
  for(let i = 0; i < n; i++){ const az = i * 2.4 + h(i) * .7, st = .28 + h(i + 8) * .42, r = .12 + h(i + 2) * .22, x = Math.cos(az) * r, z = Math.sin(az) * r;
    tube(m, a, [[0, 0, 0, .014], [x * .6, st * .7, z * .6, .010], [x, st, z, .007]], 4, .4);
    leaf(m, a, b, { x, y: st, z, az, pitch: .35 - h(i + 3) * .5, droop: .9 + h(i + 30) * .5, len: .40 + h(i + 50) * .22, wid: .40 + h(i + 70) * .16, segs: 5, fold: .22, dark: .6, sick: ill(i + 21), v: .5 + h(i + 90) * .7 }); }
  return finish(m);
}
// A young tree, all stem, waiting for a gap.
function saplingGeometry(a, b, bark){
  const m = mesh(), at = t => [Math.sin(t * 2.2) * .07, Math.sin(t * 3.1 + 1) * .05 - .042], pts = []; for(let k = 0; k <= 6; k++){ const t = k / 6, q = at(t); pts.push([q[0], t, q[1], .012 * (1 - t * .7)]); } tube(m, bark, pts, 5, .5);
  for(let i = 0; i < 17; i++){ const t = .34 + i / 17 * .66, q = at(t), l = .22 * (1.25 - t * .6);
    leaf(m, a, b, { x: q[0], y: t, z: q[1], az: i * 2.4 + h(i), pitch: .5 - h(i + 4) * .5, droop: .7 + h(i + 5) * .6, len: l * (.8 + h(i + 6) * .5), wid: l * .75, segs: 3, dark: .5, sick: ill(i + 31), v: .5 + h(i + 7) * .7 }); }
  return finish(m);
}
// Blades. They fill the seam between the mud and everything else.
function grassGeometry(a, b){
  const m = mesh();
  for(let i = 0; i < 16; i++){ const az = i * 2.4, r = h(i) * .16; leaf(m, a, b, { x: Math.cos(az) * r, z: Math.sin(az) * r, az: az + h(i + 1), pitch: 1.5 - h(i + 2) * .5, droop: .7 + h(i + 3) * 1.5, len: .55 + h(i + 4) * .5, wid: .035 + h(i + 5) * .02, segs: 3, fold: .5, dark: .25, sick: h(i + 6) < .3 ? .9 : 0, v: .55 + h(i + 7) * .7 }); }
  return finish(m);
}
// Something that has gone up a trunk because the light is up there. Trunk radius 1 at this scale.
function climberGeometry(a, b, bark){
  const m = mesh();
  for(let s = 0; s < 3; s++){ const pts = [], n = 9; for(let k = 0; k <= n; k++){ const t = k / n, az = s * 2.1 + t * 2.6 + Math.sin(t * 7 + s) * .3; pts.push([Math.cos(az) * 1.04, t * 12, Math.sin(az) * 1.04, .06 * (1 - t * .5)]); } tube(m, bark, pts, 4, .6);
    for(let i = 0; i < 26; i++){ const t = Math.pow(i / 26, 1.15), az = s * 2.1 + t * 2.6 + Math.sin(t * 7 + s) * .3 + (h(i + s * 30) - .5) * .8, l = .75 + h(i + s * 9) * .75;
      leaf(m, a, b, { x: Math.cos(az), y: t * 12 + h(i + 3) * .3, z: Math.sin(az), az: az + (h(i + 5) - .5) * 1.2, pitch: .1 - h(i + 6) * .5, droop: 1.0, len: l, wid: l * .8, segs: 2, dark: .55, sick: ill(i + s * 11), v: .45 + h(i + 7) * .75 }); } }
  return finish(m);
}
// Roots let down from the roof, looking for the ground. From the origin to -1.
function hangingGeometry(col){
  const m = mesh();
  for(let s = 0; s < 5; s++){ const ox = (h(s + 2) - .5) * .22, oz = (h(s + 9) - .5) * .22, len = .55 + h(s + 4) * .45, pts = []; for(let k = 5; k >= 0; k--){ const t = k / 5; pts.push([ox + Math.sin(t * 5 + s) * .018, -t * len, oz + Math.cos(t * 4 + s) * .018, .0055 * (1.1 - t * .8)]); } tube(m, col, pts, 4); }
  return finish(m);
}
// Radius about 1, hung from the top of a trunk.
function crownGeometry(a, b, dead){
  const m = mesh(), n = 15;
  for(let i = 0; i < n; i++) leaf(m, a, b, { az: i * 2.4 + h(i) * .4, pitch: .95 - (i / n) * .95, droop: .9 + h(i + 5) * .6,
    len: .95 + h(i + 9) * .3, wid: .34, segs: 5, dark: .4, v: .7 + h(i + 3) * .4 });
  for(let i = 0; i < 5; i++) leaf(m, dead, dead, { az: i * 1.4 + .3, pitch: -.4 - h(i + 60) * .3, droop: .9, len: .6 + h(i + 61) * .2, wid: .24, segs: 3, fold: .5, v: .5 + h(i + 62) * .5 });
  return finish(m);
}
// A loose raft of sprays: the roof, with sky through it.
function canopyGeometry(a, b){
  const m = mesh(), n = 22;
  for(let i = 0; i < n; i++){
    const az = i * 2.4, r = Math.sqrt(i / n) * .62;
    leaf(m, a, b, { x: Math.cos(az) * r, y: (h(i) - .5) * .34, z: Math.sin(az) * r, az: az + (h(i + 1) - .5) * 1.6,
      pitch: .35 - h(i + 2) * .5, droop: .5 + h(i + 3) * .5, len: .5 + h(i + 4) * .2, wid: .46, segs: 2, dark: .6, v: .6 + h(i + 5) * .5 });
  }
  return finish(m);
}
// Hangs from the origin down to -1.
function vineGeometry(a, b, bark){
  const m = mesh();
  for(let s = 0; s < 3; s++){
    const ox = (h(s) - .5) * .16, oz = (h(s + 9) - .5) * .16, len = .6 + h(s + 4) * .4;
    tube(m, bark, [[ox, 0, oz, .0035], [ox * 1.3, -len * .5, oz * .6, .0028], [ox, -len, oz, .002]].reverse(), 3);
    for(let i = 0; i < 7; i++) leaf(m, a, b, { x: ox, y: -len * (.22 + i * .125), z: oz, az: i * 2.4 + s, pitch: -.2, droop: .9,
      len: .085, wid: .075, segs: 1, dark: .7, v: .7 + h(i + s * 7) * .4 });
  }
  return finish(m);
}
// Fallen leaves, scattered over a metre or so, each lying nearly flat.
function litterGeometry(a, b){
  const m = mesh();
  for(let i = 0; i < 9; i++){ const az = i * 2.4, r = Math.sqrt(i / 9) * .8;
    leaf(m, a, b, { x: Math.cos(az) * r, y: .01 + h(i) * .02, z: Math.sin(az) * r, az: h(i + 3) * 6.28, pitch: .22, droop: .4,
      len: .10 + h(i + 6) * .16, wid: .05 + h(i + 2) * .06, segs: 2, dark: .8, v: .35 + h(i + 5) * .7 }); }
  return finish(m);
}
// A stone: a ball knocked about, mossed on its upper side.
function stoneGeometry(col, moss){
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, c = [];
  for(let i = 0; i < p.count; i++){
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = .78 + .26 * Math.sin(x * 2.3 + 1.1) * Math.sin(y * 2.9 + z * 1.7) + .12 * Math.sin(z * 5.1 + x * 4.3) + .05 * Math.sin(y * 11 + x * 9);
    // a few flat faces, where it split
    const f = Math.min(k, .86 / Math.max(.3, x * .7 + y * .5 + .35), .9 / Math.max(.3, -z * .8 + y * .45 + .3));
    p.setXYZ(i, x * f, y * f, z * f);
    const m = clamp01((y - .25) * 2.2 + Math.sin(x * 7 + z * 5) * .35), v = .7 + .5 * h(i % 97);
    c.push((col.r + (moss.r - col.r) * m) * v, (col.g + (moss.g - col.g) * m) * v, (col.b + (moss.b - col.b) * m) * v);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
// A root breaking the surface: it rises, runs, forks, and goes under again.
function rootGeometry(col){
  const m = mesh(), run = (x0, z0, a, len, w, up) => { const q = []; const n = 9;
    for(let i = 0; i <= n; i++){ const t = i / n, b = Math.sin(t * 5 + a * 3) * .10 * len; q.push([x0 + Math.cos(a) * len * t - Math.sin(a) * b, Math.sin(t * Math.PI) * up * (1 + .5 * Math.sin(t * 9 + a)) - .03, z0 + Math.sin(a) * len * t + Math.cos(a) * b, w * (1 - t * .7)]); }
    rope(m, col, q, 6); return q; };
  const a = run(-1, 0, .1, 2, .055, .075); run(a[3][0], a[3][2], .8, 1.1, .034, .05); run(a[5][0], a[5][2], -.7, .9, .028, .045); run(-.7, .25, -.25, 1.5, .03, .05);
  return finish(m);
}
// Like tube(), for things that lie down: the ring stands across the direction of travel.
function rope(m, col, pts, sides){
  const start = m.p.length / 3;
  pts.forEach((q, k) => { const u = pts[Math.max(0, k - 1)], w = pts[Math.min(pts.length - 1, k + 1)]; let dx = w[0] - u[0], dz = w[2] - u[2]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    for(let s = 0; s <= sides; s++){ const a = s / sides * Math.PI * 2, c = Math.cos(a), y = Math.sin(a), v = .6 + .5 * h(k * 5 + s % sides) + y * .25;
      m.p.push(q[0] - dz * c * q[3], q[1] + y * q[3], q[2] + dx * c * q[3]); m.n.push(-dz * c, y + .2, dx * c); m.c.push(col.r * v, col.g * v, col.b * v); m.u.push(s / sides, k * .4);
      if(k && s){ const b = start + k * (sides + 1) + s, d = b - sides - 1; m.i.push(d - 1, d, b - 1, d, b, b - 1); } } });
}

/* ----------------------------------------------------------------- build ---
   The draw order is the PRNG order. Every layer takes exactly the same number of
   draws per candidate whether or not the candidate is used, so retuning where plants
   may stand never moves what is built after them. */

let PLACED = null;   // counts, for the report and the tests

// What was added after the world was settled is scattered by h(), a fixed function of a number,
// and takes nothing from the shared stream: so nothing that was already standing has moved.
const fixed = n => () => h(n += 1.37);
function place(count, pick, rand_ = rand){
  const out = [];
  const x0 = -LX / 2 + 20, x1 = LX / 2 - 20;
  for(let i = 0; i < count; i++){
    const x = x0 + rand_() * (x1 - x0);
    const r1 = rand_(), r2 = rand_(), r3 = rand_(), r4 = rand_(), r5 = rand_();
    const o = pick(x, plan(x), r1, r2, r3, r4);
    if(o){ o.tint = r5; out.push(o); }
  }
  return out;
}

const HIGH = ["canopy", "crown", "climber", "hanging", "vine", "trunk"];      // rooted in the air, or too tall to sit in anything's shade
function build(name, geo, mat, list, opt = {}){
  // One central bound for every layer. Anything non-finite is dropped too: a NaN in an
  // instance matrix silently kills the whole draw call, not just that instance.
  const limit = LZ;
  list = list.filter(o => o
    && Number.isFinite(o.x) && Number.isFinite(o.y) && Number.isFinite(o.z)
    && Number.isFinite(o.sx) && Number.isFinite(o.sy)
    && Math.abs(o.z) <= limit);
  const size = J.chunkLength, chunks = new Map();
  for(const o of list){ const k = Math.floor(o.x / size); if(!chunks.has(k)) chunks.set(k, []); chunks.get(k).push(o); }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(),
        v = new THREE.Vector3(), sc = new THREE.Vector3();
  mat.userData.low = !HIGH.includes(name); let depth = null;
  if(opt.cast && mat.map) depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: mat.map, alphaTest: J.alphaTest });
  for(const [k, items] of chunks){
    const im = new THREE.InstancedMesh(geo, mat, items.length);
    const tints = opt.plain ? null : new Float32Array(items.length);
    items.forEach((o, i) => {
      e.set(o.tiltX || 0, o.rotY, o.tiltZ || 0, name === "log" || name === "root" || name === "litter" ? "YXZ" : "XYZ"); q.setFromEuler(e);
      v.set(o.x, o.y, o.z); sc.set(o.sx, o.sy, o.sx);
      m.compose(v, q, sc); im.setMatrixAt(i, m);
      if(tints){ tints[i] = o.tint; im.setColorAt(i, WHITE()); }
    });
    im.instanceMatrix.needsUpdate = true;
    im.frustumCulled = false;     // three would test the one plant at the origin, not the chunk
    im.castShadow = !!opt.cast; im.receiveShadow = !opt.plain; if(opt.order) im.renderOrder = opt.order;
    if(depth) im.customDepthMaterial = depth;
    scene.add(im);
    const l = { name, mesh: im, full: items.length, x: (k + .5) * size, items, tints, dawn: null }; layers.push(l);
    if(opt.near){ l.near = opt.near; l.reach = opt.reach; l.still = im.instanceMatrix.array.slice(); }
  }
  return list.length;
}
/* A scanned plant is drawn from two models: the full one for the few within arm's reach and a
   little past it, and a lighter one for the rest. As he walks, plants are handed from one to the
   other: the light one is folded to nothing and the full one stands where it stood. */
const nearSets = [];
let nearX = 1e9, nearZ = 1e9, nearStale = true;
function closeUp(geo, mat, cast){
  const cap = J.scans.nearMax, im = new THREE.InstancedMesh(geo, mat, cap); im.frustumCulled = false; im.receiveShadow = true; im.castShadow = !!cast; im.visible = false;
  im.setColorAt(0, WHITE()); im.count = 0;      // in that order: the colours are sized from the count scene.add(im); const s = { mesh: im, cap, taken: [] }; nearSets.push(s); return s;
}
function handOver(cam){
  const x = cam.position.x, z = cam.position.z, R = J.scans.nearAt, half = J.chunkLength / 2;
  if(!nearStale && Math.hypot(x - nearX, z - nearZ) < J.scans.nearStep) return;
  nearX = x; nearZ = z; nearStale = false;
  for(const s of nearSets){ for(const [l, i] of s.taken){ l.mesh.instanceMatrix.array.set(l.still.subarray(i * 16, i * 16 + 16), i * 16); l.mesh.instanceMatrix.needsUpdate = true; } s.taken.length = 0; s.mesh.count = 0; }
  for(const l of layers){
    if(!l.near || l.gone || Math.abs(l.x - x) > R + half) continue;
    const s = l.near, A = l.still, to = s.mesh.instanceMatrix.array, c = s.mesh.instanceColor.array, from = l.mesh.instanceColor && l.mesh.instanceColor.array;
    for(let i = 0; i < l.mesh.count && s.taken.length < s.cap; i++){
      const dx = A[i * 16 + 12] - x, dz = A[i * 16 + 14] - z, r = R * (l.reach || 1) + l.items[i].sx * .7; if(dx * dx + dz * dz > r * r) continue;
      const n = s.taken.length; to.set(A.subarray(i * 16, i * 16 + 16), n * 16); for(let k = 0; k < 3; k++) c[n * 3 + k] = from ? from[i * 3 + k] : 1;
      l.mesh.instanceMatrix.array.fill(0, i * 16, i * 16 + 12); l.mesh.instanceMatrix.needsUpdate = true; s.taken.push([l, i]);
    }
  }
  for(const s of nearSets){ s.mesh.count = s.taken.length; s.mesh.visible = s.mesh.count > 0; s.mesh.instanceMatrix.needsUpdate = s.mesh.instanceColor.needsUpdate = true; }
}
// Nothing he would have to climb through lies across the trodden line. What did is under the ground.
function offTheTrail(name, list, kinds){
  kinds.forEach((g, v) => { g.computeBoundingBox(); const b = g.boundingBox, half = (b.max.x - b.min.x) / 2, deep = (b.max.z - b.min.z) / 2; list.forEach((o, i) => { if(!o || i % kinds.length !== v || o.y + b.max.y * o.sy - heightAt(o.x, o.z) < config.player.solid.stepOver) return; const long = name === "log" ? half * o.sx : 0, r = (name === "log" ? deep : (half + deep) / 2) * o.sx; for(let k = -1; k <= 1; k += .25) if(toLane(o.x + Math.cos(o.rotY) * long * k, o.z - Math.sin(o.rotY) * long * k, r + 2) < r + config.player.solid.lane){ o.y -= 60; return; } }); });
}
// The scanned kind if it is there, the drawn kind if it is not. Either way it stands in the same places.
// a boulder or a log is in his way as well as in the picture (solid.js)
function solidly(name, list, kinds){
  kinds.forEach((g, v) => { g.computeBoundingBox(); const b = g.boundingBox, w = b.max.x - b.min.x, d = b.max.z - b.min.z, up = b.max.y;
    list.forEach((o, i) => { if(!o || i % kinds.length !== v) return; const high = o.y + up * o.sy - heightAt(o.x, o.z);
      if(name === "stone"){ solid(o.x, o.z, (w + d) / 4 * o.sx * .86, high); return; }
      const half = w / 2 * o.sx, r = d / 2 * o.sx * .8, n = Math.max(1, Math.ceil(half * 2 / Math.max(.3, r))); for(let k = 0; k <= n; k++){ const at = (k / n * 2 - 1) * (half - r); solid(o.x + Math.cos(o.rotY) * at, o.z - Math.sin(o.rotY) * at, r, high); } }); });
}
function grow(name, drawn, wind, list, opt = {}){
  const L = plants.ready() && J.scans.layers[name]; if(!L) return build(name, ...drawn(), list, opt);
  const kinds = plants.geometries(name, L.root); if(name === "stone" || name === "log") offTheTrail(name, list, kinds.map(k => k.far)); if(name === "stone" || name === "log") solidly(name, list.filter(Boolean), kinds.map(k => k.far)); const far = scanned(name, wind, false), near = scanned(name, wind, true); let n = 0;
  kinds.forEach((g, v) => { n += build(name, g.far, far, list.filter((o, i) => i % kinds.length === v), Object.assign({}, opt, { near: closeUp(g.near, near, opt.cast) })); });
  return n;
}
let _white; const WHITE = () => _white || (_white = new THREE.Color(1, 1, 1));

export function buildJungle(){
  const n = {}, tau = Math.PI * 2;
  CLEAR = collectClear();
  const real = plants.ready(), S = J.scans;
  const frond = real || frondTexture(), broad = broadTexture(), spray = real || sprayTexture();
  const bark = rgb(J.trunk.colour), W = J.wind;
  // on a photograph the corners only shade: the colour is already in the picture
  const C3 = a => new THREE.Color(a[0], a[1], a[2]), lo = v => real ? C3(S.base) : rgb(v), hi = v => real ? C3(S.tip) : rgb(v), old = v => real ? C3(S.dead) : rgb(v), wood = v => real ? C3(S.wood) : rgb(v);
  const leafy = (pic, map, wind) => real ? scanned(pic, wind, false) : foliageMaterial(map, wind), DRAWN = DEAD; if(real) DEAD = C3(S.dead); BARKED = real;
  const tilt = (o, a, b, k) => { o.tiltX = (a - .5) * k; o.tiltZ = (b - .5) * k; return o; };

  // 1. the wall. Three kinds of plant, all placed the same way: from the lane's edge
  // outward, crowding toward it, low beside the lane and tall behind.
  const feet = [];         // everything big enough to sit in its own shadow
  const wall = (U, pad, from_) => place(U.count, (x, p, r1, r2, r3, r4) => {
    const side = r1 < .5 ? 1 : -1, l = laneAt(x, p);
    const floor = side > 0 ? p.edgePlus : p.edgeMinus;
    const from = l.z + side * (l.half + U.bandInner);
    // in a pocket the floor runs a hundred metres out; there the wall lines the pocket's head too
    const pocket = Math.abs(floor - p.centre) > p.halfWidth + 6;
    const span = pocket && r4 < .6 ? Math.abs(floor - from) + U.bandOuter : U.bandOuter;
    const out = Math.pow(r2, U.crowd) * span, z = from + side * out;
    const s = (U.minHeight + r3 * U.heightRange) * (U.nearScale + (1 - U.nearScale) * Math.min(1, out / U.fullAt));
    if(Math.abs(z) > LZ || blocked(x, z, p, s * pad)) return null;
    // a clearing is thinner than a tunnel
    if(out < U.fullAt * 2 && ((r3 * 7.13 + r1 * 3.7) % 1) > U.open + (1 - U.open) * p.canopy) return null;
    return tilt({ x, z, y: footing(x, z) - .06, rotY: r4 * tau, sx: s * (.9 + r2 * .25), sy: s }, r2 * 7 % 1, r4 * 5 % 1, .22);
  }, from_);
  const stand = (list, k) => { for(const o of list) if(o) feet.push([o.x, o.z, o.sx * k]); return list; };
  { const U = J.treefern;
    n.treefern = build("treefern", treefernGeometry(lo(U.colour), hi(U.tipColour), wood(U.stem), old(J.deadFrond)), leafy("frond", frond, W.tall), stand(wall(U, .3), .34)); }
  { const U = J.understory;
    n.understory = grow("understory", () => [broadleafGeometry(rgb(U.colour), rgb(U.tipColour)), foliageMaterial(broad, W.tall)], W.tall, stand(wall(U, .3), .42)); }
  { const U = J.shrub;
    n.shrub = grow("shrub", () => [shrubGeometry(rgb(U.colour), rgb(U.tipColour)), foliageMaterial(spray, W.tall)], W.tall, wall(U, .35)); }

  // 2. trees: a trunk and the crown it carries, from one placement
  let trees = [];
  {
    const T = J.trunk, C = J.crown;
    const list = place(T.count, (x, p, r1, r2, r3, r4) => {
      const side = r1 < .5 ? 1 : -1, l = laneAt(x, p);
      const z = l.z + side * (l.half + T.inner + r2 * r2 * T.spread);
      if(Math.abs(z) > LZ || blocked(x, z, p, T.inner)) return null;
      return tilt({ x, z, y: footing(x, z) - .5, rotY: r4 * tau, sx: T.minRadius + r3 * r3 * T.radiusRange,
                    sy: T.minHeight + r3 * T.heightRange }, r2 * 9 % 1, r4 * 3 % 1, T.lean);
    });
    stand(list, 5.5); trees = list;
    const kinds = real ? ["bark", "mossbark"] : ["bark"], tint = real ? [0xffffff, S.mossbark] : [0xffffff]; n.trunk = 0;
    kinds.forEach((kind, v) => { const mat = solidMaterial(kind, Number(tint[v])); n.trunk += build("trunk", trunkGeometry(bark, rgb(J.trunk.moss)), mat, list.filter((o, i) => i % 3 === 0 === !v || kinds.length < 2), Object.assign({ cast: true }, real ? { near: closeUp(trunkGeometry(bark, rgb(J.trunk.moss), true), mat, true), reach: S.trunkReach } : {})); });
    const up = new THREE.Vector3(), eu = new THREE.Euler();
    n.crown = build("crown", crownGeometry(lo(C.colour), hi(C.tipColour), old(J.deadFrond)), leafy("frond", frond, W.high), list.map(o => {
      up.set(0, o.sy, 0).applyEuler(eu.set(o.tiltX, o.rotY, o.tiltZ));
      const s = C.minRadius + o.tint * C.radiusRange;
      return { x: o.x + up.x, y: o.y + up.y - .1, z: o.z + up.z, rotY: o.rotY * 3, sx: s, sy: s, tint: o.tint };
    }), { cast: true });
  }

  // 3. the roof. Its density follows the segment's own canopy value, so a clearing is a
  // clearing: this is the layer the shade term is a model of. Vines hang out of it.
  {
    const C = J.canopy, V = J.vine;
    const over = (p, r) => p.centre + (r * 2 - 1) * (p.halfWidth + C.spread * .5);
    n.canopy = build("canopy", canopyGeometry(lo(C.colour), hi(C.tipColour)), leafy("spray", spray, W.high),
      place(C.count, (x, p, r1, r2, r3, r4) => {
        if(r1 > p.canopy) return null;
        const z = over(p, r2), s = C.minRadius + r4 * C.radiusRange;
        return tilt({ x, z, y: heightAt(x, z) + C.minHeight + r3 * C.heightRange, rotY: r4 * tau, sx: s, sy: s }, r1 * 5 % 1, r3 * 7 % 1, .5);
      }), { cast: true });
    n.vine = build("vine", vineGeometry(lo(V.colour), hi(V.tipColour), wood(J.treefern.stem)), leafy("spray", spray, W.hang),
      place(V.count, (x, p, r1, r2, r3, r4) => {
        if(r1 > p.canopy) return null;
        const z = over(p, r2), top = C.minHeight + r4 * C.heightRange * .5, l = laneAt(x, p);
        // over the lane they stop above head height; off it they come down to the ferns
        const low = Math.abs(z - l.z) < l.half + 1 ? V.clearance : V.lowest;
        const s = Math.min(top - low, V.minLength + r3 * V.lengthRange);
        return s <= 0 ? null : { x, z, y: heightAt(x, z) + top, rotY: r4 * tau * 3, sx: s, sy: s };
      }));
  }

  // 4. ferns, thickest where the lane's edge is
  {
    const F = J.fern;
    n.fern = grow("fern", () => [fernGeometry(rgb(F.colour), rgb(F.tipColour)), foliageMaterial(frond, W.low)], W.low,
      place(F.count, (x, p, r1, r2, r3, r4) => {
        const side = r1 < .5 ? 1 : -1, l = laneAt(x, p);
        const floor = Math.abs((side > 0 ? p.edgePlus : p.edgeMinus) - l.z);
        // some of them climb the banks, or a bend in the trail faces you with bare earth
        const wide = r4 < F.scatter;
        const out = l.half + (wide ? r2 * Math.max(floor, F.bank) : r2 * r2 * F.reach), z = l.z + side * out;
        const s = (wide ? F.bankScale : 1) * (F.minScale + r3 * F.scaleRange) * Math.min(1, .55 + (out - l.half) * .3);
        if(Math.abs(z) > LZ || blocked(x, z, p, s * .3)) return null;
        return tilt({ x, z, y: footing(x, z) + Math.max(0, earth.detailAt(x, z).y) * .7 - .04, rotY: r4 * tau * 5, sx: s, sy: s * (.85 + r1 * .4) }, r2 * 9 % 1, r3 * 5 % 1, .3);
      }));
  }

  {
    const F = J.sprout;
    n.sprout = grow("sprout", () => [sproutGeometry(rgb(F.colour), rgb(F.tipColour)), foliageMaterial(spray, W.low)], W.low,
      place(F.count, (x, p, r1, r2, r3, r4) => {
        const side = r1 < .5 ? 1 : -1, l = laneAt(x, p), out = l.half + Math.pow(r2, 1.6) * F.reach, z = l.z + side * out;
        const s = (F.minScale + r3 * F.scaleRange) * Math.min(1, .45 + (out - l.half) * .35);
        if(Math.abs(z) > LZ || blocked(x, z, p, s * .2)) return null;
        return tilt({ x, z, y: footing(x, z) + Math.max(0, earth.detailAt(x, z).y) - .03, rotY: r4 * tau, sx: s, sy: s * (.8 + r1 * .5) }, r2 * 9 % 1, r3 * 5 % 1, .3);
      }));
  }

  // something long and flat lies along the ground it is on: its slope one way and the other, or null where the ground is too steep or bends away from under it
  const rest = (x, z, a, len, wide, bend) => { const c = Math.cos(a), s = Math.sin(a), at = (u, v) => footing(x + c * u + s * v, z - s * u + c * v), y0 = at(-len, 0), y1 = at(len, 0), y2 = at(0, -wide), y3 = at(0, wide), y = at(0, 0), tz = Math.atan2(y1 - y0, len * 2), tx = -Math.atan2(y3 - y2, wide * 2);
    for(const u of [-1, -.5, .5, 1]) if(Math.abs(at(len * u, 0) - y - Math.tan(tz) * len * u) > bend) return null; return Math.max(Math.abs(tz), Math.abs(tx)) > .75 ? null : { tiltZ: tz, tiltX: tx }; };

  // 5. litter, flat on the trail, lane included: it is what tells you where to walk
  {
    const L = J.litter;
    n.litter = build("litter", litterGeometry(rgb(L.colour), rgb(L.tipColour)), leafy("litter", broad, 0),
      place(L.count, (x, p, r1, r2, r3) => {
        const z = laneAt(x, p).z + (r1 * 2 - 1) * L.reach; if(earth.detailAt(x, z).wet > .8) return null;      // it has sunk
        const s = L.minScale + r2 * L.scaleRange;
        const on = rest(x, z, r3 * tau, .6 * s, .6 * s, .10); return on && Object.assign(on, { x, z, y: footing(x, z) + Math.max(0, earth.detailAt(x, z).y) + .012, rotY: r3 * tau, sx: s, sy: s });
      }));
  }

  // 6. stones, half sunk, and roots across the lane. Neither burns.
  {
    const K = J.stone, R = J.root, onGround = (x, z) => footing(x, z) + Math.max(0, earth.detailAt(x, z).y);
    n.stone = grow("stone", () => [stoneGeometry(rgb(K.colour), rgb(K.moss)), solidMaterial("rock", 0xffffff)], 0,
      place(K.count, (x, p, r1, r2, r3, r4) => {
        const l = laneAt(x, p), z = l.z + (r1 * 2 - 1) * K.reach, s = K.minScale + Math.pow(r2, 5) * K.scaleRange;
        // the big ones are off to the side, where nobody has to step over them
        if(s > .22 && blocked(x, z, p, s)) return null;
        return tilt({ x, z, y: onGround(x, z) - s * .22, rotY: r3 * tau, sx: s, sy: s * (.6 + r4 * .5) }, r2 * 9 % 1, r4 * 7 % 1, .7);
      }), { cast: true });
    n.root = grow("root", () => [rootGeometry(bark), solidMaterial("bark", 0xffffff)], 0,
      place(R.count, (x, p, r1, r2, r3, r4) => {
        const l = laneAt(x, p), z = l.z + (r1 * 2 - 1) * R.reach, s = R.minScale + r2 * R.scaleRange;
        if(earth.detailAt(x, z).wet > .97) return null;
        const on = rest(x, z, r3 * tau, s, .4 * s, .07 * s); return on && Object.assign(on, { x, z, y: onGround(x, z) - .035 * s, rotY: r3 * tau, sx: s, sy: s * (.7 + r4 * .6) });
      }));
  }
  // 7. what came later. None of this draws from the shared stream.
  {
    const split = splitTexture(), P = J.splitleaf, Y = J.sapling, Q = J.blades, K = J.climber, H = J.hanging, C = J.canopy, stem = rgb(J.treefern.stem);
    n.splitleaf = grow("splitleaf", () => [splitleafGeometry(rgb(P.colour), rgb(P.tipColour)), foliageMaterial(split, W.tall)], W.tall, stand(wall(P, .4, fixed(1e3)), .4));
    n.sapling = grow("sapling", () => [saplingGeometry(rgb(Y.colour), rgb(Y.tipColour), stem), foliageMaterial(broad, W.tall)], W.tall, wall(Y, .24, fixed(2e4)));
    const dry = DEAD; DEAD = DRAWN; BARKED = false;      // the grass is still a drawn plant, with the drawn plants' brown
    n.blades = grow("blades", () => [grassGeometry(rgb(Q.colour), rgb(Q.tipColour)), foliageMaterial(broad, W.low)], W.low, place(Q.count, (x, p, r1, r2, r3, r4) => {
      const side = r1 < .5 ? 1 : -1, l = laneAt(x, p), out = l.half - .25 + Math.pow(r2, 1.8) * Q.reach, z = l.z + side * out, s = Q.minScale + r3 * Q.scaleRange;
      if(Math.abs(z) > LZ || blocked(x, z, p, -.25)) return null;
      return tilt({ x, z, y: footing(x, z) + Math.max(0, earth.detailAt(x, z).y) - .03, rotY: r4 * tau, sx: s, sy: s * (.7 + r1 * .7) }, r2 * 9 % 1, r3 * 5 % 1, .3); }, fixed(5e4)));
    DEAD = dry; BARKED = real;
    // what fell, some other night, and was too wet to burn all the way
    if(real){ const F = J.log; n.log = grow("log", null, 0, place(F.count, (x, p, r1, r2, r3, r4) => {
      const side = r1 < .5 ? 1 : -1, l = laneAt(x, p), s = F.minScale + r3 * F.scaleRange, a = r4 * tau, half = 2 * s, z = l.z + side * (l.half + F.inner + half * Math.abs(Math.sin(a)) + r2 * F.reach);
      for(const k of [-1, -.5, 0, .5, 1]){ const ex = x + Math.cos(a) * half * k, ez = z - Math.sin(a) * half * k; if(Math.abs(ez) > LZ || blocked(ex, ez, plan(ex), .7 * s)) return null; }
      const at = k => footing(x + Math.cos(a) * half * k, z - Math.sin(a) * half * k), y0 = at(-.8), y1 = at(.8); if(Math.abs(at(0) - (y0 + y1) / 2) > .35 * s || Math.abs(y1 - y0) > 1.6 * s) return null;
      return { x, z, y: (y0 + y1) / 2 + .24 * s, rotY: a, tiltZ: Math.atan2(y1 - y0, half * 1.6), sx: s, sy: s }; }, fixed(13e4)), { cast: true }); }
    n.climber = build("climber", climberGeometry(lo(K.colour), hi(K.tipColour), wood(J.treefern.stem)), leafy("climber", split, 0), trees.filter((o, i) => o.sx > K.thickest && h(i + 500) < K.share).map((o, i) => ({ x: o.x, y: o.y + .35, z: o.z, rotY: o.rotY + i, tiltX: o.tiltX, tiltZ: o.tiltZ, sx: o.sx * 1.12, sy: o.sx * (.8 + h(i + 9) * .9), tint: o.tint })));
    n.hanging = build("hanging", hangingGeometry(rgb(H.colour)), foliageMaterial(null, W.hang), place(H.count, (x, p, r1, r2, r3, r4) => {
      if(r1 > p.canopy) return null;
      const z = p.centre + (r2 * 2 - 1) * (p.halfWidth + C.spread * .5), top = C.minHeight + r4 * C.heightRange * .5, l = laneAt(x, p), low = Math.abs(z - l.z) < l.half + 1 ? J.vine.clearance : .1, s = Math.min(top - low, H.minLength + r3 * H.lengthRange);
      return s <= 0 ? null : { x, z, y: heightAt(x, z) + top, rotY: r4 * tau * 3, sx: 1.6 + s * .25, sy: s }; }, fixed(9e4)));
    // dead leaves gather against whatever is standing, and under it no light gets in
    const near = feet.filter(f => earth.offLane(f[0], f[1]) < J.contact.reach), lie = (x, z, up) => { const e = .35; return { x, z, y: footing(x, z) + Math.max(0, earth.detailAt(x, z).y) + up, tiltZ: Math.atan2(footing(x + e, z) - footing(x - e, z), e * 2), tiltX: -Math.atan2(footing(x, z + e) - footing(x, z - e), e * 2) }; };
    n.drift = build("drift", litterGeometry(rgb(J.litter.colour), rgb(J.litter.tipColour)), leafy("litter", broad, 0), near.filter((f, i) => h(i + 3) < J.contact.drift).map((f, i) => { const a = h(i + 1) * tau, s = .7 + h(i + 2) * .8; return Object.assign(lie(f[0] + Math.cos(a) * f[2] * .35, f[1] + Math.sin(a) * f[2] * .35, .02), { rotY: 0, sx: s, sy: s, tint: h(i + 4) }); }));
    if(typeof document !== "undefined"){
      const q = new THREE.PlaneGeometry(2, 2); q.rotateX(-Math.PI / 2);
      const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(6,8,4,1)"); r.addColorStop(.4, "rgba(6,8,4,.62)"); r.addColorStop(1, "rgba(6,8,4,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
      n.contact = build("contact", q, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: J.contact.dark, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12 }), near.map(f => { const s = Math.min(1.7, Math.max(.5, f[2])); return Object.assign(lie(f[0], f[1], .03), { rotY: 0, sx: s, sy: 1 }); }), { plain: true, order: 1 });
    }
  }
  DEAD = DRAWN; BARKED = false;
  if(real){ const F = J.falling, m = mesh(); leaf(m, rgb(F.colour), rgb(F.tipColour), { x: -.5, az: 0, pitch: .5, droop: 1.1, len: 1.05, wid: .62, segs: 4, fold: .35, dark: .8 });
    falling = new THREE.InstancedMesh(finish(m), scanned("litter", 0, false), F.count); falling.frustumCulled = false; for(let i = 0; i < F.count; i++){ const v = .7 + h(i + 61) * .7; falling.setColorAt(i, new THREE.Color(v * (1 + h(i + 62) * .5), v, v * .8)); } scene.add(falling); }
  earth.buildFloor();
  PLACED = n;
}

/* ------------------------------------------------------------ the one day ---
   The burn is per-plant colour. Leaves are green in the geometry, so the tint is the
   ratio that turns a mid-green into the brown or the char, faded in by age. Only the
   chunks being drawn are repainted, and only when the dawn line has moved enough to
   show. */
let BROWN = null, BURN = null;
const tintC = { r: 0, g: 0, b: 0 };
function ageTint(l, dawnLineX){
  if(!BROWN){
    const mid = rgb(J.fern.colour).lerp(rgb(J.fern.tipColour), .5), over = v => { const c = rgb(v); return [c.r / mid.r, c.g / mid.g, c.b / mid.b]; };
    BROWN = over(J.brownColour); BURN = over(J.burnColour);
  }
  if(l.name === "stone" && l.dawn !== null){ l.dawn = dawnLineX; return; }
  const col = l.mesh.instanceColor, spread = J.instanceTint;
  l.items.forEach((o, i) => {
    // plants do not all turn on the same metre
    const age = clamp01((dawnLineX - o.x - J.growthFull + (o.tint - .5) * J.burnScatter) / Math.max(1, J.growthBurn - J.growthFull));
    const a = clamp01(age * 2), b = clamp01(age * 2 - 1), bark = l.name === "trunk" || l.name === "litter" || l.name === "root" || l.name === "log" || l.name === "drift" || l.name === "hanging";
    const t = 1 - spread * .5 + o.tint * spread, w = (o.tint * 7.31 % 1 - .5) * spread;
    // no two alike: most are dark and a little blue, some are new and pale, a few are on their way out
    const u = bark || l.name === "stone" ? .5 : o.tint * 53.17 % 1, H = u < .045 && l.name !== "canopy" && l.name !== "crown" && l.name !== "climber" ? J.health.dying : u < .15 && l.name !== "canopy" ? J.health.yellow : u < .34 ? J.health.fresh : u > .62 ? J.health.deep : null;
    const mix = k => { if(l.name === "stone") return 1; const brown = bark ? 1 : 1 + (BROWN[k] - 1) * a; return brown + ((bark ? .35 : BURN[k]) - brown) * b; };
    tintC.r = mix(0) * t * (1 + w); tintC.g = mix(1) * t; tintC.b = mix(2) * t * (1 - w * .6);
    if(H){ tintC.r *= H[0]; tintC.g *= H[1]; tintC.b *= H[2]; }
    col.setXYZ(i, tintC.r, tintC.g, tintC.b);
  });
  col.needsUpdate = true; l.dawn = dawnLineX;
}

// Called once a frame, after the camera has moved. dawnLineX is where the dawn line is
// NOW and is mission time; animT is the wall clock and only drives the wind. The camera
// decides which chunks are drawn: near enough to beat the fog, and in front of it.
let frustum = null, pv = null, box = null;
let falling = null, wakeT = 0; const fm = {};
// One leaf lets go, rocks down and is lost in the litter; another, somewhere else.
function letFall(t, cam, alive){
  const F = J.falling, x = cam.position.x, z = cam.position.z; falling.visible = alive; if(!alive) return;
  if(!fm.m){ fm.m = new THREE.Matrix4(); fm.q = new THREE.Quaternion(); fm.e = new THREE.Euler(); fm.v = new THREE.Vector3(); fm.s = new THREE.Vector3(); }
  for(let i = 0; i < F.count; i++){ const life = F.top / F.speed * (.8 + h(i + 5) * .6), u = t / life + h(i + 9), n = Math.floor(u), f = u - n, k = i * 7.3 + n * 3.1, cell = F.radius * 2, wrap = (v, c) => c + ((v - c) % cell + cell * 1.5) % cell - cell / 2;
    const bx = wrap(h(k) * cell, x), bz = wrap(h(k + 1) * cell, z), sway = Math.sin(t * 1.7 + i * 2), y = footing(bx, bz) + F.top * (1 - f);
    fm.v.set(bx + sway * .35, y, bz + Math.cos(t * 1.3 + i) * .3); fm.e.set(sway * .8, t * .9 * (h(i) - .5) * 4 + i, Math.cos(t * 1.7 + i * 2) * .9); fm.q.setFromEuler(fm.e); fm.s.setScalar(F.size * (.6 + h(i + 3) * .8) * Math.min(1, (1 - f) * 12) * (F.indoors.some(q => Math.hypot(bx - q[0], bz - q[1]) < q[2]) ? 0 : 1)); falling.setMatrixAt(i, fm.m.compose(fm.v, fm.q, fm.s)); }
  falling.instanceMatrix.needsUpdate = true;
}
// He is a body moving through leaves. (x, z, height of his boots); the wake is where he was a moment ago.
export function brush(x, z, y, real){
  const me = PASS.me.value, w = PASS.wake.value; if(!me) return; if(Math.hypot(x - me.x, z - me.y) > 4 || !me.w) w.set(x, z, 0, 0);
  me.set(x, z, y, 1); const k = 1 - Math.exp(-real / J.wind.part.back); w.x += (x - w.x) * k; w.y += (z - w.y) * k; w.w = .35;
}
export function setGrowth(dawnLineX, animT, cam){
  if(falling && cam) letFall(animT || 0, cam, growthAt(cam.position.x, dawnLineX) > .35 && !layers.some(l => l.gone));
  for(const s of shaders) s.uniforms.uT.value = animT || 0;
  if(cam && !frustum){ frustum = new THREE.Frustum(); pv = new THREE.Matrix4(); box = new THREE.Box3(); }
  if(cam){ cam.updateMatrixWorld(); pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); frustum.setFromProjectionMatrix(pv); }
  const half = J.chunkLength / 2, see = J.viewRange + half;
  for(const l of layers){
    let on = !cam || Math.abs(l.x - cam.position.x) < see;
    // something that casts a shadow still has to cast it from behind you
    if(on && cam && !l.mesh.castShadow){
      box.min.set(l.x - half - 4, cam.position.y - 40, -LZ); box.max.set(l.x + half + 4, cam.position.y + 40, LZ);
      on = frustum.intersectsBox(box);
    }
    if(l.gone) on = false;
    l.mesh.visible = on;
    if(on && l.tints && (l.dawn === null || Math.abs(dawnLineX - l.dawn) > J.burnStep)){ ageTint(l, dawnLineX); if(l.near) nearStale = true; }
  }
  if(cam && nearSets.length) handOver(cam);
}

// Burnt off: what is not there throws no shadow. While it is coming back its shadow waits for it.
export function ashen(gone, back){ for(const l of layers){ if(l.cast === undefined) l.cast = l.mesh.castShadow; if(l.name === "trunk" || l.name === "stone") continue; l.gone = gone; nearStale = true; l.mesh.castShadow = back ? l.cast : false; } }
// every plant that was placed, for the light to be worked out from (world/soft.js)
export const placed = () => layers;
// The small stuff a puddle need not mirror: it doubles the cost and nobody can see it.
export function smallLayers(){
  return layers.filter(l => l.mesh.visible && !l.mesh.castShadow && l.name !== "treefern" && l.name !== "vine" && l.name !== "splitleaf" && l.name !== "sapling" && l.name !== "climber").map(l => l.mesh).concat(nearSets.filter(s => s.mesh.visible).map(s => s.mesh));
}

// Render-only, as with the grass: every plant was generated and still shades, we
// simply stop drawing some of them. The roof and the trees thin less, because a gap
// overhead shows and a missing fern does not.
export function applyDowngrade(mult){
  // A missing multiplier used to become NaN, and an instance count of NaN draws
  // NOTHING. That blanked the whole jungle on phones. Absent means "no reduction".
  const _m = Number.isFinite(mult) ? Math.max(0, Math.min(1, mult)) : 1;
  for(const l of layers){
    const k = l.name === "trunk" || l.name === "crown" || l.name === "canopy" ? Math.sqrt(_m) : _m;
    l.mesh.count = Math.max(1, Math.floor(l.full * k));
  }
  nearStale = true;
}

export function stats(){
  const by = {};
  for(const l of layers) (by[l.name] = by[l.name] || { name: l.name, count: 0, uuid: l.mesh.uuid }).count += l.full;
  return { layers: Object.values(by), placed: PLACED };
}
