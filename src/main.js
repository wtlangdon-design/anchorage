// main.js — bootstrap, wiring, and the game loop. This is the ONLY place the
// modules are assembled, and the ONLY place that decides the order the seeded PRNG
// is consumed in. See HANDOFF's "THE TRAP": the whole world is one mulberry stream,
// and if these build calls happen in any other order every rock, hill, den, grass
// blade and strider lands somewhere else. The order below is the reference's order,
// exactly.
//
// Load-time draw order (must not change):
//   initNoise(seed)      -> draw-set #1: the 255-swap permutation table
//   fauna.buildDens()    -> draw-set #2: 52 draws (26 dens x, then z)
//   then init(), in this sequence, each drawing exactly what the reference did:
//     buildSky, buildTerrain, buildFarHills, buildGrass(->refill),
//     buildStriders, buildPlaces, buildPlayer, buildHands, buildDust, buildGlare
// Runtime draws (grass refills, the naming placeholder) come off the SAME stream,
// so preserving the load order preserves them too.

import { initNoise, rand, fbm } from "./world/noise.js?v=63";
import { initClimate, dawnX, tempAt, lostAtT } from "./world/climate.js?v=63";
import * as terrain from "./world/terrain.js?v=63";
import * as sky from "./world/sky.js?v=63";
import * as grass from "./world/grass.js?v=63";
import * as plants from "./world/plants.js?v=63";
import * as jungle from "./world/jungle.js?v=63";
import * as minimap from "./ui/minimap.js?v=63";
import * as floor from "./world/floor.js?v=63";
import * as lens from "./world/lens.js?v=63";
import * as creatures from "./world/creatures.js?v=63";
import * as opening from "./ui/opening.js?v=63";
import * as debug from "./ui/debug.js?v=63";
import * as fauna from "./world/fauna.js?v=63";
import * as props from "./world/props.js?v=63";
import * as sound from "./world/sound.js?v=63";
import * as traces from "./game/traces.js?v=63";
import * as gates from "./game/gates.js?v=63";
import * as disc from "./ui/disc.js?v=63";
import * as air from "./world/air.js?v=63";
import * as fire from "./world/fire.js?v=63";
import * as discs from "./game/discs.js?v=63";
import * as homeward from "./game/homeward.js?v=63";
import * as save from "./game/save.js?v=63";
import * as camp from "./game/camp.js?v=63";
import * as soft from "./world/soft.js?v=63";
import * as slide from "./player/slide.js?v=63";
import * as mirror from "./game/mirror.js?v=63";
import * as crossing from "./game/crossing.js?v=63";
import * as worn from "./game/worn.js?v=63";
import * as notes from "./game/notes.js?v=63";
import * as keysUi from "./ui/keys.js?v=63";
import * as click from "./ui/click.js?v=63";
import * as lamps from "./game/lamps.js?v=63";
import * as surveys from "./game/surveys.js?v=63";
import * as camps from "./game/camps.js?v=63";
import * as supper from "./game/supper.js?v=63";
import * as tent from "./game/tent.js?v=63";
import * as burrow from "./game/burrow.js?v=63";
import * as pit from "./game/pit.js?v=63";
import * as shelter from "./game/shelter.js?v=63";
import * as chairs from "./game/chair.js?v=63";
import * as last_ from "./game/last.js?v=63";
import * as road from "./game/road.js?v=63";
import * as sleeper from "./game/sleeper.js?v=63";
import * as faces from "./game/faces.js?v=63";
import * as ahead from "./game/ahead.js?v=63";
import * as rocks from "./world/solid.js?v=63";
import * as parting from "./game/parting.js?v=63";
import * as lamp from "./world/lamp.js?v=63";
import * as textures from "./world/textures.js?v=63";
import { applyWorldScale } from "./world/scale.js?v=63";
import { initGait, poseFor } from "./player/gait.js?v=63";
import * as rig from "./player/rig.js?v=63";
import * as controller from "./player/controller.js?v=63";
import * as suit from "./player/suit.js?v=63";
import * as clock from "./game/clock.js?v=63";
import * as manifest from "./game/manifest.js?v=63";
import * as story from "./game/story.js?v=63";
import * as hud from "./ui/hud.js?v=63";
import * as compass from "./ui/compass.js?v=63";
import * as chart from "./ui/chart.js?v=63";
import * as panels from "./ui/panels.js?v=63";
import * as touch from "./ui/touch.js?v=63";

const THREE = window.THREE;

let renderer, scene, cam, sun, fills = null;
let config, story_data, S, SUNDIR;
let SUN_COS = 1, SUN_SIN = 0;
let onMobile = false;
const SUN_D = 520;

boot();

