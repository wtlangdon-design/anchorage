// game/discs.js — where the voices are lying. config.json discs says where; the words are the
// ones story.json already had (a camp's log, or the message from the fleet). Not on any map.
import { laneCentre, surface } from "../world/floor.js?v=60";
let THREE, scene, S, C, story, playDisc, file, sound, list = [], label = null;

export function initDiscs(config, st, deps){
  ({ THREE, scene, S, playDisc, file, sound } = deps); C = config.discs; story = st;
  list = Object.keys(C || {}).filter(k => typeof C[k] === "object").map(id => Object.assign({ id, read: false }, C[id])); list.forEach(d => { d.z = laneCentre(d.x) + d.off; });
}
export function buildDiscs(){
  if(!C || typeof document === "undefined") return;
  const metal = new THREE.MeshPhongMaterial({ color: 0x75797a, specular: 0x50565a, shininess: 90 }), dark = new THREE.MeshPhongMaterial({ color: 0x24272a, shininess: 30 }), wood = new THREE.MeshPhongMaterial({ color: 0x2b2419, shininess: 6 }), white = new THREE.MeshPhongMaterial({ color: 0xc9c6bb, specular: 0x555555, shininess: 40 }), orange = new THREE.MeshPhongMaterial({ color: 0xc05a1c, shininess: 30 });
  const c = document.createElement("canvas"); c.width = c.height = 64; { const g = c.getContext("2d"), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, "rgba(255,240,210,1)"); q.addColorStop(.25, "rgba(255,200,120,.4)"); q.addColorStop(1, "rgba(255,180,90,0)"); g.fillStyle = q; g.fillRect(0, 0, 64, 64); } const spark = new THREE.CanvasTexture(c);
  const add = (g, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const plate = g => { add(g, new THREE.CylinderGeometry(.13, .13, .010, 40), metal, 0, 0, 0); for(let i = 0; i < 5; i++) add(g, new THREE.TorusGeometry(.045 + i * .018, .0016, 5, 40), dark, 0, .0055, 0, Math.PI / 2); add(g, new THREE.CylinderGeometry(.010, .010, .012, 12), dark, 0, 0, 0); };
  for(const d of list){ const g = new THREE.Group(), y = surface(d.x, d.z); g.position.set(d.x, y, d.z); g.rotation.y = d.turn || 0; let hy = .62;
    if(d.kind === "capsule"){ // dropped ahead of him, from a ship that is still six years away
      const b = new THREE.Group(); b.rotation.set(.10, 0, -.16); b.position.y = -.06; g.add(b); add(b, new THREE.CylinderGeometry(.27, .31, .62, 28), white, 0, .36, 0); add(b, new THREE.CylinderGeometry(.275, .275, .07, 28), orange, 0, .54, 0); add(b, new THREE.SphereGeometry(.27, 28, 10, 0, 6.283, 0, 1.2), white, 0, .60, 0).scale.y = .55; add(b, new THREE.CylinderGeometry(.33, .30, .08, 28), dark, 0, .06, 0); for(let i = 0; i < 3; i++) add(b, new THREE.BoxGeometry(.05, .5, .03), dark, Math.cos(i * 2.09 + .5) * .36, .18, Math.sin(i * 2.09 + .5) * .36, Math.sin(i * 2.09 + .5) * .5, 0, -Math.cos(i * 2.09 + .5) * .5);
      add(b, new THREE.CylinderGeometry(.292, .292, .05, 28), orange, 0, .56, 0);
      // whose it is, stencilled on the side that faces the way he comes; and the seal over the lid, torn through
      const nc = document.createElement("canvas"); nc.width = 512; nc.height = 192; const nt = new THREE.CanvasTexture(nc); nt.encoding = THREE.sRGBEncoding; nt.anisotropy = 8; label = { nc, nt, name: "" };
      add(b, new THREE.CylinderGeometry(.286, .300, .22, 16, 1, true, 3.02, 1.05), new THREE.MeshPhongMaterial({ map: nt, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, shininess: 20 }), 0, .36, 0);
      for(const [a, l, w] of [[3.45, .10, .1], [3.62, .07, -.35]]){ const s = add(b, new THREE.BoxGeometry(.055, l, .006), orange, Math.sin(a) * .268, .655 + w * .04, Math.cos(a) * .268, 0, 0, 0); s.rotation.set(0, a, 0); s.rotateX(-.5 + w); s.rotateZ(w * .8); }
      const p = new THREE.Group(); p.position.set(-.29, .40, 0); p.rotation.z = 1.45; b.add(p); plate(p); hy = .86; }
    else if(d.kind === "set"){ const p = new THREE.Group(); p.position.set(0, d.lift, 0); p.rotation.set(0, 0, d.tilt === undefined ? .55 : d.tilt); p.scale.setScalar(1.3); g.add(p); plate(p); hy = d.lift + .1; }
    else { add(g, new THREE.CylinderGeometry(.018, .026, .74, 7), wood, 0, .33, 0, .04, 0, .05); const p = new THREE.Group(); p.position.set(-.04, .70, 0); p.rotation.z = 1.05; p.scale.setScalar(1.5); g.add(p); plate(p); }
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: spark, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); s.position.set(-.10, hy, 0); s.scale.setScalar(d.kind === "capsule" ? 1.1 : 1.0); g.add(s); d.spark = s; d.g = g; g.visible = !d.locked; scene.add(g); }
}
export function targetDisc(){
  for(const d of list){ if(d.read || d.locked) continue; const dx = d.x - S.px, dz = d.z - S.pz, r = Math.hypot(dx, dz); if(r <= d.r && (r < 1 || (dx * Math.cos(S.camYaw) - dz * Math.sin(S.camYaw)) / r > .45)) return { k: "disc", o: d, label: story.ui.promptScan }; }
  return null;
}
// to lie exactly here, whatever config says (the supper table)
export function rest(id, x, y, z){ const d = list.find(q => q.id === id); if(d){ d.x = x; d.z = z; if(d.g) d.g.position.set(x, y - (d.lift || 0), z); } }
// a camp has given up its record (game/camps.js)
export function unlock(id){ const d = list.find(q => q.id === id); if(d){ d.locked = false; if(d.g) d.g.visible = true; } }
const esc = s => String(s || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export function readDisc(d){
  d.read = true; if(sound) sound.cue("find");
  if(d.id === "fleet"){ const f = story.fleetTransmission;       // every word of this is the author's, and none of it is ours to touch
    playDisc({ voice: d.recorded ? "fleet" : null, kicker: f.kicker, title: f.titleTemplate.replace("{surveyor}", () => esc(S.name)), sub: d.recorded ? f.subtitle : `${f.subtitle}<br><span style="opacity:.6">${story.ui.discSilent}</span>`, paragraphs: f.body, button: f.button }); return; }
  const c = story.camps[d.camp]; playDisc({ voice: d.camp, kicker: story.ui.kickerRecoveredRecord, title: c.title, sub: story.ui.subtitleNotYourSurvey, paragraphs: c.body.split("<br><br>"), hue: "150,205,220" }); if(file) file(c.title, story.ui.logKindRecord, c.body, d.x, d.z);
}
let t = 0;
export function updateDiscs(dt){ t += dt;
  if(label && S.started && S.name && label.name !== S.name){ label.name = S.name; const q = label.nc.getContext("2d"), n = S.name.toUpperCase(); q.clearRect(0, 0, 512, 192); q.fillStyle = "rgba(24,26,28,.9)"; q.textAlign = "center"; let z = 92; do { q.font = `700 ${z}px "Courier New",monospace`; z -= 4; } while(q.measureText(n).width > 480 && z > 22); q.fillText(n, 256, 100); q.font = '600 34px "Courier New",monospace'; q.fillText("CS 4  ·  ANCHORAGE", 256, 156); label.nt.needsUpdate = true; }
  for(const d of list) if(d.spark){ const k = d.read ? 0 : d.kind === "capsule" ? (t % 2.2 < .22 ? 1 : .05) : Math.pow(Math.max(0, Math.sin(t * 1.3 + d.x)), 6); d.spark.material.opacity += (k - d.spark.material.opacity) * Math.min(1, dt * 14); } }

export const heard = id => list.some(d => d.id === id && d.read);
// for game/save.js
export const memo = () => list.filter(d => d.read).map(d => d.id);
export function recall(l){ list.forEach(d => { d.read = l.includes(d.id); }); }
