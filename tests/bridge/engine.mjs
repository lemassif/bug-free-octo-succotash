// Little Engineer: Bridges. Engine tests (plain Node, fast): every level's 💡 idea carries its vehicle across,
// and weak designs (no bridge, a long road with no triangles) fail the way real ones would.
import { LEVELS, runTest, cost, canPlace, MATERIALS, makeSim, RIVERBED, makeCanyon } from '../../bridge-engine.js';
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
// a bridge that breaks: the snapped beams become two halves that hang from their joints or fall and splash
{ console.log('Broken pieces');
  const lv = LEVELS[1], sim = makeSim(lv, [[0, 0, 3, 0, 'road'], [3, 0, 6, 0, 'road']]);
  for (let k = 0; k < 240 * 20 && (sim.state === 'running' || sim.t < sim.endT + 5); k++) sim.step();
  check('it falls', sim.state === 'fell');
  check('each snapped beam makes two halves', sim.stubs.length === 2 * sim.broke && sim.broke > 0, sim.stubs.length + ' halves from ' + sim.broke);
  check('every piece stays a real number and rests at or above the riverbed', sim.nodes.every(n => isFinite(n.x) && isFinite(n.y) && n.y >= RIVERBED - 1e-6));
  check('a half pinned to a bolt hangs down from it', sim.stubs.some(st => st.a.fixed && st.b.y < -1));
  check('splashes are reported', sim.events.some(e => e.k === 'car') && sim.events.some(e => e.k === 'snap'));
  check('the state stays "fell" while the pieces finish falling', sim.state === 'fell' && sim.t > sim.endT + 4.9);
}
// My Canyon: the free-build canyon makes good levels, and a sensible truss crosses each kind
{ console.log('My Canyon');
  const truss = (g, n, h, m) => { const d = g / n, o = []; for (let i = 0; i < n; i++) { const a = i * d, b = a + d, c = a + d / 2; o.push([a, 0, b, 0, 'road'], [a, 0, c, h, m], [c, h, b, 0, m]); if (i < n - 1) o.push([c, h, c + d, h, m]); } return o; };
  const cases = [
    [{}, truss(10, 5, 1.5, 'steel')],
    [{ gap: 4, vehicle: 'car' }, truss(4, 2, 1, 'wood')],
    [{ gap: 12, pier: true, vehicle: 'bus' }, truss(12, 6, 1.5, 'steel').concat([[6, 0, 6, -2.5, 'steel'], [4, 0, 6, -2.5, 'steel'], [8, 0, 6, -2.5, 'steel']])],
    [{ gap: 16, towers: true, low: true, vehicle: 'mixer' }, truss(16, 8, 2, 'steel').concat([[0, -2, 2, 0, 'steel'], [16, -2, 14, 0, 'steel']])]
  ];
  cases.forEach(([cfg, d]) => {
    const lv = makeCanyon(cfg), bad = d.map((b, k) => canPlace(lv, d.slice(0, k), b)).filter(Boolean);
    const r = runTest(lv, d);
    check(`canyon ${JSON.stringify(cfg)}: every beam fits and the ${lv.vehicle} crosses`, !bad.length && r.state === 'won', (bad[0] || r.state) + ', anchors ' + lv.anchors.length);
    check('...and with no bridge it falls', runTest(lv, []).state === 'fell');
  });
  const odd = makeCanyon({ gap: 99, vehicle: 'rocket' });
  check('a strange canyon is made safe (gap 4 to 20, a real vehicle)', odd.cfg.gap === 20 && odd.vehicle === 'truck');
}
console.log(fails ? fails + ' FAILED' : 'all checks passed');
process.exitCode = fails ? 1 : 0;
