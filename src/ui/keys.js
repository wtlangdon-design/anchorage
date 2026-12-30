// ui/keys.js — telling somebody at a computer which keys there are.
//
// Three things. A row of buttons at the foot of the screen, each with its key on it, that can be
// clicked; one lights when there is something new behind it. A line when he first stands up, saying
// how to move, each part of which goes once he has done it. And H, a page with all of it. A phone has
// its own buttons (ui/touch.js) and sees none of this. The words are story.ui.keys.
let S, T, C, actions, showMsg, on = false, row = null, teach = null, seen = null, from = null, left = 0;
const cap = k => `<kbd>${k}</kbd>`;
export function initKeys(config, story, deps){
  ({ S, actions, showMsg } = deps); C = config.keys; T = story.ui.keys; on = !deps.mobile; if(!on) return;
  row = document.createElement("div"); row.id = "dock"; const go = { chart: actions.openChart, log: actions.openLog, report: actions.transmit, help: openKeys };
  T.dock.forEach(d => { const b = document.createElement("button"); b.type = "button"; b.dataset.k = d.id; b.innerHTML = cap(d.key) + `<span>${d.label}</span>`; b.onclick = () => { b.blur(); if(!document.querySelector(".overlay.on")) go[d.id](); }; row.appendChild(b); });
  teach = document.createElement("div"); teach.id = "teach"; T.teach.forEach(d => { const e = document.createElement("div"); e.dataset.k = d.id; e.innerHTML = d.keys.map(cap).join("") + `<span>${d.label}</span>`; teach.appendChild(e); });
  document.getElementById("hud").append(row, teach); left = C.teachSeconds;
  setInterval(() => { if(document.querySelector("#logbook.on")) seen = S.log.length; }, 250);      // the world stands still while a page is open, so this cannot wait for it
}
export function openKeys(){ if(!on) return; showMsg(`<h1>${T.title}</h1><div class="keylist">${T.all.map(d => `<div>${d.keys.map(cap).join("")}</div><div>${d.label}</div>`).join("")}</div><button id="ky-on">${T.close}</button>`); document.getElementById("ky-on").onclick = () => document.getElementById("msg").classList.remove("on"); }
const learnt = k => { const e = teach && teach.querySelector(`[data-k=${k}]`); if(e) e.classList.add("done"); };
export function updateKeys(dt){
  if(!on || !S.started) return;
  // the logbook lights when a page has gone into it that he has not opened it to see
  const n = S.log.length, b = row.querySelector("[data-k=log]"); if(seen === null || n < seen) seen = n; b.classList.toggle("new", n > seen);
  if(!teach) return; if(!from) from = { x: S.px, z: S.pz, yaw: S.camYaw, pitch: S.camPitch, turned: 0 };
  teach.classList.add("on"); left -= Math.min(dt, .1);
  if(Math.hypot(S.px - from.x, S.pz - from.z) > C.walked) learnt("walk"); if(Math.abs(S.camYaw - from.yaw) > C.turned) learnt("turn"); if(Math.abs(S.camPitch - from.pitch) > .03) learnt("look");
  if(left < 0 || !teach.querySelector("div:not(.done)")){ const e = teach; teach = null; e.classList.remove("on"); setTimeout(() => e.remove(), 1500); }
}
