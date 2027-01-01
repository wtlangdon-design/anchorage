// The way off the first world: the letter, the report, and that nothing gives it away.
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { wrong } from "../src/game/homeward.js";
const here = dirname(fileURLToPath(import.meta.url)), read = f => readFileSync(join(here, "..", f), "utf8");
const config = JSON.parse(read("content/config.json")), story = JSON.parse(read("content/story.json")), T = story.homeward, C = config.homeward;
let bad = 0; const ok = (n, v, x = "") => { console.log(`  ${v ? "ok" : "FAIL"}: ${n} ${x}`); if(!v) bad++; };
for(const n of ["Kittiwake", "Erebus", "HMS Beagle", "Ox", "Q", "Star 7", "Ñandú", "zzz"]){ const w = wrong(n), a = [...n], b = [...w]; ok(`${n} becomes ${w}`, w !== n && w[0] === n[0] && (a.length === b.length ? a.filter((c, i) => c !== b[i]).length === 1 : b.length === a.length + 1) && wrong(n) === w); }
{ const w = [1, 2, 3, 4].map(n => wrong("Kittiwake", n)), off = q => [...q].filter((c, i) => c !== "Kittiwake"[i]).length; ok("every time he burns, one more letter is wrong", w.every((q, i) => off(q) === i + 1), w.join(" ")); }
ok("each thing he can write has a button, an entry and a line for leaving", ["clean", "caveat", "withdraw", "under"].every(k => T.report[k].option && T.report[k].entry && T.report[k].leaving.length && T.report[k].them));
ok("the suits, the shelter and the ship come in that order", C.suits[0].x > config.camps.c5.x && C.suits[1].x > C.suits[0].x && config.shelter.x > C.suits[1].x && C.ship.x > config.shelter.x);
ok("the other report is three turns of the planet old", /\{days\}/.test(T.file.subtitle) && /88 \* \(3 \+ fell\.length\)/.test(read("src/game/homeward.js")));
const all = JSON.stringify([T, story.traces, story.notes]).replace(/"_note":"[^"]*"/g, ""); ok("nobody says copy, clone or twin", !/\b(cop(y|ies)|clone|twin|duplicate)\b/i.test(all));
ok("and no map or compass knows where any of it is", ["src/ui/compass.js", "src/ui/chart.js", "src/ui/minimap.js"].every(f => !/config\.homeward/.test(read(f))));
ok("nothing that is sent is sent yet", !/transmi/i.test(JSON.stringify(T)));
ok("he only works it out once he has seen the fire put somebody back", config.notes.second > config.crossing.at && config.notes.first > config.camps.c5.x);
ok("and he leaves out what he has not read", story.notes.second.body.filter(p => p.needs).every(p => Object.values(story.camps).some(c => c.title === p.needs) || p.needs === story.ahead.log || [story.pit.log, story.chair.log, story.chair.gaveLog].includes(p.needs)));
ok("the last thing he can write is only there if he went under the fire", /S\.did\.waited/.test(read("src/game/homeward.js")) && !!T.report.bodyUnder);
ok("what he remembers of the message is taken from the message, and nobody has written it out again", T.report.body[0].includes("{weather}") && !JSON.stringify(T).includes("somewhere with weather") && story.fleetTransmission.body.at(-1).includes("weather"));
{ const S = T.departure.shots, w = S.filter(s => s.unless !== "waited"), o = S.filter(s => s.if !== "waited"); ok("both ways out have the pod in them, and a last thing to see", [w, o].every(l => l.some(s => s.them)) && w.some(s => /two suits/.test(String(s.caption))) && o.some(s => s.wake)); }
process.exit(bad ? 1 : 0);
