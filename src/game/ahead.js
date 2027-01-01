// game/ahead.js — somebody has been leaving notes.
//
// Pinned up at the camps, in pencil: "I am right behind you." He takes it that there are two people out here, one of
// them following the other, and he wants to catch them both up. There is one, and it is him: whoever walked this trail
// before him found the same prints, and left the same notes for whoever was making them; the fire took the notes and
// the ground put them back. Near the end he writes one himself, and goes round the post to hang it up, and it is
// there already. NOTHING SAYS WHAT THAT MEANS. He says only whose writing it is.
//
// config.ahead says where, story.ahead what is on them. The last of the places is his own.
import { laneCentre, surface } from "../world/floor.js?v=62";
import { write } from "../world/hand.js?v=62";
import { did } from "./mirror.js?v=62";

let THREE, scene, S, C, T, say, file, showMsg, startle, sound, list = [], mine = 0, hung = null;
export function initAhead(config, story, deps){ ({ THREE, scene, S, say, file, showMsg, startle, sound } = deps); C = config.ahead; T = story.ahead; mine = 0; hung = null; list = C ? C.notes.map((n, i) => ({ ...n, i, z: laneCentre(n.x) + n.off, read: false })) : []; }
const h = (a, b = 0) => { const v = Math.sin(a * 91.7 + b * 47.3 + 5.1) * 43758.5453; return v - Math.floor(v); };
// the same hand every time: it is one man's
function pencil(c, lines, old){ const q = c.getContext("2d"), W = c.width, H = c.height; q.fillStyle = old ? "#b9ad8e" : "#cfc8b2"; q.fillRect(0, 0, W, H); for(let i = 0; i < 60 * (old ? 1 : .25); i++){ const x = h(i, 1) * W, y = h(i, 2) * H, r = 10 + h(i, 3) * 90, G = q.createRadialGradient(x, y, 0, x, y, r); G.addColorStop(0, "rgba(86,62,30,.10)"); G.addColorStop(1, "rgba(86,62,30,0)"); q.fillStyle = G; q.fillRect(x - r, y - r, r * 2, r * 2); }
  q.strokeStyle = "rgba(70,84,96,.16)"; q.lineWidth = 2; for(let y = H * .2; y < H * .95; y += H * .155){ q.beginPath(); q.moveTo(0, y); q.lineTo(W, y); q.stroke(); } lines.forEach((l, i) => write(q, l, W * .07, H * (.19 + i * .155), W * .050, { kind: "pen", who: 17, colour: old ? "#38322a" : "#24262a", weight: .46 })); return c; }
const canvas = (w, hh) => { const c = document.createElement("canvas"); c.width = w; c.height = hh; return c; };
function sheet(lines, old){ const t = new THREE.CanvasTexture(pencil(canvas(768, 560), lines, old)); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; const g = new THREE.PlaneGeometry(.66, .48, 8, 5), p = g.attributes.position; for(let i = 0; i < p.count; i++) p.setZ(i, .018 * Math.sin(p.getX(i) * 8 + 1) + .05 * Math.pow(Math.max(0, -p.getY(i) / .24), 3) * (.5 + p.getX(i))); g.computeVertexNormals(); const o = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ map: t, side: THREE.DoubleSide, shininess: 4, specular: 0x111111, color: old ? 0xffffff : 0xb9b6ac, emissive: 0x1a1814, emissiveMap: t })); o.castShadow = o.receiveShadow = true; return o; }
export function buildAhead(){ if(!C || typeof document === "undefined") return; const wood = new THREE.MeshPhongMaterial({ color: 0x3a2e20, shininess: 6 });
  for(const n of list){ const g = new THREE.Group(); g.position.set(n.x, surface(n.x, n.z), n.z); g.rotation.set((h(n.i, 7) - .5) * .08, n.turn, (h(n.i, 8) - .5) * .10); scene.add(g); n.g = g; const st = new THREE.Mesh(new THREE.CylinderGeometry(.026, .034, 1.6, 7), wood); st.position.y = .68; st.castShadow = true; g.add(st); const s = sheet(T.notes[n.i].lines, true); s.position.set(0, 1.22, .045); s.rotation.z = (h(n.i, 9) - .5) * .12; g.add(s); const back = new THREE.Mesh(new THREE.BoxGeometry(.72, .53, .018), wood); back.position.set(0, 1.22, .006); back.rotation.z = s.rotation.z * .4; back.castShadow = true; g.add(back); const nail = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .05, 8), new THREE.MeshPhongMaterial({ color: 0x55524c, shininess: 60 })); nail.rotation.x = Math.PI / 2; nail.position.set(0, 1.40, .05); g.add(nail); } }
const at = (n, r) => { const dx = n.x - S.px, dz = n.z - S.pz, d = Math.hypot(dx, dz); return d < r && (dx * Math.cos(S.camYaw) - dz * Math.sin(S.camYaw)) / (d || 1) > .45; };
export function targetAhead(){
  if(S.below || S.seat) return null; for(const n of list){ const own = n.i === list.length - 1; if(own ? mine > 1 : n.read) continue; if(!at(n, own && !mine ? C.write : C.reach)) continue; const past = S.px > n.x + .25, o = act => ({ act, x: n.x, z: n.z });
    if(!own) return { k: "work", o: o(() => look(n)), label: T.prompt }; if(!mine) return past ? null : { k: "work", o: o(compose), label: T.promptWrite }; if(past) return { k: "work", o: o(() => hang(n)), label: T.promptHang }; } return null; }
function look(n){ n.read = true; did("note"); const t = T.notes[n.i]; if(file) file(t.log, T.logKind, `“${t.lines.join(" ")}”`, n.x, n.z); say(t.says); }
function compose(){ mine = 1; showMsg(`<h1>${T.pageTitle}</h1><canvas id="ah-c" width="768" height="560" style="width:min(420px,92%);display:block;margin:6px 0 16px"></canvas><button id="ah-ok">${T.pageButton}</button>`); pencil(document.getElementById("ah-c"), T.notes[list.length - 1].lines, false); document.getElementById("ah-ok").onclick = () => { document.getElementById("msg").classList.remove("on"); say(T.round); }; }
function hang(n){ mine = 2; did("hung"); put(n); if(startle) startle(.55); if(sound) sound.cue("unease"); if(file) file(T.log, T.logKind, T.logBody, n.x, n.z); say(T.there); }
const put = n => { if(hung || !n.g) return; hung = sheet(T.notes[n.i].lines, false); hung.position.set(.06, .76, .055); hung.rotation.z = -.07; n.g.add(hung); };
export const memo = () => ({ read: list.filter(n => n.read).map(n => n.i), mine });
export function recall(o){ if(!o) return; list.forEach(n => { n.read = o.read.includes(n.i); }); mine = o.mine; if(mine > 1) put(list[list.length - 1]); }
export const probe = () => ({ mine, read: list.filter(n => n.read).length });
