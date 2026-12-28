// ui/minimap.js — the ground around you, from above, turned to face the way you do.
//
// It shows the trail, the lane down it, water, where you have walked, and the heat coming
// up behind. Its marks are compass.marks() and nothing else, so it can never know
// something the compass does not: graves are not on it, and must not be.

let S, C, plan, lane, puddles, marks, dawnX, lethalX, cv, cx, trail = [], wait = 0;

export function initMinimap(config, deps){
  ({ S, plan, lane, puddles, marks, dawnX, lethalX } = deps);
  C = config.minimap; cv = document.getElementById("mini"); cx = cv.getContext("2d"); trail = [];
}
export function drawMinimap(dt){
  if(!cv) return;
  wait -= dt; if(wait > 0) return; wait = C.refresh;
  const last = trail[trail.length - 1]; if(!last || Math.hypot(last[0] - S.px, last[1] - S.pz) > C.stepMetres){ trail.push([S.px, S.pz]); if(trail.length > C.steps) trail.shift(); }
  const css = cv.clientWidth, d = Math.min(2, devicePixelRatio || 1); if(!css) return;
  if(cv.width !== Math.round(css * d)) cv.width = cv.height = Math.round(css * d);
  const R = css / 2, k = R / C.radius, ca = Math.cos(S.camYaw), sa = Math.sin(S.camYaw);
  // world to screen: ahead is up
  const to = (x, z) => { const dx = x - S.px, dz = z - S.pz, f = dx * ca - dz * sa, r = dx * sa + dz * ca; return [R + r * k, R * C.centreY - f * k]; };
  cx.setTransform(d, 0, 0, d, 0, 0); cx.clearRect(0, 0, css, css);
  cx.save(); cx.beginPath(); cx.arc(R, R, R - 1, 0, 7); cx.clip();
  cx.fillStyle = "rgba(9,20,14,.82)"; cx.fillRect(0, 0, css, css);
  const reach = C.radius * 2.1, st = C.sampleMetres, x0 = S.px - reach, n = Math.ceil(reach * 2 / st);
  const line = (f, close) => { cx.beginPath(); for(let i = 0; i <= n; i++){ const x = x0 + i * st, p = to(x, f(x, plan(x))); i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1]); } };
  // the open floor of the trail
  cx.beginPath(); for(let i = 0; i <= n; i++){ const x = x0 + i * st, p = to(x, plan(x).edgePlus); i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1]); }
  for(let i = n; i >= 0; i--){ const x = x0 + i * st, p = to(x, plan(x).edgeMinus); cx.lineTo(p[0], p[1]); } cx.closePath(); cx.fillStyle = "rgba(96,120,72,.42)"; cx.fill(); cx.strokeStyle = "rgba(160,190,130,.45)"; cx.lineWidth = 1; cx.stroke();
  // an island, where the trail divides
  { const a = [], b = []; for(let i = 0; i <= n; i++){ const x = x0 + i * st, p = plan(x), w = p.fork - p.halfWidth; if(w > 0){ a.push(to(x, p.centre + w)); b.unshift(to(x, p.centre - w)); } } if(a.length > 1){ cx.beginPath(); a.concat(b).forEach((q, i) => i ? cx.lineTo(q[0], q[1]) : cx.moveTo(q[0], q[1])); cx.closePath(); cx.fillStyle = "rgba(9,20,14,.95)"; cx.fill(); } }
  cx.lineJoin = "round"; for(const s of [-1, 1]) line(x => lane(x) + s * plan(x).fork), cx.strokeStyle = "rgba(196,170,124,.35)", cx.lineWidth = Math.max(2, 3 * k), cx.stroke(); line(x => lane(x) - plan(x).fork); cx.strokeStyle = "rgba(196,170,124,.55)"; cx.lineWidth = Math.max(2, 3 * k); cx.stroke();
  cx.fillStyle = "rgba(120,190,205,.8)"; for(const p of puddles()){ if(Math.abs(p.x - S.px) > reach) continue; const q = to(p.x, p.z); cx.beginPath(); cx.arc(q[0], q[1], Math.max(1.2, p.r * k), 0, 7); cx.fill(); }
  // where you have been
  if(trail.length > 1){ cx.beginPath(); trail.forEach((t, i) => { const q = to(t[0], t[1]); i ? cx.lineTo(q[0], q[1]) : cx.moveTo(q[0], q[1]); }); cx.strokeStyle = "rgba(255,233,192,.75)"; cx.lineWidth = 1.2; cx.setLineDash([2, 3]); cx.stroke(); cx.setLineDash([]); }
  // the ground that is already gone, and the dawn line ahead of it
  const L = lethalX(S.t); if(L > S.px - reach){ const a = to(L, S.pz - 400), b = to(L, S.pz + 400), c = to(L - 600, S.pz + 400), e = to(L - 600, S.pz - 400);
    cx.beginPath(); [a, b, c, e].forEach((p, i) => i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1])); cx.closePath(); cx.fillStyle = "rgba(190,62,30,.42)"; cx.fill(); cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); cx.strokeStyle = "rgba(255,120,70,.9)"; cx.lineWidth = 1.5; cx.stroke(); }
  const D = dawnX(S.t); if(Math.abs(D - S.px) < reach){ const a = to(D, S.pz - 400), b = to(D, S.pz + 400); cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); cx.strokeStyle = "rgba(255,214,140,.7)"; cx.lineWidth = 1; cx.setLineDash([5, 4]); cx.stroke(); cx.setLineDash([]); }
  cx.restore();
  // marks: a dot when it is on the map, an arrow on the rim when it is not
  cx.font = "600 8px monospace"; cx.textAlign = "center";
  marks().forEach(m => { const q = to(m.x, m.z), dx = q[0] - R, dy = q[1] - R, r = Math.hypot(dx, dy), col = `rgba(${m.col},1)`; cx.fillStyle = col;
    if(r < R - 9){ cx.beginPath(); cx.arc(q[0], q[1], 3.4, 0, 7); cx.fill(); cx.strokeStyle = col; cx.globalAlpha = .5; cx.beginPath(); cx.arc(q[0], q[1], 6.5, 0, 7); cx.stroke(); cx.globalAlpha = 1; cx.fillText(m.label, q[0], q[1] - 9); }
    else { const a = Math.atan2(dy, dx), e = R - 5; cx.save(); cx.translate(R + Math.cos(a) * e, R + Math.sin(a) * e); cx.rotate(a); cx.beginPath(); cx.moveTo(4, 0); cx.lineTo(-4, -4); cx.lineTo(-4, 4); cx.closePath(); cx.fill(); cx.restore(); } });
  // you
  const y = R * C.centreY; cx.save(); cx.translate(R, y); const g = cx.createRadialGradient(0, 0, 0, 0, 0, 30); g.addColorStop(0, "rgba(255,255,255,.28)"); g.addColorStop(1, "rgba(255,255,255,0)"); cx.fillStyle = g; cx.beginPath(); cx.moveTo(0, 0); cx.arc(0, 0, 30, -Math.PI / 2 - .55, -Math.PI / 2 + .55); cx.fill();
  cx.fillStyle = "#fff"; cx.strokeStyle = "rgba(0,0,0,.6)"; cx.beginPath(); cx.moveTo(0, -6); cx.lineTo(4.4, 5); cx.lineTo(0, 2.6); cx.lineTo(-4.4, 5); cx.closePath(); cx.fill(); cx.stroke(); cx.restore();
  cx.strokeStyle = "rgba(143,198,212,.4)"; cx.lineWidth = 1; cx.beginPath(); cx.arc(R, R, R - 1, 0, 7); cx.stroke();
}
