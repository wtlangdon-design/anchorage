// world/fauna.js — the striders (the herd that walks the corridor) and the dens.
//
// Ported from the reference (lines 345-346, 505-532, 593-596). buildDens is
// draw-set #2: main calls it right after initNoise, before any build. Geometry,
// materials and offsets are art and stay inline.
//
// THE HERD IS ON THE ROUTE. It used to be a band at a fixed z, laid across a square
// world; in a corridor that put every animal inside the rock or off the map. They
// now walk the corridor itself: their x is pinned to the dawn line, exactly as it
// always was, and their z is the corridor's centreline AT that x plus a lateral
// spread. The striders migrate to stay ahead of the heat and so does the player —
// they are going the same way for the same reason, and the biosphere is surveyed by
// catching up to them rather than by crossing their path.

import * as terrainPath from "./terrain.js?v=63";
import * as creatures from "./creatures.js?v=63";
import * as solid from "./solid.js?v=63";
import { laneCentre, offLane } from "./floor.js?v=63";

let THREE, scene, rand, heightAt, dawnX, tempAt, config;
const DENS=[];
const strider=[];

export function initFauna(cfg, story, deps){
  THREE = deps.THREE; scene = deps.scene; rand = deps.rand;
  heightAt = deps.heightAt; dawnX = deps.dawnX; tempAt = deps.tempAt;
  config = cfg;
}

export function buildDens(){
  for(let i=0;i<config.ashwaiters.denCount;i++)
    DENS.push({x:config.ashwaiters.denSpreadX.min+rand()*config.ashwaiters.denSpreadX.range,
               z:config.ashwaiters.denSpreadZ.min+rand()*config.ashwaiters.denSpreadZ.range});
}

export function getDens(){return DENS;}

