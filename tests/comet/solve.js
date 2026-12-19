// Little Comet: checks every level can really be finished, by searching launch angles and speeds
// through the game's own gravity. Run a server at the repo root first: python3 -m http.server 8770
// checks every level can be finished: a greedy search over launch angles and speeds, using the game's own gravity
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await b.newPage({ viewport: { width: 400, height: 500 } });
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto((process.env.COMET_URL || 'http://127.0.0.1:8770/comet.html'), { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.COMET && COMET.ok);
  const res = await page.evaluate(() => {
    const out = [];
    COMET.S.helper = false;      // prove it with the normal (smaller) wake-up rings
    // the 18 levels, then pretend skies made for 8 different days (Today's Sky makes a new one each day)
    const skies = COMET.LEVELS.map((lv, i) => ({ lv, go: () => COMET.startLevel(i) }));
    for (let d = 1; d <= 8; d++) { const lv = COMET.readySky('day:2027-01-0' + d, 'Today\'s Sky', 'day ' + d); lv.name = 'Today\'s Sky for 2027-01-0' + d; skies.push({ lv, go: () => COMET.playSky(lv) }); }
    skies.forEach(({ lv, go }, i) => {
      go(); COMET.home();
      const bodies = COMET.bodies, need = bodies.filter(b => !b.star && !b.hole);
      const awake = new Set(); let t = 0, shots = 0; const log = [];
      while (awake.size < need.length && shots < 8) {
        let best = null;
        for (let a = 0; a < 360; a += 3) for (let sp = 5; sp <= 24; sp += 1.5) {
          const vx = Math.cos(a * Math.PI / 180) * sp, vz = Math.sin(a * Math.PI / 180) * sp, got = new Set();
          const pts = COMET.simulate(lv.start[0], lv.start[1], vx, vz, t, 14, (b) => { if (!awake.has(b.name)) got.add(b.name); });
          const score = got.size * 10 - (pts.hit && pts.hit.crash ? 0.5 : 0);
          if (got.size && (!best || score > best.score)) best = { score, got, a, sp, dur: pts.length * 14 / 240 };
        }
        shots++;
        if (!best) { t += 2; log.push('miss'); continue; }
        best.got.forEach(n => awake.add(n)); t += best.dur + 1.5; log.push(best.a + '°@' + best.sp + '→' + [...best.got].join('+'));
      }
      out.push({ i: i + 1, name: lv.name, par: lv.par, shots, done: awake.size === need.length, log: log.join(' | ') });
    });
    return out;
  });
  let bad = 0; res.forEach(r => { if (!(r.done && r.shots <= r.par + 1)) bad++; }); res.forEach(r => console.log((r.done && r.shots <= r.par + 1 ? 'ok   ' : 'CHECK') + ` L${r.i} ${r.name}: ${r.done ? 'solved' : 'NOT SOLVED'} in ${r.shots} (par ${r.par})   ${r.log}`));
  console.log('ERRORS: ' + (errs.length ? errs.join(' | ') : 'none')); console.log(bad || errs.length ? 'PROBLEMS: ' + bad : 'all levels solvable'); process.exitCode = bad || errs.length ? 1 : 0;
  await b.close();
})();
