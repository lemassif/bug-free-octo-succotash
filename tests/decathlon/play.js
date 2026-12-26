// Decathlon: a browser test of the real game. It serves the repo itself.
//   node tests/decathlon/play.js            every part, at the same time
//   node tests/decathlon/play.js play       one part: play, faults, saves, flat, offline
// The clock is stepped by hand, so ten events take seconds and nothing depends on the speed of the machine.
const fs = require('fs'), path = require('path'), http = require('http'), { spawn } = require('child_process'), ROOT = path.join(__dirname, '..', '..');
const PARTS = ['play', 'faults', 'saves', 'flat', 'offline'], part = process.argv[2];
if (!part) { let bad = 0, left = PARTS.length; for (const p of PARTS) { let out = ''; const c = spawn(process.execPath, [__filename, p]); c.stdout.on('data', d => { out += d; }); c.stderr.on('data', d => { out += d; }); c.on('close', code => { if (code) bad++; console.log('== ' + p + '\n' + out.trim()); if (!--left) { console.log(bad ? bad + ' part(s) FAILED' : 'all parts passed'); process.exit(bad ? 1 : 0); } }); } return; }
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node-tools/node_modules/playwright')); }
const TYPE = { html: 'text/html', js: 'text/javascript', json: 'application/json', webp: 'image/webp', jpg: 'image/jpeg', webmanifest: 'application/manifest+json' };
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const CLOCK = () => {
  const q = []; let now = 1000; window.requestAnimationFrame = f => q.push(f); performance.now = () => now;
  const one = () => { const D = window.Deca3D; if (D) D.__skip = true; now += 1000 / 60; q.splice(0).forEach(f => f(now)); }, sleep = ms => new Promise(r => setTimeout(r, ms));
  const T = window.T = { log: [], sleep, step(n) { for (let i = 0; i < n; i++) one(); }, el: id => document.getElementById(id), side: 0,
    async click(id) { for (let i = 0; i < 400; i++) { const b = T.el(id); if (b && b.offsetParent && !b.disabled) { b.click(); return true; } T.step(1); await sleep(5); } throw new Error('no button ' + id); },
    async turn() { await T.click('turnGo'); for (let i = 0; i < 400 && !window.__dec.G.ctl; i++) { T.step(1); await sleep(15); } },
    ph: () => { const c = window.__dec.G.ctl; return c && c.dbg ? c.dbg() : null; },
    /* tap left and right in turn until something is true */
    run(rate, until, max = 200) { let acc = 0; for (let i = 0; i < max * 60; i++) { const d = T.ph(); if (!d || until(d)) return d; acc += rate / 60; while (acc >= 1) { acc--; window.__dec.tap(T.side ^= 1 ? 'L' : 'R'); } T.step(1); } return null; },
    act(v) { window.__dec.action(v); },
    /* let the result, the replay and the cards go by until the next button */
    async settle() { for (let i = 0; i < 2500; i++) { const G = window.__dec.G; if (G.skip) { T.seen = (T.seen || 0) + 1; T.step(30); if (G.skip) G.skip(); } if (['turnGo', 'evNext', 'hdJump', 'fAgain'].some(id => T.el(id) && T.el(id).offsetParent)) return; T.step(4); if (i % 20 === 0) await sleep(5); } throw new Error('stuck after an attempt'); },
    /* one attempt at whatever is on */
    async attempt(id, rate) {
      const hop = d => d.phase !== 'run';
      if (id === '110h') { const H = window.Deca.HURDLES; let k = 0; T.run(0, d => d.phase === 'run'); T.run(rate, d => { while (k < 10 && d.x > H[k] - 1.9) { T.act(true); T.act(false); k++; } return d.phase !== 'run'; }); }
      else if (['100', '400', '1500'].includes(id)) { T.run(0, d => d.phase === 'run'); T.run(rate, hop); }
      else if (id === 'lj') { T.run(rate, d => d.x > 31.4); T.act(true); T.run(0, d => d.angle >= 21 || d.phase !== 'angle'); T.act(false); }
      else if (id === 'sp') { T.run(rate, d => d.power > .75 || d.pwT > 1.7); T.act(true); T.run(0, d => d.angle >= 39 || d.phase !== 'angle'); T.act(false); }
      else if (id === 'dt') { T.run(rate, d => d.pwT > 1.2 && Math.abs((d.arrow + 540) % 360 - 180) < 14); T.act(true); T.act(false); }
      else if (id === 'jt') { T.run(rate, d => d.x > 21); T.act(true); T.run(0, d => d.angle >= 33 || d.phase !== 'angle'); T.act(false); }
      else if (id === 'hj') { T.run(rate, d => d.x > 13.8); T.act(true); T.act(false); T.step(36); T.act(true); T.act(false); }
      else if (id === 'pv') { T.run(rate, d => d.x > 27.8); T.act(true); T.act(false); T.step(42); T.act(true); T.act(false); }
      T.step(5); await T.settle();
    } };
};
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }); await new Promise(r => srv.listen(0, r)); const URL = 'http://localhost:' + srv.address().port + '/decathlon.html';
  const flat = part === 'flat', b = await chromium.launch({ args: flat ? ['--no-sandbox', '--disable-gpu', '--disable-3d-apis'] : ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), ctx = await b.newContext({ viewport: { width: 420, height: 300 }, serviceWorkers: part === 'offline' ? 'allow' : 'block' }), page = await ctx.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/WebGL|GPU|context/i.test(m.text())) errs.push(m.text().slice(0, 200)); });
  const missing = []; page.on('response', r => { if (r.status() >= 400) missing.push(r.url()); });
  if (part !== 'offline') await page.addInitScript(CLOCK);
  const ready = () => page.waitForFunction(() => window.Deca3D && window.Deca3D.ok && window.Deca3D.ready, null, { timeout: 40000, polling: 100 }), S5 = [{ name: 'Chance', human: true }, { name: 'Kowalski', human: false }, { name: 'Okafor', human: false }, { name: 'Lindqvist', human: false }];
  const decathlon = (slots, rate) => page.evaluate(async ([slots, rate]) => { const G = window.__dec.G, E = window.Deca.EVENTS, out = []; G.muted = true; G.diff = 'pro'; window.__dec.newGame(slots);
    for (let e = 0; e < 10; e++) { await T.click('evGo'); let n = 0; for (;;) { if (T.el('evNext') && T.el('evNext').offsetParent) break; if (E[e].kind === 'height') { if (T.el('turnGo') && T.el('turnGo').offsetParent) await T.turn(); if (n++ > 7 && !T.el('hdec').hidden) { T.el('hdStop').click(); T.step(3); } else { if (T.el('hdec').hidden) { T.step(3); await T.sleep(3); if (n > 60) throw new Error('height series stuck'); continue; } T.el('hdJump').click(); T.step(2); await T.attempt(E[e].id, rate); } } else { await T.turn(); T.step(2); await T.attempt(E[e].id, E[e].id === '1500' ? Math.min(6, rate) : E[e].id === '400' ? 8 : rate); } T.step(3); await T.sleep(2); if (n > 80) throw new Error('stuck in ' + E[e].id); }
      out.push({ id: E[e].id, perf: G.athletes[0].res[e].perf, pts: G.athletes[0].res[e].pts, all: G.athletes.every(a => a.res[e].pts != null), save: !!localStorage.getItem('decathlon.save.v1') }); await T.click('evNext'); T.step(2); }
    for (let i = 0; i < 300 && !(T.el('fAgain') && T.el('fAgain').offsetParent); i++) { T.step(5); if (i === 40) out.podium = !!(window.Deca3D.ok && G.lobby && G.lobby.kind === 'podium'); if (G.skip && i > 60) G.skip(); await T.sleep(2); }
    return { out, podium: out.podium, final: !!(T.el('fAgain') && T.el('fAgain').offsetParent), total: G.athletes[0].total, sum: G.athletes[0].res.reduce((q, r) => q + r.pts, 0), rec: JSON.parse(localStorage.getItem('decathlon.records.v1') || '[]'), save: localStorage.getItem('decathlon.save.v1'), looks: G.athletes.map(a => a.look), replays: T.seen || 0 }; }, [slots, rate]);
  try {
    await page.goto(URL, { waitUntil: 'load' });
    if (part === 'play') {
      await ready(); const r = await decathlon(S5, 10); console.log('     ' + r.out.map(o => o.id + ' ' + (o.perf == null ? 'none' : Math.round(o.perf * 100) / 100) + ' (' + o.pts + ')').join(', ') + ' = ' + r.total);
      ok(r.out.length === 10 && r.out.every(o => o.all), 'all ten events played to the end and scored for everybody'); ok(r.out.every(o => o.perf != null && o.pts > 0), 'the player has a mark in every event'); ok(r.total === r.sum && r.total > 2500, 'the total is the sum of the events'); ok(r.out.slice(0, 9).every(o => o.save) && !r.save, 'saved after each event, and cleared at the end');
      ok(r.podium && r.final, 'medal ceremony, then the final table'); ok(r.replays >= 8, 'replays were shown: ' + r.replays); ok(r.rec.length === 1 && r.rec[0].total === r.total, 'the total is in the records'); ok(new Set(r.looks).size === 4 && r.looks.every(l => l >= 0 && l < 8), 'four different people: ' + r.looks);
    } else if (part === 'faults') {
      await ready();
      const f = await page.evaluate(async (S5) => { const G = window.__dec.G, o = {}; G.muted = true; G.diff = 'pro'; const go = async (e) => { G.ctl = null; G.skip = null; window.__dec.newGame(S5); G.evIdx = e; window.__dec.startEvent(); await T.click('evGo'); await T.turn(); T.step(3); };
        const flurry = () => { for (let i = 0; i < 6; i++) window.__dec.tap(i % 2 ? 'L' : 'R'); T.step(3); return G.toast && G.toast.s; }; await go(0); T.step(10); o.marks = flurry(); T.run(0, d => d.phase === 'set'); const first = flurry(); T.run(0, d => d.phase === 'set'); o.start = first + ', ' + flurry();
        await go(1); T.run(10, d => d.foul || d.phase === 'land'); T.step(120); o.lj = G.ctl ? T.ph().foul : 'gone'; await T.settle(); o.ljMark = G.athletes[0].res[1].marks[0];
        await go(6); T.run(10, d => d.pwT > 1 && Math.abs((d.arrow + 540) % 360 - 180) > 120); T.act(true); T.act(false); T.step(100); o.dt = T.ph().foul; await T.settle();
        await go(8); T.run(10, d => d.foul || d.phase === 'land'); T.step(60); o.jt = T.ph().foul; await T.settle();
        for (const [e, k] of [[3, 'hj'], [7, 'pv']]) { await go(e); let n = 0; while (!G.athletes[0].res[e].done && n++ < 6) { T.el('hdJump').click(); T.step(2); T.run(k === 'hj' ? 3 : 4, d => d.x > (k === 'hj' ? 8 : 26.5)); T.act(true); T.act(false); for (let i = 0; i < 400 && T.el('hdec').hidden && !G.athletes[0].res[e].done; i++) { T.step(2); await T.sleep(i > 200 ? 8 : 0); } } o[k] = [n, G.athletes[0].res[e].perf, G.athletes[0].res[e].log.map(l => l.h + (l.ok ? 'O' : 'X')).join(' ')]; }
        await go(4); T.run(0, d => d.phase === 'run'); T.run(8, d => d.x > 60); document.getElementById('pauseBtn').click(); T.step(20); const x = T.ph().x; T.step(60); o.pause = T.ph().x === x; document.getElementById('pResume').click(); T.run(8, d => d.x > 80); o.resume = T.ph().x > 80; document.getElementById('pauseBtn').click(); document.getElementById('pQuit').click(); T.step(30); o.quit = !document.getElementById('title').hidden; return o; }, S5);
      ok(!f.marks, 'tapping on your marks does no harm'); ok(/FALSE START, DISQ/.test(f.start), 'two false starts and you are out: ' + f.start); ok(f.lj === true && f.ljMark == null, 'running over the long jump board is a foul'); ok(f.dt === true, 'a discus outside the sector is a foul'); ok(f.jt === true, 'running over the javelin line is a foul'); ok(f.hj[0] === 3 && f.hj[1] == null, 'three high jump misses end the event: ' + f.hj); ok(f.pv[0] === 3 && f.pv[1] == null, 'three pole vault misses end the event'); ok(f.pause && f.resume && f.quit, 'pause, resume and quit');
    } else if (part === 'saves') {
      await ready(); await page.evaluate(async (S5) => { const G = window.__dec.G; G.muted = true; G.diff = 'pro'; window.__dec.newGame(S5); await T.click('evGo'); await T.turn(); await T.attempt('100', 10); const s = JSON.parse(localStorage.getItem('decathlon.save.v1')); s.athletes.forEach(a => { delete a.look; }); localStorage.setItem('decathlon.save.v1', JSON.stringify(s)); localStorage.setItem('decathlon.records.v1', JSON.stringify([{ name: 'Chance', total: 7001, date: 'x' }])); }, S5);      // a save from before the athletes had faces
      await page.reload({ waitUntil: 'load' }); await ready(); const r = await page.evaluate(async () => { await T.click('bContinue'); const G = window.__dec.G, pts = G.athletes[0].total; await T.click('evGo'); await T.turn(); await T.attempt('lj', 10); return { ev: G.evIdx, pts, looks: G.athletes.map(a => a.look), marks: G.athletes[0].res[1].marks.length, rec: localStorage.getItem('decathlon.records.v1') }; });
      ok(r.ev === 1 && r.pts > 0, 'an old save continues at the long jump with its ' + r.pts + ' points'); ok(new Set(r.looks).size === 4, 'and its athletes are given faces: ' + r.looks); ok(r.marks === 1, 'the next event can be played'); ok(/7001/.test(r.rec), 'old records are kept');
    } else if (part === 'flat') {
      await page.waitForFunction(() => window.Deca3D && !window.Deca3D.loading && !window.Deca3D.ok, null, { timeout: 20000, polling: 100 }); ok(true, 'without WebGL the 2D view takes over'); const r = await decathlon(S5, 10); ok(r.out.length === 10 && r.final && r.total === r.sum && r.total > 2500, 'all ten events play in 2D: ' + r.total + ' points');
    } else if (part === 'offline') {
      await page.evaluate(() => navigator.serviceWorker.register('sw.js').catch(() => { })); for (let i = 0; i < 100 && !(await page.evaluate(() => !!navigator.serviceWorker.controller)); i++) await page.waitForTimeout(300);
      await new Promise(r => { srv.closeAllConnections(); srv.close(r); }); errs.length = 0; await page.reload({ waitUntil: 'load' }); await ready(); ok(true, 'loads with no network at all');
      const miss = await page.evaluate(async () => { const rigs = []; for (let i = 0; i < 8; i++) rigs.push({ look: i, color: '#ffffff', bib: 9, name: 'x' }); await window.Deca3D.prepare(rigs); return window.Deca3D.ok; }); ok(miss, 'all eight athletes are stored on the device');
    }
  } catch (e) { ok(false, String(e.stack || e).slice(0, 700)); }
  ok(!errs.length, 'no errors on the page' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : '')); if (missing.length) ok(false, 'missing files: ' + missing.slice(0, 5)); await b.close(); process.exit(fails ? 1 : 0);
})();
