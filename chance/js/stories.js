/* ============================================================
   stories.js — 📚 Story Time

   Short stories (data/stories.js), every paragraph four sentences
   or fewer, read two ways:

   📖 I read it      Chance reads the page out loud with his finger
                     under the words. The word under his finger
                     lights up; the microphone follows along and
                     turns each word green as he says it, and checks
                     his finger is on the words he is saying. Stuck
                     on a word? A quick tap on it reads it to him.
                     Then: "Can you show me the word ___?"

   👂 Read to me     A reading buddy, a child's voice (age 7 to 10),
                     reads the page while each word lights up as it
                     is said. Chance follows along with his finger,
                     and the app checks his finger keeps up. Then the
                     buddy tests him: "Can you show me the word
                     'sled'?" and he taps it.

   Both ways, every page: his finger follows the words (scored as
   stars), then two "show me the word" questions. At the end of the
   story, three questions about what happened (who, what, why), with
   the same owl coaching and tagged wrong answers as the course.

   Two reading buddies to pick from at the top of Story Time: Riley
   (the app's voice pitched up to sound 7 to 10) or Bubbles (Apple's
   fun "Bubbles" voice). Four speeds, down to one word at a time,
   where each next word waits for his finger to catch up. For a real
   child's voice, a child can record every line in the recording
   booth (Grown-ups -> Use your own voice -> 📚 Story Time: a kid's
   voice); recorded lines always play instead of the computer.
   ============================================================ */