async function boot() {
  if (!THREE) return; // the inline fallback in index.html already handled this
  [config, story_data] = await Promise.all([
    fetch("content/config.json?v=63").then(r => r.json()),
    fetch("content/story.json?v=63").then(r => r.json())
  ]);
  // resize the world before anything reads a number out of the config. every
  // module below goes on reading plain values and never learns this happened.
  applyWorldScale(config);
  // ?look=old shows the picture as it was before build 38, to hold the two up side by side
  if (/[?&]look=old/.test(location.search)) { config.jungle.scans.on = false; config.soft.strength = 0; config.jungle.smoothEdges = false; config.lens.sharpen = 0; config.mobile.stillPixelRatio = config.mobile.maxPixelRatio; config.mobile.lensSamples = 2; }
  await creatures.loadCreatures(THREE, "?v=" + String(config.buildStamp || "").replace(/\D+/g, "")); await plants.loadPlants(THREE, config, "?v=" + String(config.buildStamp || "").replace(/\D+/g, ""));
  init();
}

function init() {
  // ---- renderer / scene / camera (ref 353-364) ----
  renderer = new THREE.WebGLRenderer({ antialias: true });
  // A phone reports 3x and will melt trying to honour it, so the cap is hard and
  // it is decided before anything is drawn rather than after a stutter.
  renderer.setPixelRatio(Math.min(devicePixelRatio, config.render.maxPixelRatio));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = config.render.toneMappingExposure;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.appendChild(renderer.domElement);
  renderer.domElement.style.position = "fixed"; renderer.domElement.style.inset = "0";
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(Number(config.render.fogColour), config.render.fogDensity);
  const camCfg = config.player.camera;
  // far follows the fog down. Under FogExp2 at 0.055 nothing past ~40 m contributes a
  // pixel, so a 9 km far plane was 9 km of depth precision and frustum spent on
  // geometry the fog had already eaten.
  cam = new THREE.PerspectiveCamera(camCfg.fov, innerWidth / innerHeight, camCfg.near, camCfg.far);
  SUNDIR = config.world.sunDirection;
  const elev = (config.world.sunElevationDeg || 0) * Math.PI / 180;
  SUN_COS = Math.cos(elev); SUN_SIN = Math.sin(elev);

  // ---- game state S (ref 337-346), seeded from config ----
  // The chart's seen-grid is rectangular now, because the world is a strip. Index
  // order is ix*GWZ + iz, and ui/chart.js must agree — it does, in one place each.
  const CELL = config.world.chartCell;
  const GWX = Math.ceil((config.world.lengthX || config.world.size) / CELL);
  const GWZ = Math.ceil((config.world.widthZ || config.world.size) / CELL);
  const sp = config.player.spawn;
  S = {
    // t is MISSION time and does not advance until the clock starts; animT is the
    // wall clock and always does. game/clock.js owns both — nothing else in the
    // codebase may add to S.t, and clock.test.js fails if anything tries.
    t: 0, animT: 0, clockStarted: false, clockStartReason: null,
    integrity: 100, water: 100, oxy: 100,
    px: sp.x, pz: sp.z, heading: Math.PI, speed: 0,
    camYaw: camCfg.startYaw, camPitch: camCfg.startPitch, fp: true,
    name: "", ship: "", planet: "",
    log: [], started: false, dead: false, mouse: false, ended: false,
    seen: new Uint8Array(GWX * GWZ), seenCount: 0,
    surveying: null, progress: 0, null_: 0, bob: 0, grassAt: -9999, knowTruth: false, shade: 0
  };

  // Work out what we are running on before anything is sized or built. The
  // controls are the same code either way — Pointer Events — so this only decides
  // what is shown and how much of the world is drawn.
  onMobile = touch.initTouch(config, story_data, {
    S, controller,
    actions: {
      interact, openChart: chart.openChart, openLog: panels.openLog,
      transmit: () => homeward.write(), toggleMute: sound.toggleMute, toggleFps: hud.toggleFps,
      toggleDebug: () => debug.toggleDebug()
    }
  });
  if (onMobile) {
    renderer.setPixelRatio(Math.min(devicePixelRatio, config.mobile.stillPixelRatio));
    if (config.mobile.disableShadows) renderer.shadowMap.enabled = false;
    scene.fog.density *= config.mobile.fogDensityMultiplier;
    config.fire.extra = config.mobile.fireExtra;
    config.ground.puddle.everyFrames = config.mobile.puddleFrames;      // a new reflection every so many frames
  }
  lens.initLens(config, { THREE, renderer, phone: onMobile, share: Math.min(1, config.mobile.maxPixelRatio / renderer.getPixelRatio()) });

  // ---- pure cores ----
  initClimate(config.climate);
  clock.initClock(config, story_data, { S });
  initGait(config.gait);
  // must come before any build: the modules paint their maps as they build.
  // Textures use their own hash, never the world PRNG, so this cannot disturb
  // the draw order below.
  textures.initTextures(THREE, config, { maxAnisotropy: renderer.capabilities.getMaxAnisotropy() });

  // ---- module init (no PRNG draws happen here; each just stashes what it needs) ----
  const worldDeps = { THREE, scene, cam, S, rand, fbm, heightAt: terrain.heightAt, dawnX, tempAt };
  terrain.initTerrain(config, story_data, worldDeps);
  sky.initSky(config, story_data, worldDeps);
  grass.initGrass(config, story_data, worldDeps);
  rocks.initSolid(config);
  jungle.initJungle(config, story_data, { ...worldDeps, pathPlan: terrain.pathPlan });
  // the canopy becomes the shade term's occlusion source. Injected, not imported, so
  // terrain.js still works with no jungle in front of it.
  terrain.setCanopySource(jungle.canopyAt);
  fauna.initFauna(config, story_data, worldDeps);
  props.initProps(config, story_data, worldDeps);

  rig.initRig(config, story_data, { THREE, scene, cam, heightAt: terrain.heightAt, S });

  manifest.initManifest(config, story_data, { S, dawnX, tempAt, lostAtT, shadeAt: terrain.shadeAt });

  hud.initHud(config, story_data, { S, manifest, storyMod: story, dawnX, tempAt, lostAtT });

  story.initStory(config, story_data, {
    S, manifest,
    showPanel: panels.showPanel, playDisc: disc.playDisc, renderManifest: hud.renderManifest, esc: hud.esc, toast: hud.toast,
    shadeAt: terrain.shadeAt, openWorksheet: panels.openCrewSheet,
    // Reading the camp flagged grantsSurvey starts the clock, and the clock
    // starting is what grants the manifest — see the wiring below.
    grantSurvey: () => clock.start("meridian")
  });

  compass.initCompass(config, story_data, {
    S, manifest, storyMod: story, dawnX, tempAt, lostAtT, getDens: fauna.getDens,
    // the soundfield strip reads the jungle directly; world/sound.js then reads the
    // strip, so the bars and the ears cannot drift apart
    canopyAt: jungle.canopyAt, growthAt: jungle.growthAt, wetnessAt: jungle.wetnessAt
  });

  document.getElementById("mini").style.display = config.minimap.enabled ? "" : "none";
  minimap.initMinimap(config, { S, plan: terrain.pathPlan, lane: floor.laneCentre, puddles: floor.allPuddles, marks: compass.marks, dawnX,
    lethalX: t => dawnX(t) - (config.climate.lethal + config.climate.lethalMargin) / config.climate.k });
  chart.initChart(config, story_data, { S, manifest, storyMod: story, heightAt: terrain.heightAt, dawnX, lane: floor.laneCentre, plan: terrain.pathPlan, puddles: floor.allPuddles });

  sound.preload(["film", "canopy", "life", "water", ...config.audio.foot.samples]);
  opening.initOpening(config, story_data, { THREE, S, sound, renderer, tex: textures, draw: (sc, c) => lens.draw(sc, c, null) });
  notes.initNotes(config, story_data, { S, showMsg: panels.showMsg, file: story.file, crossed: () => crossing.memo().over, supper: supper.due });
  save.initSave(config, { S, parts: { clock, manifest, story, gates, discs, traces, worn, notes, homeward, surveys, camps, supper, parting, camp, crossing, lamps, burrow, ahead, faces, sleeper, road, last: last_, pit, chairs, shelter } });
  panels.initPanels(config, story_data, { faces,
    opening, saved: save,
    S, manifest, storyMod: story,
    toast: hud.toast, esc: hud.esc, mmss: hud.mmss, renderManifest: hud.renderManifest, rand, lostAtT,
    // built from inside the first click, on the commission — browsers only allow it there
    startAudio: () => sound.initAudio(config, {
      heightAt: terrain.heightAt, tempAt, getSoundfield: compass.soundfield
    })
  });

  // oxygen refills at any camp or the shelter (ref 1140: CAMPS.concat([LAST]))
  const oxyPositions = Object.keys(config.camps).filter(k => !k.startsWith("_"))
    .map(k => config.camps[k]).concat([config.shelter])
    .map(o => ({ x: o.x, z: o.z }));
  suit.initSuit(config, story_data, {
    S, tempAt, toast: hud.toast, fail: () => homeward.fall(), getDens: fauna.getDens,
    waterPos: config.sites.water, oxyPositions
  });

  // He stops short of a bank, by the ground as it is drawn, or his face goes into it.
  const over = (x, z) => floor.surface(x, z) - terrain.heightAt(x, z), solid = (x, z) => { if(S.below) return burrow.blocked(x, z); if(gates.blocked(x, z) || camp.blocked(x, z) || tent.blocked(x, z) || rocks.blocks(x, z, S.px, S.pz)) return true; const dx = x - S.px, dz = z - S.pz, d = Math.hypot(dx, dz) || 1, k = config.player.camera.keepOff, g = over(x + dx / d * k, z + dz / d * k); return g > config.player.camera.bank && g > over(S.px, S.pz) + .02; };
  slide.initSlide(config, { THREE, scene, cam, S, sound, heightAt: terrain.heightAt, blocked: solid });
  controller.initController(config, story_data, {
    THREE, S, cam, getPlayer: rig.getPlayer, getHands: rig.getHands,
    setHandPose: rig.setHandPose, heightAt: (x, z) => { const y = burrow.floor(); return y === null ? terrain.heightAt(x, z) : y; }, drawn: (x, z) => { const y = burrow.floor(); return y === null ? floor.surface(x, z) : y; }, blocked: solid,
    toast: hud.toast, visorEl: document.getElementById("visor"),
    actions: {
      interact,
      openLog: panels.openLog,
      openKeys: keysUi.openKeys,
      openChart: chart.openChart,
      transmit: () => homeward.write(),
      closeOverlay: panels.closeOverlay,
      cancelSurvey: panels.cancelSurvey,
      toggleFps: hud.toggleFps,
      toggleDebug: () => debug.toggleDebug(),
      toggleMute: sound.toggleMute
    }
  });  click.initClick(config, { S, find: currentTarget, act: interact, hands: [camps.byHand] });
  keysUi.initKeys(config, story_data, { S, showMsg: panels.showMsg, mobile: onMobile, actions: { openLog: panels.openLog, openChart: chart.openChart, transmit: () => homeward.write() } });


  // THE CLOCK STARTING AND THE MANIFEST ARRIVING ARE ONE EVENT. Vantaa's last entry
  // is where both come from, and routing the backstop through the same path is the
  // point: a player who never reaches camp five must not end up with a running
  // clock and nothing to spend it on.
  // where there is something to work out, the fire hangs back until it is done
  const working = () => { const l = [surveys.near(), camps.near(), crossing.hold(), sleeper.near(), S.held || S.words ? S.px - config.camps_.hold.back : null].filter(v => v !== null); return l.length ? Math.min(...l) : null; };
  clock.hold(() => { const w = working(); return Math.min(gates.hold(), w === null ? Infinity : w); }, () => working() === null ? shelter.haste() : config.climate.creepWorking);
  clock.onClockStart(() => manifest.grant());
  manifest.onGrant(() => hud.renderManifest());

  // a lost site fires this; the reference redrew the manifest and toasted (ref 1130-1131)
  manifest.onLost(c => {
    hud.renderManifest();
    hud.toast(story_data.toasts.siteLostTemplate.replace("{name}", () => hud.esc(c.n)), 6500);
  });

  // ---- world generation, in the one order that keeps the world stable ----
  initNoise(config.terrain.noiseSeed);   // draw-set #1: permutation table (255 draws)
  fauna.buildDens();                      // draw-set #2: den positions (52 draws)
  // init() sequence (ref 365-366):
  sky.buildSky();                         // no draws
  terrain.buildTerrain();                 // no draws
  terrain.buildFarHills();                // draws
  grass.buildGrass();                     // draws (via refill)
  jungle.buildJungle();
  soft.initSoft(config); soft.bakeSoft(THREE, jungle.placed(), floor.laneCentre, config.world.lengthX, floor.lightUniforms());      // no draws

  // an on-screen readout, because the only person who can see this game cannot open
  // a browser console on a phone. G, or the "?" button.
  debug.initDebug(config, story_data, {
    renderer, scene, S, THREE, heightAt: terrain.heightAt, jungleStats: jungle.stats
  });                   // draws — five instanced layers plus the water
  fauna.buildStriders();                  // draws
  props.buildPlaces();                    // draws
  fauna.buildDenMeshes();                 // no draws (the reference built these at the tail of buildPlaces)
  rig.buildPlayer();                      // no draws
  rig.buildHands();                       // no draws
  sky.buildDust();                        // draws
  sky.buildGlare();                       // no draws

  // ---- lights (ref 367-375) ----
  // one warm key (the fixed low sun) against two cool fills — that separation is
  // what gives the ground shape; matching their colour flattens it.
  sun = new THREE.DirectionalLight(Number(config.render.sunColour), config.render.sunIntensity);
  sun.castShadow = true;
  const shadowSize = onMobile ? config.mobile.shadowMapSize : config.render.shadowMapSize;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  const d = config.render.shadowCameraExtent;
  sun.shadow.camera.left = -d; sun.shadow.camera.right = d;
  sun.shadow.camera.top = d; sun.shadow.camera.bottom = -d;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 1500; sun.shadow.bias = config.render.shadowBias;
  scene.add(sun); scene.add(sun.target);
  scene.add(new THREE.HemisphereLight(Number(config.render.hemisphereSky), Number(config.render.hemisphereGround),
    config.render.hemisphereIntensity * (config.soft.strength > 0 ? config.soft.skylight : 1)));
  const bounce = new THREE.DirectionalLight(Number(config.render.bounceColour), config.render.bounceIntensity);
  bounce.position.set(-600, 300, 300); scene.add(bounce);
  fills = scene.children.filter(o => o.isHemisphereLight || o === bounce || o === sun).map(o => [o, o.intensity, o === sun ? config.supper.tent.sunIn : config.supper.tent.skyIn]);      // what is left of each in the tent

  addEventListener("resize", () => {
    renderer.setSize(innerWidth, innerHeight);
    cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
  });

  // The phone profile is applied here, after every build, and it only ever
  // reduces what is DRAWN — never what was generated. A phone and a desktop
  // therefore walk the same canyon with the same rocks in the same places.
  if (onMobile) {
    const m = config.mobile;
    grass.applyDowngrade(m.grassMultiplier);
    jungle.applyDowngrade(m.jungleMultiplier);
    fauna.applyDowngrade(m.striderMultiplier);
    sky.applyDowngrade(m.dustMultiplier);
    textures.setQuality(m.textureScale);
  }

  // there is no other view: the visor is always on and the gloves are always up
  document.getElementById("visor").style.display = "block";
  opening.suitFile("stand").then(rig.wearSuit).catch(() => {});      // his own legs are the same suit
  rig.getHands().visible = true;
  rig.getPlayer().visible = false;

  mirror.initMirror(config, story_data, { S });
  worn.initWorn(config, { THREE, S, sound, surface: floor.surface, laneCentre: floor.laneCentre, scene, figure: opening.figure, crumble: traces.crumble, brace: supper.brace, startle: supper.startle, say: traces.sayNow, words: story_data.traces.behindYou }); worn.buildWorn();       // no draws
  traces.initTraces(config, story_data, { THREE, scene, S, sound, figure: opening.figure, file: story.file, brace: supper.brace, startle: supper.startle, tempAt });
  traces.buildTraces();                   // no draws
  gates.initGates(config, story_data, { THREE, scene, cam, S, sound, say: traces.say, file: story.file });
  gates.buildGates();                     // no draws
  disc.initDisc(config, story_data, { sound });
  discs.initDiscs(config, story_data, { THREE, scene, S, sound, playDisc: disc.playDisc, file: story.file });
  discs.buildDiscs();                     // no draws
  lamp.initLamp({ THREE, scene });
  homeward.initHomeward(config, story_data, { heard: () => discs.heard("fleet"), THREE, scene, S, renderer, sound, figure: opening.figure, play: opening.play, showMsg: panels.showMsg, toast: hud.toast, esc: hud.esc, manifest, storyMod: story, turn: clock.turn, say: traces.say, finished: save.stop });
  homeward.buildHomeward();               // no draws
  camp.initCamp(config, story_data, { THREE, scene, S, sound, figure: opening.figure, file: story.file }); camp.buildCamp();     // no draws
  lamps.initLamps(config, { THREE, scene, S, sound }); lamps.buildLamps();     // no draws
  crossing.initCrossing(config, story_data, { burn: () => homeward.fall(), S, fire, sound, scene, figure: opening.figure, crumble: traces.crumble, gather: traces.gather, say: traces.sayNow, file: story.file, ashen: gone => { jungle.ashen(gone); grass.away(true); }, refresh: () => { grass.away(false); clock.fresh(); jungle.ashen(false, true); fire.clearAir(); } }); crossing.buildCrossing();     // no draws
  surveys.initSurveys(config, story_data, { THREE, scene, S, manifest, sound, say: traces.sayNow, finish: panels.finishSurvey, unearth: story.unearth }); surveys.buildSurveys();                    // no draws
  tent.initTent(config, { THREE, S, scene, renderer, sound });
  supper.initSupper(config, story_data, { S, THREE, scene, surface: floor.surface, sound, say: traces.sayNow, figure: opening.figure, finish: camps.supperOver, reach: rig.reachOut, crumble: traces.crumble, file: story.file });
  camps.initCamps(config, story_data, { THREE, scene, S, sound, say: traces.sayNow, showMsg: panels.showMsg, unlock: discs.unlock, rest: discs.rest, waiting: discs.targetDisc, cam }); camps.buildCamps();                       // no draws
  faces.initFaces(config, story_data, { THREE, scene, S, crew: story.crew, say: traces.sayNow, file: story.file, showMsg: panels.showMsg, sound, toast: hud.toast, tableAt: camp.tableAt });
  // the world from one place, once, into a picture: what he sees from inside a hole (game/burrow.js)
  const glance = (c, rt) => { const mine = [rig.getHands(), rig.getPlayer()], was = mine.map(o => o.visible), e = renderer.toneMappingExposure; mine.forEach(o => { o.visible = false; }); renderer.toneMappingExposure = config.render.toneMappingExposure; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, c); renderer.setRenderTarget(null); renderer.toneMappingExposure = e; mine.forEach((o, i) => { o.visible = was[i]; }); };
  burrow.initBurrow(config, story_data, { THREE, scene, S, cam, sound, draw: glance, say: traces.sayNow, file: story.file, more: [sleeper.initSleeper(config, story_data, { THREE, S, say: traces.sayNow, file: story.file, marker: () => story.marker("g1", S.px, S.pz, 2), faces, figure: opening.figure, sound }), last_.initLast(config, story_data, { S, sound, say: traces.sayNow, file: story.file, crossing, home: homeward }), pit.initPit(config, story_data, { THREE, scene, S, say: traces.sayNow, later: traces.say, file: story.file, sound, showMsg: panels.showMsg }), chairs.initChair(config, story_data, { THREE, scene, S, cam, say: traces.sayNow, file: story.file, sound, showMsg: panels.showMsg, figure: opening.figure }), { C: config.hollow, T: story_data.hollow, name: "hollow", things: seen => [[config.hollow.beast[0], config.hollow.beast[1], story_data.hollow.promptBeast, () => { seen.beast = 1; traces.sayNow(story_data.hollow.beast); }]] }], first: pit.first });
  shelter.initShelter(config, story_data, { S, sound, say: traces.sayNow, file: story.file, burrow, crossing, home: homeward }); burrow.buildBurrow();     // no draws
  pit.buildPit(); chairs.buildChair(); faces.buildFaces(burrow.under());     // no draws
  road.initRoad(config, story_data, { THREE, scene, S, say: traces.sayNow, sound, over: supper.eaten }); road.buildRoad();     // no draws
  ahead.initAhead(config, story_data, { THREE, scene, S, sound, say: traces.sayNow, file: story.file, showMsg: panels.showMsg, startle: supper.startle }); ahead.buildAhead();     // no draws
  parting.initParting(config, story_data, { THREE, scene, S, sound, say: traces.say, figure: opening.figure, file: story.file }); parting.buildParting();                      // no draws
  air.initAir(config, { THREE, scene }); air.buildAir();       // no draws
  fire.initFire(config, { THREE, scene });

  hud.renderManifest();
  animate();
}

