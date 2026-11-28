/* ============================================================
   Story Time, end to end

   Run it:
     npx http-server -p 8099 -s .          (from the repo root)
     node chance/test/stories.js

   - the stories: every paragraph four sentences or fewer
   - 📖 I read it: a finger dragged across the words lights them up;
     a stand-in microphone "hears" him read and each word turns
     green; a tapped word is read to him and noted for the report
   - 👂 Read to me: the reading buddy (pitched up, child-like) reads
     with each word lit as it is said; the finger follows along and
     is scored; then "Can you show me the word ___?" with a wrong
     tap and a right one
   - stars, the grown-ups' report, and the recording booth group
   ============================================================ */

const { chromium } = require(process.env.PW || '/opt/node22/lib/node_modules/playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8099/chance/';
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';

let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? '  ok   ' : '  FAIL ') + name + (detail ? '  ' + detail : ''));
  if (!ok) failures++;
}

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 834, height: 1112 } });
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/i.test(m.text())) errors.push(m.text()); });
  const wait = (ms) => page.waitForTimeout(ms);
  const until = async (fn, arg, ms) => { const end = Date.now() + (ms || 8000); while (Date.now() < end) { if (await page.evaluate(fn, arg)) return true; await wait(60); } return false; };
  const action = (label) => page.evaluate((l) => {
    const b = [...document.querySelectorAll('.actions button')].find(x => x.textContent.includes(l));
    if (!b) throw new Error('no action "' + l + '"'); b.click();
  }, label);

  await page.addInitScript(() => {
    // a stand-in microphone: window.__hear(text) delivers what it "heard"
    window.SpeechRecognition = window.webkitSpeechRecognition = function () {
      const r = this; window.__rec = r;
      r.start = () => {}; r.abort = () => { r.dead = true; }; r.stop = () => {};
    };
    window.__hear = (text, final) => {
      const r = window.__rec; if (!r || !r.onresult) return;
      const res = [{ transcript: text }]; res.isFinal = !!final;
      r.onresult({ resultIndex: 0, results: [res] });
    };
    // a stand-in speech engine: speaks instantly, with word timing events
    window.__spoken = [];
    const fake = {
      speaking: false, pending: false, paused: false,
      getVoices: () => window.__voices || [{ name: 'Samantha', lang: 'en-US' }, { name: 'Nicky', lang: 'en-US' }],
      cancel() { fake.q = []; }, pause() {}, resume() {},
      speak(u) {
        // window.__deadPitched: a voice the iPad lists but has not downloaded: pitched lines never start
        if (window.__deadPitched && u.pitch > 1.3) { window.__dropped = (window.__dropped || 0) + 1; return; }
        window.__spoken.push({ text: u.text, pitch: u.pitch, rate: u.rate, voice: u.voice && u.voice.name, micOn: !!(window.__rec && !window.__rec.dead) });
        const words = []; const re = /\S+/g; let m; while ((m = re.exec(u.text))) words.push(m.index);
        setTimeout(() => { u.onstart && u.onstart(); words.forEach((ci, k) => setTimeout(() => u.onboundary && u.onboundary({ name: 'word', charIndex: ci }), 30 + k * 150)); setTimeout(() => u.onend && u.onend(), 60 + words.length * 150); }, 5);
      }
    };
    Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
  });

  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });

  console.log('THE STORIES');
  const content = await page.evaluate(() => STORIES.map(s => ({ id: s.id, n: s.pages.length, worst: Math.max(...s.pages.map(p => Stories._build(p).sentences.length)), leftover: s.pages.some(p => /\{|\}/.test(Stories._build(p).spoken)) })));
  check('twelve stories', content.length === 12, content.length + '');
  check('every paragraph is four sentences or fewer', content.every(c => c.worst <= 4), content.filter(c => c.worst > 4).map(c => c.id + ':' + c.worst).join(' '));
  check('his name is in the stories', await page.evaluate(() => Stories._build(STORIES[0].pages[0]).spoken.startsWith('Chance and Papa')));

  console.log('LIBRARY');
  check('home has a Story Time tile', !!(await page.$('[data-go="stories"]')));
  await page.click('[data-go="stories"]'); await wait(150);
  check('twelve story cards, each with both modes', await page.evaluate(() => document.querySelectorAll('.st-card').length === 12 && document.querySelectorAll('.st-mode.self').length === 12 && document.querySelectorAll('.st-mode.buddy').length === 12));

  console.log('WHO READS, AND HOW FAST');
  check('a picker: Riley or Bubbles, and four speeds', await page.evaluate(() => document.querySelectorAll('.st-pick [data-voice]').length === 2 && document.querySelectorAll('.st-pick [data-speed]').length === 4));
  check('Bubbles and Slow are picked to start', await page.evaluate(() => document.querySelector('[data-voice="bubbles"]').classList.contains('on') && document.querySelector('[data-speed="slow"]').classList.contains('on')));
  check('no Bubbles voice on this device: says so, and Riley reads', await page.evaluate(() => document.querySelector('.st-pick').textContent.includes('Bubbles is not on this iPad') && Stories._buddy() === 'Riley'));
  await page.evaluate(() => { window.__voices = [{ name: 'Samantha', lang: 'en-US' }, { name: 'Bubbles', lang: 'en-US' }]; });
  await page.evaluate(() => { window.__spoken = []; document.querySelector('[data-voice="bubbles"]').click(); });
  check('with Bubbles on the iPad, tapping it plays Bubbles', await until(() => window.__spoken.some(s => s.text.includes('I am Bubbles') && s.pitch === 1), null, 3000));
  check('and the note goes away', await page.evaluate(() => !document.querySelector('.st-pick').textContent.includes('not on this iPad')));
  await page.evaluate(() => { window.__spoken = []; document.querySelector('[data-speed="medium"]').click(); });
  check('a speed plays a sample at that speed', await until(() => window.__spoken.some(s => s.text.startsWith('I will read this fast') && Math.abs(s.rate - .72) < .01), null, 3000));
  await page.evaluate(() => document.querySelector('[data-voice="riley"]').click());
  await page.evaluate(() => document.querySelector('[data-speed="slow"]').click());
  check('the choices are remembered', await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('chance.stories.v1')); return s.voice === 'riley' && s.speed === 'slow'; }));

  console.log('SOUND CHECK');
  check('the library has the three sound tests and the version', await page.evaluate(() => { const t = document.querySelector('.st-sound').textContent; return t.includes('Regular voice') && t.includes('Riley') && t.includes('A beep') && t.includes('App version'); }));
  await page.evaluate(() => { window.__spoken = []; [...document.querySelectorAll('.st-sound button')][0].click(); });
  check('test 1 speaks in the regular voice', await until(() => window.__spoken.some(s => s.text.startsWith('Test one') && s.pitch < 1.3), null, 3000));
  await page.evaluate(() => [...document.querySelectorAll('.st-sound button')][1].click());
  check('test 2 speaks in Riley\'s voice', await until(() => window.__spoken.some(s => s.text.startsWith('Test two') && s.pitch >= 1.3), null, 3000));
  await page.evaluate(() => [...document.querySelectorAll('.st-sound button')][2].click());
  check('test 3 beeps and reports back', await until(() => document.querySelector('.st-sound-out').textContent.includes('Test 3 finished'), null, 4000));

  console.log('📖 I READ IT');
  await page.click('.st-card .st-mode.self'); await wait(200);
  const n0 = await page.evaluate(() => Stories._R().built.tokens.length);
  // drag a finger along the first line of words
  const pos = await page.evaluate(() => [0, 1, 2, 3, 4].map(i => { const r = Stories._R().spans[i].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }));
  await page.mouse.move(pos[0].x, pos[0].y); await page.mouse.down();
  check('the word under his finger lights up', await page.evaluate(() => Stories._R().spans[0].classList.contains('finger')));
  for (const p of pos.slice(1)) await page.mouse.move(p.x, p.y, { steps: 4 });
  check('the finger moves word to word', await page.evaluate(() => Stories._R().finger === 4 && Stories._R().spans[4].classList.contains('finger') && !Stories._R().spans[0].classList.contains('finger')));
  check('words the finger passed are traced', await page.evaluate(() => [0, 1, 2, 3].every(i => Stories._R().spans[i].classList.contains('traced'))));
  await page.mouse.up();
  await action('Read'); await wait(100);
  check('the microphone is listening', await page.evaluate(() => Stories._R().listening === true));
  await page.evaluate(() => window.__hear('chance and papa went to the lake the sun was up'));
  const heard1 = await page.evaluate(() => Object.keys(Stories._R().heard).length);
  check('each word he reads turns green', heard1 >= 10 && heard1 < 14, heard1 + ' words');
  check('the page is not done halfway', await page.evaluate(() => !Stories._R().done));
  await page.evaluate(() => window.__hear(Stories._R().built.spoken, true));
  check('reading the whole page finishes it', await until(() => Stories._R().done, null, 3000));
  check('then: next page', await page.evaluate(() => [...document.querySelectorAll('.actions button')].some(b => b.textContent.includes('Next page'))));
  const ev = await page.evaluate(() => Progress.data.log.filter(e => e.domain === 'story-read').slice(-1)[0]);
  check('the page is logged as read', ev && ev.correct && ev.heard >= n0 * .8, ev && (ev.heard + '/' + ev.of));
  await action('Next page'); await wait(150);
  // a quick tap on a word reads it to him
  const w5 = await page.evaluate(() => { const r = Stories._R().spans[5].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, key: Stories._R().built.tokens[5].key }; });
  await page.evaluate(() => { window.__spoken = []; });
  await page.mouse.click(w5.x, w5.y); await wait(200);
  check('a tapped word is read to him', await page.evaluate((k) => window.__spoken.some(s => s.text.toLowerCase() === k), w5.key), w5.key);
  // tapped while the microphone is listening: the mic pauses, the word is said, the mic comes back
  await action('Read'); await wait(100);
  const w7 = await page.evaluate(() => { const r = Stories._R().spans[7].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, key: Stories._R().built.tokens[7].key }; });
  await page.evaluate(() => { window.__spoken = []; });
  await page.mouse.click(w7.x, w7.y);
  check('the microphone pauses so the word can be heard', await until((k) => window.__spoken.some(s => s.text.toLowerCase() === k && !s.micOn), w7.key, 3000), w7.key);
  check('and comes back on afterwards', await until(() => Stories._R().listening === true && !window.__rec.dead, null, 3000));
  check('and noted as a word he asked for', await page.evaluate(() => Stories._R().spans[5].classList.contains('helped') && Progress.data.log.some(e => e.domain === 'story-help')));
  // read the last two pages, then finish for a star
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => { if (!Stories._R().listening) [...document.querySelectorAll('.actions button')].find(b => b.textContent.includes('Read')).click(); });
    await page.evaluate(() => window.__hear(Stories._R().built.spoken, true));
    await until(() => Stories._R().done, null, 2000);
    if (i < 2) await action('Next page'); await wait(100);
  }
  await action('Finish'); await wait(200);
  check('finishing the story earns a star', await page.evaluate(() => Progress.stationDone('story-big-fish', 'read')));
  check('and offers "Read it to me" next', await page.evaluate(() => document.getElementById('sheet').textContent.includes('Read it to me')));
  await page.evaluate(() => App.closeSheet());

  console.log('👂 READ TO ME');
  await page.evaluate(() => { window.__spoken = []; Stories.open('goal', 'buddy'); });
  check('Riley says hello and asks for a finger on the first word', await until(() => window.__spoken.some(s => s.text.includes('My name is Riley')) && window.__spoken.some(s => s.text.includes('Put your finger under the first word')), null, 4000));
  check('Riley waits for the finger before reading', await page.evaluate(() => Stories._R().cur === -1));
  // put a finger on the first word and keep it on the word being read
  const first = await page.evaluate(() => { const r = Stories._R().spans[0].getBoundingClientRect(); return { x: r.left + 6, y: r.top + r.height / 2 }; });
  await page.mouse.move(first.x, first.y); await page.mouse.down();
  const t0 = Date.now(); let followed = false;
  while (Date.now() - t0 < 30000) {
    const s = await page.evaluate(() => { const R = Stories._R(); if (R.quiz || R.done) return { stop: true }; if (R.cur < 0) return {}; const r = R.spans[R.cur].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    if (s.stop) break;
    if (s.x) { await page.mouse.move(s.x, s.y, { steps: 2 }); followed = true; }
    await wait(20);
  }
  await page.mouse.up();
  check('the buddy read the page aloud, word by word', followed && await page.evaluate(() => [...Stories._R().spans].filter(s => s.classList.contains('read')).length > 10));
  const voice = await page.evaluate(() => window.__spoken.find(s => s.text.includes('last game')));
  check('in a child-like voice (pitched up)', voice && voice.pitch >= 1.5, voice && String(voice.pitch));
  const follow = await page.evaluate(() => Stories._R().pageFollow);
  check('his finger kept up with the reading', follow.all > 10 && follow.on / follow.all >= .7, follow.on + '/' + follow.all);
  check('then: "Can you show me the word …?"', await until(() => !!Stories._R().quiz && window.__spoken.some(s => s.text === 'Can you show me the word'), null, 5000));
  const q = await page.evaluate(() => Stories._R().quiz.word);
  check('the word is said in the buddy\'s voice too', await until((w) => window.__spoken.some(s => s.text === w && s.pitch >= 1.5), q, 3000), q);
  // a wrong tap, then the right one
  const taps = await page.evaluate((w) => {
    const R = Stories._R(), i = R.built.tokens.findIndex(t => t.key === w), j = R.built.tokens.findIndex(t => t.key !== w && t.key.length > 2);
    const c = k => { const r = R.spans[k].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
    return { right: c(i), wrong: c(j) };
  }, q);
  await page.mouse.click(taps.wrong.x, taps.wrong.y); await wait(150);
  check('a wrong tap: "That word says …, try again"', await page.evaluate(() => Stories._R().status.textContent.includes('Try again')));
  await page.mouse.click(taps.right.x, taps.right.y); await wait(150);
  check('the right tap: found!', await page.evaluate(() => !!document.querySelector('.st-w.found')));
  // the second word: tap it straight away
  await until((w) => Stories._R().quiz && Stories._R().quiz.word !== w, q, 4000);
  const q2 = await page.evaluate(() => Stories._R().quiz && Stories._R().quiz.word);
  if (q2) {
    const c2 = await page.evaluate((w) => { const R = Stories._R(), i = R.built.tokens.findIndex(t => t.key === w), r = R.spans[i].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, q2);
    await page.mouse.click(c2.x, c2.y);
  }
  check('two words a page, then the next page', await until(() => Stories._R().done && [...document.querySelectorAll('.actions button')].some(b => b.textContent.includes('Next page')), null, 4000));
  const finds = await page.evaluate(() => Progress.data.log.filter(e => e.domain === 'story-find'));
  check('the "show me" answers are logged', finds.length >= 2 && finds[0].correct === false && finds.some(e => e.correct), finds.map(e => e.word + ':' + e.correct).join(' '));

  console.log('SLOW, AND ONE WORD AT A TIME');
  const slowLine = await page.evaluate(() => window.__spoken.find(s => s.text.includes('last game')));
  check('Slow reads the story at a slow rate', slowLine && slowLine.rate <= .56, slowLine && String(slowLine.rate));
  await page.evaluate(() => { Stories.stop(); Stories._state.speed = 'word'; Stories._state.voice = 'bubbles'; window.__spoken = []; Stories.open('snow-day', 'buddy'); });
  check('Bubbles reads when picked', await until(() => window.__spoken.some(s => s.text.includes('My name is Bubbles') && s.pitch === 1), null, 4000));
  check('the page has the picker too', await page.evaluate(() => !!document.querySelector('.st-page .st-pick [data-speed="word"].on')));
  const w0 = await page.evaluate(() => { const r = Stories._R().spans[0].getBoundingClientRect(); return { x: r.left + 6, y: r.top + r.height / 2 }; });
  await page.mouse.move(w0.x, w0.y); await page.mouse.down();
  await until(() => Stories._R().cur >= 1, null, 8000);
  await wait(1500);
  check('his finger stays on word 1: the reading waits for him', await page.evaluate(() => Stories._R().cur <= 1), await page.evaluate(() => String(Stories._R().cur)));
  check('and tells him where to go', await page.evaluate(() => Stories._R().status.textContent.includes('yellow')));
  const t1 = Date.now();
  while (Date.now() - t1 < 6000) {
    const s = await page.evaluate(() => { const R = Stories._R(); if (R.cur < 0) return {}; const r = R.spans[R.cur].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, cur: R.cur }; });
    if (s.cur >= 8) break;
    if (s.x) await page.mouse.move(s.x, s.y, { steps: 2 });
    await wait(20);
  }
  await page.mouse.up();
  const words = await page.evaluate(() => window.__spoken.filter(s => /^[A-Za-z']+$/.test(s.text)).map(s => s.text));
  check('when he keeps up, it reads one word at a time', words.join(' ').toLowerCase().includes('chance woke up and looked out'), words.slice(0, 8).join(' '));
  await page.evaluate(() => { Stories.stop(); Stories._state.speed = 'slow'; Stories._state.voice = 'riley'; });

  console.log('A VOICE THAT PLAYS NOTHING');
  await page.evaluate(() => { Stories.stop(); window.__spoken = []; window.__deadPitched = true; Stories.open('frog', 'buddy'); });
  check('a line that never starts is said again in the plain voice', await until(() => window.__dropped > 0 && window.__spoken.some(s => s.text.includes('My name is Riley') && s.pitch < 1.3), null, 6000));
  await page.evaluate(() => { window.__deadPitched = false; Stories.stop(); });

  console.log('REPORT AND BOOTH');
  await page.evaluate(() => { Stories.stop(); App.go('grownup'); }); await wait(150);
  const rep = await page.evaluate(() => document.getElementById('grownupBody').textContent);
  check('the report has a Story Time section', rep.includes('STORY TIME') && rep.includes('Words he tapped for help') && rep.includes('Following along with his finger') && rep.includes('Show me the word'));
  const booth = await page.evaluate(() => { const g = Recordings.inventory().find(x => x.id === 'stories'); return g ? { n: g.lines.length, kid: g.lines.every(l => l.kind === 'kid'), first: g.lines[0].text } : null; });
  check('the booth has a group for a kid\'s voice', booth && booth.kid && booth.n > 150, booth && booth.n + ' lines');

  console.log('PAPA\'S RECORDINGS ARE DELETED');
  await page.evaluate(() => Recordings.save('Hello there', 'say', new Blob(['x'], { type: 'audio/mp4' })));
  check('a recording is stored', await page.evaluate(() => Recordings.stats().count === 1));
  await page.evaluate(() => localStorage.removeItem('chance.recordings.wiped.v1'));
  await page.reload({ waitUntil: 'networkidle' }); await wait(400);
  check('opening the new version deletes every recording', await page.evaluate(() => Recordings.stats().count === 0 && !!localStorage.getItem('chance.recordings.wiped.v1')));
  await page.evaluate(() => Recordings.save('Hello again', 'say', new Blob(['x'], { type: 'audio/mp4' })));
  await page.reload({ waitUntil: 'networkidle' }); await wait(400);
  check('only once: a new recording is kept', await page.evaluate(() => Recordings.stats().count === 1));

  console.log('\nCONSOLE ERRORS: ' + (errors.length ? errors.join('\n  ') : 'none'));
  if (errors.length) failures++;
  console.log(failures ? '\n' + failures + ' FAILED' : '\nall checks passed');
  await browser.close();
  process.exit(failures ? 1 : 0);
})();
