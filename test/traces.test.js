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
ok("the prints stop where the figure stood", Math.abs(C.figure.x - C.walkers[0].end.x) < 3);
ok("his own ship is on the third heel", T.third.lines.join(" ").includes("{ship}"));
ok("no line outstays a breath", words.every(k => T[k].lines.every(l => l.length < 130)));
ok("nothing on the map, the chart or the compass knows about any of it", ["src/ui/minimap.js", "src/ui/chart.js", "src/ui/compass.js", "src/ui/hud.js"].every(f => !/traces/i.test(read(f))));
process.exit(bad ? 1 : 0);
