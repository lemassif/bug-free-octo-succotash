// PING! engine test: every cave is the same each time, and Dot can fly from home
// to every pup and every moth and back. Run: node tests/ping/engine.mjs
import { LEVELS, BATS, closedGrid, blankMade, checkMade, windAt, makeCave, path, raycast, collide, solid, BAT_R, MAT } from '../../ping-engine.js';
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
  // a Song Door: shut, it really blocks a pup, but Dot can always fly to its front to sing; open, everything is reachable (above)
  if (lv.door) {
    ok(c.door && c.door.notes.length === lv.door, tag + `: a Song Door with ${lv.door} notes`);
    if (c.door) {
      const shut = { W: c.W, H: c.H, grid: closedGrid(c) };
      ok(c.door.cells.every(k => !c.grid[k]), tag + ': the door fills open tunnel');
      ok(path(shut, c.home, c.door.front), tag + ': Dot can reach the door with it shut');
      ok(Math.hypot(c.door.front.x - c.door.x, c.door.front.y - c.door.y) < 7, tag + ': the door front is close to the door');
      ok(c.pups.some(p => !path(shut, c.home, p)), tag + ': the shut door really blocks a pup');
      ok(c.door.notes.every(n => n >= 0 && n < 4) && c.door.notes.join() === c2.door.notes.join(), tag + ': the song is the same every time');
    }
  } else ok(!c.door, tag + ': no door');
  // drips, roots and wind: where the level says, in open air, and Dot still gets everywhere WITH the wind pushing (a real flight test)
  ok((c.drips || []).length === (lv.drips || 0), tag + `: ${lv.drips || 0} drips`);
  ok((c.roots || []).length === (lv.roots || 0), tag + `: ${lv.roots || 0} dangling roots`);
  ok((c.wind || []).length === (lv.wind || 0), tag + `: ${lv.wind || 0} breezes`);
  (c.drips || []).forEach(d => ok(!solid(c, d.x, d.y) && solid(c, d.x, d.y - 1) && !solid(c, d.x, d.y + d.fall - 1), tag + ': a drip hangs from the ceiling over open air'));
  if (lv.wind) {
    c.pups.forEach((pp, k) => {
      const pa = path(c, c.home, pp); if (!pa) return; const b = { x: c.home.x, y: c.home.y, vx: 0, vy: 0 }; let j = 0, t = 0;
      while (t < 120 && Math.hypot(pp.x - b.x, pp.y - b.y) > 0.9) {
        while (j < pa.length - 1 && Math.hypot(pa[j].x - b.x, pa[j].y - b.y) < 1.2) j++;
        const q = pa[Math.min(pa.length - 1, j + 2)], dx = q.x - b.x, dy = q.y - b.y, d = Math.hypot(dx, dy) || 1, sp = Math.min(7, d * 2.4);
        const h = 1 / 120, f = h * 4, w = windAt(c, b.x, b.y); b.vx += (dx / d * sp - b.vx) * f + w.ax * h; b.vy += (dy / d * sp - b.vy) * f + w.ay * h;
        b.x += b.vx * h; b.y += b.vy * h; collide(c, b, BAT_R); t += h;
      }
      ok(Math.hypot(pp.x - b.x, pp.y - b.y) <= 0.9, tag + `: Dot flies to pup ${k + 1} even with the wind pushing (${t.toFixed(1)} s)`);
    });
  }
  // the hidden bat friend: a real species, asleep somewhere Dot can fly to
  ok(c.friend && BATS.some(b => b.id === c.friend.id), tag + ': a bat friend hides here');
  if (c.friend) { ok(path(c, c.home, c.friend), tag + ': Dot can fly to the bat friend'); ok(c.friend.x === c2.friend.x && c.friend.y === c2.friend.y, tag + ': the friend is in the same place every time'); }
  console.log(`${tag}: ${c.W}x${c.H}, ${c.pups.length} pups, ${c.moths.length} moths, ${counts[1]} moss, ${c.crystals.length} crystals, ${c.pools.length} pools, farthest pup ${longest} cells away`);
});
// every album bat: a cave hides it or a bonus earns it, and every fact is short and has no em dash
BATS.forEach(b => { ok(LEVELS.some(l => l.friend === b.id) || b.bonus, `album: ${b.name} can be found`); ok(!/\u2014/.test(b.fact + b.name + (b.bonus || '')), `album: ${b.name} has no em dash`); ok(b.fact.split(' ').length <= 26, `album: ${b.name} fact is short`); });
ok(new Set(LEVELS.map(l => l.friend)).size === LEVELS.length, 'every cave hides a different friend');
// the Night Forest: moths dodge there, and a forest unlocks from a cave
LEVELS.forEach((lv, i) => { if (lv.world === 'forest') { ok(lv.dodge, lv.name + ': moths can hear Dot'); const c = makeCave(lv); ok(c.leaf && c.mat.some(v => v === MAT.MOSS), lv.name + ': soft leaves'); } if (lv.unlockAfter != null) ok(lv.unlockAfter < i, lv.name + ': unlocks after an earlier level'); });
// the Cave Maker: a drawn cave plays only when Dot can reach every pup and moth
{
  const d = blankMade(), W = d.W, g = d.g.split('');
  ok(checkMade(d).noPups && !checkMade(d).ok, 'maker: a cave with no pups cannot be played yet');
  for (let x = 15; x < 40; x++) for (let y = 13; y <= 17; y++) g[y * W + x] = '0';
  d.g = g.join(''); d.pups = [[38.5, 15.5]]; d.moths = [[25.5, 15.5]];
  ok(checkMade(d).ok, 'maker: a pup at the end of a dug tunnel can be reached');
  const c = makeCave({ made: d }); ok(path(c, c.home, c.pups[0]) && !solid(c, c.home.x, c.home.y), 'maker: the made cave plays like a real one');
  for (let x = 30; x < 33; x++) for (let y = 3; y <= 6; y++) g[y * W + x] = '0';
  // a crystal cluster on the tunnel wall
  const m = d.m.split(''); m[12 * W + 20] = '2'; m[12 * W + 21] = '2'; d.m = m.join('');
  d.g = g.join(''); d.pups.push([31.5, 4.5]);
  const r = checkMade(d); ok(!r.ok && r.badPups.join() === '1', 'maker: a pup sealed in rock is found and shown');
  ok(makeCave({ made: d }).crystals.length === 1, 'maker: touching crystal cells sing as one');
}
console.log(fails ? fails + ' FAILED' : `all checks passed (${Date.now() - t0} ms)`); process.exit(fails ? 1 : 0);
