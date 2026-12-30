// world/sound.js — everything you hear.
//
// It used to be four kinds of filtered noise, and it sounded like it. It is recordings
// now, most of them slowed until they stop being anything you could name, and a score.
// tools/audio/render.py makes every file; assets/audio/README.md says what is in them.
//
//   canopy   air moving through the roof, thickest where the roof is closed
//   life     what lives in the growth: silent ahead of it, and going out as it browns
//   water    what is standing in the hollows, because water arrives at dawn
//   herd     the animals AHEAD on the trail; level and muffling are distance and direction
//   step     his own feet, off the gait phase
//   calls    one thing, some way off, and then nothing for a while. THE GAPS ARE THE POINT:
//            a jungle that never stops is wallpaper, and wallpaper is not frightening.
//   music    a piece, and then a long rest. It never loops.
//
// Everything routes through one duck gain, which the ashwaiter null drives to zero. Near a
// den a world this loud does not get a warning sound; it goes actually silent, score and all.
//
// Math.random() is used for which step and which call. That is deliberate: the world's seeded
// generator is consumed in a fixed order (see main.js) and must not be drawn from here.

let A = null, cfg = null, deps = null;
let ctx = null, dead = false, muted = false;
let master, duck, canopyGain, lifeGain, lifeLow, waterGain, herdGain, herdLow, herdPan, musicGain, filmGain;
const files = {}, buffers = {}, playing = {};

// smoothed values, so nothing jumps between frames
const sm = { canopy: 0, life: 0, lifeHz: 0, water: 0, herd: 0, herdHz: 0, pan: 0, duck: 1, mute: 1 };
let lastStep = null, lastSample = -1, lastCall = -1;
let nextCall = 0, now_ = null, rest = 0, mood = "walk", started = false;

const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
const wrapPi = a => ((a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
// exponential approach: tau is roughly the time to cover most of the distance
const approach = (now, target, dt, tau) => now + (target - now) * (1 - Math.exp(-dt / Math.max(tau, 1e-4)));
const between = r => r[0] + Math.random() * (r[1] - r[0]);

/* ---------- files ----------
   Fetched as soon as the page is up, so the film's score is there when the film is; decoded
   once there is a context to decode them with. A missing file is a missing sound, no more. */
const stamp = new URL(import.meta.url).search;
const get = n => files[n] || (files[n] = fetch(`assets/audio/${n}.mp3${stamp}`).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }));
const load = n => buffers[n] || (buffers[n] = get(n).then(b => new Promise((ok, no) => ctx.decodeAudioData(b.slice(0), ok, no))).then(b => (buffers[n].ready = b)));
const ready = n => buffers[n] && buffers[n].ready;
export function preload(names) { if (typeof fetch === "function") for (const n of names) get(n).catch(() => {}); }

/* ---------- build ----------
   Must be called from inside a user gesture or Chrome refuses to start the context. Any
   failure at all leaves the game running silently: `dead` latches and everything is a no-op. */