window.Stories = (function () {

  var KEY = 'chance.stories.v1';
  var state = { kidPitch: 1.5, voice: 'bubbles', speed: 'slow' };
  try { Object.assign(state, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  state.kidPitch = Math.min(1.8, Math.max(1.1, +state.kidPitch || 1.5));
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

  /* Two reading buddies:
     Riley    the app's own voice pitched up to sound like a child.
     Bubbles  Apple's "Bubbles" voice (one of the fun novelty voices on
              an iPad), at its own pitch. If this iPad does not have it,
              Riley reads instead, and a line that never starts is
              re-said in the plain voice (retryPlain), so nothing is lost. */
  function bubblesVoice() {
    var vs = [];
    try { vs = (window.speechSynthesis && speechSynthesis.getVoices()) || []; } catch (e) {}
    return vs.filter(function (v) { return v.name.indexOf('Bubbles') === 0; })[0] || null;
  }
  function useBubbles() { return state.voice === 'bubbles' && !!bubblesVoice(); }
  function buddy() { return useBubbles() ? 'Bubbles' : 'Riley'; }

  /* How fast the buddy reads, so his finger can keep up. "One word at
     a time" says each word by itself and waits for his finger to get
     there before going on. */
  var SPEEDS = [
    { id: 'word', em: '🐢', label: 'One word at a time', rate: .75 },
    { id: 'slow', em: '🐌', label: 'Slow', rate: .55 },
    { id: 'medium', em: '🚶', label: 'Medium', rate: .72 },
    { id: 'normal', em: '🏃', label: 'Normal', rate: .9 }
  ];
  function speed() { return SPEEDS.filter(function (s) { return s.id === state.speed; })[0] || SPEEDS[1]; }
  if (!SPEEDS.some(function (s) { return s.id === state.speed; })) state.speed = 'slow';
  if (state.voice !== 'riley' && state.voice !== 'bubbles') state.voice = 'bubbles';

  var KID = {
    hello: 'Hi! My name is {buddy}. I love stories! Let\'s read together.',
    finger: 'Put your finger under the first word, and follow along with me.',
    ready: 'Ready? Here we go!',
    keepUp: 'Keep your finger on the words with me!',
    great: 'You followed along really well!',
    showMe: 'Can you show me the word',
    yes: 'Yes! You found it!',
    saysWord: 'That word says',
    tryAgain: 'Try again. Show me',
    hereItIs: 'Here it is. This word says',
    nextPage: 'Great job! Let\'s turn the page.',
    theEnd: 'The end! You were a super reading buddy!'
  };
  var SELF = {
    start: 'Put your finger under the first word, and read it out loud.',
    great: ['Great reading!', 'Wow, you read the whole page!', 'Awesome reading!'],
    finger: 'Remember to keep your finger under the words as you read.',
    done: 'You read the whole story! You earned a star.'
  };
  var COMP = {
    intro: 'Great reading! Now let\'s think about the story.'
  };
  /* words not worth a "show me" question */
  var STOP = {};
  ('a an the and but or so to of in on at it is was his her he she i we you they them me my our your be as with for up out ' +
   'not no did do does had has have can could will would said says then than that this there their what when who from ' +
   'into onto all one two some just very too are were him us its am went got let let\'s').split(' ').forEach(function (w) { STOP[w] = 1; });
  var NUMWORDS = { 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten' };

  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }
  function name() { return (window.Progress && Progress.data && Progress.data.name) || 'Chance'; }
  /* the reading buddy talks in Read to me; the regular voice in I read it */
  function talk(text) { return R && R.mode === 'buddy' ? kidSay(text) : Voice.say(text); }
  function stories() { return window.STORIES || []; }
  function find(id) { return stories().filter(function (s) { return s.id === id; })[0]; }
  function key(t) { return String(t || '').toLowerCase().replace(/[‘’]/g, "'").replace(/[^a-z']/g, '').replace(/^'+|'+$/g, ''); }

  /* A page becomes tokens (one per word, punctuation attached for
     display) and sentences (ranges of tokens, read one at a time). */
  function build(page) {
    var spoken = page.text.replace(/\{name\}/g, name()), tokens = [], m, re = /\S+/g;
    while ((m = re.exec(spoken))) tokens.push({ disp: m[0], key: key(m[0]), start: m.index, end: m.index + m[0].length });
    var sentences = [], a = 0;
    tokens.forEach(function (t, i) {
      var next = tokens[i + 1];
      var ends = /[.!?]["”’']?$/.test(t.disp) && (!next || !/^[a-z]/.test(next.disp.replace(/^["“'‘]/, '')));
      if (ends || !next) { sentences.push({ a: a, b: i, text: spoken.slice(tokens[a].start, t.end) }); a = i + 1; }
    });
    return { spoken: spoken, tokens: tokens, sentences: sentences };
  }

  /* ============================ LIBRARY ============================ */
  var bodyEl = null, R = null;

  function render(body) {
    bodyEl = body;
    stopAll();
    R = null;
    body.innerHTML = '';
    App.setActions([]);
    var ban = el('div', 'st-banner');
    ban.appendChild(el('div', 'st-banner-em', '📚'));
    var t = el('div');
    t.appendChild(el('h3', null, 'Story Time'));
    t.appendChild(el('p', null, 'Read a story out loud with your finger under the words, or follow along while ' + buddy() + ' reads to you.'));
    ban.appendChild(t);
    body.appendChild(ban);
    body.appendChild(buddyPicker(function () { render(body); }, true));

    var grid = el('div', 'st-grid');
    stories().forEach(function (s) {
      var c = el('div', 'st-card');
      var top = el('div', 'st-card-top');
      top.appendChild(el('span', 'st-card-em', s.em));
      var tt = el('div');
      tt.appendChild(el('b', null, s.title));
      var stars = (Progress.stationDone('story-' + s.id, 'read') ? '⭐' : '☆') + (Progress.stationDone('story-' + s.id, 'buddy') ? '⭐' : '☆');
      tt.appendChild(el('span', 'st-card-sub', s.pages.length + ' pages · ' + stars));
      top.appendChild(tt);
      c.appendChild(top);
      var r = el('div', 'st-card-btns');
      var a = el('button', 'st-mode self'); a.appendChild(el('span', null, '📖')); a.appendChild(el('span', null, 'I read it'));
      a.addEventListener('click', function () { open(s.id, 'self'); });
      var b = el('button', 'st-mode buddy'); b.appendChild(el('span', null, '👂')); b.appendChild(el('span', null, 'Read to me'));
      b.addEventListener('click', function () { open(s.id, 'buddy'); });
      r.appendChild(a); r.appendChild(b);
      c.appendChild(r);
      grid.appendChild(c);
    });
    body.appendChild(grid);

    // grown-ups: the reading buddy's voice
    body.appendChild(soundCheck());
    body.appendChild(el('div', 'week-title', 'GROWN-UPS'));
    body.appendChild(el('p', 'rk-note', 'Riley\'s voice: the iPad has no real child voice, so Riley is the app\'s voice pitched up ' +
      'to sound about 7 to 10. Slide to make Riley younger or older (Bubbles keeps its own voice). For a real child\'s voice, have a child record the lines in the recording booth; ' +
      'recorded lines always play instead of the computer voice.'));
    var pr = el('label', 'st-pitch');
    pr.appendChild(el('span', null, '🧑 Older'));
    var sl = document.createElement('input');
    sl.type = 'range'; sl.min = '1.1'; sl.max = '1.8'; sl.step = '0.05'; sl.value = String(state.kidPitch);
    sl.addEventListener('change', function () { state.kidPitch = parseFloat(sl.value); save(); Voice.stop(); kidSay('Hi! My name is Riley. Let\'s read together!', { as: 'riley' }); });
    // left = older (lower pitch), right = younger (higher)
    pr.appendChild(sl);
    pr.appendChild(el('span', null, '🧒 Younger'));
    body.appendChild(pr);
    var g = el('div', 'row');
    g.appendChild(App.ui.btn('👂', 'Hear ' + buddy(), function () { Voice.stop(); kidSay(KID.hello); }));
    g.appendChild(App.ui.btn('🎙️', 'Record a kid\'s voice', function () { App.go('studio', { group: 'stories' }); }));
    body.appendChild(g);
    if (window.Recordings) {
      var lines = voiceLines(), have = lines.filter(function (l) { return Recordings.has(l.text, l.kind); }).length;
      body.appendChild(el('p', 'rk-note', '🎙️ ' + have + ' of ' + lines.length + ' reading-buddy lines are recorded.'));
    }
  }

  /* ========================= SOUND CHECK =========================
     Three separate tests, because each one fails for a different
     reason: the regular voice (speech engine), Riley's voice (the
     same engine, pitched up), and a beep (ordinary sound, no speech
     engine at all). Which ones make a sound says what is wrong. */
  function soundCheck() {
    var wrap = el('div', 'st-sound');
    wrap.appendChild(el('b', null, '🔈 Can\'t hear the stories? Try these three tests'));
    var ver = window.Updater ? Updater.current().version : '?';
    var out = el('div', 'st-sound-out', 'App version ' + ver + '. Turn the volume up, then tap each test.');
    var row = el('div', 'row');
    function report(name) {
      var d = Voice.diagnose();
      out.textContent = name + ' finished. App version ' + ver + ' · voice: ' + d.voice + ' · voices on this iPad: ' + d.voices +
        (d.paused ? ' · the voice was paused' : '') + (d.stalls ? ' · the voice engine is stuck' : '') +
        (d.plainRetries ? ' · Riley lines re-said plainly: ' + d.plainRetries : '') + (micUsed ? ' · the microphone was used' : '') + '.';
    }
    row.appendChild(App.ui.btn('1️⃣', 'Regular voice', function () {
      stopListening(); Voice.repair(); out.textContent = 'Test 1 playing…';
      Voice.say('Test one. This is the regular voice.').then(function () { report('Test 1'); });
    }));
    row.appendChild(App.ui.btn('2️⃣', buddy() + '\'s voice', function () {
      stopListening(); Voice.repair(); out.textContent = 'Test 2 playing…';
      kidSay('Test two. Hi, I am {buddy}.').then(function () { report('Test 2'); });
    }));
    row.appendChild(App.ui.btn('3️⃣', 'A beep', function () {
      out.textContent = 'Test 3: three beeps…';
      try {
        var A = new (window.AudioContext || window.webkitAudioContext)(), t = A.currentTime;
        [0, .35, .7].forEach(function (d) {
          var o = A.createOscillator(), g = A.createGain();
          o.frequency.value = 660; g.gain.setValueAtTime(.4, t + d); g.gain.exponentialRampToValueAtTime(.001, t + d + .25);
          o.connect(g); g.connect(A.destination); o.start(t + d); o.stop(t + d + .3);
        });
        setTimeout(function () { report('Test 3'); try { A.close(); } catch (e) {} }, 1300);
      } catch (e) { out.textContent = 'Test 3: this browser cannot play a beep.'; }
    }));
    wrap.appendChild(row);
    wrap.appendChild(out);
    wrap.appendChild(el('p', 'rk-note', 'Nothing from tests 1 and 2 but you hear the beep: the iPad is in silent mode (swipe down from the top-right corner ' +
      'and tap the bell), because the voice obeys silent mode even when other sounds play. Nothing at all: the volume is down or the sound is going ' +
      'to Bluetooth headphones. Silence only after reading with the microphone: swipe the app away and reopen it.'));
    return wrap;
  }
  var micUsed = false;

  /* ============================ A PAGE ============================ */
  function open(id, mode) {
    var s = find(id);
    if (!s) return;
    stopAll();
    R = { story: s, mode: mode, page: 0, gen: 0, helped: [], follow: { on: 0, all: 0 }, finds: { ok: 0, all: 0 } };
    showPage();
  }

  function showPage() {
    stopAll();
    var body = bodyEl, s = R.story, pg = s.pages[R.page];
    R.gen++;
    R.built = build(pg);
    R.heard = {}; R.cur = -1; R.finger = -1; R.lastFinger = -1; R.lastFingerT = 0; R.traced = {};
    R.read = false; R.done = false; R.quiz = null; R.pageFollow = { on: 0, all: 0 };
    body.innerHTML = '';
    window.scrollTo(0, 0);

    var head = el('div', 'bd-head');
    var back = el('button', 'icon-btn', '📚'); back.setAttribute('aria-label', 'All the stories');
    back.addEventListener('click', function () { stopAll(); render(body); });
    head.appendChild(back);
    head.appendChild(el('span', 'bd-head-title', s.em + ' ' + s.title + (R.mode === 'buddy' ? ' · 👂 with ' + buddy() : ' · 📖 I read it')));
    var dots = el('span', 'bd-dots');
    s.pages.forEach(function (_, i) { dots.appendChild(el('i', i === R.page ? 'on' : (i < R.page ? 'past' : ''))); });
    head.appendChild(dots);
    var snd = el('button', 'icon-btn', '🔊'); snd.setAttribute('aria-label', 'Sound check');
    snd.addEventListener('click', function () {
      // inside the tap: reset the speech engine and the audio, then a test line
      stopListening(); if (R) selfActionsIf();
      Voice.repair();
      if (R && R.mode === 'buddy') kidSay('Can you hear me? I am {buddy}.'); else Voice.say('Can you hear me?');
    });
    head.appendChild(snd);
    body.appendChild(head);

    var card = el('div', 'st-page' + (R.mode === 'buddy' ? ' buddy' : ''));
    card.appendChild(el('div', 'st-art', pg.art));
    var txt = el('div', 'st-text');
    R.spans = R.built.tokens.map(function (t, i) {
      var w = el('span', 'st-w', t.disp);
      w.setAttribute('data-i', i);
      txt.appendChild(w);
      txt.appendChild(document.createTextNode(' '));
      return w;
    });
    card.appendChild(txt);
    R.status = el('div', 'st-status');
    card.appendChild(R.status);
    if (R.mode === 'buddy') card.appendChild(buddyPicker(function () { showPage(); }, false));
    body.appendChild(card);
    R.textEl = txt;
    wireFinger(txt);

    if (R.mode === 'self') selfStart(); else buddyStart();
  }

  function selfActionsIf() { if (R && R.mode === 'self') selfActions(); }
  function setStatus(html) { if (R && R.status) R.status.innerHTML = html; }
  function cls(i, c, on) { if (R.spans[i]) R.spans[i].classList.toggle(c, on !== false); }

  /* ------------------------ the finger ------------------------
     Wherever his finger is on the words, that word lights up. A
     quick tap (no sliding) is a tap on the word instead. */
  function wordAt(x, y) {
    var n = document.elementFromPoint(x, y);
    var w = n && n.closest && n.closest('.st-w');
    if (w && R.textEl.contains(w)) return +w.getAttribute('data-i');
    // between words: the nearest word on the same line
    var best = -1, bd = 1e9;
    R.spans.forEach(function (s, i) {
      var r = s.getBoundingClientRect();
      if (y < r.top - 14 || y > r.bottom + 22) return;
      var dx = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
      if (dx < bd) { bd = dx; best = i; }
    });
    return bd < 60 ? best : -1;
  }
  function setFinger(i) {
    if (R.finger === i) return;
    if (R.finger >= 0) cls(R.finger, 'finger', false);
    R.finger = i;
    if (i >= 0) {
      R.lastFinger = i; R.lastFingerT = Date.now();
      cls(i, 'finger');
      if (R.mode === 'self') { cls(i, 'traced'); R.traced[i] = 1; }
    }
  }
  function wireFinger(txt) {
    var down = null, liftT = null;
    txt.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      try { txt.setPointerCapture(e.pointerId); } catch (x) {}
      clearTimeout(liftT);
      down = { x: e.clientX, y: e.clientY, t: Date.now(), moved: false };
      setFinger(wordAt(e.clientX, e.clientY));
    });
    txt.addEventListener('pointermove', function (e) {
      if (!down) return;
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 14) down.moved = true;
      setFinger(wordAt(e.clientX, e.clientY));
    });
    var up = function (e) {
      if (!down) return;
      var tap = !down.moved && Date.now() - down.t < 450, i = wordAt(e.clientX, e.clientY);
      down = null;
      if (tap && i >= 0) onTap(i);
      // a lifted finger keeps its place for a moment (fingers hop)
      liftT = setTimeout(function () { if (R) setFinger(-1); }, 700);
    };
    txt.addEventListener('pointerup', up);
    txt.addEventListener('pointercancel', up);
  }
  function onTap(i) {
    if (R.quiz) return answer(i);
    if (R.mode === 'self') return helpWord(i);
  }

  /* ======================== 📖 I READ IT ======================== */
  function selfStart() {
    var can = Voice.canListen();
    setStatus(can ? '👆 Finger under the first word. Tap <b>🎤 Read</b> and read it out loud.' : '👆 Finger under the first word. Read it out loud, then tap <b>👍 I read it</b>.');
    selfActions();
    if (R.page === 0) Voice.say(SELF.start);
  }
  function selfActions() {
    var last = R.page === R.story.pages.length - 1, acts = [{ em: '⬅️', label: 'Back', cls: 'ghost compact', fn: goBack }];
    if (R.done) { if (!last) acts.push({ em: '➡️', label: 'Next page', fn: nextPage }); }
    else if (!R.read) {
      if (Voice.canListen()) acts.push(R.listening ? { em: '⏹', label: 'Stop', cls: 'ghost', fn: function () { stopListening(); Voice.repair(); selfActions(); } } : { em: '🎤', label: 'Read', fn: startListening });
      acts.push({ em: '👍', label: 'I read it', cls: Voice.canListen() ? 'ghost compact' : '', fn: function () { pageRead(true); } });
    }
    App.setActions(acts);
  }
  /* An iPad will not play speech clearly while the microphone is open
     (it turns the speaker down or off), so the microphone pauses for
     anything the app says and comes back afterwards. */
  function sayOverMic(text, opts) {
    var was = R && R.listening, gen = R && R.gen;
    if (was) stopListening();
    Voice.repair();          // still inside his tap: iOS lets the speech engine wake up again
    return Voice.pause(was ? 450 : 0)
      .then(function () { return Voice.say(text, opts); })
      .then(function () { if (was && alive(gen) && !R.read) startListening(); });
  }
  function helpWord(i) {
    var t = R.built.tokens[i];
    cls(i, 'helped');
    if (R.helped.indexOf(t.key) === -1) R.helped.push(t.key);
    sayOverMic(t.disp.replace(/[^A-Za-z']/g, ''), { rate: .72 });
    Progress.logEvent({ t: Date.now(), dayId: 'stories', itemId: 'story-help-' + t.key, station: 'stories', domain: 'story-help', correct: false, attempt: 1, ms: 0, flags: [], word: t.key });
  }

  /* The microphone, kept open for the whole page (iOS stops listening
     after a pause, so it restarts until the page is read). */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  var rec = null;
  function startListening() {
    if (!SR || !R || R.read) return;
    Voice.stop();
    R.listening = true; R.heardText = ''; R.finals = ''; R.restarts = 0; micUsed = true;
    // a fresh listen (after a pause for a spoken word) carries on from the furthest word already heard
    R.alignFrom = Object.keys(R.heard).reduce(function (m, k) { return Math.max(m, +k + 1); }, 0);
    var gen = R.gen;
    selfActions();
    setStatus('🎤 <b>I\'m listening…</b> read with your finger under the words.');
    R.textEl.classList.add('listening');
    var begin = function () {
      if (!R || R.gen !== gen || !R.listening) return;
      try { rec = new SR(); } catch (e) { return; }
      rec.lang = 'en-US'; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
      rec.onresult = function (ev) {
        var interim = '';
        for (var k = ev.resultIndex; k < ev.results.length; k++) {
          var r = ev.results[k];
          if (r.isFinal) R.finals += ' ' + r[0].transcript; else interim += ' ' + r[0].transcript;
        }
        align(R.finals + ' ' + interim);
      };
      rec.onerror = function (ev) {
        if (ev && (ev.error === 'not-allowed' || ev.error === 'service-not-allowed')) {
          R.listening = false; R.textEl.classList.remove('listening');
          setStatus('The microphone is off. Read it out loud, then tap <b>👍 I read it</b>.'); selfActions();
        }
      };
      // iOS stops after a pause in speech: start again, but not forever (an open microphone mutes the speaker)
      rec.onend = function () {
        if (!(R && R.gen === gen && R.listening && !R.read)) return;
        if (++R.restarts > 12) { stopListening(); setStatus('🎤 The microphone stopped. Tap <b>🎤 Read</b> to keep going, or <b>👍 I read it</b>.'); selfActions(); return; }
        setTimeout(begin, 120);
      };
      try { rec.start(); } catch (e) { /* already started */ }
    };
    begin();
  }
  function stopListening() {
    if (R) { R.listening = false; if (R.textEl) R.textEl.classList.remove('listening'); }
    if (rec) { try { rec.onend = null; rec.abort(); } catch (e) {} rec = null; }
  }
  /* Match what he has said so far to the words on the page, in order:
     each heard word may be the next word or a few words on (a word he
     skipped or mumbled stays unlit). */
  function align(transcript) {
    if (!R || R.read) return;
    var heard = Voice.norm(transcript).split(' ').filter(Boolean).map(function (h) { return NUMWORDS[h] || h; });
    var toks = R.built.tokens, p = R.alignFrom || 0, lit = {};
    heard.forEach(function (h) {
      for (var j = p; j < Math.min(toks.length, p + 4); j++) {
        var k = toks[j].key.replace(/'/g, '');
        if (!k) continue;
        if (k === h || Voice.match(k, h) >= .75 || (k.length > 3 && h.length > 2 && k.indexOf(h) === 0)) { lit[j] = 1; p = j + 1; return; }
      }
    });
    Object.keys(lit).forEach(function (j) { if (!R.heard[j]) { R.heard[j] = 1; cls(+j, 'said'); fingerCheck(+j); } });
    var n = Object.keys(R.heard).length, lastHeard = R.heard[toks.length - 1] || R.heard[toks.length - 2];
    if (lastHeard && n >= toks.length * .8) pageRead(false);
  }
  /* Is his finger with the word he just read? The microphone hears a
     word a moment after he says it, so a finger on that word or up to
     3 words ahead counts, and so does a finger lifted in the last
     1.5 seconds (fingers hop). */
  function fingerCheck(j) {
    var f = R.finger >= 0 ? R.finger : (Date.now() - R.lastFingerT < 1500 ? R.lastFinger : -1);
    R.pageFollow.all++;
    if (f >= j - 1 && f <= j + 3) { R.pageFollow.on++; cls(j, 'followed'); }
    if (R.listening) setStatus('🎤 <b>I\'m listening…</b> read with your finger under the words · ' + meter(R.pageFollow.on / R.pageFollow.all));
  }
  function pageRead(byButton) {
    if (!R || R.read) return;
    R.read = true;
    stopListening();
    var toks = R.built.tokens, n = Object.keys(R.heard).length, gen = R.gen;
    Progress.logEvent({ t: Date.now(), dayId: 'stories', itemId: 'story-read-' + R.story.id + '-' + R.page, station: 'stories', domain: 'story-read',
      correct: byButton || n >= toks.length * .8, attempt: 1, ms: 0, flags: byButton ? ['self-reported'] : [], heard: n, of: toks.length });
    toks.forEach(function (_, i) { if (!R.heard[i]) cls(i, byButton ? 'said' : 'missed'); });
    // finger following: checked word by word when the microphone heard him,
    // otherwise how many of the words his finger passed under
    var f = R.pageFollow;
    if (f.all < 3) { f.on = Object.keys(R.traced).length; f.all = toks.length; }
    R.follow.on += f.on; R.follow.all += f.all;
    var pct = f.all ? f.on / f.all : 0;
    Progress.logEvent({ t: Date.now(), dayId: 'stories', itemId: 'story-follow-' + R.story.id + '-' + R.page, station: 'stories', domain: 'story-follow',
      correct: pct >= .55, attempt: 1, ms: 0, flags: ['self'], pct: Math.round(pct * 100) });
    App.burst(8);
    var praise = SELF.great[Math.floor(Math.random() * SELF.great.length)];
    setStatus('🎉 <b>' + praise + '</b>' + (byButton ? '' : ' You read ' + n + ' of ' + toks.length + ' words.') + ' 👆 ' + meter(pct));
    selfActions();
    Voice.pause(450)                                                 // after the microphone has let go of the speaker
      .then(function () { return Voice.say(praise); })
      .then(function () { if (alive(gen) && pct < .55) return Voice.say(SELF.finger); })
      .then(function () { if (alive(gen)) startQuiz(gen); });
  }

  /* ======================== 👂 READ TO ME ======================== */
  /* The buddy talking. extra.as forces 'riley' or 'bubbles' (for a
     sample); extra.rate overrides the speed. Story text is read at the
     chosen speed; the buddy's chatter never drops below 0.68, so "Can
     you show me the word" does not drag. */
  function kidSay(text, extra) {
    extra = Object.assign({}, extra || {});
    var who = extra.as || (useBubbles() ? 'bubbles' : 'riley');
    delete extra.as;
    if (who === 'bubbles' && !bubblesVoice()) who = 'riley';
    var o = { kind: 'kid', rate: Math.max(.68, speed().rate), retryPlain: true };
    if (who === 'bubbles') { o.prefer = ['Bubbles']; o.pitch = 1; } else o.pitch = state.kidPitch;
    return Voice.say(String(text).replace(/\{buddy\}/g, who === 'bubbles' ? 'Bubbles' : 'Riley'), Object.assign(o, extra));
  }

  /* Who reads, and how fast. In the library a change plays a sample;
     on a page it starts the page again in the new voice or speed. */
  var picker = null;
  function buddyPicker(onChange, sample) {
    var w = el('div', 'st-pick');
    picker = { el: w, onChange: onChange, sample: sample };
    var r1 = el('div', 'st-pick-row');
    r1.appendChild(el('b', null, 'Who reads:'));
    [['riley', '🧒', 'Riley'], ['bubbles', '🫧', 'Bubbles']].forEach(function (v) {
      var b = el('button', 'st-chip' + (state.voice === v[0] ? ' on' : ''), v[1] + ' ' + v[2]);
      b.setAttribute('data-voice', v[0]);
      b.addEventListener('click', function () {
        state.voice = v[0]; save();
        onChange();
        if (!sample) return;
        Voice.stop(); Voice.repair();
        kidSay(v[0] === 'bubbles' && !bubblesVoice() ? 'Bubbles is not on this iPad yet, so I will read. I am Riley.' : 'Hi! I am {buddy}. I will read with you.', { as: v[0] });
      });
      r1.appendChild(b);
    });
    w.appendChild(r1);
    var r2 = el('div', 'st-pick-row');
    r2.appendChild(el('b', null, 'Speed:'));
    SPEEDS.forEach(function (s) {
      var b = el('button', 'st-chip' + (state.speed === s.id ? ' on' : ''), s.em + ' ' + s.label);
      b.setAttribute('data-speed', s.id);
      b.addEventListener('click', function () {
        state.speed = s.id; save();
        onChange();
        if (!sample) return;
        Voice.stop(); Voice.repair();
        if (s.id === 'word') {
          'I will read one word at a time'.split(' ').forEach(function (x) { kidSay(x, { rate: s.rate }); });
        } else kidSay('I will read this fast. Keep your finger on the words with me.', { rate: s.rate });
      });
      r2.appendChild(b);
    });
    w.appendChild(r2);
    if (state.voice === 'bubbles' && !bubblesVoice()) {
      w.appendChild(el('p', 'rk-note st-pick-note', '🫧 Bubbles is not on this iPad yet, so Riley reads for now. To add Bubbles: Settings, Accessibility, ' +
        'Spoken Content, Voices, English, then Bubbles (in the Novelty list). Then close this app and open it again.'));
    }
    return w;
  }
  // the iPad lists its voices a moment after the app opens: redraw the picker when they arrive
  try {
    if (window.speechSynthesis && speechSynthesis.addEventListener) {
      speechSynthesis.addEventListener('voiceschanged', function () {
        if (picker && picker.el.isConnected) {
          var p = picker, fresh = buddyPicker(p.onChange, p.sample);
          p.el.parentNode.replaceChild(fresh, p.el);
        }
      });
    }
  } catch (e) {}
  function buddyActions() {
    var last = R.page === R.story.pages.length - 1, acts = [{ em: '⬅️', label: 'Back', cls: 'ghost compact', fn: goBack },
      { em: '🔁', label: 'Read it again', cls: 'ghost compact', fn: function () { showPage(); } }];
    if (R.done && !last) acts.push({ em: '➡️', label: 'Next page', fn: nextPage });
    App.setActions(acts);
  }
  function buddyStart() {
    var gen = R.gen, first = R.page === 0;
    buddyActions();
    setStatus('👆 Put your finger under the first word.');
    cls(0, 'start');
    Voice.stop();
    var p = Promise.resolve();
    if (first) p = p.then(function () { return kidSay(KID.hello); });
    p.then(function () { if (alive(gen)) return kidSay(KID.finger); })
      .then(function () { return waitForFinger(gen, 7000); })
      .then(function () { if (alive(gen)) { cls(0, 'start', false); return kidSay(KID.ready); } })
      .then(function () { return readPage(gen); })
      .then(function () { if (alive(gen)) return afterReading(gen); });
  }
  function alive(gen) { return R && R.gen === gen; }
  /* wait (up to ms) for his finger to be on one of the first two words */
  function waitForFinger(gen, ms) {
    return new Promise(function (done) {
      var t0 = Date.now();
      (function check() {
        if (!alive(gen)) return done();
        if (R.finger === 0 || R.finger === 1 || Date.now() - t0 > ms) return done();
        setTimeout(check, 120);
      })();
    });
  }
  function readPage(gen) {
    var p = Promise.resolve(), oneWord = state.speed === 'word';
    R.built.sentences.forEach(function (snt, n) {
      p = p.then(function () {
        if (!alive(gen)) return;
        if (oneWord) return readWords(snt, gen);
        // before each new sentence, give his finger a moment to catch up
        return (n ? waitNear(gen, snt.a, 3000) : Promise.resolve()).then(function () { if (alive(gen)) return readSentence(snt, gen); });
      });
    });
    return p.then(function () { if (alive(gen)) setReading(-1); });
  }
  /* Wait for his finger to reach word i (on the word before it or
     further on). A finger that is down but behind gets the full wait;
     no finger on the page at all gets half, so the story never stalls. */
  function waitNear(gen, i, ms) {
    return new Promise(function (done) {
      var t0 = Date.now(), told = false;
      (function check() {
        if (!alive(gen)) return done();
        if (R.finger >= i - 1) return done();
        var waited = Date.now() - t0;
        if (waited > (R.finger < 0 ? ms / 2 : ms)) return done();
        if (!told && waited > 700) { told = true; setStatus('👆 Slide your finger to the <b>yellow</b> word.'); }
        setTimeout(check, 100);
      })();
    });
  }
  /* 🐢 One word at a time: each word said by itself, lit up, and the
     next one waits for his finger. */
  function readWords(snt, gen) {
    var p = Promise.resolve(), toks = R.built.tokens;
    for (var i = snt.a; i <= snt.b; i++) {
      (function (k) {
        p = p.then(function () {
          if (!alive(gen)) return;
          return waitNear(gen, k, 2600).then(function () {
            if (!alive(gen)) return;
            setReading(k);
            var w = toks[k].disp.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '');
            return kidSay(w || toks[k].disp, { rate: speed().rate })
              .then(function () { return Voice.pause(k === snt.b ? 450 : 120); });
          });
        });
      })(i);
    }
    return p;
  }
  function setReading(i) {
    if (R.cur >= 0) { cls(R.cur, 'reading', false); cls(R.cur, 'read'); }
    R.cur = i;
    if (i < 0) return;
    cls(i, 'reading');
    // is his finger keeping up? (on the word, or one either side)
    R.pageFollow.all++; R.follow.all++;
    if (R.finger >= 0 && Math.abs(R.finger - i) <= 1) { R.pageFollow.on++; R.follow.on++; cls(i, 'followed'); }
    var pct = R.pageFollow.all ? R.pageFollow.on / R.pageFollow.all : 0;
    setStatus('👆 Follow along with your finger · ' + meter(pct));
  }
  function meter(p) { return '<span class="st-meter">' + ['☆☆☆', '⭐☆☆', '⭐⭐☆', '⭐⭐⭐'][p >= .8 ? 3 : p >= .55 ? 2 : p >= .3 ? 1 : 0] + '</span>'; }
  /* Read one sentence in the buddy's voice, lighting each word as it
     is said: from the speech engine's word timing when it gives it,
     otherwise from the clip length (a recording) or an estimate. */
  function readSentence(snt, gen) {
    var toks = R.built.tokens, base = toks[snt.a].start, timers = [], gotBoundary = false;
    function idxAtChar(ci) { var abs = base + ci, best = snt.a; for (var i = snt.a; i <= snt.b; i++) if (toks[i].start <= abs + 1) best = i; return best; }
    function schedule(totalMs) {
      var chars = 0, i; for (i = snt.a; i <= snt.b; i++) chars += toks[i].disp.length + 1;
      var t = 0;
      for (i = snt.a; i <= snt.b; i++) {
        (function (k, at) { timers.push(setTimeout(function () { if (alive(gen)) setReading(k); }, at)); })(i, t);
        t += totalMs * (toks[i].disp.length + 1) / chars;
      }
    }
    return kidSay(snt.text, {
      rate: speed().rate,
      onBoundary: function (ci) {
        if (!alive(gen)) return;
        if (!gotBoundary) { gotBoundary = true; timers.forEach(clearTimeout); timers = []; }
        var i = idxAtChar(ci); if (i !== R.cur) setReading(i);
      },
      onStart: function (dur) {
        if (!alive(gen)) return;
        if (dur) return schedule(dur * 1000 * .94);                       // a recorded clip
        setReading(snt.a);
        timers.push(setTimeout(function () {                                // no word timing from this engine
          if (!gotBoundary && alive(gen)) schedule(snt.text.length * 72 / speed().rate);
        }, 380));
      }
    }).then(function () { timers.forEach(clearTimeout); if (alive(gen)) { for (var i = snt.a; i <= snt.b; i++) { if (i !== R.cur) cls(i, 'read'); } } });
  }
  function afterReading(gen) {
    var f = R.pageFollow, pct = f.all ? f.on / f.all : 0;
    Progress.logEvent({ t: Date.now(), dayId: 'stories', itemId: 'story-follow-' + R.story.id + '-' + R.page, station: 'stories', domain: 'story-follow',
      correct: pct >= .55, attempt: 1, ms: 0, flags: [], pct: Math.round(pct * 100) });
    return kidSay(pct >= .55 ? KID.great : KID.keepUp).then(function () { if (alive(gen)) startQuiz(gen); });
  }

  /* "Can you show me the word ___?" Two words a page. */
  function quizWords() {
    var toks = R.built.tokens, seen = {}, pool = [];
    toks.forEach(function (t) {
      var k = t.key;
      if (k.length < 3 || STOP[k] || seen[k] || k === name().toLowerCase()) return;
      seen[k] = 1; pool.push(k);
    });
    for (var i = pool.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = pool[i]; pool[i] = pool[j]; pool[j] = x; }
    return pool.slice(0, 2);
  }
  function startQuiz(gen) {
    R.quizList = quizWords(); R.quizAt = 0;
    nextQuestion(gen);
  }
  function nextQuestion(gen) {
    if (!alive(gen)) return;
    var w = R.quizList[R.quizAt];
    if (!w) {
      R.quiz = null; R.done = true;
      setStatus('🎉 <b>Great job!</b> ' + meter(R.pageFollow.all ? R.pageFollow.on / R.pageFollow.all : 0));
      if (R.mode === 'self') selfActions(); else buddyActions();
      // the last page: straight on to the story questions
      if (R.page < R.story.pages.length - 1) talk(KID.nextPage);
      else talk(COMP.intro).then(function () { if (alive(gen)) comprehension(); });
      return;
    }
    R.quiz = { word: w, tries: 0, t0: Date.now() };
    R.spans.forEach(function (s) { s.classList.remove('found', 'nope', 'show'); });
    setStatus('🔍 ' + buddy() + ' says: <b>Show me the word “' + w + '”</b>');
    talk(KID.showMe).then(function () { if (alive(gen) && R.quiz && R.quiz.word === w) return talk(w); });
  }
  function answer(i) {
    var q = R.quiz, gen = R.gen, t = R.built.tokens[i];
    if (!q || q.busy) return;
    q.tries++;
    var ok = t.key === q.word;
    Voice.stop();
    if (q.tries === 1 || ok) {
      R.finds.all += q.tries === 1 ? 1 : 0;
      if (ok && q.tries === 1) R.finds.ok++;
      Progress.logEvent({ t: Date.now(), dayId: 'stories', itemId: 'story-find-' + q.word, station: 'stories', domain: 'story-find',
        correct: ok, attempt: q.tries, ms: Date.now() - q.t0, flags: [], word: q.word, tapped: t.key });
    }
    if (ok) {
      q.busy = true;
      cls(i, 'found');
      App.burst(6);
      setStatus('✅ <b>Yes! That says “' + q.word + '”.</b>');
      talk(KID.yes).then(function () { if (!alive(gen)) return; R.quizAt++; nextQuestion(gen); });
      return;
    }
    cls(i, 'nope');
    setTimeout(function () { if (R && R.spans[i]) R.spans[i].classList.remove('nope'); }, 600);
    if (q.tries >= 3) {
      // show him, then move on
      q.busy = true;
      R.spans.forEach(function (s, k) { if (R.built.tokens[k].key === q.word) s.classList.add('show'); });
      setStatus('👀 Here it is: <b>“' + q.word + '”</b>');
      talk(KID.hereItIs).then(function () { return talk(q.word); })
        .then(function () { if (!alive(gen)) return; setTimeout(function () { if (!alive(gen)) return; R.quizAt++; nextQuestion(gen); }, 900); });
      return;
    }
    setStatus('That word says <b>“' + t.key + '”</b>. Try again: find <b>“' + q.word + '”</b>.');
    talk(KID.saysWord).then(function () { return talk(t.key); })
      .then(function () { return talk(KID.tryAgain); }).then(function () { return talk(q.word); });
  }

  /* =================== 🧠 WHAT HAPPENED? =================== */
  /* Three questions about the story once the last page is read: who,
     what happened, and why. They run through the course's own
     question card (Stations.ask), so a wrong answer gets the owl's
     coaching for that thinking error and lands in the report. */
  function fill(t) { return String(t || '').replace(/\{name\}/g, name()); }
  function comprehension() {
    stopAll();
    var s = R.story, qs = s.quiz || [], gen = R.gen, body = bodyEl;
    if (!qs.length) return finishStory();
    R.comp = { at: 0, all: qs.length };
    Evaluate.startSession('story-' + s.id);
    body.innerHTML = '';
    window.scrollTo(0, 0);
    var head = el('div', 'bd-head');
    var back = el('button', 'icon-btn', '📚'); back.setAttribute('aria-label', 'All the stories');
    back.addEventListener('click', function () { stopAll(); App.hideCoach(); render(body); });
    head.appendChild(back);
    head.appendChild(el('span', 'bd-head-title', s.em + ' ' + s.title + ' · 🧠 What happened?'));
    var dots = el('span', 'bd-dots');
    head.appendChild(dots);
    body.appendChild(head);
    var host = el('div', 'st-comp');
    body.appendChild(host);
    App.setActions([]);
    (function next() {
      if (!alive(gen)) return;
      var n = R.comp.at;
      if (n >= qs.length) { App.hideCoach(); return finishStory(); }
      dots.innerHTML = '';
      qs.forEach(function (_, i) { dots.appendChild(el('i', i === n ? 'on' : (i < n ? 'past' : ''))); });
      host.innerHTML = '';
      host.appendChild(el('div', 'st-comp-count', '🧠 Question ' + (n + 1) + ' of ' + qs.length));
      var q = qs[n], item = {
        q: fill(q.q), hint: fill(q.hint),
        choices: q.choices.map(function (c) { return Object.assign({}, c, { t: fill(c.t) }); })
      };
      Stations.ask(item, { host: host, itemId: 'story-comp-' + s.id + '-' + (n + 1), station: 'stories', domain: 'story-comp', dayId: 'stories' })
        .then(function () { if (!alive(gen)) return; R.comp.at++; next(); });
    })();
  }

  /* ========================= MOVING ON ========================= */
  function nextPage() { stopAll(); R.page++; showPage(); }
  function goBack() { stopAll(); if (R.page > 0) { R.page--; showPage(); } else render(bodyEl); }
  function finishStory() {
    stopAll();
    var st = R.mode === 'self' ? 'read' : 'buddy', res = Progress.completeStation('story-' + R.story.id, st);
    if (res.star && Progress.checkBadges) Progress.checkBadges();
    App.burst(24);
    var said = R.mode === 'self' ? SELF.done : KID.theEnd;
    if (R.mode === 'self') Voice.say(said); else kidSay(said);
    var u = App.ui, f = R.follow, d = R.finds, sum = R.comp ? Evaluate.sessionSummary() : null;
    var note = (R.mode === 'self' ? (R.helped.length ? 'Words you asked for: ' + R.helped.join(', ') + '. ' : 'You read it all by yourself! ') : '') +
      'Finger following: ' + (f.all ? Math.round(100 * f.on / f.all) : 0) + '%. Words found first try: ' + d.ok + ' of ' + d.all + '.' +
      (sum && sum.items ? ' Story questions right first try: ' + sum.firstTry + ' of ' + sum.items + '.' : '');
    var story = R.story, other = R.mode === 'self' ? 'buddy' : 'self';
    App.sheet([u.big(res.star ? '⭐' : '📚'), u.h3((res.star ? 'You earned a star! ' : '') + 'The end of “' + story.title + '”.'), u.p(note), u.row([
      u.btn(other === 'self' ? '📖' : '👂', other === 'self' ? 'Now I read it' : 'Read it to me', function () { App.closeSheet(); open(story.id, other); }),
      u.btn('📚', 'More stories', function () { App.closeSheet(); render(bodyEl); })
    ])]);
  }
  function stopAll() {
    stopListening();
    if (R) R.gen++;
    try { Voice.stop(); } catch (e) {}
  }

  /* ===================== THE RECORDING BOOTH ===================== */
  function voiceLines() {
    var out = [];
    function add(t, note) { if (t && !out.some(function (x) { return x.text === t; })) out.push({ text: t, kind: 'kid', note: note }); }
    Object.keys(KID).forEach(function (k) { add(KID[k].replace(/\{buddy\}/g, buddy()), 'Reading buddy'); });
    stories().forEach(function (s) {
      s.pages.forEach(function (pg, i) { build(pg).sentences.forEach(function (snt) { add(snt.text, s.title + ', page ' + (i + 1)); }); });
    });
    return out;
  }

  return {
    render: render, open: open, voiceLines: voiceLines, stop: stopAll, KID: KID,
    // for the tests
    _R: function () { return R; }, _build: build, _align: function (t) { align(t); }, _state: state, _buddy: buddy
  };
})();
