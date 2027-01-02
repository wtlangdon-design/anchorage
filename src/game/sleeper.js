// game/sleeper.js — Okonkwo, where she went to sleep.
//
// She could not sleep in the light, and she found the one dark place there was: down among the ashwaiters. She died
// there, so she never burned there, and she is the only one of the six who has not been put back. It is a burrow like
// the first (burrow.js builds the room and handles going in and out); this is what is in it: her, with one of them
// asleep against her back, the marker the commander cut, the key to the lamp in the mess tent (S.key: nobody can sit
// down to supper until he has it), and five photographs, of the others, as they really looked.
//
// He is not told that she is real. There is no ash on her, and he can see that. Words: story.sleeper. Numbers: config.sleeper.
import { mats, add } from "./homeward.js?v=63";
import { write } from "../world/hand.js?v=63";
import { asleep } from "./worn.js?v=63";

let THREE, S, C, T, say, file, marker, faces, figure, sound, her = null, key = null, five = null, room = null, took = false;
export function initSleeper(config, story, deps){ ({ THREE, S, say, file, marker, faces, figure, sound } = deps); C = config.sleeper; T = story.sleeper; S.key = false; took = false; her = key = five = room = null; return { C, T, dress, things }; }
function dress(d){ room = d.room; const K = mats();
  her = figure({ pose: "stand" }); asleep(her, THREE); { const lie = new THREE.Group(); lie.position.set(...C.her.at); lie.rotation.y = C.her.turn; her.rotation.set(0, 0, Math.PI / 2); her.position.x = C.her.feet; lie.add(her); room.add(lie); } if(her.cloth) her.cloth.color.multiply(new THREE.Color(C.her.tint));
  // what she lay on: the cot blanket from the small tent, and something rolled up for her head
  const cloth = new THREE.MeshPhongMaterial({ color: 0x4a4334, shininess: 4 }), rug = new THREE.PlaneGeometry(2.0, 1.25, 26, 18); rug.rotateX(-Math.PI / 2); { const p = rug.attributes.position; for(let i = 0; i < p.count; i++) p.setY(i, .055 + .018 * Math.sin(p.getX(i) * 9 + p.getZ(i) * 5) + .012 * Math.sin(p.getZ(i) * 17)); rug.computeVertexNormals(); } cloth.side = THREE.DoubleSide; add(room, rug, cloth, C.rug[0], 0, C.rug[1], 0, C.rug[2], 0);
  { const r = add(room, new THREE.CylinderGeometry(.095, .10, .52, 26, 6), cloth.clone(), C.her.pillow[0], .10, C.her.pillow[1], Math.PI / 2, 0, C.rug[2]); r.material.color.setHex(0x5b5340); const p = r.geometry.attributes.position; for(let i = 0; i < p.count; i++){ const k = 1 + .05 * Math.sin(p.getY(i) * 31 + Math.atan2(p.getZ(i), p.getX(i)) * 2); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k * .8); } r.geometry.computeVertexNormals(); }
  // the marker
  const c = document.createElement("canvas"); c.width = 1024; c.height = 640; const q = c.getContext("2d"), G = q.createLinearGradient(0, 0, 1024, 640); G.addColorStop(0, "#343836"); G.addColorStop(.5, "#434845"); G.addColorStop(1, "#2d312f"); q.fillStyle = G; q.fillRect(0, 0, 1024, 640); for(let i = 0; i < 260; i++){ const a = Math.sin(i * 91.7) * 43758.5, h = v => { const k = Math.sin(a + v * 13.1) * 9182.3; return k - Math.floor(k); }; q.strokeStyle = `rgba(${h(1) > .5 ? "220,226,220" : "20,22,20"},${.04 + h(2) * .10})`; q.lineWidth = 1; q.beginPath(); const x = h(3) * 1024, y = h(4) * 640; q.moveTo(x, y); q.lineTo(x + 20 + h(5) * 150, y + (h(6) - .5) * 14); q.stroke(); }
  T.plate.forEach(([l, y, z, who]) => write(q, l, 512, y, z, { kind: "knife", who, align: "center", weight: .7, colour: "#080a08", lip: "#c4cbc2" })); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
  const face = new THREE.MeshPhongMaterial({ map: t, specular: 0x1c1e1e, shininess: 24 }); add(room, new THREE.BoxGeometry(1.12, .70, .02), [K.metal, K.metal, K.metal, K.metal, face, K.metal], C.plate[0], .50, C.plate[1], -.16, C.plate[2], .02);
  // the key, on its string, and the pictures, tied up
  const brass = new THREE.MeshStandardMaterial({ color: 0xa5803e, roughness: .4, metalness: .7 }); key = new THREE.Group(); key.position.set(...C.key); key.rotation.set(-Math.PI / 2, 0, .7); room.add(key); add(key, new THREE.CylinderGeometry(.007, .007, .060, 10), brass, 0, 0, 0); for(const s of [-1, 1]) add(key, new THREE.TorusGeometry(.018, .0055, 8, 20), brass, s * .021, .036, 0); add(key, new THREE.BoxGeometry(.016, .014, .016), brass, 0, -.034, 0); add(key, new THREE.TorusGeometry(.075, .0022, 6, 40), new THREE.MeshPhongMaterial({ color: 0x6b5a3a }), .03, .10, -.006, 0, 0, .3);
  five = new THREE.Group(); five.position.set(...C.five); five.rotation.y = .4; room.add(five); for(let i = 0; i < 5; i++){ const o = faces.print(C.order[4 - i], true); o.rotation.set(-Math.PI / 2, 0, (i - 2) * .07); o.position.set(i * .004, .012 + i * .006, 0); five.add(o); } add(five, new THREE.BoxGeometry(.24, .004, .008), new THREE.MeshPhongMaterial({ color: 0x6b5a3a }), 0, .042, .02); show(); }
const show = () => { if(key) key.visible = !S.key; if(five) five.visible = !took; };
function things(seen){ const L = [[C.her.look[0], C.her.look[1], T.promptHer, () => { seen.her = 1; const n = faces.known("okonkwo") ? T.named : faces.has("okonkwo") ? T.pictured : null; say(n ? [...T.her, n] : T.her); if(!seen.filed){ seen.filed = 1; file(T.log, T.logKind, T.logBody, S.px, S.pz); } }], [C.plate[0], C.plate[1], T.promptPlate, () => { seen.plate = 1; marker(); }]];
  if(seen.her && !S.key) L.unshift([C.key[0], C.key[2], T.promptKey, () => { S.key = true; show(); if(sound) sound.cue("find"); file(T.keyLog, T.logKind, T.keyBody, S.px, S.pz); say(T.key); }]); if(seen.her && !took) L.unshift([C.five[0], C.five[2], T.promptFive, () => faces.five(C.order, T.five, () => { took = true; show(); file(T.fiveLog, T.logKind, T.fiveBody, S.px, S.pz); })]); return L; }
// the fire keeps off the hole until he has the key: he may have to come back for it. Once he is down it there is nothing to keep off
export const near = () => C && !S.key && !S.below && S.px > C.x - C.hold[0] && S.px < C.x + C.hold[1] ? C.x - C.back : null;
export const memo = () => ({ key: S.key, took });
export function recall(o){ if(!o) return; S.key = !!o.key; took = !!o.took; if(took) faces.tell(); show(); }
export const probe = () => ({ key: S.key, took });
