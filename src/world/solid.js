// world/solid.js — what he cannot walk through: boulders, fallen logs, trunks.
//
// Whoever places one says where it is, how wide, and how high it stands (jungle.js, props.js). Anything
// he could step over is left out. A step is refused only if it takes him further in, so that he can
// never be held by one he is already touching. Numbers: config.player.solid.
let C = null, cells = new Map(); const SIZE = 3, key = (i, j) => i * 4096 + j;
export function initSolid(config){ C = config.player.solid; cells = new Map(); }
export function add(x, z, r, high){ if(!C || high < C.stepOver || r < C.least) return; const o = [x, z, r], R = r + C.body; for(let i = Math.floor((x - R) / SIZE); i <= Math.floor((x + R) / SIZE); i++) for(let j = Math.floor((z - R) / SIZE); j <= Math.floor((z + R) / SIZE); j++){ const k = key(i, j); if(!cells.has(k)) cells.set(k, []); cells.get(k).push(o); } }
export function blocks(x, z, x0, z0){ const l = cells.get(key(Math.floor(x / SIZE), Math.floor(z / SIZE))); if(!l) return false; for(const [a, b, r] of l){ const R = r + C.body, d = (x - a) * (x - a) + (z - b) * (z - b); if(d < R * R && d < (x0 - a) * (x0 - a) + (z0 - b) * (z0 - b)) return true; } return false; }
export const all = () => [...new Set([].concat(...cells.values()))];
