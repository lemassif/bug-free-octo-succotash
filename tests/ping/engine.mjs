// PING! engine test: every cave is the same each time, and Dot can fly from home
// to every pup and every moth and back. Run: node tests/ping/engine.mjs
import { LEVELS, BATS, makeCave, path, raycast, collide, solid, BAT_R, MAT } from '../../ping-engine.js';
let fails = 0; const ok = (c, m) => { if (!c) { console.log('FAIL ' + m); fails++; } };
const t0 = Date.now();
LEVELS.forEach((lv, i) => {
  const c = makeCave(lv), c2 = makeCave(lv), tag = `level ${i + 1} ${lv.name}`;
  ok(c.grid.every((v, k) => v === c2.grid[k]), tag + ': the cave is the same every time');
  ok(c.pups.length === lv.pups, tag + `: ${lv.pups} pups (${c.pups.length})`);
  ok(c.moths.length === lv.moths, tag + `: ${lv.moths} moths (${c.moths.length})`);
  ok(!solid(c, c.home.x, c.home.y), tag + ': home is open air');
  for (let y = 0; y < c.H; y++) for (const x of [0, c.W - 1]) ok(c.grid[y * c.W + x] === 1, tag + ': the edge is rock');
  let longest = 0;
  c.pups.forEach((p, k) => { const pa = path(c, c.home, p); ok(pa, tag + `: Dot can fly to pup ${k + 1}`); if (pa) longest = Math.max(longest, pa.length); ok(Math.hypot(p.x - c.home.x, p.y - c.home.y) > 8, tag + `: pup ${k + 1} is not right at home`); });
  c.moths.forEach((m, k) => ok(path(c, c.home, m), tag + `: Dot can reach moth ${k + 1}`));
  // a squeak from home hits rock in every direction
  for (let a = 0; a < 64; a++) { const h = raycast(c, c.home.x, c.home.y, Math.cos(a / 64 * 6.283), Math.sin(a / 64 * 6.283), 200); ok(h.cell >= 0, tag + ': squeak hits rock'); }
  // Dot cannot fly through rock: aim hard at a wall many times
  const p = { x: c.home.x, y: c.home.y, vx: 0, vy: 0 };
  for (let s = 0; s < 400; s++) { p.vx = -8; p.vy = 0; p.x += p.vx / 60; collide(c, p, BAT_R); }
  ok(!solid(c, p.x, p.y) && !solid(c, p.x - BAT_R + 0.05, p.y), tag + ': Dot stays out of the rock');
  // what the walls are made of: the same every time, only on walls, pools lie on a floor and never block the way
  ok(c.mat.every((v, k) => v === c2.mat[k]), tag + ': the walls are the same every time');
  let bad = 0, counts = [0, 0, 0, 0];
  c.mat.forEach((v, k) => { if (!v) return; counts[v]++; if (!c.grid[k]) bad++; });
  ok(!bad, tag + ': moss, crystal and pool floors are all on rock');
  ok(c.crystals.length === lv.crystals, tag + `: ${lv.crystals} crystal clusters (${c.crystals.length})`);
  ok(c.pools.length === lv.pools, tag + `: ${lv.pools} pools (${c.pools.length})`);
  if (lv.moss) ok(counts[MAT.MOSS] > lv.moss * 3, tag + ': there is moss');
  c.pools.forEach((p, k) => { for (let x = p.x0; x <= p.x1; x++) ok(!c.grid[p.y * c.W + x] && c.grid[(p.y + 1) * c.W + x], tag + `: pool ${k + 1} lies on a floor`); ok(path(c, c.home, { x: (p.x0 + p.x1 + 1) / 2, y: p.y - 0.5 }), tag + `: Dot can fly to pool ${k + 1}`); });
  // the hidden bat friend: a real species, asleep somewhere Dot can fly to
  ok(c.friend && BATS.some(b => b.id === c.friend.id), tag + ': a bat friend hides here');
  if (c.friend) { ok(path(c, c.home, c.friend), tag + ': Dot can fly to the bat friend'); ok(c.friend.x === c2.friend.x && c.friend.y === c2.friend.y, tag + ': the friend is in the same place every time'); }
  console.log(`${tag}: ${c.W}x${c.H}, ${c.pups.length} pups, ${c.moths.length} moths, ${counts[1]} moss, ${c.crystals.length} crystals, ${c.pools.length} pools, farthest pup ${longest} cells away`);
});
// every album bat: a cave hides it or a bonus earns it, and every fact is short and has no em dash
BATS.forEach(b => { ok(LEVELS.some(l => l.friend === b.id) || b.bonus, `album: ${b.name} can be found`); ok(!/\u2014/.test(b.fact + b.name + (b.bonus || '')), `album: ${b.name} has no em dash`); ok(b.fact.split(' ').length <= 26, `album: ${b.name} fact is short`); });
ok(new Set(LEVELS.map(l => l.friend)).size === LEVELS.length, 'every cave hides a different friend');
console.log(fails ? fails + ' FAILED' : `all checks passed (${Date.now() - t0} ms)`); process.exit(fails ? 1 : 0);
