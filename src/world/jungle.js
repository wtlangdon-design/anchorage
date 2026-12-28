import * as tex from "./textures.js?v=27";
import * as earth from "./floor.js?v=27";
import { laneAt, baseAt as footing } from "./floor.js?v=27";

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
const shaders = [];         // every compiled foliage shader, so the wind can be driven

export function initJungle(cfg, story, deps){
  THREE = deps.THREE; scene = deps.scene; rand = deps.rand;
  heightAt = deps.heightAt; fbm = deps.fbm; plan = deps.pathPlan;
  config = cfg;
  J = config.jungle;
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
  for(const k in config.discs || {}){ const o = config.discs[k]; if(o && Number.isFinite(o.x)) for(const t of [0, .5, 1]) out.push([o.x - t * .8, laneAt(o.x, plan(o.x)).z + o.off * (1 - t * .4), o.kind ? 1.15 : .8]); }     // and a line of sight to each
  all(config.camps, c.camp); all(config.graves, c.grave); all(config.sites, c.site);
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
function foliageMaterial(map, wind){
  const m = new THREE.MeshPhongMaterial({ vertexColors: true, side: THREE.DoubleSide, specular: Number(J.sheen), shininess: 26 });
  if(map){ m.map = map; m.alphaTest = J.alphaTest; }
  return edit(m, wind, !!map);
}
function edit(m, wind, leafy){
  const W = J.wind, g = n => Number(n).toFixed(5);
  m.onBeforeCompile = sh => {
    sh.uniforms.uT = { value: 0 }; Object.assign(sh.uniforms, earth.lightUniforms());
    sh.vertexShader = "varying vec3 vW;\n" + sh.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
       #ifdef USE_INSTANCING
         vW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
       #else
         vW = (modelMatrix * vec4(transformed, 1.0)).xyz;
       #endif`);
    if(wind > 0) sh.vertexShader = "uniform float uT;\n" + sh.vertexShader.replace("#include <begin_vertex>",
      `#include <begin_vertex>
       #ifdef USE_INSTANCING
         float ph = instanceMatrix[3][0] * 0.31 + instanceMatrix[3][2] * 0.23;
         float bend = ${g(wind)} * dot(position, position);
         transformed.x += sin(uT * ${g(W.speed)} + ph + position.z * 2.0) * bend;
         transformed.y += sin(uT * ${g(W.speed * 1.7)} + ph * 1.7 + position.x * 3.0) * bend * 0.5;
         transformed.z += cos(uT * ${g(W.speed * .8)} + ph * 1.3) * bend * 0.7;
       #endif`);
    let fs = "varying vec3 vW;\n" + earth.DAPPLE_GLSL + sh.fragmentShader;
    if(leafy){
      // the map is premultiplied so its edges do not go dark as it shrinks with distance
      fs = fs.replace("#include <map_fragment>",
        `vec4 leaf = texture2D(map, vUv);
         diffuseColor *= vec4(leaf.rgb / max(leaf.a, 0.02), leaf.a);
         #ifdef USE_FOG
           if(fogDepth < ${g(J.nearFade)} && fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) > fogDepth / ${g(J.nearFade)}) discard;
         #endif`);
      // a leaf is lit the same from either face: its normals already lean up toward the sky
      fs = fs.replace("#include <normal_fragment_begin>", "float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 geometryNormal = normal;");
      // the vein and the blade do not shine alike
      fs = fs.replace("#include <specularmap_fragment>", "float specularStrength = smoothstep(.35, 1.0, leaf.r / max(leaf.a, .02)) * 1.6;");
    }
    // the same broken light that falls on the ground falls on the leaves; and a leaf
    // between you and the sun is a lamp
    fs = fs.replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
      float dp = dapple(vW); reflectedLight.directDiffuse *= dp; reflectedLight.directSpecular *= dp;
      ${leafy ? `#if NUM_DIR_LIGHTS > 0
        vec3 sunV = directionalLights[0].direction; float through = max(dot(-normal, sunV), 0.0) * .6 + pow(max(dot(-normalize(vViewPosition), sunV), 0.0), 3.0) * .8;
        reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * vec3(1.15, 1.1, .55) * through * dp * ${g(J.translucency)};
      #endif` : ""}`);
    sh.fragmentShader = fs;
    shaders.push(sh);
  };
  m.customProgramCacheKey = () => "jungle" + (leafy ? 1 : 0) + "/" + wind;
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
  const { x = 0, y = 0, z = 0, az, pitch, droop, len, wid, segs = 4, fold = .25, dark = .45, v = 1 } = o;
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
      const q = Math.pow(t, .8);
      m.c.push((base.r + (tip.r - base.r) * q) * shade, (base.g + (tip.g - base.g) * q) * shade, (base.b + (tip.b - base.b) * q) * shade);
      m.u.push((e + 1) / 2, STRIP + .012 + t * (.985 - STRIP));
    }
    if(k) for(const e of [0, 1]){ const b = start + k * 3 + e, d = b - 3; m.i.push(d, d + 1, b, d + 1, b + 1, b); }
  }
}
// A tapered tube through points [x,y,z,r].
function tube(m, col, pts, sides, dark = 1, uv = null){
  const start = m.p.length / 3;
  pts.forEach((q, k) => { for(let s = 0; s <= sides; s++){
    const a = s / sides * Math.PI * 2, rib = 1 + .1 * Math.sin(a * 3 + 1);
    m.p.push(q[0] + Math.cos(a) * q[3] * rib, q[1], q[2] + Math.sin(a) * q[3] * rib);
    m.n.push(Math.cos(a), .15, Math.sin(a));
    const v = (.72 + .28 * h(s % sides + 11) ) * (k === 0 ? dark : 1) * (.85 + .3 * h(k * 7 + s % sides));
    m.c.push(col.r * v, col.g * v, col.b * v); uv ? m.u.push(s / sides * uv[0], q[1] * uv[1]) : m.u.push(.5, STRIP * .3);
    if(k && s){ const b = start + k * (sides + 1) + s, d = b - sides - 1; m.i.push(d - 1, b - 1, d, d, b - 1, b); }
  } });
}

function fernGeometry(a, b){
  const m = mesh(), n = 9;
  for(let i = 0; i < n; i++) leaf(m, a, b, { az: i * 2.4 + h(i) * .5, pitch: 1.25 - (i / n) * .55, droop: 1.35 + h(i + 20) * .6,
    len: .85 + h(i + 40) * .35, wid: .36, segs: 4, v: .8 + h(i + 60) * .35 });
  return finish(m);
}
function treefernGeometry(a, b, bark, dead){
  const m = mesh(), n = 13, top = .62;
  const rings = []; for(let k = 0; k <= 13; k++){ const t = k / 13; rings.push([Math.sin(t * 3.1) * .015, t * top, Math.sin(t * 3.1) * .01, (.048 - t * .016 + (k % 2 ? .0045 : 0)) * (k === 0 ? 1.25 : 1)]); }
  tube(m, bark, rings, 7, .5);
  for(let i = 0; i < n; i++) leaf(m, a, b, { y: top - .01, az: i * 2.4 + h(i) * .4, pitch: 1.15 - (i / n) * .85, droop: 1.15 + h(i + 5) * .5,
    len: .62 + h(i + 9) * .2, wid: .22, segs: 5, v: .8 + h(i + 3) * .35 });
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
      len: .55 + h(i + 50) * .25, wid: .20 + h(i + 70) * .07, segs: 5, fold: .3, dark: .55, v: .75 + h(i + 90) * .4 });
  }
  return finish(m);
}
function shrubGeometry(a, b){
  const m = mesh(), n = 20;
  for(let i = 0; i < n; i++){
    const az = i * 2.4, lv = i / n, r = .22 * (1 - lv * .6) * h(i + 4);
    leaf(m, a, b, { x: Math.cos(az) * r, y: lv * .55, z: Math.sin(az) * r, az: az + h(i) - .5,
      pitch: .35 + lv * .9 + h(i + 6) * .3, droop: .5 + h(i + 7) * .5, len: .46 + h(i + 15) * .16, wid: .42, segs: 2,
      dark: .35 + lv * .4, v: .65 + lv * .4 + h(i + 33) * .15 });
  }
  return finish(m);
}
// The low stuff that fills every gap: a few leafy stems, ankle to knee.
function sproutGeometry(a, b){
  const m = mesh();
  for(let i = 0; i < 7; i++) leaf(m, a, b, { x: (h(i) - .5) * .5, z: (h(i + 9) - .5) * .5, az: i * 2.4 + h(i + 2), pitch: 1.35 - h(i + 4) * .7, droop: .7 + h(i + 5) * .7, len: .7 + h(i + 6) * .45, wid: .62, segs: 2, dark: .5, v: .7 + h(i + 7) * .5 });
  return finish(m);
}
// Unit height, foot at the origin, ending where the crown sits.
function trunkGeometry(col){
  const m = mesh(), pts = [[0, 0, 0, 1.9], [0, .02, 0, 1.35], [0, .07, 0, 1.02]];
  for(let k = 1; k <= 5; k++){ const t = .07 + k * .186; pts.push([Math.sin(t * 2.6) * .9, t, Math.sin(t * 3.7 + 1) * .5 - .42, 1 - t * .5]); }
  const last = pts[pts.length - 1]; for(const q of pts){ q[0] -= last[0] * q[1]; q[2] -= last[2] * q[1]; }
  tube(m, col, pts, 12, .55, [2, 5]);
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

function place(count, pick){
  const out = [];
  const x0 = -LX / 2 + 20, x1 = LX / 2 - 20;
  for(let i = 0; i < count; i++){
    const x = x0 + rand() * (x1 - x0);
    const r1 = rand(), r2 = rand(), r3 = rand(), r4 = rand(), r5 = rand();
    const o = pick(x, plan(x), r1, r2, r3, r4);
    if(o){ o.tint = r5; out.push(o); }
  }
  return out;
}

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
  let depth = null;
  if(opt.cast && mat.map) depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: mat.map, alphaTest: J.alphaTest });
  for(const [k, items] of chunks){
    const im = new THREE.InstancedMesh(geo, mat, items.length);
    const tints = opt.plain ? null : new Float32Array(items.length);
    items.forEach((o, i) => {
      e.set(o.tiltX || 0, o.rotY, o.tiltZ || 0); q.setFromEuler(e);
      v.set(o.x, o.y, o.z); sc.set(o.sx, o.sy, o.sx);
      m.compose(v, q, sc); im.setMatrixAt(i, m);
      if(tints){ tints[i] = o.tint; im.setColorAt(i, WHITE()); }
    });
    im.instanceMatrix.needsUpdate = true;
    im.frustumCulled = false;     // three would test the one plant at the origin, not the chunk
    im.castShadow = !!opt.cast; im.receiveShadow = true;
    if(depth) im.customDepthMaterial = depth;
    scene.add(im);
    layers.push({ name, mesh: im, full: items.length, x: (k + .5) * size, items, tints, dawn: null });
  }
  return list.length;
}
let _white; const WHITE = () => _white || (_white = new THREE.Color(1, 1, 1));

export function buildJungle(){
  const n = {}, tau = Math.PI * 2;
  CLEAR = collectClear();
  const frond = frondTexture(), broad = broadTexture(), spray = sprayTexture();
  const bark = rgb(J.trunk.colour), W = J.wind;
  const tilt = (o, a, b, k) => { o.tiltX = (a - .5) * k; o.tiltZ = (b - .5) * k; return o; };

  // 1. the wall. Three kinds of plant, all placed the same way: from the lane's edge
  // outward, crowding toward it, low beside the lane and tall behind.
  const wall = (U, pad) => place(U.count, (x, p, r1, r2, r3, r4) => {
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
  });
  { const U = J.treefern;
    n.treefern = build("treefern", treefernGeometry(rgb(U.colour), rgb(U.tipColour), rgb(U.stem), rgb(J.deadFrond)), foliageMaterial(frond, W.tall), wall(U, .3)); }
  { const U = J.understory;
    n.understory = build("understory", broadleafGeometry(rgb(U.colour), rgb(U.tipColour)), foliageMaterial(broad, W.tall), wall(U, .3)); }
  { const U = J.shrub;
    n.shrub = build("shrub", shrubGeometry(rgb(U.colour), rgb(U.tipColour)), foliageMaterial(spray, W.tall), wall(U, .35)); }

  // 2. trees: a trunk and the crown it carries, from one placement
  {
    const T = J.trunk, C = J.crown;
    const list = place(T.count, (x, p, r1, r2, r3, r4) => {
      const side = r1 < .5 ? 1 : -1, l = laneAt(x, p);
      const z = l.z + side * (l.half + T.inner + r2 * r2 * T.spread);
      if(Math.abs(z) > LZ || blocked(x, z, p, T.inner)) return null;
      return tilt({ x, z, y: footing(x, z) - .5, rotY: r4 * tau, sx: T.minRadius + r3 * r3 * T.radiusRange,
                    sy: T.minHeight + r3 * T.heightRange }, r2 * 9 % 1, r4 * 3 % 1, T.lean);
    });
    n.trunk = build("trunk", trunkGeometry(bark), solidMaterial("bark", 0xffffff), list, { cast: true });
    const up = new THREE.Vector3(), eu = new THREE.Euler();
    n.crown = build("crown", crownGeometry(rgb(C.colour), rgb(C.tipColour), rgb(J.deadFrond)), foliageMaterial(frond, W.high), list.map(o => {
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
    n.canopy = build("canopy", canopyGeometry(rgb(C.colour), rgb(C.tipColour)), foliageMaterial(spray, W.high),
      place(C.count, (x, p, r1, r2, r3, r4) => {
        if(r1 > p.canopy) return null;
        const z = over(p, r2), s = C.minRadius + r4 * C.radiusRange;
        return tilt({ x, z, y: heightAt(x, z) + C.minHeight + r3 * C.heightRange, rotY: r4 * tau, sx: s, sy: s }, r1 * 5 % 1, r3 * 7 % 1, .5);
      }), { cast: true });
    n.vine = build("vine", vineGeometry(rgb(V.colour), rgb(V.tipColour), rgb(J.treefern.stem)), foliageMaterial(spray, W.hang),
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
    n.fern = build("fern", fernGeometry(rgb(F.colour), rgb(F.tipColour)), foliageMaterial(frond, W.low),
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
    n.sprout = build("sprout", sproutGeometry(rgb(F.colour), rgb(F.tipColour)), foliageMaterial(spray, W.low),
      place(F.count, (x, p, r1, r2, r3, r4) => {
        const side = r1 < .5 ? 1 : -1, l = laneAt(x, p), out = l.half + Math.pow(r2, 1.6) * F.reach, z = l.z + side * out;
        const s = (F.minScale + r3 * F.scaleRange) * Math.min(1, .45 + (out - l.half) * .35);
        if(Math.abs(z) > LZ || blocked(x, z, p, s * .2)) return null;
        return tilt({ x, z, y: footing(x, z) + Math.max(0, earth.detailAt(x, z).y) - .03, rotY: r4 * tau, sx: s, sy: s * (.8 + r1 * .5) }, r2 * 9 % 1, r3 * 5 % 1, .3);
      }));
  }

  // 5. litter, flat on the trail, lane included: it is what tells you where to walk
  {
    const L = J.litter;
    n.litter = build("litter", litterGeometry(rgb(L.colour), rgb(L.tipColour)), foliageMaterial(broad, 0),
      place(L.count, (x, p, r1, r2, r3) => {
        const z = laneAt(x, p).z + (r1 * 2 - 1) * L.reach; if(earth.detailAt(x, z).wet > .8) return null;      // it has sunk
        const s = L.minScale + r2 * L.scaleRange;
        return { x, z, y: footing(x, z) + Math.max(0, earth.detailAt(x, z).y) + .012, rotY: r3 * tau, sx: s, sy: s };
      }));
  }

  // 6. stones, half sunk, and roots across the lane. Neither burns.
  {
    const K = J.stone, R = J.root, onGround = (x, z) => footing(x, z) + Math.max(0, earth.detailAt(x, z).y);
    n.stone = build("stone", stoneGeometry(rgb(K.colour), rgb(K.moss)), solidMaterial("rock", 0xffffff),
      place(K.count, (x, p, r1, r2, r3, r4) => {
        const l = laneAt(x, p), z = l.z + (r1 * 2 - 1) * K.reach, s = K.minScale + Math.pow(r2, 5) * K.scaleRange;
        // the big ones are off to the side, where nobody has to step over them
        if(s > .22 && blocked(x, z, p, s)) return null;
        return tilt({ x, z, y: onGround(x, z) - s * .22, rotY: r3 * tau, sx: s, sy: s * (.6 + r4 * .5) }, r2 * 9 % 1, r4 * 7 % 1, .7);
      }), { cast: true });
    n.root = build("root", rootGeometry(bark), solidMaterial("bark", 0xffffff),
      place(R.count, (x, p, r1, r2, r3, r4) => {
        const l = laneAt(x, p), z = l.z + (r1 * 2 - 1) * R.reach, s = R.minScale + r2 * R.scaleRange;
        if(earth.detailAt(x, z).wet > .97) return null;
        return { x, z, y: onGround(x, z) - .035 * s, rotY: r3 * tau, sx: s, sy: s * (.7 + r4 * .6) };
      }));
  }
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
    const a = clamp01(age * 2), b = clamp01(age * 2 - 1), bark = l.name === "trunk" || l.name === "litter" || l.name === "root";
    const t = 1 - spread * .5 + o.tint * spread, w = (o.tint * 7.31 % 1 - .5) * spread;
    const mix = k => { if(l.name === "stone") return 1; const brown = bark ? 1 : 1 + (BROWN[k] - 1) * a; return brown + ((bark ? .35 : BURN[k]) - brown) * b; };
    tintC.r = mix(0) * t * (1 + w); tintC.g = mix(1) * t; tintC.b = mix(2) * t * (1 - w * .6);
    col.setXYZ(i, tintC.r, tintC.g, tintC.b);
  });
  col.needsUpdate = true; l.dawn = dawnLineX;
}

// Called once a frame, after the camera has moved. dawnLineX is where the dawn line is
// NOW and is mission time; animT is the wall clock and only drives the wind. The camera
// decides which chunks are drawn: near enough to beat the fog, and in front of it.
let frustum = null, pv = null, box = null;
export function setGrowth(dawnLineX, animT, cam){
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
    l.mesh.visible = on;
    if(on && l.tints && (l.dawn === null || Math.abs(dawnLineX - l.dawn) > J.burnStep)) ageTint(l, dawnLineX);
  }
}

// The small stuff a puddle need not mirror: it doubles the cost and nobody can see it.
export function smallLayers(){
  return layers.filter(l => l.mesh.visible && !l.mesh.castShadow && l.name !== "treefern" && l.name !== "vine").map(l => l.mesh);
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
}

export function stats(){
  const by = {};
  for(const l of layers) (by[l.name] = by[l.name] || { name: l.name, count: 0, uuid: l.mesh.uuid }).count += l.full;
  return { layers: Object.values(by), placed: PLACED };
}
