// Little Engineer: Bridges. Engine tests (plain Node, fast): every level's 💡 idea carries its vehicle across,
// and weak designs (no bridge, a long road with no triangles) fail the way real ones would.
import { LEVELS, runTest, cost, canPlace, MATERIALS } from '../../bridge-engine.js';
let fails = 0; const check = (n, ok, d) => { console.log((ok ? '  ok   ' : '  FAIL ') + n + (d != null ? '  ' + d : '')); if (!ok) fails++; };
const deckOnly = (x0, x1, n) => { const d = (x1 - x0) / n, o = []; for (let i = 0; i < n; i++) o.push([x0 + i * d, 0, x0 + (i + 1) * d, 0, 'road']); return o; };
LEVELS.forEach((lv, i) => {
  console.log(`L${i + 1} ${lv.name} (${lv.vehicle})`);
  const r = runTest(lv, lv.idea);
  check('the 💡 idea gets across', r.state === 'won', `${r.state} in ${r.t.toFixed(1)} s, peak stress ${(r.sim.beams.reduce((m, b) => Math.max(m, b.peak || 0), 0) || r.maxStress).toFixed(2)}, broke ${r.broke}, cost ${cost(lv.idea)} of ${lv.budget}`);
  check('...within the budget', cost(lv.idea) <= lv.budget, cost(lv.idea) + ' / ' + lv.budget);
  check('...using only this level\'s materials, every beam placeable', lv.idea.every((b, k) => !canPlace(lv, lv.idea.slice(0, k), b)), lv.idea.map((b, k) => canPlace(lv, lv.idea.slice(0, k), b)).filter(Boolean)[0]);
  check('no bridge: the vehicle falls in the river', runTest(lv, []).state === 'fell');
  const span = lv.ground[1][0] - lv.ground[0][1];
  if (span > 3) { const r2 = runTest(lv, deckOnly(lv.ground[0][1], lv.ground[1][0], Math.ceil(span / 3))); check('a road with no triangles under it fails', r2.state !== 'won', r2.state + ', broke ' + r2.broke); }
});
console.log(fails ? fails + ' FAILED' : 'all checks passed');
process.exitCode = fails ? 1 : 0;