// The combined interaction target (ref 770-780): a surveyable criterion first,
// then a readable Meridian grave / camp / shelter.
function currentTarget() {
  const go = traces.goOn(); if (go) return go;       // he is standing listening to something
  // what was put there for him to find comes before what was left lying about
  if (S.below) return faces.targetFaces() || burrow.targetBurrow();
  return faces.targetFaces() || story.targetReadable() || burrow.targetBurrow() || road.targetRoad() || last_.targetLast() || pit.targetPit() || chairs.targetChair() || ahead.targetAhead() || surveys.targetSurvey() || camps.targetCamp() || parting.targetParting() || homeward.targetHome() || discs.targetDisc() || traces.targetTrace();
}
// ref 781-788
function interact(given) {
  const t = given && given.k ? given : currentTarget();        // by click, it may be something he is not quite facing
  if (!t) { hud.toast(story_data.toasts.nothingHere, 1500); return; }
  if (t.k === "go") return traces.next();
  rig.reachOut();
  if (t.k === "part" || t.k === "home" || t.k === "trace" || t.k === "work") setTimeout(traces.stay, 0);       // he stands there while it is said
  if (t.k === "survey") return surveys.doSurvey(t.o);
  if (t.k === "work") return camps.doCamp(t.o);
  if (t.k === "part") return parting.doParting(t.o);
  if (t.k === "grave") { sound.cue("grave"); return story.readGrave(t.o); }
  // his camp, and hers after it: the same piece, because it is the same mistake
  if (t.k === "camp") { sound.cue("camp"); sound.setMood("unease"); return story.readCamp(t.o); }
  if (t.k === "last") { sound.cue("camp"); return story.readLast(); }
  if (t.k === "home") return homeward.doHome(t.o, traces.sayNow);
  if (t.k === "disc") return discs.readDisc(t.o);
  if (t.k === "trace") return traces.readTrace(t.o);
}

