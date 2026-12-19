// PING! a browser test of the real game. Run with the repo served on :8770
//   python3 -m http.server 8770   then   node tests/ping/play.js [outDir]
// Checks: the title and caves, a squeak lights up rock as the ring reaches it,
// Dot really flies (steered along a path) to every pup in cave 1 and home again,
// moths are eaten, Dot does not fly through rock, saves survive a reload,
// every cave can be finished, a tall screen, and the single-file build from disk.
const path = require('path');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node-tools/node_modules/playwright')); }
const OUT = process.argv[2] || path.join(__dirname, 'shots');
require('fs').mkdirSync(OUT, { recursive: true });
const URL = 'http://localhost:8770/ping.html';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };

// steers Dot along the engine's path to a target, the way a finger would
const FLY = `(async (tx, ty, ms) => {
  const P = window.PING, g = P.game, pa = P.path({ x: tx, y: ty }); if (!pa) return 'no path';
  let k = 0; const t0 = performance.now();
  while (performance.now() - t0 < ms) {
    while (k < pa.length - 1 && Math.hypot(pa[k].x - g.bat.x, pa[k].y - g.bat.y) < 1.2) k++;
    const look = pa[Math.min(pa.length - 1, k + 2)]; g.auto = { x: look.x, y: look.y };
    if (Math.hypot(tx - g.bat.x, ty - g.bat.y) < 0.8 || g.state === 'won') { g.auto = null; return 'there'; }
    if (P.solid(g.bat.x, g.bat.y)) return 'in rock';
    await new Promise(r => setTimeout(r, 50));
  }
  g.auto = null; return 'timeout';
})`;

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1180, height: 820 } });
  const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(URL); await page.evaluate(() => localStorage.removeItem('arcade.ping.v1')); await page.reload();
  await page.waitForFunction(() => window.PING && window.PING.ok, null, { timeout: 15000 });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: path.join(OUT, '01-title.png') });
  ok(await page.isVisible('#title'), 'title screen shows');
  const NL = await page.evaluate(() => window.PING.LEVELS.length);
  ok((await page.$$('#levels .lv')).length === NL, NL + ' levels on the title');
  ok((await page.$$('#levels .whead')).length === 3, 'the title shows the Caves, the Night Forest and Under the Sea');
  ok((await page.$$('#levels .lv.locked')).length === NL - 1, 'only cave 1 is open at the start');
  const bn = await page.evaluate(() => window.PING.BUILD.n);
  ok(new RegExp('Build ' + bn + ' ').test(await page.textContent('#build')), 'build stamp shows build ' + bn);

  await page.click('#bPlay'); await page.waitForTimeout(400);
  ok(await page.isVisible('#pingBtn'), 'the PING button shows');
  const lit = () => page.evaluate(() => { const g = window.PING.game; let n = 0; for (const v of g.reveal) if (v > g.t - 0.5) n++; return n; });
  await page.waitForTimeout(2500); const before = await lit();
  await page.click('#pingBtn'); await page.waitForTimeout(60);
  const early = await lit(); await page.waitForTimeout(240);
  await page.screenshot({ path: path.join(OUT, '02-ring.png') });
  const later = await lit();
  ok(later > before + 20 && later > early, `a squeak lights up rock as the ring spreads (${before} then ${early} then ${later})`);
  await page.waitForTimeout(700); await page.screenshot({ path: path.join(OUT, '03-lit.png') });

  // fly to the pup, then home, squeaking on the way
  const pups = await page.evaluate(() => window.PING.game.pups.map(p => ({ x: p.x, y: p.y })));
  for (const p of pups) {
    const pinger = setInterval(() => page.click('#pingBtn').catch(() => {}), 900);
    const r = await page.evaluate(`${FLY}(${p.x}, ${p.y}, 40000)`);
    clearInterval(pinger);
    ok(r === 'there', 'Dot flies to the pup (' + r + ')');
  }
  await page.waitForTimeout(300); await page.screenshot({ path: path.join(OUT, '04-found.png') });
  ok(await page.evaluate(() => window.PING.game.pups.every(p => p.state === 'follow')), 'the pup follows Dot');
  const hm = await page.evaluate(() => window.PING.game.cave.home);
  await page.waitForTimeout(600); await page.screenshot({ path: path.join(OUT, '05-arrow-home.png') });
  const r2 = await page.evaluate(`${FLY}(${hm.x}, ${hm.y}, 40000)`);
  ok(r2 === 'there', 'Dot flies home (' + r2 + ')');
  await page.waitForTimeout(800); await page.screenshot({ path: path.join(OUT, '06-home.png') });
  await page.waitForSelector('#result:not(.hide)', { timeout: 6000 }).catch(() => {});
  ok(await page.isVisible('#result'), 'the "everyone is home" card shows');
  await page.screenshot({ path: path.join(OUT, '07-result.png') });

  // moths get eaten
  await page.evaluate(() => { const P = window.PING; P.startLevel(1); const m = P.game.moths[0]; P.teleport(m.x - 0.3, m.y); });
  await page.waitForTimeout(400);
  ok(await page.evaluate(() => window.PING.game.got >= 1), 'touching a moth eats it');
  // build 2: crystals sing, pools ripple, Dot sips, moss is quiet
  {
    const r = await page.evaluate(async () => {
      const P = window.PING, g = P.game; P.startLevel(3); P.openDoor(); await new Promise(r => setTimeout(r, 1500));
      const c = g.cave.crystals[0]; let near = null; for (let rr = 1; rr < 6 && !near; rr++) for (let a = 0; a < 16 && !near; a++) { const q = { x: c.x + Math.cos(a / 8 * Math.PI) * rr, y: c.y + Math.sin(a / 8 * Math.PI) * rr }; if (!P.solid(q.x, q.y) && P.path(q)) near = q; }
      P.teleport(near.x, near.y); await new Promise(r => setTimeout(r, 350)); P.ping(); await new Promise(r => setTimeout(r, 700));
      const sang = g.cave.crystals.some(k => k.rung > 0);
      const pl = g.cave.pools[0]; P.teleport((pl.x0 + pl.x1 + 1) / 2, pl.y - 1.5); await new Promise(r => setTimeout(r, 350)); P.ping(); await new Promise(r => setTimeout(r, 250));
      const rip = g.ripples.length;
      return { sang, rip, seen: Object.assign({}, P.S.seen) };
    });
    await page.screenshot({ path: path.join(OUT, '07b-crystal-pool.png') });
    ok(r.sang, 'a squeak makes the crystals sing back');
    ok(r.rip > 0, 'a squeak makes a pool ripple (' + r.rip + ')');
    ok(r.seen.crystal, 'Dot learns what crystal sounds like ' + JSON.stringify(r.seen));
    const sip = await page.evaluate(async () => {
      const P = window.PING, g = P.game, pl = g.cave.pools[0]; P.teleport(pl.x0 + 0.6, pl.y + 0.3); g.auto = { x: pl.x1 + 3, y: pl.y + 0.4 };
      await new Promise(r => setTimeout(r, 900)); g.auto = null; return !!P.S.seen.sip;
    });
    ok(sip, 'skimming a pool makes Dot sip');
    ok(await page.evaluate(() => { const g = window.PING.game; return g.cave.mat.some(v => v === 1) || window.PING.LEVELS[3].moss === 0; }), 'the cave has moss');
  }
  // build 3: LISTEN makes Dot hold still and every lost pup call; the Echo Picture puts close echoes first
  {
    await page.evaluate(() => { const P = window.PING; P.startLevel(1); });
    await page.waitForTimeout(300);
    ok(await page.isVisible('#listenBtn'), 'the LISTEN button shows');
    await page.evaluate(() => { const g = window.PING.game; g.bat.vx = 6; });
    await page.click('#listenBtn'); await page.waitForTimeout(1700);
    const L = await page.evaluate(() => { const g = window.PING.game; return { hears: g.hears.length, lost: g.pups.filter(p => p.state === 'lost').length, v: Math.hypot(g.bat.vx, g.bat.vy) }; });
    await page.screenshot({ path: path.join(OUT, '07c-listen.png') });
    ok(L.hears === L.lost && L.lost === 2, `every lost pup answers when Dot listens (${L.hears} of ${L.lost})`);
    ok(L.v < 0.6, 'Dot holds still to listen (' + L.v.toFixed(2) + ')');
    await page.waitForTimeout(1200); await page.click('#pingBtn'); await page.waitForTimeout(1900);
    const E2 = await page.evaluate(() => { const g = window.PING.game; return g.echoes.map(e => [e.d, e.t - g.echoT0]); });
    await page.screenshot({ path: path.join(OUT, '07d-echo-picture.png') });
    ok(E2.length >= 8 && E2.every(([d, t]) => Math.abs(t - 2 * d / 30) < 1e-6), `the Echo Picture shows ${E2.length} echoes, each later when the rock is farther`);
    const near = E2.reduce((a, b) => a[0] < b[0] ? a : b), far = E2.reduce((a, b) => a[0] > b[0] ? a : b);
    ok(near[1] < far[1], `the closest rock answers first (${near[1].toFixed(2)}s before ${far[1].toFixed(2)}s)`);
  }
  // build 4: a bat friend sleeps in the cave; squeak to see it, touch it to keep its album card
  {
    const F = await page.evaluate(async () => {
      const P = window.PING, g = P.game; P.startLevel(1); await new Promise(r => setTimeout(r, 200));
      const f = g.friend; P.teleport(f.x - 3, f.y); await new Promise(r => setTimeout(r, 300)); P.ping(); await new Promise(r => setTimeout(r, 500));
      const lit = g.t - f.seen < 3;
      return { lit, id: f.id };
    });
    await page.screenshot({ path: path.join(OUT, '07e-friend-asleep.png') });
    ok(F.lit && F.id === 'fruit', 'a squeak shows the sleeping bat friend (' + F.id + ')');
    const r = await page.evaluate(`${FLY}(window.PING.game.friend.x, window.PING.game.friend.y, 15000)`);
    await page.waitForTimeout(300);
    ok(r === 'there' && await page.evaluate(() => window.PING.S.album.fruit === true), 'touching the friend puts its card in the Bat Album (' + r + ')');
    await page.screenshot({ path: path.join(OUT, '07f-friend-met.png') });
  }
  // build 5: a Song Door blocks the way; it sings, a wrong copy makes it sing again, the right copy opens it
  {
    await page.evaluate(() => window.PING.startLevel(3)); await page.waitForTimeout(200);
    const d = await page.evaluate(() => { const d = window.PING.game.door; return { x: d.x, y: d.y, fx: d.front.x, fy: d.front.y, notes: d.notes }; });
    const blocked = await page.evaluate(() => { const g = window.PING.game; return g.pups.some(p => !window.PING.path(p)); });
    ok(blocked, 'the shut Song Door blocks the way to a pup');
    await page.evaluate(([x, y]) => window.PING.teleport(x, y), [d.fx, d.fy]); await page.waitForTimeout(300);
    ok(await page.isVisible('#songPad'), 'the crystal pads show near the door');
    await page.waitForTimeout(600 + d.notes.length * 620 + 300);
    await page.screenshot({ path: path.join(OUT, '07g-song-door.png') });
    const wrong = (d.notes[0] + 1) % 4;
    await page.click('#pad' + wrong); await page.waitForTimeout(200);
    ok(await page.evaluate(() => !window.PING.game.door.open && !!window.PING.game.door.seq), 'a wrong note makes the door sing again');
    await page.waitForTimeout(1100 + d.notes.length * 620 + 400);
    for (const n of d.notes) { await page.click('#pad' + n); await page.waitForTimeout(250); }
    await page.waitForTimeout(2600);
    ok(await page.evaluate(() => window.PING.game.door.open), 'copying the song opens the door');
    ok(await page.evaluate(() => window.PING.game.pups.every(p => window.PING.path(p))), 'with the door open every pup can be reached');
    ok(await page.isHidden('#songPad'), 'the pads go away');
    await page.screenshot({ path: path.join(OUT, '07h-door-open.png') });
  }
  // build 6: the Night Forest: a moth that hears the squeak zips away, to a spot Dot can still reach
  {
    const M = await page.evaluate(async () => {
      const P = window.PING, g = P.game; P.startLevel(8); await new Promise(r => setTimeout(r, 200));
      const m = g.moths.reduce((a, b) => Math.hypot(a.x - g.bat.x, a.y - g.bat.y) < Math.hypot(b.x - g.bat.x, b.y - g.bat.y) ? a : b);
      let spot = null; for (let a = 0; a < 16 && !spot; a++) { const q = { x: m.hx + Math.cos(a / 8 * Math.PI) * 4, y: m.hy + Math.sin(a / 8 * Math.PI) * 4 }; if (!P.solid(q.x, q.y) && P.path(q)) spot = q; }
      P.teleport(spot.x, spot.y); const hx = m.hx, hy = m.hy; await new Promise(r => setTimeout(r, 200)); P.ping(); await new Promise(r => setTimeout(r, 1300));
      return { moved: Math.hypot(m.hx - hx, m.hy - hy), reach: !!P.path({ x: m.hx, y: m.hy }), said: !!P.S.seen.dodge };
    });
    await page.screenshot({ path: path.join(OUT, '07i-forest.png') });
    ok(M.moved > 1.5 && M.said, 'a forest moth hears the squeak and zips away (' + M.moved.toFixed(1) + ' cells)');
    ok(M.reach, 'the moth zips to a spot Dot can still reach');
    const q = await page.evaluate(async () => { const P = window.PING, g = P.game, m = g.moths.find(k => !k.got); P.teleport(m.hx - 0.3, m.hy); await new Promise(r => setTimeout(r, 300)); return g.got; });
    ok(q >= 1, 'sneaking up quietly catches a forest moth');
  }
  // build 7: Under the Sea: Nim the dolphin clicks; sound is faster, calves whistle and follow
  {
    const N = await page.evaluate(async () => {
      const P = window.PING, g = P.game, i = P.LEVELS.findIndex(l => l.world === 'sea'); P.startLevel(i); await new Promise(r => setTimeout(r, 300));
      P.ping(); await new Promise(r => setTimeout(r, 400));
      const lit = g.reveal.filter(v => v > g.t - 1).length, fastest = g.echoes.length ? Math.min(...g.echoes.map(e => (e.t - g.echoT0) / (2 * e.d))) : 0;
      return { lit, perCell: fastest, btn: document.getElementById('pingBtn').textContent, chip: document.getElementById('pups').textContent, bubbles: g.bubbles.length };
    });
    await page.screenshot({ path: path.join(OUT, '07j-sea.png') });
    ok(N.btn.includes('CLICK') && N.chip.includes('🐬'), 'under the sea, Nim the dolphin CLICKS and finds calves (' + N.btn + ', ' + N.chip + ')');
    ok(N.lit > 30 && Math.abs(N.perCell - 1 / 60) < 1e-6, 'a click lights the reef, and sound goes twice as fast as the cave ring (' + N.lit + ' cells)');
    ok(N.bubbles > 0, 'bubbles rise');
  }
  // build 8: the Cave Maker: dig, hide a pup and a moth, play it; a sealed pup is shown in red instead
  {
    await page.evaluate(() => window.PING.openMaker(0)); await page.waitForTimeout(300);
    ok(await page.isVisible('#maker'), 'the Cave Maker opens');
    const at = (x, y) => page.evaluate(([x, y]) => { const r = document.getElementById('mk').getBoundingClientRect(), M = window.PING.MK; return [r.left + M.ox + x * M.cs, r.top + M.oy + y * M.cs]; }, [x, y]);
    const tool = (t) => page.click(`#mkTools button[data-tool="${t}"]`);
    await tool('dig'); let p = await at(14, 15.5); await page.mouse.move(p[0], p[1]); await page.mouse.down();
    for (let x = 14; x <= 40; x += 0.5) { p = await at(x, 15.5); await page.mouse.move(p[0], p[1]); }
    await page.mouse.up();
    await tool('pup'); p = await at(38.5, 15.5); await page.mouse.click(p[0], p[1]);
    await tool('moth'); p = await at(26.5, 15.5); await page.mouse.click(p[0], p[1]);
    await tool('crystal'); p = await at(30.5, 13.6); await page.mouse.click(p[0], p[1]);
    await page.screenshot({ path: path.join(OUT, '12-maker.png') });
    const d = await page.evaluate(() => window.PING.S.made[0]);
    ok(d && d.pups.length === 1 && d.moths.length === 1 && d.m.includes('2'), 'drawing a cave saves at once (1 pup, 1 moth, crystals)');
    await page.click('#mkPlay'); await page.waitForTimeout(400);
    ok(await page.evaluate(() => window.PING.game.state === 'play' && window.PING.game.li === -1), 'the made cave plays');
    await page.evaluate(() => { const P = window.PING, q = P.game.pups[0]; P.teleport(q.x - 0.4, q.y); }); await page.waitForTimeout(300);
    const r = await page.evaluate(`${FLY}(window.PING.game.cave.home.x, window.PING.game.cave.home.y, 20000)`);
    await page.waitForSelector('#result:not(.hide)', { timeout: 6000 }).catch(() => {});
    ok(r === 'there' && await page.isVisible('#result') && (await page.textContent('#resB')).includes('Change it'), 'Papa can finish the made cave (' + r + ')');
    await page.click('#resB button:nth-child(2)'); await page.waitForTimeout(300);
    ok(await page.isVisible('#maker'), '"Change it" goes back to the Cave Maker');
    await tool('dig'); p = await at(32.5, 5.5); await page.mouse.click(p[0], p[1]);
    await tool('pup'); p = await at(32.5, 5.5); await page.mouse.click(p[0], p[1]);
    await page.click('#mkPlay'); await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT, '12b-maker-blocked.png') });
    ok(await page.evaluate(() => window.PING.game.state === 'maker' && window.PING.MK.bad.badPups.length === 1), 'a pup sealed in rock is shown in red, and the cave waits');
    await page.click('#mkBack'); await page.waitForTimeout(200);
    ok(await page.isVisible('#title'), 'Back goes to the title');
    await page.evaluate(() => window.PING.startLevel(1)); await page.waitForTimeout(200);
  }
  // build 9: a drip goes plop on Dot, roots swish, moving air pushes, and the music grows as pups are found
  {
    const D = await page.evaluate(async () => {
      const P = window.PING, g = P.game, i = P.LEVELS.findIndex(l => l.name === 'Big Bat Home'); P.startLevel(i); P.openDoor(); await new Promise(r => setTimeout(r, 300));
      const out = {};
      const d = g.drips[0]; d.t = 0.9; P.teleport(d.x, d.y + 2.2); g.bat.vy = 0; await new Promise(r => setTimeout(r, 900)); out.plop = !!P.S.seen.drip;
      const w = g.cave.wind[0]; P.teleport(w.x, w.y); await new Promise(r => setTimeout(r, 400)); out.windV = (g.bat.vx * w.dx + g.bat.vy * w.dy); out.wind = !!P.S.seen.wind;
      const rt = g.roots[0], s = rt.strands[0]; P.teleport(rt.x + s.dx - 1.5, rt.y + s.len / 2 + 0.3); g.auto = { x: rt.x + s.dx + 2, y: rt.y + s.len / 2 + 0.3 }; await new Promise(r => setTimeout(r, 700)); g.auto = null; out.swish = !!P.S.seen.roots;
      out.m0 = g.music.layers; const p = g.pups[0]; P.teleport(p.x - 0.3, p.y); await new Promise(r => setTimeout(r, 300)); out.m1 = g.music.layers;
      return out;
    });
    await page.screenshot({ path: path.join(OUT, '07k-drips-roots.png') });
    ok(D.plop, 'a falling drip goes plop on Dot');
    ok(D.wind && D.windV > 0.3, 'moving air gives Dot a gentle push (' + D.windV.toFixed(2) + ')');
    ok(D.swish, 'dangling roots swish when Dot brushes past');
    ok(D.m0 === 0 && D.m1 >= 1, `the music grows when a pup is found (${D.m0} then ${D.m1} parts)`);
  }
  // build 10: Glimmer the glowworm helps: a tip and a glowing trail toward the nearest lost pup (or to a shut Song Door)
  {
    await page.evaluate(() => window.PING.startLevel(1)); await page.waitForTimeout(300);
    await page.click('#bHint'); await page.waitForTimeout(1500);
    const G = await page.evaluate(() => { const g = window.PING.game, b = g.bat, t = g.trail2, near = g.pups.filter(p => p.state === 'lost').reduce((a, p) => Math.hypot(p.x - b.x, p.y - b.y) < Math.hypot(a.x - b.x, a.y - b.y) ? p : a);
      const pa = window.PING.path(near); return { on: g.helper.on, n: t.length, onPath: t.length > 3 && pa && t.every((q, i) => q.x === pa[i + 1].x && q.y === pa[i + 1].y), said: document.getElementById('say').textContent }; });
    await page.screenshot({ path: path.join(OUT, '07l-glimmer.png') });
    ok(G.on && G.n > 3 && G.onPath, `Glimmer comes and lights a trail along the way to the nearest pup (${G.n} glows)`);
    ok(/Glimmer/.test(G.said) && /LISTEN/.test(G.said), 'Glimmer says hello and gives a listening tip');
    const auto = await page.evaluate(async () => { const g = window.PING.game; g.helper.on = false; g.progressT = g.t - 50; g.hintT = g.t - 50; await new Promise(r => setTimeout(r, 300)); return g.helper.on; });
    ok(auto, 'Glimmer comes by itself when you are stuck for a while');
    const door = await page.evaluate(async () => { const P = window.PING, g = P.game; P.startLevel(3); await new Promise(r => setTimeout(r, 200)); const far = g.pups.filter(p => !P.path(p)); g.pups.forEach(p => { if (P.path(p)) p.state = 'follow'; }); P.hint(); const t = g.trail2, f = g.door.front, end = t[t.length - 1];
      return { blocked: far.length, toDoor: /Song Door/.test(document.getElementById('say').textContent), n: t.length }; });
    ok(door.blocked > 0 && door.toDoor && door.n > 0, 'with a pup behind a shut Song Door, the helper leads to the door');
    const sea = await page.evaluate(async () => { const P = window.PING; P.startLevel(P.LEVELS.findIndex(l => l.world === 'sea')); await new Promise(r => setTimeout(r, 200)); P.hint(); return document.getElementById('say').textContent; });
    ok(/Flick/.test(sea), 'under the sea, Flick the lanternfish helps');
  }
  // Dot cannot fly through rock: hold the arrow key into a wall
  await page.evaluate(() => { const P = window.PING; P.teleport(P.game.cave.home.x, P.game.cave.home.y); });
  await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(2500); await page.keyboard.up('ArrowLeft');
  ok(await page.evaluate(() => !window.PING.solid(window.PING.game.bat.x, window.PING.game.bat.y) && window.PING.game.bumps >= 1), 'Dot bonks off rock and stays out of it');

  // every cave can be finished (teleport to each pup, then fly the last bit home)
  for (let i = 1; i < NL; i++) {
    await page.evaluate((i) => window.PING.startLevel(i), i); await page.waitForTimeout(150);
    await page.evaluate(() => window.PING.openDoor()); await page.waitForTimeout(500);
    const ps = await page.evaluate(() => window.PING.game.pups.map(p => ({ x: p.x, y: p.y })));
    for (const p of ps) { await page.evaluate(([x, y]) => window.PING.teleport(x, y), [p.x - 0.4, p.y]); await page.waitForTimeout(150); }
    if (i === 6) { await page.click('#pingBtn'); await page.waitForTimeout(700); await page.screenshot({ path: path.join(OUT, '08-cave7.png') }); }
    const h = await page.evaluate(() => window.PING.game.cave.home);
    await page.evaluate(([x, y]) => window.PING.teleport(x + 6, y), [h.x, h.y]); await page.waitForTimeout(100);
    const r = await page.evaluate(`${FLY}(${h.x}, ${h.y}, 20000)`);
    await page.waitForTimeout(300);
    ok(r === 'there' && await page.evaluate(() => window.PING.game.state === 'won'), `cave ${i + 1} can be finished (${r})`);
  }

  // saves survive a reload
  await page.reload(); await page.waitForFunction(() => window.PING && window.PING.ok);
  const saved = await page.evaluate(() => window.PING.S);
  ok(Object.keys(saved.done).length === NL && saved.moths[0] >= 0 && saved.sound === true, 'progress survives a reload ' + JSON.stringify(saved.moths));
  ok((await page.$$('#levels .lv.locked')).length === 0, 'all caves open after finishing them');
  ok(await page.evaluate(() => window.PING.S.album.flyingfox === true), 'finishing every cave earns the Flying Fox card');
  ok(await page.evaluate(() => window.PING.S.made[0] && window.PING.S.made[0].pups.length === 2), 'made caves survive a reload');
  // build 11: the Sunset Bat Flight: open after Big Bat Home; hundreds of bats pour out and follow Dot
  ok(/🌅/.test(await page.textContent('#bFlight')), 'the Bat Flight is open after Big Bat Home');
  await page.click('#bFlight'); await page.waitForTimeout(5000);
  const F = await page.evaluate(() => { const S2 = window.PING.SHOW; return { st: window.PING.game.state, out: S2.bats.filter(b => b.out).length, high: S2.bats.filter(b => b.out && b.y < innerHeight * 0.5).length, cap: document.getElementById('showCap').textContent }; });
  await page.mouse.move(900, 200); await page.mouse.down(); await page.waitForTimeout(1500); await page.click('#pingBtn'); await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(OUT, '13-bat-flight.png') });
  const dotAt = await page.evaluate(() => window.PING.SHOW.dot); await page.mouse.up();
  ok(F.st === 'show' && F.out > 150 && F.high > 20, `bats pour out of the cave and swirl up (${F.out} out, ${F.high} up high)`);
  ok(/Bracken Cave/.test(F.cap), 'the show tells a true fact');
  ok(Math.hypot(dotAt.x - 900, dotAt.y - 200) < 80, 'Dot leads the bats where the finger goes');
  await page.click('#showDone'); await page.waitForTimeout(300);
  ok(await page.isVisible('#title') && await page.isHidden('#showUI'), 'Done goes back to the title');
  await page.click('#bAlbum'); await page.waitForTimeout(300);
  const NB = await page.evaluate(() => window.PING.BATS.length);
  ok((await page.$$('#albG .acard')).length === NB, 'the Bat Album shows ' + NB + ' cards');
  await page.screenshot({ path: path.join(OUT, '09b-album.png') });
  await page.click('#albBack'); await page.waitForTimeout(200);
  await page.waitForTimeout(1500); await page.screenshot({ path: path.join(OUT, '09-title-done.png') });

  // a tall screen (iPad portrait)
  await page.setViewportSize({ width: 820, height: 1180 }); await page.evaluate(() => window.PING.startLevel(3)); await page.waitForTimeout(300);
  await page.click('#pingBtn'); await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT, '10-tall.png') });
  const hudFits = await page.evaluate(() => { const r = document.getElementById('hud').scrollWidth; return r <= innerWidth + 1; });
  ok(hudFits, 'the top bar fits a tall screen');
  // a phone
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, '11-phone.png') });
  ok(await page.evaluate(() => document.getElementById('hud').scrollWidth <= innerWidth + 1), 'the top bar fits a phone');
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));

  // the single-file build from disk
  const file = 'file://' + path.resolve(__dirname, '../../dist/ping.html');
  const p2 = await browser.newPage({ viewport: { width: 1000, height: 700 } }); const e2 = []; p2.on('pageerror', e => e2.push(e.message));
  try { await p2.goto(file); await p2.waitForFunction(() => window.PING && window.PING.ok, null, { timeout: 15000 }); await p2.click('#bPlay'); await p2.waitForTimeout(300);
    const p = await p2.evaluate(() => window.PING.game.pups[0]); const r = await p2.evaluate(`${FLY}(${p.x}, ${p.y}, 40000)`); ok(r === 'there', 'the single-file build plays from disk (' + r + ')'); } catch (e) { ok(false, 'single-file build: ' + e.message); }
  ok(e2.length === 0, 'no errors in the single-file build ' + e2.join(' | '));
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'all checks passed'); process.exit(fails ? 1 : 0);
})();
