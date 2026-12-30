// game/notes.js — what he makes of it. Twice on this world he stops and writes down what he thinks is
// going on: once when it does not add up, and once when he has watched the fire put somebody back.
//
// He only ever reasons from what he has seen; a paragraph with a `needs` is left out unless he has read
// that record. He gets the rule right. He does not see who else it is about, and nothing here says so.
// The words are story.notes, where along the trail is config.notes.
let S, C, T, showMsg, file, crossed, done = {}, wait = 0;
export function initNotes(config, story, deps){ ({ S, showMsg, file, crossed } = deps); C = config.notes; T = story.notes; done = {}; wait = 0; }
const has = k => S.log.some(e => e.name === k);
export function page(id){ return T[id].body.filter(p => typeof p === "string" || has(p.needs)).map(p => typeof p === "string" ? p : p.text); }
export function updateNotes(dt){
  if(!C) return;
  for(const id of ["first", "second"]) if(!done[id] && S.px > C[id] && (id !== "second" || crossed())){
    if(S.quiet > .2 || S.hush > .3 || S.surveying || (wait += dt) < C.pause) return;
    done[id] = true; wait = 0; const body = page(id); file(T[id].title, T.kind, body.join(" "), S.px, S.pz);
    showMsg(`<div class="sub">${T.kicker}</div><h1>${T[id].title}</h1>${body.map(p => `<p class="body">${p}</p>`).join("")}<button id="nt-on">${T.button}</button>`); document.getElementById("nt-on").onclick = () => document.getElementById("msg").classList.remove("on"); return; }
}
export const memo = () => done;
export function recall(o){ done = o || {}; }
