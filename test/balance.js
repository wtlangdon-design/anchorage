// balance.js — can he get there?      node test/balance.js  (npm run balance)
//
// It used to ask how many places a player could reach before the dawn took them. There is no
// clock now, so there is one question left, and it is asked by walking: from where he lands,
// under the same rule the game walks by, over the same ground, can he reach every single
// thing there is to find? And does the fork really make him choose?
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { initClimate, tempAt, dawnX, DAWN0, DAWN_V } from "../src/world/climate.js";
import { applyWorldScale } from "../src/world/scale.js";
import { initNoise, fbm } from "../src/world/noise.js";
import * as terrain from "../src/world/terrain.js";
const here = dirname(fileURLToPath(import.meta.url)), config = JSON.parse(readFileSync(join(here, "../content/config.json"), "utf8"));
applyWorldScale(config); initClimate(config.climate);
terrain.initTerrain(config, {}, { THREE: {}, scene: { add(){} }, rand: () => 0.5, fbm }); initNoise(config.terrain.noiseSeed);
let bad = 0; const ok = (n, v, x = "") => { console.log(`  ${v ? "ok" : "FAIL"}: ${n} ${x}`); if(!v) bad++; };

const st = 0.6, X0 = -1290, Z0 = -170, NX = Math.ceil(2660 / st), NZ = Math.ceil(340 / st), max = config.player.maxClimbGrade, sp = config.player.spawn;
const H = new Float32Array(NX * NZ).fill(NaN), at = (a, b) => { const i = a * NZ + b; return Number.isNaN(H[i]) ? (H[i] = terrain.heightAt(X0 + a * st, Z0 + b * st)) : H[i]; };
// `shut` is growth across one lane, as game/gates.js puts it there
function walk(shut = []){
  const seen = new Uint8Array(NX * NZ), a0 = Math.round((sp.x - X0) / st), b0 = Math.round((sp.z - Z0) / st), q = [a0 * NZ + b0]; seen[q[0]] = 1;
  for(let k = 0; k < q.length; k++){ const i = q[k], a = (i / NZ) | 0, b = i % NZ, y = at(a, b);
    for(const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]){ const c = a + da, d = b + db; if(c < 0 || d < 0 || c >= NX || d >= NZ) continue; const j = c * NZ + d; if(seen[j]) continue;
      if((at(c, d) - y) / st > max) continue;
      const x = X0 + c * st, z = Z0 + d * st; if(shut.some(s => Math.abs(z - s.z) < s.half + 2.5 && Math.abs(x - s.x) < st)) continue;
      seen[j] = 1; q.push(j); } }
  return (x, z, r) => { const n = Math.ceil(r / st), a = Math.round((x - X0) / st), b = Math.round((z - Z0) / st); for(let i = -n; i <= n; i++) for(let k = -n; k <= n; k++) if(Math.hypot(i, k) * st <= r && seen[(a + i) * NZ + b + k]) return true; return false; };
}
const all = walk(), real = o => Object.entries(o).filter(([k, v]) => !k.startsWith("_") && v && Number.isFinite(v.x)), cz = x => terrain.pathPlan(x).centre;
console.log("EVERYTHING THERE IS TO FIND CAN BE WALKED TO");
for(const [what, set] of [["finding", config.sites], ["camp", config.camps], ["grave", config.graves]]) for(const [k, v] of real(set)) ok(`${what} ${k}`, all(v.x, v.z, Math.min(v.radius, 12)));
ok("the shelter", all(config.shelter.x, config.shelter.z, 12));
for(const [k, v] of real(config.traces.places)) if(v.r) ok(`trace ${k}`, all(v.x, Number.isFinite(v.z) ? v.z : cz(v.x) + v.off, v.r));

ok("the ship", all(config.homeward.ship.x, cz(config.homeward.ship.x) + config.homeward.ship.off, 9));
for(const [k, v] of real(config.discs)) ok(`disc ${k}`, all(v.x, cz(v.x) + v.off, v.r));

console.log("\nTHE FORK IS A CHOICE");
const F = config.gates.fork, lane = s => cz(F.mouth) + s * F.offset, mid = (F.mouth + F.exit) / 2;
ok("both ways can be walked", all(mid, cz(mid) - F.offset, 1) && all(mid, cz(mid) + F.offset, 1));
ok("and the island between them cannot", !all(mid, cz(mid), 1.2));
for(const [name, s] of [["left", -1], ["right", 1]]){ const other = [F.mouth, F.exit].map(x => ({ x, z: cz(x) - s * F.offset, half: F.half })), w = walk(other);
  ok(`having gone ${name}, the other side is closed to him`, !w(mid, cz(mid) - s * F.offset, 2)); ok(`having gone ${name}, the way on is open`, w(config.camps.c5.x, config.camps.c5.z, 12)); }
const G = config.gates.tune, barred = walk([{ x: G.x, z: cz(G.x), half: G.half }]);
ok("there is no way round the singing", !barred(F.mouth, cz(F.mouth), 6) && barred(G.x - 6, cz(G.x), 3));

console.log("\nNOTHING IS IN A HURRY");
let hot = -99, cold = 99; for(let x = sp.x; x < 1290; x += 5){ const t = Math.max(0, (x + config.climate.dawnLead - DAWN0) / DAWN_V), T = tempAt(x, t, 0); hot = Math.max(hot, T); cold = Math.min(cold, T); }
ok("wherever he has got to, the ground he stands on is kind to him", hot < config.suit.heatDamageThreshold && cold > config.suit.coldDamageThreshold, `${cold.toFixed(0)} to ${hot.toFixed(0)} C`);
const behind = (config.suit.heatDamageThreshold - config.climate.baseTemp) / config.climate.k - config.climate.dawnLead;
ok("he can turn back a good way before the burn meets him", behind > 160, `${behind.toFixed(0)} m`);
ok("no place is taken from him by waiting", config.climate.takesPlaces === false);
console.log(bad ? `\nbalance.js: ${bad} FAILURE(S)` : "\nbalance.js: all checks passed"); process.exit(bad ? 1 : 0);
