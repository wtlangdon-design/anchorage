// Signs of other people: that every one has words, and that none of them gives itself away.
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
const here = dirname(fileURLToPath(import.meta.url)), read = f => readFileSync(join(here, "..", f), "utf8");
const config = JSON.parse(read("content/config.json")), story = JSON.parse(read("content/story.json"));
let bad = 0; const ok = (n, v, x = "") => { console.log(`  ${v ? "ok" : "FAIL"}: ${n} ${x}`); if(!v) bad++; };
const C = config.traces, T = story.traces, words = Object.keys(T).filter(k => T[k] && T[k].lines), spawn = config.player.spawn;
ok("every place has words and every set of words has a place", words.every(k => C.places[k]) && Object.keys(C.places).every(k => T[k]), words.join(","));
ok("the first prints are within reach of where he lands, and ahead of him", C.places.prints.x > spawn.x && C.places.prints.x - spawn.x < 5);
ok("the prints start there and lead on for at least a hundred metres", C.walkers[0].x0 - spawn.x < 5 && C.walkers[0].x1 - C.walkers[0].x0 > 100);
ok("there is something to find at least every sixty metres of the first stretch", (() => { const x = Object.values(C.places).map(p => p.x).filter(x => x < -1000).sort((a, b) => a - b); return x.every((v, i) => !i || v - x[i - 1] <= 60); })());
ok("the prints stop where the figure stood", Math.abs(C.figures[0].x - C.walkers[0].end.x) < 3);
ok("his own ship is on the heel, but not before the two paths have joined again", T.rejoin.lines.join(" ").includes("{ship}") && words.every(k => C.places[k].x >= C.places.rejoin.x || !T[k].lines.join(" ").includes("{ship}")));
ok("nothing on the first stretch tells him what to conclude", words.every(k => C.places[k].x >= C.places.rejoin.x || !/only person|your prints|you did not|must be|hundred and ninety/i.test(T[k].lines.join(" "))));
ok("no line outstays a breath", words.every(k => T[k].lines.every(l => l.length < 130)));
ok("nothing on the map, the chart or the compass knows about any of it", ["src/ui/minimap.js", "src/ui/compass.js", "src/ui/hud.js"].every(f => !/traces/i.test(read(f))) && !/config\.(traces|discs|graves|gates|shelter)/.test(read("src/ui/chart.js")));
ok("whichever way he goes, somebody went the other", ["left", "right"].every(p => T.entry.entry[p].length > 80 && C.walkers.some(w => w.path === p)));
const G = config.gates.tune; ok("the tune can be sung on the five notes there are", G.phrase.length === 4 && G.phrase.every(i => i >= 0 && i < G.scale.length));
{ const { sungRight } = await import("../src/game/gates.js"); const w = G.phrase, near = [w[0], w[1], w[2], (w[3] + 1) % 5];
  ok("the right four notes in a row open it whatever was sung before them", [[], [1], [1, 1], [w[0]], [w[0], w[1]], w.slice(0, 3), near, G.sings].every(b => sungRight([...b, ...w], w)) && !sungRight(near, w) && !sungRight(w.slice(0, 3), w)); }
const off = (a, b) => a.filter((n, i) => n !== b[i]).length, B = config.burrow, chain = [...B.days.map(d => d[1]), G.sings];
ok("under the ground, the first day is the tune, and each time after it is one note further out, down to what the wall sings now", String(chain[0]) === String(G.phrase) && chain.every((t, i) => !i || off(t, chain[i - 1]) === 1 && off(t, G.phrase) === i) && B.days.every((d, i) => !i || d[0] - B.days[i - 1][0] === 88));
ok("the hole is behind the wall, and the fire never gets as far", B.x < G.x && B.x > G.fireKeepsOff + 40);
{ const A = config.ahead.notes, W = story.ahead.notes; ok("every note has a place, and his own says what the first one said", A.length === W.length && String(W[0].lines) === String(W[W.length - 1].lines) && A.every((n, i) => !i || n.x > A[i - 1].x)); }
const { existsSync } = await import("fs"), index = JSON.parse(read("assets/voice/index.json"));
for(const [id, d] of Object.entries(config.discs)) if(d && d.camp) ok(`disc ${id} has a voice, and a time for every paragraph`, existsSync(join(here, `../assets/voice/${d.camp}.mp3`)) && index[d.camp].at.length === story.camps[d.camp].body.split("<br><br>").length);
for(const k of ["c5", "last"]) ok(`${k} is read aloud too`, index[k].at.length === (k === "last" ? story.shelter.confession.body : story.camps[k].body).split("<br><br>").length);
ok("the fleet's disc has a recording if it says it has", !config.discs.fleet.recorded || existsSync(join(here, "../assets/voice/fleet.mp3")));
ok("and it says the words that are on the page", !config.discs.fleet.recorded || JSON.stringify(index.fleet.said) === JSON.stringify(story.fleetTransmission.body.map(p => p.replace(/<[^>]+>/g, ""))));
ok("what is built at a trace is built somewhere", !/surface\(p\.x, p\.z\); o\./.test(read("src/game/traces.js")));
process.exit(bad ? 1 : 0);
