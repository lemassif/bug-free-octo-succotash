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
  const NL = await page.evaluate(() => window.BRIDGE.LEVELS.length);
  ok((await page.$$('#levels .lv')).length === NL, NL + ' level buttons');
  ok((await page.$$('#levels .wh')).length >= 2, 'levels are grouped into worlds');
  ok((await page.$$('#levels .lv.locked')).length === NL - 1, 'only level 1 is open at the start');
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
  for (let i = 1; i < NL; i++) {
    await page.evaluate((i) => { window.BRIDGE.startLevel(i); }, i); await page.waitForTimeout(300);
    await page.click('#bIdea'); await page.waitForTimeout(300);
    if (i === 4 || i === 9 || i === 10) await page.screenshot({ path: path.join(OUT, `04-build-L${i + 1}.png`) });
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
    if (i === 12) { await page.waitForTimeout(3000); await page.screenshot({ path: path.join(OUT, '05c-freight-train.png') }); }
    if (i === 19) { await page.waitForFunction(() => window.BRIDGE.game.sim && window.BRIDGE.game.sim.t > 4.8, null, { timeout: 40000 }); await page.screenshot({ path: path.join(OUT, '05d-drawbridge-up.png') });
      ok(await page.evaluate(() => window.BRIDGE.game.sim.open > 0.9 && window.BRIDGE.boat.on), 'the drawbridge is up and the boat is coming'); }
    if (i === 20) {
      const s20 = await waitState(page, ['won', 'fell', 'stuck', 'bent', 'blocked'], 60000);
      await page.waitForSelector('#result:not(.hide)', { timeout: 6000 }); await page.waitForTimeout(600);
      ok(/real engineer/.test(await page.textContent('#resT')) && /Certificate/.test(await page.textContent('#resF')) && s20 === 'won', 'the last level ends with the grand finale certificate');
      await page.screenshot({ path: path.join(OUT, '05e-finale.png') });
    }
    const s = await waitState(page, ['won', 'fell', 'stuck', 'bent', 'blocked'], 60000);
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
  // the Mirror: build on one side, it appears on the other
  await page.evaluate(() => window.BRIDGE.setDesign([]));
  await page.click('#bMirror'); await page.click('#m-wood');
  let j1 = await scr(0, 0), j2 = await scr(1.5, 1.5);
  await page.mouse.move(j1.x, j1.y); await page.mouse.down(); await page.mouse.move(j2.x, j2.y, { steps: 5 }); await page.mouse.up();
  d = await page.evaluate(() => window.BRIDGE.game.design);
  ok(d.length === 2 && d.some(b => b[0] === 6 && b[2] === 4.5 && b[3] === 1.5), 'the Mirror builds the same beam on the other side ' + JSON.stringify(d));
  await page.screenshot({ path: path.join(OUT, '07c-mirror.png') });
  // the Move tool: drag a joint and its beams follow (the mirror joint too)
  await page.click('#bMove'); j1 = await scr(1.5, 1.5); j2 = await scr(1.5, 2);
  await page.mouse.move(j1.x, j1.y); await page.mouse.down(); await page.mouse.move(j2.x, j2.y, { steps: 5 }); await page.mouse.up();
  d = await page.evaluate(() => window.BRIDGE.game.design);
  ok(JSON.stringify(d) === JSON.stringify([[0, 0, 1.5, 2, 'wood'], [6, 0, 4.5, 2, 'wood']]), 'Move slides a joint and its mirror ' + JSON.stringify(d));
  j1 = await scr(0, 0); await page.mouse.click(j1.x, j1.y);
  ok(await page.evaluate(() => window.BRIDGE.game.design.length === 2 && /bolts stay/.test(document.getElementById('sayT').textContent)), 'red bolts cannot be moved');
  await page.click('#bErase'); j1 = await scr(0.75, 1); await page.mouse.click(j1.x, j1.y);
  ok(await page.evaluate(() => window.BRIDGE.game.design.length === 0), 'with the Mirror on, erasing takes away both sides');
  await page.click('#bMirror'); await page.click('#bUndo'); ok(await page.evaluate(() => window.BRIDGE.game.design.length === 2), 'undo brings both sides back');
  await page.evaluate(() => window.BRIDGE.setDesign([[0, 0, 3, 0, 'road'], [3, 0, 6, 0, 'road']]));
  // two fingers: pinch to zoom out, then the 🔍 button shows it all again; nothing gets built by a pinch
  const before = await page.evaluate(() => window.BRIDGE.game.design.length);
  await page.evaluate(() => { const c = document.getElementById('c'), ev = (t, id, x, y) => c.dispatchEvent(new PointerEvent(t, { pointerId: id, clientX: x, clientY: y, bubbles: true, pointerType: 'touch' }));
    ev('pointerdown', 11, 500, 400); ev('pointerdown', 12, 700, 400); ev('pointermove', 12, 640, 400); ev('pointermove', 11, 560, 380); ev('pointerup', 11, 560, 380); ev('pointerup', 12, 640, 400); });
  const v1 = await page.evaluate(() => ({ ...window.BRIDGE.VIEW, n: window.BRIDGE.game.design.length, drag: !!window.BRIDGE.game.drag }));
  ok(v1.zoom > 1.3 && v1.n === before && !v1.drag, 'a pinch zooms out and builds nothing ' + JSON.stringify(v1));
  ok(await page.isVisible('#bFit'), 'the 🔍 button appears when zoomed');
  await page.screenshot({ path: path.join(OUT, '07d-pinched.png') });
  await page.click('#bFit');
  ok(await page.evaluate(() => window.BRIDGE.VIEW.zoom === 1 && window.BRIDGE.VIEW.px === 0) && !(await page.isVisible('#bFit')), '🔍 shows the whole bridge again');
  await page.mouse.move(600, 400); await page.mouse.wheel(0, -300); await page.waitForTimeout(100);
  ok(await page.evaluate(() => window.BRIDGE.VIEW.zoom < 0.9), 'the mouse wheel zooms in');
  await page.click('#bFit');

  // Rail Valley: a strong but shallow truss bends too much, and the train stops to be safe
  await page.evaluate(() => { const B = window.BRIDGE; B.startLevel(10); const d = []; for (let i = 0; i < 4; i++) { const a = i * 2.5, b = a + 2.5, c = a + 1.25; d.push([a, 0, b, 0, 'track'], [a, 0, c, 1.5, 'steel'], [c, 1.5, b, 0, 'steel']); if (i < 3) d.push([c, 1.5, c + 2.5, 1.5, 'steel']); } B.setDesign(d); });
  ok(await page.evaluate(() => window.BRIDGE.game.sim === null && window.BRIDGE.level.train.length === 2), 'All Aboard has a train of two');
  await page.click('#bTest');
  const sb = await waitState(page, ['won', 'fell', 'stuck', 'bent'], 40000);
  ok(sb === 'bent', 'a bendy railroad bridge stops the train (' + sb + ')');
  await page.waitForSelector('#result:not(.hide)', { timeout: 6000 });
  ok(/bent too much/.test(await page.textContent('#resT')) && /Track sag/.test(await page.textContent('#report')), 'the card explains the track bent too much, with the sag in cm');
  await page.screenshot({ path: path.join(OUT, '07e-bent.png') });
  await page.click('#resB .btn.go');

  // Concrete Hills: a truss of plain concrete cracks where it is pulled, and Rivet says to use reinforced concrete there
  await page.evaluate(() => { const B = window.BRIDGE; B.startLevel(14); const d = []; for (let i = 0; i < 4; i++) { const a = i * 3, b = a + 3, c = a + 1.5; d.push([a, 0, b, 0, 'road'], [a, 0, c, 2, 'concrete'], [c, 2, b, 0, 'concrete']); if (i < 3) d.push([c, 2, c + 3, 2, 'concrete']); } B.setDesign(d); });
  ok(!!(await page.$('#m-concrete')) && !!(await page.$('#m-rcc')), 'concrete and reinforced concrete are in the tool bar');
  await page.click('#bHint'); await page.waitForTimeout(200);
  const ch = await page.evaluate(() => ({ say: document.getElementById('sayT').textContent, hl: window.BRIDGE.game.hl, m: window.BRIDGE.game.hl && window.BRIDGE.game.design[window.BRIDGE.game.hl.i][4] }));
  ok(ch.hl && ch.hl.pull && ch.m === 'concrete' && /reinforced/.test(ch.say), 'Rivet points at a pulled concrete beam and says to use reinforced concrete ' + JSON.stringify(ch));
  await page.screenshot({ path: path.join(OUT, '07f-concrete-hint.png') });

  // Boat Harbor: the boat lane can't be built in, a boat sails through it and fits, and the weather changes
  await page.evaluate(() => { window.BRIDGE.startLevel(16); window.BRIDGE.setDesign([]); });
  await page.click('#m-steel'); let k1 = await scr(0, -2), k2 = await scr(3, -1);
  await page.mouse.move(k1.x, k1.y); await page.mouse.down(); await page.mouse.move(k2.x, k2.y, { steps: 5 }); await page.mouse.up();
  ok(await page.evaluate(() => window.BRIDGE.game.design.length === 0 && /boat lane/.test(document.getElementById('sayT').textContent)), 'a beam into the boat lane is refused');
  const bt = await page.evaluate(() => ({ boat: window.BRIDGE.boat, lane: window.BRIDGE.level.lane, w: window.BRIDGE.weather }));
  ok(bt.boat.on && bt.boat.top < bt.lane[2] && bt.w.sky === 'sunset', 'a sailboat that fits under the lane, at sunset ' + JSON.stringify(bt));
  const z0 = bt.boat.z; await page.waitForTimeout(600); ok((await page.evaluate(() => window.BRIDGE.boat.z)) !== z0, 'the boat sails');
  await page.evaluate(() => window.BRIDGE.startLevel(17));
  const tw = await page.evaluate(() => ({ boat: window.BRIDGE.boat, lane: window.BRIDGE.level.lane, w: window.BRIDGE.weather }));
  ok(tw.w.rain && tw.boat.top < tw.lane[2], 'rain on Tall Ship, and the tall ship fits its lane ' + JSON.stringify(tw));
  await page.evaluate(() => window.BRIDGE.startLevel(18)); await page.waitForTimeout(300);
  ok(await page.evaluate(() => window.BRIDGE.weather.sky === 'dusk' && window.BRIDGE.weather.lamps > 0), 'evening with lamps at Harbor Lights');
  await page.screenshot({ path: path.join(OUT, '07g-harbor-lights.png') });
  await page.evaluate(() => window.BRIDGE.startLevel(0));
  ok(await page.evaluate(() => window.BRIDGE.weather.sky === 'day' && !window.BRIDGE.weather.rain && !window.BRIDGE.boat.on), 'back to a sunny day with no boat on level 1');

  // Moving Bridges: if the lifting part is bolted to the far side, the drawbridge can't open and the boat waits
  await page.evaluate(() => { const B = window.BRIDGE; B.startLevel(19); B.setDesign(B.LEVELS[19].idea.map(b => b.slice()).concat([[7, 0, 7.5, 0, 'road']])); });
  ok(!!(await page.$('#m-piston')), 'the piston is in the tool bar');
  await page.click('#bTest');
  const sbk = await waitState(page, ['won', 'fell', 'stuck', 'bent', 'blocked'], 40000);
  ok(sbk === 'blocked', 'a drawbridge bolted shut blocks the boat (' + sbk + ')');
  await page.waitForSelector('#result:not(.hide)', { timeout: 6000 });
  ok(/boat could not get through/.test(await page.textContent('#resT')), 'the card says the boat could not get through');
  await page.click('#resB .btn.go');

  // saves survive a reload
  await page.reload(); await page.waitForFunction(() => window.BRIDGE && window.BRIDGE.ok);
  const saved = await page.evaluate(() => ({ stars: window.BRIDGE.S.stars, d1: (window.BRIDGE.S.designs[1] || []).length }));
  ok(Object.keys(saved.stars).length === NL && saved.d1 === 2, 'stars and designs survive a reload ' + JSON.stringify(saved));
  ok((await page.$$('#levels .lv.locked')).length === 0, 'all levels open after winning them');
  await page.screenshot({ path: path.join(OUT, '08-title-done.png') });

  // My Canyon: change the canyon, build, test, and keep it in My Bridges
  await page.click('#bSand'); await page.waitForTimeout(400);
  ok(await page.evaluate(() => window.BRIDGE.level.sandbox) && !(await page.$('#bIdea')) && !!(await page.$('#bCanyon')), 'My Canyon opens with a Canyon button and no idea bridge');
  await page.click('#bCanyon'); await page.click('#canyon [data-gap="1"]'); await page.click('#canyon [data-gap="1"]'); await page.click('#canyon [data-k="pier"]'); await page.click('#canyon [data-v="bus"]'); await page.waitForTimeout(300);
  const cy = await page.evaluate(() => ({ cfg: window.BRIDGE.S.sandbox.cfg, anchors: window.BRIDGE.level.anchors.length, v: window.BRIDGE.level.vehicle, name: document.getElementById('lvlName').textContent }));
  ok(cy.cfg.gap === 12 && cy.cfg.pier && cy.anchors === 3 && cy.v === 'bus' && /12 m gap/.test(cy.name), 'the canyon changes: wider, a pier, a bus ' + JSON.stringify(cy));
  await page.screenshot({ path: path.join(OUT, '10-canyon.png') });
  await page.click('#canyon [data-sky="rain"]'); await page.click('#canyon [data-k="boat"]'); await page.waitForTimeout(200);
  ok(await page.evaluate(() => !window.BRIDGE.level.lane && window.BRIDGE.weather.rain), 'rain in My Canyon (and no boat lane while the pier is there)');
  await page.click('#canyon [data-sky="day"]'); await page.click('#canyon [data-k="boat"]');
  await page.click('#bCanyon');
  await page.evaluate(() => { const d = [], g = 12, n = 6, w = g / n; for (let i = 0; i < n; i++) { const a = i * w, b = a + w, c = a + w / 2; d.push([a, 0, b, 0, 'road'], [a, 0, c, 1.5, 'steel'], [c, 1.5, b, 0, 'steel']); if (i < n - 1) d.push([c, 1.5, c + w, 1.5, 'steel']); } d.push([6, 0, 6, -2.5, 'steel'], [4, 0, 6, -2.5, 'steel'], [8, 0, 6, -2.5, 'steel']); window.BRIDGE.setDesign(d); });
  await page.click('#bTest');
  ok((await waitState(page, ['won', 'fell', 'stuck'], 40000)) === 'won', 'the bus crosses my canyon');
  await page.waitForSelector('#result:not(.hide)', { timeout: 5000 });
  ok(/🏆/.test(await page.textContent('#resS')), 'a trophy, not stars, in My Canyon');
  await page.click('#resB >> text=Keep it'); await page.waitForSelector('#keep:not(.hide)');
  const nm = await page.inputValue('#keepName'); ok(/Bridge$/.test(nm), 'a bridge name is ready: ' + nm);
  await page.fill('#keepName', 'Chance Bridge'); await page.screenshot({ path: path.join(OUT, '11-keep.png') });
  await page.click('#keepGo'); await page.waitForTimeout(200);
  const al = await page.evaluate(() => window.BRIDGE.S.album.map(a => ({ name: a.name, lv: a.lv, n: a.design.length, pic: (a.thumb || '').slice(0, 15), len: (a.thumb || '').length })));
  ok(al.length === 1 && al[0].name === 'Chance Bridge' && al[0].lv === -1 && al[0].pic === 'data:image/jpeg' && al[0].len < 40000, 'kept in My Bridges with a little picture ' + JSON.stringify(al));
  // keep a level bridge too, then reload: the album and the canyon are still there
  await page.evaluate(() => { window.BRIDGE.startLevel(3); window.BRIDGE.setDesign(window.BRIDGE.LEVELS[3].idea.map(b => b.slice())); });
  await page.click('#bKeep'); await page.waitForSelector('#keep:not(.hide)'); await page.click('#keepGo');
  await page.reload(); await page.waitForFunction(() => window.BRIDGE && window.BRIDGE.ok);
  ok(/My Bridges \(2\)/.test(await page.textContent('#bAlbum')), 'the title shows My Bridges (2)');
  await page.click('#bAlbum'); await page.waitForTimeout(300);
  ok((await page.$$('#albumList .ab')).length === 2, 'two bridges in the album');
  await page.screenshot({ path: path.join(OUT, '12-album.png') });
  await page.click('#albumList .ab:nth-child(2)'); await page.waitForTimeout(400);
  const op = await page.evaluate(() => ({ sand: !!window.BRIDGE.level.sandbox, gap: window.BRIDGE.level.cfg && window.BRIDGE.level.cfg.gap, n: window.BRIDGE.game.design.length }));
  ok(op.sand && op.gap === 12 && op.n === 26, 'opening a kept bridge brings back its canyon and beams ' + JSON.stringify(op));
  ok(await page.evaluate((NL) => (window.BRIDGE.S.stars[3] || 0) === 3 && Object.keys(window.BRIDGE.S.stars).length === NL, NL), 'stars are untouched');
  await page.evaluate(() => window.BRIDGE.home()); await page.click('#bAlbum'); await page.click('#albumList .ab:nth-child(1) .del');
  ok((await page.$$('#albumList .ab')).length === 2, 'one tap on 🗑️ only asks (nothing is lost by accident)');
  await page.click('#albumList .ab:nth-child(1) .del');
  ok((await page.$$('#albumList .ab')).length === 1, 'a second tap takes it out');
  await page.click('#albumBack');

  // the load test, challenges and badges
  await page.evaluate(() => { window.BRIDGE.startLevel(3); window.BRIDGE.setDesign(window.BRIDGE.LEVELS[3].idea.map(b => b.slice())); });
  await page.click('#bLoad'); ok(await page.evaluate(() => window.BRIDGE.game.load), 'the 🛑 Load test button turns it on');
  await page.click('#bTest');
  let held = false; for (let k = 0; k < 120 && !held; k++) { await page.waitForTimeout(250); held = await page.evaluate(() => { const s = window.BRIDGE.game.sim; return s.hold > 0.5 && s.hold < 3; }); }
  ok(held, 'the truck stops and waits in the middle');
  await page.screenshot({ path: path.join(OUT, '13-load-test.png') });
  ok((await waitState(page, ['won', 'fell', 'stuck', 'bent'], 60000)) === 'won', 'then it drives on and gets across');
  await page.waitForSelector('#result:not(.hide)', { timeout: 6000 });
  const chal = await page.textContent('#report');
  ok(/Challenges/.test(chal) && /load test/.test(chal), 'the card lists the challenges');
  ok(await page.evaluate(() => window.BRIDGE.S.best[3] && window.BRIDGE.S.best[3].load === true && !!window.BRIDGE.S.badges.load), 'the load test is saved for the level, and the Load Tester badge is won');
  await page.screenshot({ path: path.join(OUT, '14-challenges.png') });
  await page.evaluate(() => window.BRIDGE.home()); await page.waitForTimeout(200);
  ok(/🛑/.test(await page.textContent('#levels .lv[data-i="3"]')), 'the level button shows the load test mark');
  ok(/Badges \(\d+\/\d+\)/.test(await page.textContent('#bBadges')), 'the title shows the badge count');
  await page.click('#bBadges'); await page.waitForTimeout(200);
  const bg = await page.evaluate(() => ({ got: document.querySelectorAll('#badgeList .bg.got').length, all: document.querySelectorAll('#badgeList .bg').length, ids: Object.keys(window.BRIDGE.S.badges) }));
  ok(bg.all === bg.got + (bg.all - bg.got) && ['cross', 'snap', 'xray', 'replay', 'hint', 'load', 'train', 'boat', 'draw', 'canyon', 'world-river', 'world-moving', 'grand'].every(k => bg.ids.includes(k)), 'badges were won along the way ' + JSON.stringify(bg));
  await page.screenshot({ path: path.join(OUT, '15-badges.png') });
  await page.click('#badgesBack');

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
