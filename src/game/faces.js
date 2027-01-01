// game/faces.js — six pictures of six people, and which of them is who.
//
// He never sees one of the crew without a helmet. Here and there along the trail somebody has pinned up a photograph,
// with a few words on the back that are about the person and never say the name. He keeps them; the crew's page in the
// logbook has them in a row, and he puts a name under each. He is told nothing until three of them are right at once,
// and then those three are fixed (the same rule as the fates on that page: no trying one name at a time).
//
// ABOVE THE GROUND THINGS COME BACK WRONG, and that goes for pictures. Each has one thing the matter with it and no
// caption says so. Okonkwo's was left down the burrow, beside what is asleep there, and it is the only true one.
// The pictures: assets/faces. The words: story.faces. Where they are: config.faces.
import { laneCentre, surface } from "../world/floor.js?v=59";
import { write, measure } from "../world/hand.js?v=59";
import { did } from "./mirror.js?v=59";

let truth = false, THREE, scene, S, C, T, crew, say, file, showMsg, sound, toast, tableAt, list = [], fixed = [];
export function initFaces(config, story, deps){ ({ THREE, scene, S, crew, say, file, showMsg, sound, toast, tableAt } = deps); C = config.faces; T = story.faces; fixed = []; truth = false; list = C ? C.prints.map(p => ({ ...p, found: false, guess: "" })) : []; }
const src = (id, real) => `assets/faces/${real ? "true/" : ""}${id}.jpg${new URL(import.meta.url).search}`, esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export function print(id, real){
  const t = new THREE.TextureLoader().load(src(id, real)); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; const geo = new THREE.PlaneGeometry(C.size, C.size * 646 / 482, 6, 8), p = geo.attributes.position; for(let i = 0; i < p.count; i++) p.setZ(i, C.size * (.05 * Math.sin(p.getX(i) / C.size * 3) + .10 * Math.pow(Math.max(0, p.getX(i) / C.size + p.getY(i) / C.size - .5), 2))); geo.computeVertexNormals();
  const o = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ map: t, side: THREE.DoubleSide, shininess: 26, specular: 0x222222, color: 0xc4c0b6, emissive: 0x14120f, emissiveMap: t })); o.castShadow = o.receiveShadow = true; return o; }
// room: the group under the ground that the burrow is built in
export function buildFaces(room){ if(!C || typeof document === "undefined") return;
  for(const p of list){ const o = print(p.id); o.rotation.set(p.lean || 0, p.turn || 0, p.tilt || 0, "YXZ"); p.o = o;
    if(p.under){ o.position.set(...p.under); room.add(o); room.updateMatrixWorld(true); const v = new THREE.Vector3(); o.getWorldPosition(v); p.x = v.x; p.z = v.z; }
    else if(p.table){ const [x, y, z] = tableAt(...p.table); o.position.set(x, y + C.size * .64, z); scene.add(o); p.x = x; p.z = z; }
    else { p.z = laneCentre(p.x) + p.off; o.position.set(p.x, surface(p.x, p.z) + p.y, p.z); scene.add(o); if(p.stake){ const s = new THREE.Mesh(new THREE.CylinderGeometry(.02, .028, p.y + .35, 7), new THREE.MeshPhongMaterial({ color: 0x2b2419, shininess: 6 })); s.position.set(p.x - Math.sin(p.turn) * .03, surface(p.x, p.z) + (p.y + .1) / 2 - .05, p.z - Math.cos(p.turn) * .03); s.castShadow = true; scene.add(s); } } } }
export function targetFaces(){
  if(S.seat) return null; for(const p of list){ if(p.found || !p.o || !!p.under !== !!S.below) continue; const dx = p.x - S.px, dz = p.z - S.pz, d = Math.hypot(dx, dz) || .01; if(d < (p.reach || C.reach) && (dx * Math.cos(S.camYaw) - dz * Math.sin(S.camYaw)) / d > (p.aim || C.aim)) return { k: "work", o: { act: () => take(p), x: p.x, z: p.z }, label: T.prompt }; } return null; }

function back(c, id){ const q = c.getContext("2d"), W = c.width, H = c.height; q.fillStyle = "#cdbf9f"; q.fillRect(0, 0, W, H); for(let i = 0; i < 26; i++){ const a = Math.sin(i * 91.7) * 43758.5, r = v => { const k = Math.sin(a + v * 17.3) * 9182.3; return k - Math.floor(k); }, x = r(1) * W, y = r(2) * H, R = 30 + r(3) * 130, G = q.createRadialGradient(x, y, 0, x, y, R); G.addColorStop(0, "rgba(120,82,34,.13)"); G.addColorStop(1, "rgba(120,82,34,0)"); q.fillStyle = G; q.fillRect(0, 0, W, H); }
  const L = T.prints[id].back, who = T.prints[id].hand, z = Math.min(W * .060, W * .060 * W * .80 / Math.max(...L.map(l => measure(l, W * .060, who)))); L.forEach((l, i) => write(q, l, W * .09, H * .30 + i * H * .105, z, { kind: "pen", who, colour: "#2a2620", weight: .44 })); }
