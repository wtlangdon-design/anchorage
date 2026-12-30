// game/parting.js — the second time the trail divides (the ground and the closing of it are
// terrain.js and gates.js; S.path2 is which way he went).
//
//   right  Lindqvist called the roll here. They still come and stand for it.
//   left   somebody set down a survey case, two hundred and sixty-four days ago
//
// He gets one of them. Of the other he gets a sound through the trees.
import { wear, stir, groan } from "./worn.js?v=51";
import { surface } from "../world/floor.js?v=51";
import { pathPlan } from "../world/terrain.js?v=51";
import { mats, add, creeper } from "./homeward.js?v=51";
import { crumble } from "./traces.js?v=51";
let THREE, scene, S, C, T, say, sound, figure, file, line = [], box = null, read = {}, told = {};
export function initParting(config, story, deps){ ({ THREE, scene, S, say, sound, figure, file } = deps); C = config.parting; T = story.parting; line = []; read = {}; told = {}; }
const spotAt = (x, side, off) => { const z = pathPlan(x).centre + side * C.offset + off; return [x, surface(x, z), z]; };
export function buildParting(){
  if(!C || typeof document === "undefined") return; const K = mats();
  if(figure) for(let i = 0; i < C.roll.count; i++){ const g = figure({ pose: "stand", ruin: true }), [x, y, z] = spotAt(C.roll.x + i * C.roll.every, 1, C.roll.off); g.position.set(x, y, z); g.rotation.y = C.roll.turn; g.visible = false; scene.add(g); wear(g, i + 1, THREE); line.push({ g, x, z, gone: false, seen: 0 }); }
  { const [x, y, z] = spotAt(C.book.x, 1, C.book.off), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = -1.2; scene.add(g); add(g, new THREE.CylinderGeometry(.2, .2, .05, 22), K.wood, 0, .5, 0); for(let i = 0; i < 3; i++) add(g, new THREE.CylinderGeometry(.018, .018, .5, 6), K.metal, Math.cos(i * 2.09) * .14, .25, Math.sin(i * 2.09) * .14); add(g, new THREE.BoxGeometry(.30, .04, .22), K.dark, 0, .55, 0, 0, .3); add(g, new THREE.BoxGeometry(.28, .02, .20), new THREE.MeshPhongMaterial({ color: 0xa59a7c }), 0, .575, 0, 0, .3); book = { x, z }; }
  { const [x, y, z] = spotAt(C.case.x, -1, C.case.off), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = C.case.turn; scene.add(g); const cloth = new THREE.MeshPhongMaterial({ color: 0xb4531d, shininess: 6, side: THREE.DoubleSide });
    add(g, new THREE.BoxGeometry(.78, .22, .46), K.hull, 0, .13, 0); add(g, new THREE.BoxGeometry(.78, .46, .05), K.hull, 0, .44, -.26, -.25); add(g, new THREE.BoxGeometry(.72, .02, .40), K.dark, 0, .245, 0); for(let i = 0; i < 5; i++) add(g, new THREE.CylinderGeometry(.028, .028, .05, 16), K.metal, -.26 + i * .13, .27, .02); add(g, new THREE.TorusGeometry(.07, .012, 8, 24), K.metal, .22, .27, .12, Math.PI / 2);
    for(let i = 0; i < 3; i++){ const a = i * 2.09, q = add(g, new THREE.CylinderGeometry(.018, .022, 1.5, 7), K.metal, 1.1 + Math.cos(a) * .28, .70, Math.sin(a) * .28); q.rotation.set(-Math.sin(a) * .36, 0, Math.cos(a) * .36); } add(g, new THREE.BoxGeometry(.2, .16, .28), K.metal, 1.1, 1.46, 0); add(g, new THREE.CylinderGeometry(.045, .055, .2, 16), K.dark, 1.1, 1.47, .22, Math.PI / 2);
    for(let i = 0; i < 6; i++){ const [fx, fy, fz] = spotAt(C.case.x + 4 + i * 4.2, -1, i % 2 ? 2.6 : -2.7), f = new THREE.Group(); f.position.set(fx, fy, fz); f.rotation.y = i * 1.3; scene.add(f); add(f, new THREE.CylinderGeometry(.011, .011, 1.1, 6), K.metal, 0, .55, 0); const p = new THREE.PlaneGeometry(.30, .20, 6, 3); for(let j = 0; j < p.attributes.position.count; j++) p.attributes.position.setZ(j, Math.sin(p.attributes.position.getX(j) * 14 + i) * .025); p.computeVertexNormals(); add(f, p, cloth, .155, .98, 0); } box = { x, z }; }
}
let book = null;
const nearTo = (o, r) => { if(!o) return false; const dx = o.x - S.px, dz = o.z - S.pz, d = Math.hypot(dx, dz); return d < r && (d < 1 || (dx * Math.cos(S.camYaw) - dz * Math.sin(S.camYaw)) / d > .45); };
export function targetParting(){ if(!read.book && nearTo(book, 2.6)) return { k: "part", o: "book", label: T.promptBook }; if(!read.case && nearTo(box, 2.8)) return { k: "part", o: "case", label: T.promptCase }; return null; }
export function doParting(id){ read[id] = true; if(sound) sound.cue("unease"); say(T[id].lines); if(file) file(T[id].log, T.logKind, T[id].lines.join(" "), id === "book" ? book.x : box.x, id === "book" ? book.z : box.z); }
export function updateParting(dt){
  if(!C || !line.length) return;
  if(S.path2 === "right" && !told.meet && S.px > C.roll.x - 16){ told.meet = true; say(T.roll); }
  for(const m of line){ if(m.gone) continue; const dx = m.x - S.px, dz = m.z - S.pz, d = Math.hypot(dx, dz); m.g.visible = d < C.roll.range && S.path2 !== "left"; if(!m.g.visible) continue; stir(m.g, dt, -dx, -dz); if(!m.said && d < 13){ m.said = true; groan(line.indexOf(m) + 1, d, (dx * Math.sin(S.camYaw) + dz * Math.cos(S.camYaw)) / (d || 1)); } const aim = (dx * Math.cos(S.camYaw) - dz * Math.sin(S.camYaw)) / (d || 1); if(d < C.roll.near && aim > .8) m.seen += dt; if(m.seen > C.roll.seconds || d < 2.4){ m.gone = true; crumble(m.g); } }
  if(S.path2 && !told.other && S.px > C.after){ told.other = true; say(T.other[S.path2]); if(sound) sound.cue("figure"); }
}
export const memo = () => ({ read, told, gone: line.map(m => m.gone) });
export function recall(o){ read = o.read; told = o.told; line.forEach((m, i) => { if(o.gone[i]){ m.gone = true; scene.remove(m.g); } }); }
