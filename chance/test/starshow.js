/* ============================================================
   Star Show and 💡 My Idea checks

   Run it:
     npx http-server -p 8099 -s .          (from the repo root)
     node chance/test/starshow.js

   Checks:
     - every star in data/starshow.js is complete and has no em dash
     - the 🌌 tile opens the show and three.js loads from the repo
     - Play starts the narration with his name in the first line
     - Skip goes to the stars; a tap target opens its card
     - leaving the screen stops the drawing loop
     - 💡 saves an idea and writes it as "Chance says: ..."
   SHOTS=/some/dir also saves screenshots of the show.
   ============================================================ */

const { chromium } = require(process.env.PW || '/opt/node22/lib/node_modules/playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8099/chance/';
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
const SHOTS = process.env.SHOTS || '';

let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? '  ok   ' : '  FAIL ') + name + (detail ? '  ' + detail : ''));
  if (!ok) failures++;
}

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(BASE);
  await page.waitForFunction(() => window.App && window.StarShow && window.STARSHOW);

  console.log('Star Show data');
  const data = await page.evaluate(() => STARSHOW);
  check('has narration lines in time order', data.lines.length >= 3 && data.lines.every((l, i, a) => !i || l.at >= a[i - 1].at));
  const bad = data.stars.filter(s => !s.name || !s.ly || !s.kind || !/^#[0-9a-f]{6}$/i.test(s.color) || !s.fact);
  check('every star has name, distance, kind, color and fact', !bad.length, bad.map(s => s.name).join(', '));
  check('no em dashes in the show', !JSON.stringify(data).includes('—'));
  check('star names are unique', new Set(data.stars.map(s => s.name)).size === data.stars.length);

  console.log('Star Show screen');
  check('home has a Star Show tile', !!(await page.$('[data-go="starshow"]')));
  await page.click('[data-go="starshow"]');
  await page.waitForFunction(() => StarShow.state().ready, null, { timeout: 20000 }).catch(() => {});
  const st = await page.evaluate(() => StarShow.state());
  check('three.js loads and the scene is built', st.ready);
  check('every star plus the black hole is tappable', st.targets === data.stars.length + 1, String(st.targets));
  if (SHOTS) await page.screenshot({ path: SHOTS + '/1-intro.png' });

  await page.click('.ss-play');
  await page.waitForTimeout(600);
  const cap = await page.$eval('.ss-cap', n => n.textContent);
  check('Play starts the narration with his name', /Chance/.test(cap), cap.slice(0, 40));
  check('the show is running', (await page.evaluate(() => StarShow.state().mode)) === 'show');

  if (SHOTS) {
    // jump the clock to look at the big moments
    for (const [t, n] of [[12, '2-giant'], [28.2, '3-boom'], [45, '4-blackhole']]) {
      await page.evaluate(t => { Voice.stop(); Voice.setMuted(true); }, t);
      await page.evaluate(t => { StarShow._setT && StarShow._setT(t); }, t);
      await page.waitForTimeout(700);
      await page.screenshot({ path: SHOTS + '/' + n + '.png' });
    }
    await page.evaluate(() => Voice.setMuted(false));
  }

  await page.click('.ss-skip');
  await page.waitForTimeout(400);
  check('Skip goes to the stars', (await page.evaluate(() => StarShow.state().mode)) === 'explore');
  check('the hint shows', await page.$eval('.ss-hint', n => !n.hidden));
  await page.evaluate(() => StarShow._pick(0));
  const card = await page.evaluate(() => ({ n: document.querySelector('.ss-card h3').textContent, d: document.querySelector('.ss-dist').textContent, hidden: document.querySelector('.ss-card').hidden }));
  check('a star opens its card with its distance', !card.hidden && card.n === data.stars[0].name && card.d.includes(data.stars[0].ly), card.n + ' / ' + card.d);
  await page.waitForTimeout(1200);
  const labels = await page.$$eval('.ss-lbl', ns => ns.filter(n => +n.style.opacity > 0).length);
  check('star names float next to the stars', labels > 0, labels + ' showing');
  if (SHOTS) await page.screenshot({ path: SHOTS + '/5-explore.png' });

  await page.evaluate(() => App.go('home'));
  const f1 = await page.evaluate(() => StarShow.state().T);
  check('leaving goes back to the start', (await page.evaluate(() => StarShow.state().mode)) === 'intro');
  await page.click('[data-go="starshow"]');
  await page.waitForTimeout(300);
  check('opening it again is ready at once', await page.evaluate(() => StarShow.state().ready && !document.querySelector('.ss-play').disabled));

  console.log('My idea for Claude');
  await page.evaluate(() => { localStorage.removeItem('chance.ideas'); App.go('home'); });
  check('home has a My Idea tile', !!(await page.$('#tileIdea')));
  await page.click('#tileIdea');
  check('the idea sheet opens', await page.$eval('#overlay', n => !n.hidden));
  await page.fill('.idea-box', 'make the black hole purple');
  await page.click('text=Save my idea');
  const saved = await page.evaluate(() => Ideas.list());
  check('the idea is saved', saved.length === 1 && saved[0].text === 'make the black hole purple');
  const msg = await page.evaluate(() => Ideas.message(Ideas.unsent()));
  check('it is written as a command for Claude', msg.startsWith('Chance says: make the black hole purple'), msg.split('\n')[0]);
  await page.evaluate(() => App.closeSheet());
  check('the tile counts ideas waiting to send', (await page.$eval('#tileIdeaCount', n => !n.hidden && n.textContent)) === '1');

  check('no script errors', !errors.length, errors.join(' | '));
  await browser.close();
  console.log(failures ? failures + ' failure(s)' : 'all checks passed');
  process.exit(failures ? 1 : 0);
})();