export function initAudio(config, d) {
  if (ctx || dead) return;
  try {
    cfg = config; A = config.audio; deps = d;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { dead = true; return; }
    ctx = new AC();
    if (ctx.state === "suspended" && ctx.resume) ctx.resume().catch(() => {});

    const gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
    const low = hz => { const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = hz; return f; };
    // the last thing before the speaker, so that no pile-up of sounds can ever crackle
    const limit = ctx.createDynamicsCompressor ? ctx.createDynamicsCompressor() : null;
    master = gain(A.masterGain);
    if (limit) { limit.threshold.value = -6; limit.ratio.value = 12; limit.attack.value = 0.004; limit.release.value = 0.2; master.connect(limit); limit.connect(ctx.destination); }
    else master.connect(ctx.destination);

    // one gain for the null to pull down; everything audible passes through it
    duck = gain(1); duck.connect(master);

    canopyGain = gain(0); canopyGain.connect(duck);
    lifeLow = low(A.life.lowpassHz); lifeGain = gain(0); lifeLow.connect(lifeGain); lifeGain.connect(duck);
    waterGain = gain(0); waterGain.connect(duck);
    herdLow = low(A.herd.lowpassHz); herdGain = gain(0); herdLow.connect(herdGain);
    herdPan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (herdPan) { herdGain.connect(herdPan); herdPan.connect(duck); }
    else herdGain.connect(duck);   // old Safari: no panner, still audible
    musicGain = gain(A.music.gain); musicGain.connect(duck);
    filmGain = gain(A.music.filmGain); filmGain.connect(duck);

    for (const [n, into] of [["canopy", canopyGain], ["life", lifeLow], ["water", waterGain], ["herd", herdLow]]) bed(n, into);
    for (const n of [...A.foot.samples, ...A.calls.far, ...A.calls.near, "note0", "note1", "note2", "note3", "note4", "count", "moan0", "moan1", "moan2", "moan3", "moan4", "moan5", "open", "calling", "find", "figure", "grave", "walk", "unease", "camp"]) load(n).catch(() => {});
    sm.lifeHz = A.life.lowpassHz; sm.herdHz = A.herd.lowpassHz;
    nextCall = between(A.calls.first); rest = A.music.firstAfter;
  } catch (e) {
    dead = true;
    teardown();
  }
}

// A loop. The files carry a little of their own other end on each side, so that what an
// mp3 does to its edges falls outside the part that repeats.
function bed(name, into) {
  load(name).then(b => {
    const s = ctx.createBufferSource(); s.buffer = b; s.loop = true;
    s.loopStart = A.loopEdge; s.loopEnd = b.duration - A.loopEdge;
    s.connect(into); s.start(0, A.loopEdge + Math.random() * (b.duration - A.loopEdge * 2));
  }).catch(() => {});
}

function teardown() {
  for (const n of [canopyGain, lifeLow, lifeGain, waterGain, herdLow, herdGain, herdPan, musicGain, filmGain, duck, master]) {
    try { if (n) n.disconnect(); } catch (e) {}
  }
  try { if (ctx && ctx.close) ctx.close(); } catch (e) {}
  ctx = null;
}

// One sound, once.
function once(name, { gain = 1, pan = 0, rate = 1, delay = 0, hz = 0, into = null } = {}) {
  const b = ready(name); if (!b || !ctx || dead) return null;
  const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  s.buffer = b; s.playbackRate.value = rate; g.gain.value = gain; let last = g; s.connect(g);
  if (hz) { const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = hz; last.connect(f); last = f; }
  if (p) { p.pan.value = pan; last.connect(p); last = p; }
  last.connect(into || duck); s.start(ctx.currentTime + delay);
  s.onended = () => { try { s.disconnect(); g.disconnect(); last.disconnect(); } catch (e) {} };
  return { s, g };
}

/* ---------- the score ---------- */
function stopPiece(p, seconds) {
  if (!p) return;
  try { const t = ctx.currentTime; p.g.gain.cancelScheduledValues(t); p.g.gain.setValueAtTime(p.g.gain.value, t); p.g.gain.linearRampToValueAtTime(0.0001, t + seconds); p.s.stop(t + seconds + 0.05); } catch (e) {}
}
// Something has happened: this piece, now, over whatever was playing.
export function cue(name) {
  if (!ctx || dead || !ready(name)) return;
  try {
    const M = A.music;
    if (M.stings.includes(name)) { once(name, { into: musicGain }); return; }
    if (now_ && now_.name === name) return;
    stopPiece(now_, M.crossfade);
    const p = once(name, { into: musicGain }); if (!p) return;
    p.name = name; now_ = p; const over = p.s.onended; p.s.onended = () => { over(); if (now_ === p) { now_ = null; rest = between(M.rest); } };
  } catch (e) {}
}
// What the quiet will be broken by next time.
export function setMood(name) { mood = name; }