// ---- the loop (ref 1092-1220) ----
const sunAt = new THREE.Vector3();
let indoorsNow = false, farWas = 0;
let burning = false, last = performance.now(), fA = 0, fN = 0, tuned = false, eased = false, manT = 0;
function animate() {
  requestAnimationFrame(animate);
  const now = performance.now(), real = (now - last) / 1000, dt = Math.min(.05, real); last = now;
  const paused = !!document.querySelector(".overlay.on");
  if (paused) controller.clearKeys();

  // the film takes the whole frame, except when the shot IS the world: then it only
  // borrows the camera, and the rest of this function draws it. It keeps real time, so a
  // slow machine drops frames of it instead of playing it in slow motion.
  let borrowed = null;
  if (opening.active() && opening.frame(Math.min(.25, real), { look: (at, k, shot) => { borrowed = [at, k, shot || {}]; } })) return;

  // automatic quality downgrade if the first ~140 frames run below target fps (ref 1098-1101)
  const dg = config.render.downgrade;
  if (!tuned && S.started) {
    fA += 1 / Math.max(dt, .001); fN++;
    // two steps, so that a middling machine gives up sharpness before it gives up plants
    if (fN > dg.sampleFrames && !eased && fA / fN < dg.easeBelowFps) {
      eased = true; fA = 0; fN = 0; renderer.setPixelRatio(Math.min(devicePixelRatio, dg.pixelRatio)); renderer.shadowMap.autoUpdate = true;
    } else if (fN > dg.sampleFrames) {
      tuned = true;
      if (fA / fN < dg.fpsThreshold) {
        if (dg.disableShadows) renderer.shadowMap.enabled = false;
        grass.applyDowngrade();
        jungle.applyDowngrade(dg.jungleMultiplier);
        floor.applyDowngrade();
        lens.applyDowngrade();
        air.applyDowngrade();
        renderer.setPixelRatio(dg.pixelRatio);
        // redraw every generated map at half size, in place
        textures.setQuality(dg.textureScale);
      }
    }
  }

  // The wall clock always advances; mission time only advances once the clock has
  // started, and the grace countdown only runs while the sim is actually running.
  // One call, so there is exactly one place in the codebase that moves either.
  const running = S.started && !paused && !S.dead && !S.ended;
  clock.tick(dt, running); if (S.started && !S.dead && !S.ended) mirror.pass(real);

  if (running) {
    controller.updateMovement(dt);          // ref 1105-1123
    // how much of the sun the rock is taking off this patch of ground. Everything
    // that asks for a temperature this frame is handed it.
    S.shade = terrain.shadeAt(S.px, S.pz);
    chart.markSeen();                        // ref 1125
    grass.maybeRefill(S.t);                  // ref 1126
    panels.tickSurvey(dt);                   // ref 1127
    manifest.updateLost();                   // ref 1129-1131 (fires onLost)
    suit.update(dt, now);                    // ref 1133-1147
    traces.updateTraces(Math.min(.25, real), cam);   // real time: a slow phone should not get slow words
    gates.updateGates(Math.min(.25, real));
    discs.updateDiscs(dt);
    homeward.updateHomeward(dt);
    camp.updateCamp(dt); surveys.updateSurveys(dt); camps.updateCamps(dt); supper.updateSupper(Math.min(.25, real)); parting.updateParting(Math.min(.25, real)); burrow.updateBurrow(Math.min(.25, real)); road.updateRoad(Math.min(.25, real)); last_.updateLast(Math.min(.25, real)); pit.updatePit(Math.min(.25, real)); shelter.updateShelter(Math.min(.25, real)); chairs.updateChair(Math.min(.25, real));
    keysUi.updateKeys(real); worn.updateWorn(Math.min(.25, real)); notes.updateNotes(Math.min(.25, real)); mirror.updateMirror(Math.min(.25, real)); lamps.updateLamps(dt); crossing.updateCrossing(Math.min(.25, real));
    save.updateSave(Math.min(.25, real));
    manT += dt; if (manT > config.timing.manifestRefreshInterval) { manT = 0; hud.renderManifest(); } // ref 1149
  }

  // everything below runs every frame, even while an overlay is up (ref 1152-1219)
  const gy = terrain.heightAt(S.px, S.pz);
  const player = rig.getPlayer();
  player.position.set(S.px, gy, S.pz);
  let hd = ((S.heading - player.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  player.rotation.y += hd * Math.min(1, dt * config.gait.bodyTurnRate);

  // gait: pure poseFor computes the angles, rig applies them (ref 1159-1173)
  rig.applyPose(poseFor(S.bob, S.speed, S.speed > config.gait.runThreshold));

  // sun follows the player (ref 1175-1176)
  sun.target.position.set(S.px, gy, S.pz); sun.target.updateMatrixWorld();
  // one elevation drives the light, the sky and the shade march, so the shadow you
  // can see on the rock is the shadow that is keeping you alive
  sun.position.set(S.px + SUNDIR.x * SUN_D * SUN_COS, gy + SUN_D * SUN_SIN, S.pz + SUNDIR.z * SUN_D * SUN_COS);

  // animation only, so these ride the wall clock and keep running through the
  // grace period: the world has to be alive before the clock is.
  grass.setWind(S.animT);                    // ref 1177
  controller.updateCamera(dt);               // ref 1179-1194
  if (borrowed) {
    const [[x, z, yaw = 0, pitch = 0, creep = 0], k, shot] = borrowed;
    const ex = x + Math.cos(yaw) * creep * k, ez = z - Math.sin(yaw) * creep * k, ey = terrain.heightAt(ex, ez) + config.player.camera.firstPersonEyeHeight;
    cam.position.set(ex, ey, ez); cam.lookAt(ex + Math.cos(yaw), ey + pitch, ez - Math.sin(yaw)); cam.updateMatrixWorld();
    sun.target.position.set(ex, ey, ez); sun.target.updateMatrixWorld();
    sun.position.set(ex + SUNDIR.x * SUN_D * SUN_COS, ey + SUN_D * SUN_SIN, ez + SUNDIR.z * SUN_D * SUN_COS);
  }
  { const f = config.player.camera.fov * (1 - config.traces.look.narrow * (borrowed ? 0 : S.focus || 0)); if (Math.abs(cam.fov - f) > .02) { cam.fov = f; cam.updateProjectionMatrix(); } }     // eyes, narrowing
  if (borrowed && borrowed[2].burn) { if (!burning) { burning = true; sound.fire(); } homeward.scorch(fire.burn(borrowed[1], borrowed[0][0], S.animT)); }
  else if (borrowed) { burning = false; fire.quench(); homeward.scorch(-1e5); }
  else burning = false;
  rig.getHands().visible = !borrowed; rig.embody(!borrowed && !S.below, S.px, floor.surface(S.px, S.pz), S.pz, S.seat ? S.seat.yaw : S.camYaw, S.sit || 0);
  // after the camera, because all three draw only what this frame's camera can see
  if (!borrowed) jungle.brush(S.px, S.pz, terrain.heightAt(S.px, S.pz), Math.min(.1, real));
  jungle.setGrowth(dawnX(S.t), S.animT, cam);
  if (!borrowed) renderer.toneMappingExposure = config.render.toneMappingExposure * (1 - config.road.dusk.dark * (S.dusk || 0) * (1 - (S.indoors || 0)));      // where the trees close over (game/road.js)
  { const k = borrowed ? 0 : S.indoors || 0; for (const [o, full, left] of fills) o.intensity = full * (1 - k * (1 - left));
    // with the flap down there is nothing to see past the canvas, so nothing past it is drawn
    const shut = k > .985; if (shut !== indoorsNow) { indoorsNow = shut; if (shut) farWas = cam.far; cam.far = shut ? config.supper.tent.sees : farWas; cam.updateProjectionMatrix(); renderer.shadowMap.autoUpdate = !shut; } }
  terrain.followPlayer(cam.position.x); props.followPlayer(cam.position.x);
  lamp.updateLamp(cam.position.x, cam.position.z);
  sky.followCamera(cam);
  sky.updateDust(S.px, S.pz, gy, S.animT);   // ref 1195-1196
  air.updateAir(borrowed ? cam.position.x : S.px, borrowed ? cam.position.z : S.pz, cam.position.y, S.animT, cam, burning || crossing.ash(), borrowed ? 0 : S.near);
  const over = borrowed ? null : crossing.show(cam.position.x, S.animT);
  if (over !== null) homeward.scorch(over);
  else if (!borrowed) { fire.approach(S.near || 0, S.front, cam.position.x, S.animT, sound); homeward.scorch(S.front); }
  // the herd's band is pinned to the dawn line (mission time, so it holds still
  // during the grace period); their gait is animation (wall clock, so they walk)
  fauna.updateStriders(S.t, S.animT, cam.position.x);        // ref 1197

  hud.updateFps(dt);                         // measuring tool, toggled with F
  hud.updateGauges();                        // ref 1199
  hud.updateReadouts(gy);                    // ref 1200-1207
  hud.updateHeat();                          // ref 1208
  const tgt = gates.near() ? null : currentTarget();
  hud.updatePrompt(tgt);                     // ref 1210-1216
  touch.updateTouchPrompt(tgt);

  compass.drawCompass();                     // ref 1218
  if (config.minimap.enabled) minimap.drawMinimap(dt);
  compass.drawSound();                       // ref 1218
  // after drawSound, so the ears use the herd bearing and the null it just wrote
  sound.updateAudio(S, dt);
  floor.updateFloor(renderer, cam, S.animT, jungle.canopyAt(cam.position.x, cam.position.z), () => [rig.getHands(), rig.getPlayer(), ...jungle.smallLayers()]);
  sunAt.set(cam.position.x + SUNDIR.x * 100 * SUN_COS, cam.position.y + 100 * SUN_SIN, cam.position.z + SUNDIR.z * 100 * SUN_COS);
  lens.draw.indoors = Math.max(S.indoors || 0, borrowed ? 0 : S.dusk || 0);
  lens.draw(scene, cam, sunAt);              // ref 1219
}
