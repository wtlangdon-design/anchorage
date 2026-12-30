// ui/click.js — if he can see it, he can click it.
//
// Anything that E would look closer at can be pressed with the mouse or a finger where it stands,
// and so can the line at the foot of the screen that offers it. It has to be near enough, exactly as
// for E: this only saves him facing it squarely. Some things are worked by hand, piece by piece
// (levers: see game/camps.js); those are asked first. A press that moves is a look about, not a click.
let S, C, find, act, hands = [], down = null, asked = 0;
export function initClick(config, deps){
  ({ S, find, act } = deps); C = config.click; hands = deps.hands || [];
  addEventListener("pointerdown", e => { down = mine(e) ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; }, true);
  addEventListener("pointerup", e => { const d = down; down = null; if(!d || !mine(e) || Math.hypot(e.clientX - d.x, e.clientY - d.y) > C.slip || performance.now() - d.t > C.hold) return; for(const h of hands) if(h.press(e.clientX, e.clientY)) return; const t = at(e.clientX, e.clientY); if(t) act(t); });
  addEventListener("pointermove", e => { if(e.pointerType !== "mouse" || down || performance.now() - asked < 70) return; asked = performance.now(); if(!mine(e)) return; e.target.style.cursor = hands.some(h => h.over(e.clientX, e.clientY)) || at(e.clientX, e.clientY) ? "pointer" : ""; });
  const p = document.getElementById("prompt"); p.style.pointerEvents = "auto"; p.style.cursor = "pointer"; p.addEventListener("click", () => { if(S.started && !document.querySelector(".overlay.on")) act(); });
}
const mine = e => S.started && e.target && (e.target.tagName === "CANVAS" || e.target.id === "touch-surface") && !document.querySelector(".overlay.on");
// What would he be looking at if he turned to face the place he pressed?
function at(cx, cy){
  const wide = Math.tan(C.fov * Math.PI / 360) * innerWidth / innerHeight, off = Math.atan((cx / innerWidth * 2 - 1) * wide), was = S.camYaw; let t; S.camYaw = was - off; try { t = find(); } finally { S.camYaw = was; }
  if(!t) return null; const o = t.o; if(!o || typeof o !== "object" || o.x === undefined) return Math.abs(off) < C.vague ? t : null;
  const dx = o.x - S.px, dz = o.z - S.pz, d = Math.hypot(dx, dz), a = Math.atan2(-dz, dx) - (was - off); return d < 1 || Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < Math.max(C.near, C.size / d) ? t : null;
}