// The film's own piece, cut to it. If it is still arriving, it joins in at the right place.
export function playFilm() {
  if (!ctx || dead) return;
  const from = ctx.currentTime, id = playing.film = {};
  load("film").then(b => {
    if (playing.film !== id) return;
    const s = ctx.createBufferSource(), g = ctx.createGain(), late = ctx.currentTime - from;
    s.buffer = b; g.gain.value = 1; s.connect(g); g.connect(filmGain); s.start(0, Math.min(late, b.duration - 0.1)); id.p = { s, g };
  }).catch(() => {});
}
// Cut short, it goes; finished, its last note is left to die away on its own.
export function stopFilm(skipped) { const id = playing.film; playing.film = null; if (id && id.p && skipped) stopPiece(id.p, A.music.skipFade); }

/* ---------- per frame ---------- */
export function updateAudio(S, dt) {
  if (!ctx || dead) return;
  try {
    const step = Math.min(dt, 0.1);   // a long stall must not snap every level

    // --- the null. Read from S, where compass.drawSound() already put it, so the
    // strip on the HUD and the ears can never disagree. ---
    const nul = clamp01(S.null_ || 0);
    sm.duck = approach(sm.duck, Math.pow(1 - nul, A.null.curve) * (1 - (S.hush || 0) * A.hush), step, A.smoothing.null);
    sm.mute = approach(sm.mute, muted ? 0 : 1, step, A.smoothing.mute);
    duck.gain.value = sm.duck;
    master.gain.value = A.masterGain * sm.mute;

    // --- what the jungle around the player is doing, as the compass strip computed it ---
    const field = deps.getSoundfield ? deps.getSoundfield() : null;
    const canopy = field ? clamp01(field.canopy) : 0;
    const growth = field ? clamp01(field.growth) : 0;
    const wet = field ? clamp01(field.wet) : 0;
    const wt = S.animT === undefined ? S.t : S.animT;

    // --- canopy: two slow sines against each other, so the roof is never quite still ---
    const C = A.canopy;
    const gust = 1 + C.gustDepth * (0.6 * Math.sin(wt * C.gustRate * 6.28318) + 0.4 * Math.sin(wt * C.gustRate * C.gustBeatRatio + 1));
    sm.canopy = approach(sm.canopy, C.gain * (C.floor + (1 - C.floor) * Math.pow(canopy, C.curve)) * gust, step, A.smoothing.canopy);
    canopyGain.gain.value = Math.max(0, sm.canopy);

    // --- life: where you are in the ONE DAY ---
    const L = A.life;
    sm.life = approach(sm.life, L.gain * Math.pow(growth, L.curve) * (L.canopyFloor + (1 - L.canopyFloor) * canopy), step, A.smoothing.life);
    sm.lifeHz = approach(sm.lifeHz, L.lowpassHz + L.lowpassSpreadHz * growth, step, A.smoothing.life);
    lifeGain.gain.value = Math.max(0, sm.life);
    lifeLow.frequency.value = Math.max(200, sm.lifeHz);

    // --- water: standing in the hollows, since the dawn just went through ---
    sm.water = approach(sm.water, A.water.gain * Math.pow(wet, A.water.curve), step, A.smoothing.water);
    waterGain.gain.value = sm.water;

    // --- herd: the same bearing and amplitude the strip drew. A panner cannot tell
    // dead-ahead from dead-behind, so being behind you muffles them instead. ---
    const H = A.herd;
    const amp = field ? clamp01(field.herdAmp) : 0;
    const behind = field ? field.herdAhead === false : false;
    sm.herd = approach(sm.herd, H.gain * Math.pow(amp, H.curve), step, A.smoothing.herd);
    sm.herdHz = approach(sm.herdHz, (H.lowpassHz + H.lowpassSpreadHz * amp) * (behind ? H.behindLowpassMul : 1), step, A.smoothing.herd);
    herdGain.gain.value = Math.max(0, sm.herd);
    herdLow.frequency.value = Math.max(30, sm.herdHz);
    if (herdPan && field) {
      // same convention as the compass: positive is to the right of where you look
      sm.pan = approach(sm.pan, Math.sin(wrapPi(field.herdAngle - S.camYaw)), step, A.smoothing.pan);
      herdPan.pan.value = sm.pan;
    }

    // --- one thing, some way off ---
    if (S.started && (nextCall -= step) <= 0) { nextCall = between(A.calls.every); if (growth > A.calls.needsGrowth) call(); }

    // --- the score: a piece, and then a rest ---
    if (S.started && !now_ && !S.ended && (rest -= step) <= 0) { rest = A.music.retry; cue(mood); }

    // --- footfalls, off the gait phase: two per cycle, on the foot ---
    if (S.speed > A.foot.minSpeed) {
      const idx = Math.floor((S.bob - A.foot.phaseOffset) / Math.PI);
      if (lastStep === null) lastStep = idx;          // re-sync, never fire a backlog
      else if (idx > lastStep) { lastStep = idx; footfall(S.speed > cfg.gait.runThreshold); }
    } else lastStep = null;
  } catch (e) {
    dead = true;   // never let audio break the frame loop
  }
}