// GRAZERS (1 January 2027: they were discs on posts). Each is one body (creatures.js), eleven metres at the back, standing about
// and feeding: the neck goes down and comes up, the tail moves, the moss hangs. Every place a herd of `count` could stand is
// still drawn, so that nothing after it moves; `shown` of them are used, well apart and clear of the trail.
let herd=[], time={value:0};
export function buildStriders(){
  const T=config.striders, all=[]; for(let i=0;i<T.count;i++)all.push({dx:(rand()-.5)*T.spreadX,lat:(rand()-.5)*2*T.lateralFraction,ph:rand()*6.28,sp:.8+rand()*.5});
  herd=[]; if(typeof document==="undefined"||!creatures.body("grazer"))return;
  const cx=Number.isFinite(T.restX)?T.restX:0, feet=(x,z,yaw,s)=>[[2.9,1.5],[2.9,-1.5],[-3,1.48],[-3,-1.48]].map(([u,v])=>[x+(u*Math.cos(yaw)+v*Math.sin(yaw))*s,z+(-u*Math.sin(yaw)+v*Math.cos(yaw))*s]);
  for(const d of all){ if(herd.length>=T.shown)break; const x=cx+d.dx,p=terrainPath.pathPlan(x),z=p.centre+d.lat*p.halfWidth,yaw=(d.ph-3.14)*.55+(d.sp>1.05?0:Math.PI),s=T.size[0]+(d.sp-.8)*2*(T.size[1]-T.size[0]),F4=feet(x,z,yaw,s);
    if(T.nursery&&Math.hypot(T.nursery[0]-x,T.nursery[1]-z)<T.nursery[2])continue; if(herd.some(o=>Math.hypot(o.x-x,o.z-z)<T.apart)||F4.some(([a,b])=>offLane(a,b)<T.clear))continue; const ys=F4.map(([a,b])=>heightAt(a,b)); if(Math.max(...ys)-Math.min(...ys)>T.level)continue;
    herd.push({x,z,y:Math.min(...ys)-.06,yaw,s,ph:d.ph}); F4.forEach(([a,b])=>solid.add(a,b,.62*s,3)); }
  // one that stands over the young
  const near=config.striders.tame; if(near){const z=laneCentre(near[0])+near[1],yaw=near[2],s=near[3],F4=feet(near[0],z,yaw,s); herd=herd.filter(o=>Math.hypot(o.x-near[0],o.z-z)>T.apart); herd.unshift({x:near[0],z,y:Math.min(...F4.map(([a,b])=>heightAt(a,b)))-.05,yaw,s,ph:1.1}); F4.forEach(([a,b])=>solid.add(a,b,.62*s,3));}
  const move=`{ float a = ph * 6.283, t = when * ${T.pace.toFixed(3)} * (.8 + .4 * ph), n = limb.x, g = .5 + .5 * sin(t + a), up = n * n * (g * g * 1.15 - .10), c = cos(up), s = sin(up); vec2 q = transformed.xy - vec2(4.4, 9.8); transformed.xy = vec2(4.4, 9.8) + vec2(q.x * c - q.y * s, q.x * s + q.y * c);
    transformed.z += n * n * 1.6 * sin(t * .43 + a * 2.0) + limb.y * limb.y * 1.1 * sin(t * 1.9 + a); transformed.y += .05 * sin(t * 2.1 + a) * smoothstep(5.0, 9.0, position.y); transformed.x += .07 * sin(t * .6 + a) * smoothstep(1.0, 8.0, position.y);
    transformed.xz += limb.z * limb.z * vec2(sin(when * 1.3 + limb.w * 40.0 + a), cos(when * 1.1 + limb.w * 31.0)) * .16; }`;
  const mat=creatures.hide({name:"rock",size:.34,deep:.55,bump:.045,shine:5,head:"attribute vec4 limb; attribute float ph; uniform float when;",move,uniforms:{when:time}});
  for(const [name,far] of [["grazer",false],["grazer_far",true]]){const g=creatures.body(name).clone(),im=new THREE.InstancedMesh(g,mat,herd.length);g.setAttribute("ph",new THREE.InstancedBufferAttribute(new Float32Array(herd.length),1));im.castShadow=!far;im.receiveShadow=true;im.frustumCulled=false;im.userData.far=far;strider.push(im);scene.add(im);}
  sort(-1e9);
}
// whoever is near is drawn in full, and the rest of them plainly
let sorted=1e9,share=1; const spot=()=>{const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler();return h=>m.compose(new THREE.Vector3(h.x,h.y,h.z),q.setFromEuler(e.set(0,h.yaw,0)),new THREE.Vector3(h.s,h.s,h.s))};
function sort(x){ sorted=x; const put=spot(),list=herd.slice(0,Math.max(1,Math.ceil(herd.length*share))); strider.forEach(im=>{let n=0;const ph=im.geometry.attributes.ph;for(const o of list){const far=Math.abs(o.x-x)>config.striders.full;if(far!==im.userData.far||Math.abs(o.x-x)>config.striders.seen)continue;im.setMatrixAt(n,put(o));ph.setX(n,o.ph/6.283);n++}im.count=n;im.visible=n>0;im.instanceMatrix.needsUpdate=ph.needsUpdate=true}); }
export function updateStriders(t, animT, x){ if(!strider.length)return; time.value=animT===undefined?t:animT; if(Number.isFinite(x)&&Math.abs(x-sorted)>4)sort(x); }
export const where=()=>herd;
// Fewer of them on a slow machine. An absent number means no reduction.
export function applyDowngrade(mult){ share=Number.isFinite(mult)?Math.max(0,Math.min(1,mult)):1; sorted=1e9; }

export function buildDenMeshes(){
  DENS.forEach(d=>{const y=heightAt(d.x,d.z);
    const m=new THREE.Mesh(new THREE.SphereGeometry(2.6,10,6),
      new THREE.MeshStandardMaterial({color:0x3b352d,roughness:.98}));
    m.scale.set(1.5,.36,1.2);m.position.set(d.x,y+.3,d.z);m.castShadow=true;m.receiveShadow=true;scene.add(m)});
}
