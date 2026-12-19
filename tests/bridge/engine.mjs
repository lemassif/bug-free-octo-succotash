// Little Engineer: Bridges. Engine tests (plain Node, fast): every level's 💡 idea carries its vehicle across,
// and weak designs (no bridge, a long road with no triangles) fail the way real ones would.
import { LEVELS, runTest, cost, canPlace, MATERIALS, makeSim, RIVERBED, makeCanyon, hitsLane, laneBlocked, drawOpen } from '../../bridge-engine.js';
let fails = 0; const check = (n, ok, d) => { console.log((ok ? '  ok   ' : '  FAIL ') + n + (d != null ? '  ' + d : '')); if (!ok) fails++; };
const deckOnly = (x0, x1, n, m) => { const d = (x1 - x0) / n, o = []; for (let i = 0; i < n; i++) o.push([x0 + i * d, 0, x0 + (i + 1) * d, 0, m || 'road']); return o; };
LEVELS.forEach((lv, i) => {
  console.log(`L${i + 1} ${lv.name} (${lv.vehicle})`);
  const r = runTest(lv, lv.idea);
  check('the 💡 idea gets across', r.state === 'won', `${r.state} in ${r.t.toFixed(1)} s, peak stress ${(r.sim.beams.reduce((m, b) => Math.max(m, b.peak || 0), 0) || r.maxStress).toFixed(2)}, broke ${r.broke}, cost ${cost(lv.idea)} of ${lv.budget}`);
  check('...within the budget', cost(lv.idea) <= lv.budget, cost(lv.idea) + ' / ' + lv.budget);
  check('...using only this level\'s materials, every beam placeable', lv.idea.every((b, k) => !canPlace(lv, lv.idea.slice(0, k), b)), lv.idea.map((b, k) => canPlace(lv, lv.idea.slice(0, k), b)).filter(Boolean)[0]);
  check('no bridge: the vehicle falls in the river', runTest(lv, []).state === 'fell');
  const span = lv.ground[1][0] - lv.ground[0][1];
  if (span > 3) { const r2 = runTest(lv, deckOnly(lv.ground[0][1], lv.ground[1][0], Math.ceil(span / 3), lv.mats.includes('road') ? 'road' : 'track')); check('a road with no triangles under it fails', r2.state !== 'won', r2.state + ', broke ' + r2.broke); }
});
// Rail Valley: a railroad bridge must be stiff. A truss that is strong enough but too shallow bends too much, and the train stops to be safe.
{ console.log('Rail Valley');
  const lv = LEVELS.find(l => l.name === 'All Aboard'), d = (h, m) => { const o = deckOnly(0, 10, 4, 'track'); for (let i = 0; i < 4; i++) { const a = i * 2.5, b = a + 2.5, c = a + 1.25; o.push([a, 0, c, h, m], [c, h, b, 0, m]); if (i < 3) o.push([c, h, c + 2.5, h, m]); } return o; };
  const tall = runTest(lv, d(2, 'steel')), low = runTest(lv, d(1.5, 'steel'));
  check('a tall steel truss is stiff enough', tall.state === 'won', 'sag ' + (tall.sim.sag * 100).toFixed(1) + ' cm of ' + (lv.maxSag * 100).toFixed(1));
  check('a shorter one holds the train but bends too much: the train stops', low.state === 'bent' && low.broke === 0, low.state + ', sag ' + (low.sim.sag * 100).toFixed(1) + ' cm');
  check('trains only run on track: a road deck is not in Rail Valley', LEVELS.filter(l => l.world === 'rail').every(l => !l.mats.includes('road') && l.mats.includes('track')));
  const tc = makeCanyon({ gap: 10, vehicle: 'loco' }), tr = runTest(tc, d(2, 'steel'));
  check('a train can cross My Canyon on track', tc.train.length === 3 && tr.state === 'won', tr.state);
}
// Concrete Hills: plain concrete cracks when pulled. An all-concrete truss fails; the same truss in reinforced concrete holds.
{ console.log('Concrete Hills');
  const lv = LEVELS.find(l => l.name === 'Steel Inside'), tr = (m) => { const o = deckOnly(0, 12, 4); for (let i = 0; i < 4; i++) { const a = i * 3, b = a + 3, c = a + 1.5; o.push([a, 0, c, 2, m], [c, 2, b, 0, m]); if (i < 3) o.push([c, 2, c + 3, 2, m]); } return o; };
  const plain = runTest(lv, tr('concrete')), rc = runTest(lv, tr('rcc'));
  const firstSnap = plain.sim.beams.filter(b => b.broken).sort((a, b) => a.brokeAt - b.brokeAt)[0];
  check('a plain concrete truss cracks, and the first beam to go was being pulled', plain.state === 'fell' && firstSnap && firstSnap.force > 0, plain.state);
  check('the same truss in reinforced concrete holds the bus', rc.state === 'won', rc.state);
  check('concrete is cheaper and stronger in a squeeze than steel, and much weaker in a pull', MATERIALS.concrete.cost < MATERIALS.steel.cost && MATERIALS.concrete.compression > MATERIALS.steel.compression && MATERIALS.concrete.tension < MATERIALS.wood.tension);
  const arch = LEVELS.find(l => l.name === 'Concrete Arch'), allC = arch.idea.map(b => b[4] === 'wood' ? [...b.slice(0, 4), 'concrete'] : b);
  check('in the arch, swapping the wood diagonals for concrete makes it fail', runTest(arch, allC).state === 'fell');
}
// Boat Harbor: nothing may be built in the boat lane, and every idea bridge leaves it clear
{ console.log('Boat Harbor');
  const H = LEVELS.filter(l => l.lane);
  check('three harbor levels with a boat lane', H.length === 3);
  check('no idea bridge touches its boat lane', H.every(l => l.idea.every(b => !hitsLane(l.lane, b))));
  const sail = LEVELS.find(l => l.name === 'Sailboat');
  check('an arch under the road is refused in the lane', canPlace(sail, [], [0, -2, 3, -1, 'steel']) === 'Keep the boat lane clear!');
  check('a beam that only touches the edge of the lane is fine', !canPlace(sail, [], [0, -2, 2, -1, 'steel']));
  check('a road over the top of the lane is fine', !canPlace(sail, [], [3, 0, 6, 0, 'road']));
  const tall = LEVELS.find(l => l.name === 'Tall Ship');
  check('on Tall Ship a flat road is refused (the ship is too tall)', canPlace(tall, [], [6, 0, 9, 0, 'road']) === 'Keep the boat lane clear!');
  const bc = makeCanyon({ gap: 12, boat: true, sky: 'rain' }), pc = makeCanyon({ gap: 12, boat: true, pier: true });
  check('My Canyon can have a boat lane and weather (but not a lane with a pier in it)', bc.lane && bc.lane[0] === 3 && bc.lane[1] === 9 && bc.sky === 'rain' && !pc.lane, JSON.stringify(bc.lane));
}
// the load test: the vehicle stops in the middle and waits, then drives on
{ console.log('Load test');
  const lv = LEVELS.find(l => l.name === 'Steel'), s = makeSim(lv, lv.idea, { stopMid: true });
  let stopped = 0, xAt = 0;
  for (let k = 0; k < 240 * 60 && s.state === 'running'; k++) { const x0 = s.car.front.x; s.step(); if (Math.abs(s.car.front.x - x0) < 1e-4) { stopped += 1 / 240; xAt = (s.car.front.x + s.car.rear.x) / 2; } }
  check('the truck stops near the middle for about 3 seconds, then makes it across', s.state === 'won' && stopped > 2.5 && Math.abs(xAt - s.mid) < 1.2, s.state + ', stopped ' + stopped.toFixed(1) + ' s at x=' + xAt.toFixed(1) + ' (middle ' + s.mid + ')');
  const passed = LEVELS.filter(l => runTest(l, l.idea, 70, { stopMid: true }).state === 'won').length;
  check('most idea bridges also pass a load test', passed >= LEVELS.length - 3, passed + ' of ' + LEVELS.length);
}
// Moving Bridges: the drawbridge lifts out of the boat lane in time, comes back down, and then the car crosses
{ console.log('Moving Bridges');
  LEVELS.filter(l => l.draw).forEach(lv => {
    const s = makeSim(lv, lv.idea); let upClear = false, downAgain = false, carWaited = true;
    for (let k = 0; k < 240 * 40 && s.state === 'running'; k++) { s.step(); if (Math.abs(s.t - lv.draw.boat) < 0.01) upClear = !laneBlocked(s, lv.draw.lane); if (s.t > lv.draw.down[1] + 0.2 && s.t < lv.draw.go) downAgain = laneBlocked(s, lv.draw.lane); if (s.t < lv.draw.go - 0.1 && s.car.front.x > lv.ground[0][1] - 4.9) carWaited = false; }
    check(lv.name + ': open when the boat comes, the boat lane is clear', upClear);
    check(lv.name + ': it comes back down before the car goes', downAgain && s.state === 'won' && carWaited, s.state);
    const fixed = lv.idea.filter(b => b[4] !== 'piston'), r = runTest(lv, fixed);
    check(lv.name + ': with no piston the bridge cannot lift (or stand)', r.state !== 'won', r.state);
  });
  const dl = LEVELS.find(l => l.name === 'Drawbridge'), joined = dl.idea.concat([[7, 0, 7.5, 0, 'road']]);
  check('Drawbridge: if the lifting part is bolted to the far side, it cannot open and the boat is blocked', runTest(dl, joined).state === 'blocked');
  check('the piston plan opens smoothly and closes again', drawOpen(dl.draw, 0) === 0 && drawOpen(dl.draw, 5) === 1 && drawOpen(dl.draw, 12) === 0);
}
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
