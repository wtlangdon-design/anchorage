// ui/disc.js — a voice, cut into metal.
//
// The Meridian kept its logs the way you keep something you expect to outlive its reader: a
// palm-sized plate of hull metal with one spiral groove in it. The suit runs a light round the
// groove and the groove is the voice. This draws the plate, runs the light, plays the sound
// (assets/voice), and brings the words up as they are said. With no recording there is still
// the light and the words, so nothing is lost by a file being missing, or by a muted phone.
let story, sound, root, cv, cx, body, head, now = null, index = null;
const stamp = new URL(import.meta.url).search;

export function initDisc(config, st, deps){
  story = st; sound = deps.sound; root = document.getElementById("disc"); if(!root) return;
  cv = root.querySelector("canvas"); cx = cv.getContext("2d"); body = root.querySelector(".words"); head = root.querySelector(".head");
  root.querySelector("button").onclick = close;
  fetch("assets/voice/index.json?v=62" + stamp).then(r => r.json()).then(j => { index = j; }).catch(() => { index = {}; });
}
// { voice, kicker, title, sub, paragraphs, hue, button, onClose }
export function playDisc(o){
  if(!root) return false;
  const mark = (index && index[o.voice]) || null, n = o.paragraphs.length, long = o.paragraphs.map(p => p.replace(/<[^>]+>/g, "").length), sum = long.reduce((a, b) => a + b, 0) || 1;
  now = { o, t: 0, seconds: mark ? mark.seconds : Math.max(8, sum * .052), at: mark ? mark.at : null, sum, long, voice: null, seed: [...(o.title || "x")].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7) };
  head.innerHTML = `<div class="lab">${o.kicker || ""}</div><h1>${o.title || ""}</h1><h2>${o.sub || ""}</h2>`;
  body.innerHTML = o.paragraphs.map(p => `<p class="body">${p}</p>`).join(""); body.scrollTop = 0; root.querySelector("button").textContent = o.button || story.ui.closeButton;
  root.classList.add("on");
  if(o.voice && sound) sound.voiceOver(o.voice, d => { if(!now || now.o !== o) return; now.t = 0; if(d) now.seconds = d; }).then(v => { if(now && now.o === o) now.voice = v; else if(v) v.stop(); });
  last = performance.now(); requestAnimationFrame(frame); return true;
}
function close(){
  if(!now) return; const o = now.o; if(now.voice) now.voice.stop(); now = null; root.classList.remove("on"); if(o.onClose) o.onClose();
}
let last = 0;
function frame(t){
  if(!now) return; if(!root.classList.contains("on")){ close(); return; }      // Escape
  const dt = Math.min(.25, (t - last) / 1000); last = t; now.t += dt;
  const k = Math.min(1, now.t / now.seconds), ps = body.children; let run = 0, latest = null;
  for(let i = 0; i < ps.length; i++){ const at = now.at ? now.at[i] : now.seconds * run / now.sum; run += now.long[i]; const on = now.t >= at; if(on && !ps[i].classList.contains("on")){ ps[i].classList.add("on"); latest = ps[i]; } }
  if(latest) latest.scrollIntoView({ block: "nearest", behavior: "smooth" });
  draw(k, now.t); requestAnimationFrame(frame);
}
function draw(k, t){
  const css = cv.clientWidth, d = Math.min(2, devicePixelRatio || 1); if(!css) return; if(cv.width !== Math.round(css * d) || cv.height !== cv.width) cv.width = cv.height = Math.round(css * d);
  const R = css / 2, r1 = R * .93, r0 = R * .26, turns = 15, warm = now.o.hue || "255,205,140"; cx.setTransform(d, 0, 0, d, 0, 0); cx.clearRect(0, 0, css, css); cx.translate(R, R);
  let g = cx.createRadialGradient(-R * .35, -R * .45, R * .1, 0, 0, R); g.addColorStop(0, "#8d8f8c"); g.addColorStop(.45, "#55585a"); g.addColorStop(1, "#24272a"); cx.beginPath(); cx.arc(0, 0, R * .975, 0, 7); cx.fillStyle = g; cx.fill(); cx.strokeStyle = "rgba(230,232,226,.35)"; cx.lineWidth = 1.2; cx.stroke();
  // the sheen of cut metal, which stays where the light is while the plate turns under it
  if(cx.createConicGradient){ const c = cx.createConicGradient(-.7, 0, 0); for(const [a, v] of [[0, .22], [.07, 0], [.25, .02], [.45, .16], [.53, 0], [.8, .02], [1, .22]]) c.addColorStop(a, `rgba(255,250,235,${v})`); cx.beginPath(); cx.arc(0, 0, r1, 0, 7); cx.fillStyle = c; cx.fill(); }
  cx.save(); cx.rotate(t * .55);
  const S = now.seed, N = turns * 150, at = i => { const u = i / N, a = u * turns * 6.28318, w = Math.sin(i * .71 + S) * Math.sin(i * .137 + S * .3) * Math.sin(i * .031 + S * .7), r = r1 + (r0 - r1) * u + w * (r1 - r0) / turns * .33; return [Math.cos(a) * r, Math.sin(a) * r]; };
  cx.lineWidth = .8; cx.strokeStyle = "rgba(10,12,14,.75)"; cx.beginPath(); for(let i = 0; i <= N; i++){ const p = at(i); i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1]); } cx.stroke();
  const e = Math.floor(N * k); if(e > 1){ cx.lineWidth = 1.1; cx.strokeStyle = `rgba(${warm},.55)`; cx.beginPath(); for(let i = 0; i <= e; i++){ const p = at(i); i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1]); } cx.stroke(); }
  // a small notch, so that it can be seen to turn
  cx.fillStyle = "rgba(8,9,10,.9)"; cx.beginPath(); cx.arc(R * .13, 0, R * .022, 0, 7); cx.fill();
  const p = at(e), lv = now.voice && now.voice.level ? now.voice.level() : .35 + .3 * Math.sin(t * 9); g = cx.createRadialGradient(p[0], p[1], 0, p[0], p[1], R * (.10 + lv * .22)); g.addColorStop(0, `rgba(255,250,235,${k < 1 ? .95 : .2})`); g.addColorStop(.2, `rgba(${warm},${k < 1 ? .6 : .1})`); g.addColorStop(1, `rgba(${warm},0)`); cx.globalCompositeOperation = "lighter"; cx.fillStyle = g; cx.beginPath(); cx.arc(p[0], p[1], R * .35, 0, 7); cx.fill(); cx.restore();
  cx.beginPath(); cx.arc(0, 0, R * .045, 0, 7); cx.fillStyle = "#0b0d0f"; cx.fill();
}
export const playing = () => !!now;
