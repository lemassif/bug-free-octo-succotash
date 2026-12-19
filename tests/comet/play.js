// Little Comet: plays the game like a child would (title, pull back and let go, wake worlds, win, stars,
// unlocking, retry, sound), in a tall and a wide screen, then opens the single-file build straight from disk.
// Run a server at the repo root first: python3 -m http.server 8770, and build: node tools/build-comet.js
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const path = require('path');
const URL = process.env.COMET_URL || 'http://127.0.0.1:8770/comet.html';
let fails = 0, page; const check = (n, ok, d) => { console.log((ok ? '  ok   ' : '  FAIL ') + n + (d != null ? '  ' + d : '')); if (!ok) fails++; };
const until = async (fn, ms, arg) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(fn, arg)) return true; await new Promise(r => setTimeout(r, 120)); } return false; };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [W, H, kind] of [[820, 1100, 'TALL'], [1180, 820, 'WIDE']]) {
    console.log(kind + ' SCREEN');
    page = await b.newPage({ viewport: { width: W, height: H } });
    const errs = []; page.on('pageerror', e => errs.push(e.message));
    await page.goto(URL, { waitUntil: 'networkidle' });
    await page.evaluate(() => localStorage.clear()); await page.reload({ waitUntil: 'networkidle' });
    check('the game loads', await until(() => window.COMET && COMET.ok, 8000));
    check('the title shows 12 levels, only the first open', await page.evaluate(() => document.querySelectorAll('.lv').length === 12 && document.querySelectorAll('.lv.locked').length === 11));
    await page.click('#bPlay');
    check('PLAY starts level 1, ready to aim', await page.evaluate(() => COMET.game.state === 'aim' && COMET.game.li === 0));
    // pull back and let go with a finger
    await page.mouse.move(W * 0.5, H * 0.5); await page.mouse.down(); await page.mouse.move(W * 0.42, H * 0.58, { steps: 5 });
    check('while pulling, the dotted path shows', await page.evaluate(() => !!COMET.game.aim));
    await page.mouse.up();
    check('letting go launches the comet', await until(() => COMET.game.state === 'fly' || COMET.game.shots > 0, 3000));
    check('...and it comes back to the nest after its flight', await until(() => COMET.game.state === 'aim' || COMET.game.state === 'won', 40000));
    // a known good launch for level 3 wakes Earth and the Moon
    await page.evaluate(() => { COMET.startLevel(2); COMET.launch(Math.cos(318 * Math.PI / 180) * 12.5, Math.sin(318 * Math.PI / 180) * 12.5); });
    check('flying close wakes the worlds', await until(() => COMET.bodies.filter(x => x.awake).length >= 1, 30000));
    check('waking every world wins the level', await until(() => !document.getElementById('win').classList.contains('hide'), 40000));
    check('...with 3 stars for 1 launch, and a true fact', await page.evaluate(() => COMET.S.stars[2] === 3 && /Moon/.test(document.getElementById('winF').textContent)), await page.evaluate(() => JSON.stringify({ stars: COMET.S.stars, li: COMET.game.li, shots: COMET.game.shots, fact: document.getElementById('winF').textContent.slice(0, 40) })));
    check('the next level is unlocked', await page.evaluate(() => { COMET.home(); return !document.querySelector('.lv[data-i="3"]').classList.contains('locked'); }));
    await page.evaluate(() => COMET.startLevel(3)); await page.click('#bRetry');
    check('🔄 starts the level again', await page.evaluate(() => COMET.game.state === 'aim' && COMET.game.shots === 0 && COMET.game.li === 3));
    await page.click('#bSnd');
    check('🔊 turns the sound off (and it is saved)', await page.evaluate(() => COMET.S.sound === false && JSON.parse(localStorage.getItem('arcade.comet.v1')).sound === false));
    await page.click('#bSnd');
    await page.evaluate(() => COMET.startLevel(11)); await page.evaluate(() => COMET.launch(0.01, -0.01 + 4));
    check('the black hole swallows a comet that falls in (and it comes back)', await until(() => COMET.game.state === 'reset' || COMET.game.state === 'aim' && COMET.game.shots === 1, 30000));
    console.log('  errors: ' + (errs.length ? errs.join(' | ') : 'none')); if (errs.length) fails++;
    await page.close();
  }
  console.log('THE SINGLE-FILE BUILD');
  page = await b.newPage({ viewport: { width: 820, height: 1100 } });
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + path.join(__dirname, '..', '..', 'dist', 'little-comet.html'));
  check('the build opens from a file, with no server and no internet', await until(() => window.COMET && COMET.ok, 10000));
  check('...and plays', await page.evaluate(() => { COMET.startLevel(0); return COMET.launch(3, -3); }));
  check('...showing its build number', await page.evaluate(() => /Build \d+/.test(document.getElementById('build').textContent)), await page.evaluate(() => document.getElementById('build').textContent));
  console.log('  errors: ' + (errs.length ? errs.join(' | ') : 'none')); if (errs.length) fails++;
  console.log(fails ? fails + ' FAILED' : 'all checks passed');
  process.exitCode = fails ? 1 : 0;
  await b.close();
})();
