// clock.test.js — the burn comes, slowly, and there is never a countdown.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as clock from "../src/game/clock.js";
import { initClimate, dawnX, tempAt } from "../src/world/climate.js";
const here = dirname(fileURLToPath(import.meta.url)), config = JSON.parse(readFileSync(join(here, "../content/config.json"), "utf8")); initClimate(config.climate);
let bad = 0; const ok = (n, v, x = "") => { console.log(`  ${v ? "ok" : "FAIL"}: ${n} ${x}`); if(!v) bad++; };
const S = { px: config.player.spawn.x }; clock.initClock(config, {}, { S });
const run = s => { for(let i = 0; i < s * 10; i++) clock.tick(1 / 10, true); }, hot = () => S.front >= S.px;
run(1); const at0 = S.t; ok("it starts a good way behind him", S.near < .01 && !hot());
run(config.climate.creepSeconds * .5); ok("if he stands about, it comes", S.near > .45 && S.near < .55 && !hot());
S.px += 100; run(1); ok("and going on puts it behind him again", S.near < .01);
run(config.climate.creepSeconds * .95); ok("he has the best part of three minutes", !hot() && config.climate.creepSeconds === 180); run(config.climate.creepSeconds * .1); ok("and then it is at his heels", hot() && S.near === 1);
S.px += 1e3 / 4; for(let x = 0; x < 100; x++){ S.px += .42; clock.tick(.1, true); } ok("walking, it never gains on him", S.near < .02);
{ const G = config.gates.tune, B = config.traces.places.board; S.px = G.x - 5; clock.initClock(config, {}, { S }); clock.hold(() => G.fireKeepsOff); run(1200); ok("it never comes past the board while the wall is shut", S.front <= B.x - 10); clock.hold(() => Infinity); run(5); }
clock.initClock(config, {}, { S }); S.px = config.player.spawn.x; clock.tick(.1, true); { const t0 = S.t; for(let i = 0; i < 9000; i++) clock.tick(.1, false); ok("it holds its breath while he reads", S.t === t0 && S.animT > 800); }
S.px = 0; clock.tick(.1, true); const t = S.t; ok("walking on brings the day with him", Math.abs(dawnX(t) - config.climate.dawnLead) < .2);
S.px = -400; clock.tick(.1, true); ok("and walking back does not undo it", S.t >= t);
{ const u = S.t; S.px = 300; clock.tick(.1, false); ok("nothing moves while he is reading", S.t === u); }
S.px = -200; clock.turn(); ok("only burning starts the day again, from where he fell", Math.abs(dawnX(S.t) - (-200 + config.climate.dawnLead)) < 1e-6);
let n = 0; clock.onClockStart(() => n++); ok("the survey is handed over once", clock.start("camp") && !clock.start("again") && n === 1);
const files = []; const walk = d => readdirSync(d).forEach(f => { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : p.endsWith(".js") && files.push(p); }); walk(join(here, "../src"));
const guilty = files.filter(f => !f.endsWith("clock.js") && /\bS\.t\s*(\+=|-=|=[^=])/.test(readFileSync(f, "utf8").replace(/\/\/.*$/gm, "")));
ok("nothing outside clock.js moves the day", !guilty.length, guilty.join());
ok("and the display counts nothing down", !/mmss\((rem|S\.t)/.test(readFileSync(join(here, "../src/ui/hud.js"), "utf8")));
process.exit(bad ? 1 : 0);
