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
    check('the title shows every level, only the first open', await page.evaluate(() => document.querySelectorAll('.lv').length === COMET.LEVELS.length && COMET.LEVELS.length >= 18 && document.querySelectorAll('.lv.locked').length === COMET.LEVELS.length - 1));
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
    // real planets of other stars
    check('TRAPPIST-1 has 7 sleeping planets around a lit red star', await page.evaluate(() => { COMET.startLevel(13); return COMET.bodies.filter(b => !b.star).length === 7 && COMET.bodies[0].star; }));
    // far, far away: clouds slow you, a pulsar's beam gives a zoom
    check('a nebula cloud slows the comet a little', await page.evaluate(() => { COMET.startLevel(18); return COMET.extrasTest(-5, -3, 0, 8, 0) < 8 && COMET.extrasTest(-12, 0, 0, 8, 0) === 8; }));
    check('a pulsar beam gives the comet a zoom', await page.evaluate(() => { COMET.startLevel(19); return COMET.extrasTest(8, -1, 0, 0, 6) > 6 && COMET.extrasTest(2, 6, 0, 6, 0) === 6; }));
    check('galaxies can be woken', await page.evaluate(() => { COMET.startLevel(21); return COMET.bodies.filter(b => b.galaxy && !b.awake).length === 5; }));
    // Pip, the pretend star friend
    await page.evaluate(() => COMET.startLevel(5));
    check('Pip says hello at the start of a level', await page.evaluate(() => !document.getElementById('pip').classList.contains('hide') && /Jupiter/.test(document.getElementById('pipSay').textContent)));
    await page.click('#pipB', { force: true });
    check('tapping Pip finds a way and shows the gold ring', await until(() => !!COMET.PIP.help, 20000));
    check('...and holds the worlds still', await page.evaluate(async () => { const t = COMET.game.t; await new Promise(r => setTimeout(r, 400)); return COMET.game.t === t; }));
    await page.evaluate(() => COMET.launch(COMET.PIP.help.vx, COMET.PIP.help.vz));
    check('flying the way Pip showed wakes a world', await until(() => COMET.bodies.some(x => x.awake), 15000));
    await page.click('#bHome'); await page.click('#bHelp');
    check('the helper switch turns off (and is saved)', await page.evaluate(() => COMET.S.helper === false && JSON.parse(localStorage.getItem('arcade.comet.v1')).helper === false));
    await page.click('#bHelp');
    // Today's Sky: the same new sky all day, and waking it lights a star in My Night Sky
    check('the same day always makes the same sky', await page.evaluate(() => JSON.stringify(COMET.genSky('day:2027-03-04', 'a', 'b')) === JSON.stringify(COMET.genSky('day:2027-03-04', 'a', 'b')) && JSON.stringify(COMET.genSky('day:2027-03-04', 'a', 'b')) !== JSON.stringify(COMET.genSky('day:2027-03-05', 'a', 'b'))));
    await page.evaluate(() => COMET.home()); await page.click('#bDay');
    check('📅 Today\'s Sky starts a sky made for today', await until(() => COMET.game.state === 'aim' && COMET.game.li === -2 && COMET.dayL.today === COMET.todayKey(), 15000));
    for (let k = 0; k < 6; k++) {
      if (await page.evaluate(() => COMET.game.state === 'won')) break;
      await until(() => COMET.game.state === 'aim', 30000);
      await page.evaluate(() => COMET.pipHelp()); await until(() => !!COMET.PIP.help || COMET.game.state !== 'aim', 20000);
      await page.evaluate(() => COMET.PIP.help && COMET.launch(COMET.PIP.help.vx, COMET.PIP.help.vz));
      await until(() => COMET.game.state === 'aim' || COMET.game.state === 'won', 30000);
      await page.waitForTimeout(1200);
    }
    check('waking today\'s sky lights the first star in My Night Sky', await until(() => COMET.S.cstars === 1 && !!COMET.S.daily[COMET.todayKey()] && /new star/.test(document.getElementById('winF').textContent), 8000), await page.evaluate(() => JSON.stringify({ st: COMET.game.state, c: COMET.S.cstars, awake: COMET.bodies.filter(b => b.awake).length + '/' + COMET.bodies.length })));
    await page.click('#bNext');
    check('🌌 See it! shows the new star in the Big Dipper', await page.evaluate(() => COMET.game.state === 'night' && /1 of 7/.test(document.getElementById('nightSub').textContent)));
    await page.click('#bNightDone');
    check('the title says today is done', await page.evaluate(() => /Done today/.test(document.getElementById('dayNote').textContent)));
    await page.click('#bSurprise');
    check('🎲 Surprise Sky makes another sky to play any time', await until(() => COMET.game.state === 'aim' && COMET.game.li === -2 && !COMET.dayL.today, 15000));
    // the Grand Finale
    check('the Grand Finale waits until the last level is won', await page.evaluate(() => { COMET.home(); return document.getElementById('bFinale').classList.contains('locked'); }));
    await page.evaluate(() => { COMET.S.stars[COMET.LEVELS.length - 1] = 1; COMET.home(); });
    await page.click('#bFinale');
    check('🎆 the Grand Finale show starts, with every planet awake', await page.evaluate(() => COMET.game.state === 'finale' && COMET.bodies.filter(b => !b.star).every(b => b.awake) && COMET.bodies.length === 9));
    await page.waitForTimeout(4000);
    check('...the planets sing the Great Song', await page.evaluate(() => COMET.bodies.some(b => b.pop > 0)));
    await page.click('#bFinSkip');
    check('the Little Comet Captain card shows what you did', await page.evaluate(() => !document.getElementById('finCard').classList.contains('hide') && /levels/.test(document.getElementById('finStats').textContent)));
    await page.click('#bFinHome');
    check('🏠 Menu goes back to the title', await page.evaluate(() => COMET.game.state === 'title' && document.getElementById('finale').classList.contains('hide')));
    await page.evaluate(() => { delete COMET.S.stars[COMET.LEVELS.length - 1]; });
    // the Space Album
    check('waking Earth and the Moon gave their album cards', await page.evaluate(() => COMET.S.album['Earth'] === 1 && COMET.S.album['Moon'] === 1));
    await page.evaluate(() => COMET.home()); await page.click('#bAlbum');
    check('📖 Space Album shows a card for every real world', await page.evaluate(() => COMET.game.state === 'album' && document.querySelectorAll('.acard').length === COMET.albumList().length && COMET.albumList().length > 60));
    await page.evaluate(() => { const b = [...document.querySelectorAll('.acard')].find(x => /Earth/.test(x.textContent)); b.click(); });
    check('tapping a card shows the world big, with a true fact', await page.evaluate(() => COMET.game.state === 'look' && /Earth/.test(document.getElementById('lookName').textContent) && /water/.test(document.getElementById('lookFact').textContent)));
    await page.click('#bNextCard');
    check('▶ goes to the next card you have', await page.evaluate(() => COMET.game.state === 'look' && !/Earth/.test(document.getElementById('lookName').textContent)));
    await page.click('#bLookBack'); await page.click('#bAlbumDone');
    // Make a Sky: build your own solar system, then fly through it
    await page.evaluate(() => COMET.home()); await page.click('#bMake');
    check('Make a Sky opens with a star and no worlds yet', await page.evaluate(() => COMET.game.state === 'make' && COMET.bodies.length >= 1 && COMET.bodies[0].star));
    await page.click('.tool[data-tool="giant"]'); await page.mouse.click(W * 0.3, H * 0.4);
    check('picking Giant and tapping space puts a giant planet in orbit (and saves it)', await page.evaluate(() => COMET.bodies.length === 2 && JSON.parse(localStorage.getItem('arcade.comet.v1')).sky.worlds[0].kind === 'giant'));
    check('a moon goes around a planet', await page.evaluate(() => { COMET.MAKE.tool = 'ocean'; const w = COMET.makePlace(8, -2); COMET.MAKE.tool = 'moon'; const p = COMET.bodyPos(COMET.bodies.find(b => b.wid === w.id), COMET.game.t, { set(x, y, z) { this.x = x; this.z = z; return this; } }); const m = COMET.makePlace(p.x + 1, p.z); return !!m && m.moonOf === w.id && COMET.bodies.length === 4; }));
    check('farther worlds go around more slowly', await page.evaluate(() => { const o = COMET.bodies.filter(b => b.orbit && b.orbit.around === 0).map(b => b.orbit).sort((a, b) => a.R - b.R); return o.length === 2 && o[1].T > o[0].T; }));
    await page.click('#bFly');
    check('☄️ Fly! starts a flight through your own sky', await page.evaluate(() => COMET.game.state === 'aim' && COMET.game.li === -1 && COMET.bodies.filter(b => !b.star && !b.awake).length === 3));
    await page.click('#bHome');
    check('🏠 goes back to your sky to change it', await page.evaluate(() => COMET.game.state === 'make'));
    await page.click('#bMakeDone');
    check('Done goes to the title, and the levels did not change', await page.evaluate(() => COMET.game.state === 'title' && COMET.S.stars[-1] === undefined));
    // Sky Song: the worlds you woke become an instrument
    await page.evaluate(() => COMET.home()); await page.click('#bSong');
    check('Sky Song opens with 12 worlds to play', await page.evaluate(() => COMET.game.state === 'song' && COMET.SONG.keys.length === 12));
    check('Earth sings (level 3 was won) and Neptune still sleeps', await page.evaluate(() => COMET.SONG.keys[5].open && !COMET.SONG.keys[0].open));
    { const [x, y] = await page.evaluate(() => COMET.keyScreen(5)); await page.mouse.click(x, y); }
    check('tapping Earth plays its note (it bounces)', await page.evaluate(() => COMET.SONG.keys[5].pop > 0));
    await page.click('#bRec'); await page.evaluate(async () => { COMET.playKey(5); await new Promise(r => setTimeout(r, 250)); COMET.playKey(5); }); await page.click('#bRec');
    check('recording a song saves it', await page.evaluate(() => JSON.parse(localStorage.getItem('arcade.comet.v1')).song.length === 2));
    await page.click('#bPlaySong');
    check('▶ plays it back', await until(() => COMET.SONG.keys[5].pop > 0, 3000));
    await page.click('#bSongDone');
    check('Done goes back to the title', await page.evaluate(() => COMET.game.state === 'title'));
    // the Comet Shop
    await page.evaluate(() => COMET.home()); await page.click('#bShop');
    check('the Comet Shop opens with tails to pick', await page.evaluate(() => COMET.game.state === 'shop' && document.querySelectorAll('#items .item').length === COMET.TAILS.length));
    check('a tail costs stardust you do not have yet: nothing is spent', await page.evaluate(() => { COMET.S.dust = 3; return COMET.shopPick(COMET.TAILS[1]) === false && COMET.S.dust === 3 && COMET.S.tail === 'ice'; }));
    check('with enough stardust you buy it, wear it, and it is saved', await page.evaluate(() => { COMET.S.dust = 50; COMET.shopPick(COMET.TAILS[1]); const s = JSON.parse(localStorage.getItem('arcade.comet.v1')); return COMET.S.dust === 40 && s.tail === 'gold' && s.owned.includes('gold'); }));
    check('wearing a tail you own again costs nothing', await page.evaluate(() => { COMET.shopPick(COMET.TAILS[0]); COMET.shopPick(COMET.TAILS[1]); return COMET.S.dust === 40 && COMET.S.tail === 'gold'; }));
    await page.click('[data-tab="sparks"]');
    check('sparkles are on their own tab', await page.evaluate(() => document.querySelectorAll('#items .item').length === COMET.SPARKS.length));
    await page.click('#bShopDone');
    check('Done goes back to the title', await page.evaluate(() => COMET.game.state === 'title' && !document.getElementById('title').classList.contains('hide')));
    await page.evaluate(() => COMET.startLevel(11)); await page.evaluate(() => COMET.launch(0.01, -0.01 + 4));
    check('the black hole swallows a comet that falls in (and it comes back)', await until(() => COMET.game.state === 'reset' || COMET.game.state === 'aim' && COMET.game.shots === 1, 30000));
    // an old save from build 1 (no shop fields) still loads, with its stars and stardust kept
    await page.evaluate(() => localStorage.setItem('arcade.comet.v1', JSON.stringify({ stars: { 0: 3, 1: 2 }, dust: 7, sound: true, last: 1 })));
    await page.reload({ waitUntil: 'networkidle' }); await until(() => window.COMET && COMET.ok, 8000);
    check('an old save keeps its stars and stardust and gets the new things', await page.evaluate(() => COMET.S.stars[1] === 2 && COMET.S.dust === 7 && COMET.S.tail === 'ice' && COMET.S.owned.includes('ice')));
    check('...and album cards for the levels it already finished', await page.evaluate(() => COMET.S.album['Mercury'] === 1 && COMET.S.album['Venus'] === 1 && !COMET.S.album['Earth']));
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
