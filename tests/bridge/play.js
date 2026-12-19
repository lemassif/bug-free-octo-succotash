// Little Engineer: a browser test of the real game. Run with the repo served on :8770
//   python3 -m http.server 8770   then   node tests/bridge/play.js [outDir]
// Checks: the title and levels, dragging a beam, the idea bridge wins, an empty
// bridge falls, saves survive a reload, the tall (iPad portrait) screen, and the
// single-file build opened straight from disk.
const path = require('path');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node-tools/node_modules/playwright')); }
const OUT = process.argv[2] || path.join(__dirname, 'shots');
require('fs').mkdirSync(OUT, { recursive: true });
const URL = 'http://localhost:8770/bridge.html';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };

async function waitState(page, want, ms) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const s = await page.evaluate(() => window.BRIDGE.game.sim && window.BRIDGE.game.sim.state); if (want.includes(s)) return s; await page.waitForTimeout(250); } return page.evaluate(() => window.BRIDGE.game.sim && window.BRIDGE.game.sim.state); }

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1180, height: 820 } });
  const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(URL); await page.evaluate(() => localStorage.removeItem('arcade.bridge.v1')); await page.reload();
  await page.waitForFunction(() => window.BRIDGE && window.BRIDGE.ok, null, { timeout: 15000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT, '01-title.png') });
  ok(await page.isVisible('#title'), 'title screen shows');
  ok((await page.$$('#levels .lv')).length === 10, '10 level buttons');
  ok((await page.$$('#levels .lv.locked')).length === 9, 'only level 1 is open at the start');
  const bn = await page.evaluate(() => window.BRIDGE.BUILD.n);
  ok(new RegExp('Build ' + bn + ' ').test(await page.textContent('#build')), 'build stamp shows build ' + bn);

  // level 1: drag a road from the left bolt to the right bolt
  await page.click('#bPlay'); await page.waitForTimeout(600);
  ok(await page.isVisible('#tools'), 'tool bar shows');
  const scr = (x, y) => page.evaluate(([x, y]) => { const B = window.BRIDGE; const v = B._project(x, y); return v; }, [x, y]);
  const a = await scr(0, 0), b = await scr(3, 0);
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move((a.x + b.x) / 2, a.y, { steps: 5 });
  await page.screenshot({ path: path.join(OUT, '02-drag.png') });
  await page.mouse.move(b.x, b.y, { steps: 5 }); await page.mouse.up();
  let d = await page.evaluate(() => window.BRIDGE.game.design);
  ok(d.length === 1 && d[0][4] === 'road' && d[0][0] === 0 && d[0][2] === 3, 'a road beam was laid by dragging: ' + JSON.stringify(d));
  ok(/100|300/.test(await page.textContent('#money')), 'money shows the cost');
  await page.click('#bTest');
  const s1 = await waitState(page, ['won', 'fell', 'stuck'], 25000);
  ok(s1 === 'won', 'level 1 car crosses (' + s1 + ')');
  await page.waitForSelector('#result:not(.hide)', { timeout: 5000 });
  await page.screenshot({ path: path.join(OUT, '03-won.png') });
  ok(/⭐/.test(await page.textContent('#resS')), 'stars on the win card');
  const rep1 = await page.textContent('#report');
  ok(/Engineer's report/.test(rep1) && /Safety factor: (\d|very high)/.test(rep1) && /Bridge weight/.test(rep1) && /Pulled the hardest|Pushed the hardest|bolted at both ends/.test(rep1) && !/1 one|1 beams/.test(rep1), 'the engineer report card shows: ' + rep1.slice(0, 160));

  // every level: the idea bridge wins in the real game too (shown at the end of each)
  for (let i = 1; i < 10; i++) {
    await page.evaluate((i) => { window.BRIDGE.startLevel(i); }, i); await page.waitForTimeout(300);
    await page.click('#bIdea'); await page.waitForTimeout(300);
    if (i === 4 || i === 9) await page.screenshot({ path: path.join(OUT, `04-build-L${i + 1}.png`) });
    await page.click('#bTest'); await page.waitForTimeout(i === 9 ? 2500 : 0);
    if (i === 9) await page.screenshot({ path: path.join(OUT, '05-testing-L10.png') });
    if (i === 6) {
      // the Force X-ray: pulled beams blue with arrows out, pushed beams orange with arrows in
      await page.waitForTimeout(2600); await page.click('#bXray'); await page.waitForTimeout(400);
      const xr = await page.evaluate(() => { const B = window.BRIDGE, s = B.game.sim; let pull = 0, push = 0, arrows = 0; s.beams.forEach(b => { if (b.broken) return; if (b.force > 0) pull++; else push++; b.mesh.children.forEach(c => { if (c.userData.kind === 'arrow' && c.visible) arrows++; }); }); return { on: B.game.xray, pull, push, arrows, legend: document.getElementById('legend').textContent }; });
      ok(xr.on && xr.pull > 3 && xr.push > 3 && xr.arrows > 10 && /pulled/.test(xr.legend) && /pushed/.test(xr.legend), 'X-ray shows pulled and pushed beams with arrows ' + JSON.stringify(xr));
      await page.screenshot({ path: path.join(OUT, '05b-xray-L7.png') });
      const pk = await page.evaluate(() => window.BRIDGE.game.sim.beams.reduce((m, b) => [Math.max(m[0], b.pullMax), Math.max(m[1], b.pushMax)], [0, 0]));
      ok(pk[0] > 0.05 && pk[1] > 0.05, 'the engine keeps the hardest pull and push of each beam ' + pk.map(v => v.toFixed(2)));
    }
    if (i === 4) {
      // the follow camera rides along with the truck
      await page.click('#bFollow'); await page.waitForTimeout(2500);
      const fc = await page.evaluate(() => { const B = window.BRIDGE, c = B.game.sim.car; return { follow: B.S.follow, cam: B._cam(), car: (c.rear.x + c.front.x) / 2 }; });
      ok(fc.follow && Math.abs(fc.cam.x - (fc.car - 2.5)) < 3 && fc.cam.z < 16, 'the follow camera rides along ' + JSON.stringify(fc));
      await page.screenshot({ path: path.join(OUT, '05a-follow-L5.png') });
      await page.click('#bFollow');
    }
    if (i === 7) { ok(await page.evaluate(() => window.BRIDGE.game.xray && window.BRIDGE.S.xray), 'X-ray choice is remembered for the next test'); await page.click('#bXray'); ok(await page.evaluate(() => !window.BRIDGE.game.xray), 'X-ray turns off'); }
    const s = await waitState(page, ['won', 'fell', 'stuck'], 40000);
    ok(s === 'won', `level ${i + 1} idea bridge wins in the game (${s})`);
  }
  // a weak bridge on level 2 (just road) breaks and falls
  await page.evaluate(() => { const B = window.BRIDGE; B.startLevel(1); B.setDesign([[0, 0, 3, 0, 'road'], [3, 0, 6, 0, 'road']]); });
  await page.click('#bTest');
  await page.waitForTimeout(3500); await page.screenshot({ path: path.join(OUT, '06-breaking.png') });
  const s2 = await waitState(page, ['won', 'fell', 'stuck'], 25000);
  ok(s2 === 'fell', 'road with no triangles falls (' + s2 + ')');
  await page.waitForSelector('#result:not(.hide)', { timeout: 5000 });
  await page.screenshot({ path: path.join(OUT, '07-splash.png') });
  const pieces = await page.evaluate(() => { const s = window.BRIDGE.game.sim; return { stubs: s.stubs.length, rec: window.BRIDGE.game.rec.length, splash: s.events.filter(e => e.k !== 'snap').length }; });
  ok(pieces.stubs >= 2 && pieces.rec > 20 && pieces.splash > 0, 'snapped beams break into halves that fall and splash ' + JSON.stringify(pieces));
  ok(await page.isVisible('#resB >> text=Slow motion'), 'a Slow motion button is on the card');
  await page.click('#resB >> text=Slow motion'); await page.waitForTimeout(1500);
  const rp = await page.evaluate(() => ({ st: window.BRIDGE.game.state, label: !document.getElementById('slowmo').classList.contains('hide'), cam: window.BRIDGE._cam() }));
  ok(rp.st === 'replay' && rp.label, 'the slow-motion replay plays ' + JSON.stringify(rp));
  await page.screenshot({ path: path.join(OUT, '06b-slowmo.png') });
  await page.waitForSelector('#result:not(.hide)', { timeout: 30000 });
  ok(await page.evaluate(() => window.BRIDGE.game.state === 'test' && !window.BRIDGE.game.replay), 'the replay ends back at the report card');
  const rep2 = await page.textContent('#report');
  ok(/Safety factor: less than 1/.test(rep2) && /snapped/.test(rep2), 'the report says the safety factor was less than 1');
  ok(await page.isVisible('#resB >> text=Show me'), 'a Show me button is on the card');
  await page.click('#resB >> text=Show me'); await page.waitForTimeout(400);
  const hl = await page.evaluate(() => ({ hl: window.BRIDGE.game.hl, st: window.BRIDGE.game.state, say: document.getElementById('sayT').textContent }));
  ok(hl.st === 'build' && hl.hl && hl.hl.i >= 0 && /too hard/.test(hl.say), 'Show me goes back to building and Rivet points at the beam that snapped first ' + JSON.stringify(hl));
  await page.screenshot({ path: path.join(OUT, '07b-show-me.png') });
  // the hint: Rivet tests it quietly and points at a weak beam
  await page.evaluate(() => { window.BRIDGE.game.hl = null; }); await page.click('#bHint'); await page.waitForTimeout(300);
  const h2 = await page.evaluate(() => ({ hl: window.BRIDGE.game.hl, say: document.getElementById('sayT').textContent }));
  ok(h2.hl && /triangle/.test(h2.say) && !/steel/.test(h2.say), 'the beaver hint points at a weak beam and gives true advice ' + JSON.stringify(h2));
  await page.evaluate(() => window.BRIDGE.setDesign(window.BRIDGE.game.design.slice()));
  ok(await page.evaluate(() => window.BRIDGE.game.hl === null), 'changing the bridge clears the pointer');
  ok(await page.evaluate(() => window.BRIDGE.game.state === 'build' && window.BRIDGE.game.design.length === 2), 'back to building with the design kept');
  // eraser and undo
  await page.click('#bErase'); const m = await scr(1.5, 0); await page.mouse.click(m.x, m.y); await page.waitForTimeout(100);
  ok(await page.evaluate(() => window.BRIDGE.game.design.length === 1), 'eraser removes a tapped beam');
  await page.click('#bUndo'); ok(await page.evaluate(() => window.BRIDGE.game.design.length === 2), 'undo brings it back');

  // saves survive a reload
  await page.reload(); await page.waitForFunction(() => window.BRIDGE && window.BRIDGE.ok);
  const saved = await page.evaluate(() => ({ stars: window.BRIDGE.S.stars, d1: (window.BRIDGE.S.designs[1] || []).length }));
  ok(Object.keys(saved.stars).length === 10 && saved.d1 === 2, 'stars and designs survive a reload ' + JSON.stringify(saved));
  ok((await page.$$('#levels .lv.locked')).length === 0, 'all levels open after winning them');
  await page.screenshot({ path: path.join(OUT, '08-title-done.png') });

  // tall screen (iPad portrait)
  await page.setViewportSize({ width: 820, height: 1180 }); await page.evaluate(() => window.BRIDGE.startLevel(8)); await page.click('#bIdea'); await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, '09-tall-L9.png') });
  const toolsBox = await page.$eval('#tools', e => { const r = e.getBoundingClientRect(); return { w: r.width, right: r.right }; });
  ok(toolsBox.right <= 820 + 1, 'tool bar fits a tall screen');
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));

  // the single-file build from disk
  const file = 'file://' + path.resolve(__dirname, '../../dist/little-engineer.html');
  const p2 = await browser.newPage({ viewport: { width: 1000, height: 700 } }); const e2 = []; p2.on('pageerror', e => e2.push(e.message));
  try { await p2.goto(file); await p2.waitForFunction(() => window.BRIDGE && window.BRIDGE.ok, null, { timeout: 15000 }); await p2.click('#bPlay'); await p2.waitForTimeout(300); await p2.click('#bIdea'); await p2.click('#bTest'); const s3 = await waitState(p2, ['won', 'fell', 'stuck'], 25000); ok(s3 === 'won', 'the single-file build plays from disk (' + s3 + ')'); } catch (e) { ok(false, 'single-file build: ' + e.message); }
  ok(e2.length === 0, 'no errors in the single-file build ' + e2.join(' | '));

  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'all checks passed'); process.exit(fails ? 1 : 0);
})();
