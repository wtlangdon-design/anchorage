// Every puzzle has an answer, it has only one, and there is something said when he gets it.
import { readFileSync } from "fs"; import { fileURLToPath } from "url"; import { dirname, join } from "path";
const here = dirname(fileURLToPath(import.meta.url)), read = f => JSON.parse(readFileSync(join(here, "../content", f), "utf8")), c = read("config.json"), s = read("story.json"); let bad = 0; const ok = (n, v, x = "") => { console.log(`  ${v ? "ok" : "FAIL"}: ${n} ${x}`); if(!v) bad++; };
const Q = c.surveys, P = c.camps_, same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
ok("one core matches the bank, and it is the one that counts", Q.soil.cores.filter(k => same(k, Q.soil.bank)).length === 1 && same(Q.soil.cores[Q.soil.answer], Q.soil.bank));
{ const W = Q.water, ways = []; for(let a = 0; a < W.levels; a++) for(let b = 0; b < W.levels; b++) for(let d = 0; d < W.levels; d++) if(same([a + d, b + a, d + b].map((v, i) => (v + W.start[i]) % W.levels), W.target)) ways.push([a, b, d]); ok("the tanks can be set right", ways.length > 0, JSON.stringify(ways)); }
{ const R = Q.rad, n = R.posts.length, good = R.posts.filter(p => !p[2]).length; ok("all the needles agree but one", good === n - 1 && n === 4); const [sx, sz] = R.source; ok("and what they point at is inside the clearing", Math.hypot(sx, sz - R.middle) < R.reach - R.near); }
ok("one of the young ones breathes late", Q.bio.odd >= 0 && Q.bio.odd < Q.bio.young.length); ok("she did not draw it from her easel", Math.hypot(Q.site.from[0] - Q.site.easel[0], Q.site.from[1] - Q.site.easel[1]) > Q.site.near * 2);
{ const g = Q.season.gauges.map(x => x.reads), ok1 = g[2] - 6 === g[Q.season.answer] && g[0] === g[3] && g[0] !== g[Q.season.answer] && g.filter(v => v === g[Q.season.answer]).length === 1; ok("six too warm, less six, is on one other gauge", ok1); }
for(const id of ["soil", "water", "rad", "bio", "site", "season"]) ok(`${id} has its words`, !!s.surveys[id].prompt && s.surveys[id].hint && s.surveys[id].right);
{ const T = P.c2, ini = T.boots.map(b => b.replace(/\./g, "")), of = n => n[1].replace(/[^A-Z]/g, ""); ok("whoever has boots outside is in, and nobody else", T.names.every(n => ini.includes(of(n)) === !T.out.includes(n[0]))); }
{ const T = P.c3; let ways = 0; for(let m = 0; m < 1 << T.loads.length; m++) if(T.loads.reduce((a, v, i) => a + (m >> i & 1 ? v : 0), 0) === T.mark) ways++; ok("one way to set the breakers", ways === 1); }
ok("two nights of five, inside the tally", P.c4.five.length === 2 && P.c4.five.every(n => n <= P.c4.nights));
// the table: he can only know who is left if the table says so, and it has to say what the graves say
{ const alive = P.c4.places.filter(p => p[1]).map(p => p[0]), year = 7860 / 365, dead = Object.values(s.graves).filter(g => parseInt(g.label.replace(/\D/g, "")) < year).map(g => g.title.split(" ").pop());
  ok("as many people as marks on the tally, and the dead are the ones scratched out", alive.length === 4 && dead.length === 2 && dead.every(n => !alive.includes(n)) && P.c4.places.length === 6);
  ok("one plate too many, and it is laid for somebody dead", P.c4.places.filter(p => p[2]).length === 1 && dead.includes(P.c4.places.find(p => p[2])[0])); }
{ const t = c.surveys.season, est = t.gauges[2].reads - 6; ok("the finding gives the temperature the right gauge gives", est === t.gauges[t.answer].reads && s.sites.season.finding.includes("fifty-five")); }
for(const id of ["c2", "c3", "c4"]) ok(`${id}'s log is locked until then`, c.discs[id].locked === true && !!s.camps_[id].right);
{ const P4 = P.c4.places, U = c.supper; ok("one place he can sit in that is nobody's", P4.filter(p => p[2] && !p[1]).length === 1 && U.looks.length === P4.filter(p => p[1]).length); ok("her log is on her plate, and she comes for it", !!P4.find(p => p[0] === P.c4.hers && p[1])); ok("they come one at a time, and stay a while after they look at him", U.apart > U.walks && U.stays > U.turns + 5); }
process.exit(bad ? 1 : 0);