const pick = (list, not) => { let i = Math.floor(Math.random() * list.length); if (i === not) i = (i + 1) % list.length; return i; };

// Never the same step twice running, and no two at quite the same speed.
function footfall(running) {
  const F = A.foot; lastSample = pick(F.samples, lastSample);
  once(F.samples[lastSample], { gain: (running ? F.runGain : F.walkGain) * (1 - F.variation + Math.random() * F.variation * 2), rate: 1 - F.variation * 0.6 + Math.random() * F.variation * 1.2, pan: (lastStep % 2 ? 1 : -1) * F.pan });
}

function call() {
  const C = A.calls, close = Math.random() < C.nearChance, list = close ? C.near : C.far; lastCall = pick(list, lastCall);
  const side = Math.random() < 0.5 ? -1 : 1;
  once(list[lastCall], { gain: (close ? C.nearGain : C.farGain) * (0.5 + Math.random() * 0.5), pan: side * (0.35 + Math.random() * 0.6), rate: 0.88 + Math.random() * 0.24 });
}

/* ---------- for the traces ---------- */
// The four notes, sung by nothing he can see.
export function phrase(gain, pan) { if (!muted) try { once("calling", { gain, pan }); } catch (e) {} }
// One note of the five. His own are plainer and closer than theirs.
export function note(i, gain, pan, his) { if (!muted) try { once("note" + i, { gain, pan, hz: his ? 2600 : 0 }); } catch (e) {} }
// Somebody counting, under the ground.
export function fire(gain = 1, hz = 0) { if (!muted && ctx && !dead) load("fire").then(() => once("fire", { gain: A.fire * gain, hz })).catch(() => {}); }
export function ash() { if (!muted && ctx && !dead) try { const b = ctx.createBuffer(1, ctx.sampleRate * 2.6, ctx.sampleRate), x = b.getChannelData(0); let v = 0; for (let i = 0; i < x.length; i++) { const k = i / x.length; v += (Math.random() * 2 - 1 - v) * 0.35; x[i] = (v + (Math.random() < 0.004 ? (Math.random() - 0.5) * 1.6 : 0)) * Math.sin(Math.PI * Math.pow(k, 0.6)); } const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; f.type = "bandpass"; f.frequency.value = 1900; f.Q.value = 0.5; g.gain.value = A.ash; s.connect(f); f.connect(g); g.connect(duck); s.start(); } catch (e) {} }
// Going down a bank on his back: earth and leaves. Returns { level, stop }, or nothing.
export function scrape() { if (muted || !ctx || dead) return null; try { const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), x = b.getChannelData(0); let v = 0; for (let i = 0; i < x.length; i++) { v += (Math.random() * 2 - 1 - v) * 0.3; x[i] = v + (Math.random() < 0.002 ? (Math.random() - 0.5) * 1.4 : 0); } const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; s.loop = true; f.type = "bandpass"; f.frequency.value = 500; f.Q.value = 0.4; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(duck); s.start(); return { level: k => { g.gain.setTargetAtTime(A.scrape * Math.min(1, k), ctx.currentTime, 0.08); f.frequency.setTargetAtTime(420 + 900 * k, ctx.currentTime, 0.1); }, stop: () => { g.gain.setTargetAtTime(0, ctx.currentTime, 0.15); s.stop(ctx.currentTime + 1); } }; } catch (e) { return null; } }
const noise = (sec, k, spit) => { const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), x = b.getChannelData(0); let v = 0; for (let i = 0; i < x.length; i++) { v += (Math.random() * 2 - 1 - v) * k; x[i] = v + (Math.random() < spit ? (Math.random() - 0.5) * 1.5 : 0); } return b; };
const live = () => !muted && ctx && !dead;
const burst = (buf, hz, q, gain, shape, pan = 0, delay = 0) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), at = ctx.currentTime + delay; s.buffer = buf; f.type = "bandpass"; f.frequency.value = hz; f.Q.value = q; g.gain.setValueAtTime(0.0001, at); for (const [t, v] of shape) g.gain.linearRampToValueAtTime(Math.max(0.0001, v * gain), at + t); s.connect(f); f.connect(g); if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); p.connect(duck); } else g.connect(duck); s.start(at); };
// All of it burning at once, a long way up. Returns { level, stop }, or nothing.
export function roar() { if (!live()) return null; try { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise(4, 0.12, 0.0016); s.loop = true; f.type = "lowpass"; f.frequency.value = 260; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(duck); s.start(); return { level: k => { k = Math.max(0, Math.min(1, k)); g.gain.setTargetAtTime(A.roar * k * k, ctx.currentTime, 0.3); f.frequency.setTargetAtTime(200 + 1900 * k * k, ctx.currentTime, 0.4); }, stop: () => { g.gain.setTargetAtTime(0, ctx.currentTime, 0.7); s.stop(ctx.currentTime + 4); } }; } catch (e) { return null; } }
// A stem coming up through ash. A lamp being lit, some way ahead. A cup being put down.
export function sprout(gain) { if (live() && gain > 0) try { burst(noise(0.5, 0.5, 0.012), 500 + Math.random() * 1500, 1.2, A.sprout * gain * (0.5 + Math.random()), [[0.02, 1], [0.12, 0.3], [0.3 + Math.random() * 0.15, 0]], Math.random() * 1.8 - 0.9); } catch (e) {} }
export function strike(gain) { if (live()) try { burst(noise(0.9, 0.7, 0.004), 3200, 0.8, A.strike * gain, [[0.01, 1], [0.09, 0.4], [0.7, 0]]); } catch (e) {} }
export function cup(pan) { if (live()) try { const at = ctx.currentTime, out = ctx.createGain(); out.gain.value = A.cup; if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan || 0)); out.connect(p); p.connect(duck); } else out.connect(duck); for (const [t0, k] of [[0, 1], [0.11, 0.35]]) for (const [hz, v, len] of [[1180, 0.5, 0.16], [2630, 0.32, 0.10], [4210, 0.14, 0.06], [310, 0.8, 0.07]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = hz; g.gain.setValueAtTime(0.0001, at + t0); g.gain.linearRampToValueAtTime(v * k, at + t0 + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, at + t0 + len); o.connect(g); g.connect(out); o.start(at + t0); o.stop(at + t0 + len + 0.02); } } catch (e) {} }
export function count(gain, pan) { if (!muted) try { once("count", { gain, pan, rate: 0.96 + Math.random() * 0.08 }); } catch (e) {} }
// What is left of somebody's voice.
export function moan(k, gain, pan) { if (!muted) try { once("moan" + k, { gain, pan, rate: 0.93 + Math.random() * 0.12, hz: 700 + 2600 * gain }); } catch (e) {} }
// Feet that are not lifted: a step, and the other one dragged up to it through the leaves.
export function shuffle(gain, pan, n) { if (live()) try { let at = 0; for (let i = 0; i < n; i++) { lastSample = pick(A.foot.samples, lastSample); once(A.foot.samples[lastSample], { gain: gain * 0.9, delay: at, rate: 0.7 + Math.random() * 0.1, hz: 950, pan }); burst(noise(0.8, 0.55, 0.010), 900 + Math.random() * 500, 0.7, gain * 0.55, [[0.10, 0.5], [0.34, 1], [0.44, 0.15], [0.70, 0]], pan, at + 0.30); at += 1.05 + Math.random() * 0.45; } } catch (e) {} }
// Something going away through the growth, fast.
export function scurry(gain, pan) { if (live()) try { burst(noise(1.6, 0.6, 0.02), 1900, 0.5, gain * 0.8, [[0.05, 1], [0.35, 0.7], [0.9, 0.35], [1.5, 0]], pan); for (let i = 0; i < 8; i++) { lastSample = pick(A.foot.samples, lastSample); once(A.foot.samples[lastSample], { gain: gain * (1 - i * 0.11), delay: 0.05 + i * 0.15 + Math.random() * 0.03, rate: 1.05 + Math.random() * 0.15, hz: 1500 - i * 110, pan }); } } catch (e) {} }
// One footfall that is not his, some way behind him.
export function stepBehind(delay, gain) { if (!muted) try { lastSample = pick(A.foot.samples, lastSample); once(A.foot.samples[lastSample], { gain, delay, rate: 0.86, hz: 900, pan: 0 }); } catch (e) {} }