// Both sides of one. He looks at the face first
function hold(p, button, then){
  showMsg(`<div style="perspective:1400px;width:min(300px,72vw);margin:0 0 14px"><div id="fc-card" style="position:relative;width:100%;aspect-ratio:482/646;transition:transform .7s;transform-style:preserve-3d;cursor:pointer"><img src="${src(p.id)}" alt="${esc(T.alt)}" style="position:absolute;inset:0;width:100%;height:100%;backface-visibility:hidden"><canvas id="fc-back" width="482" height="646" style="position:absolute;inset:0;width:100%;height:100%;backface-visibility:hidden;transform:rotateY(180deg)"></canvas></div></div><button id="fc-turn">${T.turn}</button> <button id="fc-keep">${button}</button>`);
  back(document.getElementById("fc-back"), p.id); let over = false; const flip = () => { over = !over; document.getElementById("fc-card").style.transform = over ? "rotateY(180deg)" : ""; document.getElementById("fc-turn").textContent = over ? T.turnBack : T.turn; };
  document.getElementById("fc-turn").onclick = document.getElementById("fc-card").onclick = flip; document.getElementById("fc-keep").onclick = () => { document.getElementById("msg").classList.remove("on"); if(then) then(); }; }
function take(p){ const first = !list.some(q => q.found); hold(p, T.keep, () => { p.found = true; if(p.o) p.o.visible = false; did("face"); if(sound) sound.cue("find"); if(file) file(T.prints[p.id].log, T.logKind, `${T.onBack} “${T.prints[p.id].back.join(" ")}”`, S.px, S.pz); if(first) say(T.first); }); }

/* ------------------------------------------------- the crew's page in the logbook --- */
export const known = id => { const p = list.find(q => q.guess === id && fixed.includes(q.id)); return p ? src(p.id, truth && p.id !== "okonkwo") : null; };
export const has = id => list.some(p => p.id === id && p.found);
// the other five, as they really looked (sleeper.js). In the logbook each is set beside the one he found
export const tell = () => { truth = true; };
export function five(order, W, then){ showMsg(`<h1>${W.title}</h1><canvas id="fc-paper" width="520" height="130" style="width:min(260px,70vw);display:block;margin:2px 0 16px"></canvas><div class="faces five">${order.map(id => `<div class="face"><img src="${src(id, true)}" alt="${esc(T.alt)}"></div>`).join("")}</div><button id="fc-five">${W.button}</button>`);
  { const c = document.getElementById("fc-paper"), q = c.getContext("2d"); q.fillStyle = "#cdbf9f"; q.fillRect(0, 0, 520, 130); W.paper.forEach((l, i) => write(q, l, 26, 56 + i * 48, 32, { kind: "pen", who: 9, colour: "#2a2620", weight: .44 })); }
  document.getElementById("fc-five").onclick = () => { tell(); document.getElementById("msg").classList.remove("on"); then(); }; }
export function page(){ const got = list.filter(p => p.found); if(!got.length) return ""; const names = crew();
  return `<p class="hint" style="margin-bottom:10px">${T.intro}</p><div class="faces">${got.map(p => { const f = fixed.includes(p.id); return `<div class="face"><img src="${src(p.id)}" alt="${esc(T.alt)}" data-face="${p.id}">${truth && p.id !== "okonkwo" ? `<img class="real" src="${src(p.id, true)}" alt="${esc(T.truth)}">` : ""}${f ? `<div class="fate-locked">${esc(names.find(c => c.id === p.guess).n)}</div>` : `<select class="fate who" data-who="${p.id}"><option value="">${esc(T.nobody)}</option>${names.filter(c => !known(c.id)).map(c => `<option value="${c.id}"${p.guess === c.id ? " selected" : ""}>${esc(c.n)}</option>`).join("")}</select>`}</div>`; }).join("")}</div>`; }
export function bind(again){
  document.querySelectorAll("#crew-list [data-face]").forEach(i => { i.onclick = () => hold(list.find(p => p.id === i.dataset.face), T.putBack); });
  document.querySelectorAll("#crew-list [data-who]").forEach(s => { s.onchange = () => { const p = list.find(q => q.id === s.dataset.who); for(const q of list) if(q !== p && q.guess && q.guess === s.value) q.guess = ""; p.guess = s.value; settle(); again(); }; }); }
// three at a time, or whatever is left when there are fewer than three to go
function settle(){ const right = list.filter(p => p.guess === p.id && !fixed.includes(p.id)), left = list.length - fixed.length; if(right.length < Math.min(C.atOnce, left)) return; fixed.push(...right.map(p => p.id)); if(sound) sound.cue("find"); if(toast) toast(fixed.length === list.length ? T.all : T.some, 4200); }
export const memo = () => ({ found: list.filter(p => p.found).map(p => p.id), guess: Object.fromEntries(list.filter(p => p.guess).map(p => [p.id, p.guess])), fixed });
export function recall(o){ if(!o) return; fixed = o.fixed || []; for(const p of list){ p.found = o.found.includes(p.id); p.guess = o.guess[p.id] || ""; if(p.found && p.o) p.o.visible = false; } }
export const probe = () => ({ found: list.filter(p => p.found).length, fixed, at: list.map(p => [p.id, p.x, p.z, !!p.under]) });