/* ---------- for the supper (game/supper.js) ----------
   While the jungle is hushed `duck` is all but shut, and everything that goes through it with it. These do not. */
export const need = list => { if (ctx && !dead) for (const n of list) load(n).catch(() => {}); };
export function play(name, o = {}) { if (live()) try { return once(name, { ...o, into: master }); } catch (e) {} return null; }
export function fade(p, seconds) { stopPiece(p, seconds); }
// nothing from the score for a while
export function holdScore(seconds) { try { stopPiece(now_, 2.5); now_ = null; } catch (e) {} rest = seconds; }
// one sound that goes on under everything until it is let go: how loud, and how long to get there
let droning = null;
export function drone(name, level, seconds) {
  if (!ctx || dead) return; const go = () => { const t = ctx.currentTime, g = droning.g.gain; g.cancelScheduledValues(t); g.setValueAtTime(Math.max(.0001, g.value), t); g.linearRampToValueAtTime(Math.max(.0001, level), t + seconds); };
  try { if (!droning && level > .001) { const p = once(name, { gain: .0001, into: master }); if (!p) return; p.s.loop = true; droning = p; } if (!droning) return; go(); if (level <= .001) { const p = droning; droning = null; p.s.stop(ctx.currentTime + seconds + .1); } } catch (e) {}
}
// Somebody speaking. Everything else gets out of the way until they have finished. Resolves
// to { stop, level } or to nothing; `began` is told how long it is the moment it starts.
export function voiceOver(name, began) {
  if (!ctx || dead) return Promise.resolve(null);
  return fetch(`assets/voice/${name}.mp3${stamp}`).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(b => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no))).then(b => {
    const s = ctx.createBufferSource(), g = ctx.createGain(), an = ctx.createAnalyser(), d = new Uint8Array(256), t = ctx.currentTime, V = A.voice, hush = v => { const n = ctx.currentTime; for (const [k, base] of [[musicGain, A.music.gain]]) { k.gain.cancelScheduledValues(n); k.gain.setValueAtTime(k.gain.value, n); k.gain.linearRampToValueAtTime(base * v, n + V.fade); } };
    an.fftSize = 256; s.buffer = b; g.gain.value = V.gain; s.connect(g); g.connect(an); an.connect(duck); s.start(t); hush(V.hush); let over = false;
    const stop = () => { if (over) return; over = true; hush(1); stopPiece({ s, g }, 0.35); }; s.onended = () => { if (!over) { over = true; hush(1); } };
    if (began) began(b.duration);
    return { stop, level: () => { if (over) return 0; an.getByteTimeDomainData(d); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v - 128)); return Math.min(1, m / 60); } };
  }).catch(() => null);
}

export function toggleMute() {
  if (!ctx || dead) return;
  muted = !muted;
}

export function isMuted() { return muted; }
