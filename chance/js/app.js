/* ============================================================
   app.js — the shell: icons, routing, rewards, sharing

   The home screen is icon-first on purpose. A 7-year-old should
   never have to read a menu to get started: one big picture for
   today's mission, six picture tiles for everything else, and a
   small grown-up door in the corner.
   ============================================================ */

window.App = (function () {

  var screens = {}, replayFn = null, actionsBar = null;

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }

  /* ---------------------------- routing --------------------------- */
  var currentScreen = null;

  /* A new version is ready. Reload into it now if he is on the home
     screen; otherwise wait until he next gets there, so a lesson is
     never cut off halfway. */
  var reloadPending = false;
  function reloadWhenHome() {
    if (currentScreen === 'home' || !currentScreen) { location.reload(); return; }
    reloadPending = true;
  }

  function go(name, arg) {
    if (name === 'home' && reloadPending) { location.reload(); return; }
    if (name !== 'rocket' && window.Rocket && Rocket.inGame()) Rocket.stopGame();
    if (name !== 'stories' && window.Stories) Stories.stop();     // the microphone and the reading buddy
    if (name !== 'starshow' && window.StarShow) StarShow.stop();  // stop drawing space when he leaves it
    currentScreen = name;
    Voice.stop();
    hideCoach();
    setActions([]);
    Object.keys(screens).forEach(function (k) { screens[k].hidden = k !== name; });
    window.scrollTo(0, 0);
    if (name === 'home') renderHome();
    if (name === 'map') renderMap();
    if (name === 'rewards') renderRewards();
    if (name === 'wordwall') renderWordWall();
    if (name === 'grownup') Grownup.render($('grownupBody'));
    if (name === 'studio') { Studio.render($('studioBody')); if (arg && arg.group) Studio.open($('studioBody'), arg.group); }
    if (name === 'homework') HWUI.renderPicker($('homeworkBody'));
    if (name === 'hwedit') HWUI.renderEditor($('hwEditBody'));
    if (name === 'rocket') Rocket.render($('rocketBody'));
    if (name === 'body') BodyLab.render($('bodyBody'));
    if (name === 'stories') Stories.render($('storiesBody'));
    if (name === 'starshow') StarShow.render($('starshowBody'));
    if (name === 'mission' && arg) Stations.run(arg.day, arg.station);
  }

  /* -------------------------- action bar --------------------------

     Inside a mission, Stop and Home ride along on EVERY action bar —
     before a question, while he is answering it, and after. They are
     added here rather than at each call site so a station can never
     forget them and leave him stuck with only "Next".

       ⏹ Stop  hushes the narration instantly and stays put
       🏠 Home  leaves the lesson for the picture menu

     Both are deliberately small next to the wide primary button, so
     the thing to do next is still the obvious one.
     ---------------------------------------------------------------- */
  function setActions(list, opts) {
    if (!actionsBar) {
      actionsBar = el('div', 'actions');
      document.body.appendChild(actionsBar);
    }
    actionsBar.innerHTML = '';

    var items = (list || []).slice();
    if (currentScreen === 'mission' && !(opts && opts.bare)) {
      items = missionExits().concat(items);
    }
    if (!items.length) { actionsBar.style.display = 'none'; return; }

    actionsBar.style.display = 'flex';
    items.forEach(function (a) {
      var b = el('button', 'btn-big ' + (a.cls || ''));
      if (a.em) b.appendChild(el('span', null, a.em));
      b.appendChild(el('span', null, a.label));
      b.addEventListener('click', function () { a.fn(b); });
      actionsBar.appendChild(b);
    });
  }

  function missionExits() {
    return [
      {
        /* 🛑, not ⏹ or 🔇. ⏹ renders as a tiny grey square on some
           devices and 🔇 reads as a volume setting; a stop sign means
           stop to every seven-year-old there is. */
        label: 'Stop', em: '🛑', cls: 'ghost compact stop', fn: function (btn) {
          Voice.stop();
          hideCoach();
          // silent by itself, so show that the tap landed
          btn.classList.add('hushed');
          setTimeout(function () { btn.classList.remove('hushed'); }, 900);
        }
      },
      {
        label: 'Home', em: '🏠', cls: 'ghost compact', fn: function () { confirmHome(); }
      }
    ];
  }

  /* Leaving mid-station means that station's star is not earned yet,
     and a 7-year-old's thumb finds buttons by accident. One picture-
     clear tap to confirm, no reading required. */
  function confirmHome() {
    Voice.stop();
    var day = Stations.current() && Stations.current().day;
    sheet([
      big('🏠'),
      h3('Stop for now?'),
      p(day && day.n ? 'Your stars are saved. You can pick up Day ' + day.n + ' again any time.'
            : 'Your stars are saved. You can come back to this any time.'),
      row([
        btn('▶️', 'Keep going', function () { closeSheet(); }),
        btn('🏠', 'Yes, go home', function () { closeSheet(); go('home'); })
      ])
    ]);
  }

  /* ---------------------------- the owl --------------------------- */
  var coachTimer = null;
  function showCoach(text, tone) {
    var c = $('coach');
    $('coachText').textContent = text;
    $('coachFace').textContent = tone === 'good' ? '🦉' : (tone === 'slow-down' ? '🐢' : (tone === 'pattern' ? '🔁' : '🦉'));
    c.hidden = false;
    clearTimeout(coachTimer);
    if (tone === 'good') coachTimer = setTimeout(hideCoach, 6000);
    $('coachSpeak').onclick = function () { Voice.stop(); Voice.say(text); };
  }
  function hideCoach() { $('coach').hidden = true; }

  /* ------------------------ progress feedback --------------------- */
  function setThinkMeter(focus) {
    var f = $('thinkFill');
    f.style.width = Math.max(8, focus) + '%';
    f.className = focus >= 70 ? '' : (focus >= 45 ? 'warn' : 'slow');
  }
  function setPips(done, total) {
    var box = $('missionPips');
    box.innerHTML = '';
    for (var i = 0; i < total; i++) {
      var p = el('i');
      if (i < done) p.className = 'on';
      else if (i === done) p.className = 'now';
      box.appendChild(p);
    }
  }
  function setReplay(fn) { replayFn = fn; }

  function burst(n) {
    var box = $('confetti');
    var ems = ['⭐', '✨', '🌟', '💫', '🎉'];
    for (var i = 0; i < (n || 8); i++) {
      var s = el('i', null, ems[Math.floor(Math.random() * ems.length)]);
      s.style.left = Math.random() * 96 + 'vw';
      s.style.top = '-40px';
      s.style.animationDuration = (1.6 + Math.random() * 1.4) + 's';
      box.appendChild(s);
      setTimeout(function (node) { return function () { node.remove(); }; }(s), 3200);
    }
  }

  /* ------------------------ PHOTO VIEWER ------------------------- */
  /* Page pinch-zoom is off app-wide (it fights the lesson UI), so a
     homework photo needs its own way to get bigger — otherwise he
     cannot read the problems off his own worksheet. */
  function showPhoto(url) {
    var zoom = 1;
    var wrap = el('div', 'photo-full');
    var img = document.createElement('img');
    img.src = url;
    img.alt = 'Homework';
    wrap.appendChild(img);

    var bar = el('div', 'photo-bar');
    var zoomBtn = el('button', 'btn-big ghost compact');
    zoomBtn.appendChild(el('span', null, '🔍'));
    var zoomLabel = el('span', null, 'Bigger');
    zoomBtn.appendChild(zoomLabel);
    zoomBtn.addEventListener('click', function () {
      zoom = zoom >= 3 ? 1 : zoom + 1;
      img.style.width = (zoom * 100) + '%';
      img.style.maxWidth = 'none';
      zoomLabel.textContent = zoom >= 3 ? 'Fit' : 'Bigger';
    });
    var closeBtn = el('button', 'btn-big ghost compact');
    closeBtn.appendChild(el('span', null, '✖️'));
    closeBtn.appendChild(el('span', null, 'Close'));
    closeBtn.addEventListener('click', function () { wrap.remove(); });
    bar.appendChild(zoomBtn);
    bar.appendChild(closeBtn);
    wrap.appendChild(bar);

    document.body.appendChild(wrap);
  }

  /* --------------------- end of a homework pack ------------------ */
  function homeworkFinished(pack, res, summary) {
    setActions([], { bare: true });
    burst(18);
    Voice.say('Homework finished. Nice work.');
    var n = (pack.items || []).length;
    sheet([
      big('📸'),
      h3('Homework done!'),
      p(n
        ? (summary ? summary.firstTryPct + '% right on the first try.' : 'Nice work.')
        : 'Nice work finishing it.'),
      p('This earns stars and shows up in the grown-up report, but it does not use up a day of the course.'),
      row([
        btn('📸', 'More homework', function () { closeSheet(); go('homework'); }),
        btn('🏠', 'Home', function () { closeSheet(); go('home'); })
      ])
    ]);
  }

  /* ------------------------------ HOME --------------------------- */
  function renderHome() {
    var day = Progress.nextDay();
    if (!day) return;
    var done = Progress.dayStationsDone(day.id);
    $('todayIcon').textContent = day.icon;
    $('todayNumber').textContent = 'Day ' + day.n;
    $('todayTitle').textContent = day.title;
    $('todaySub').textContent = day.unitName + ' · ' + day.weekTitle;
    var dots = $('todayDots');
    dots.innerHTML = '';
    ['discover', 'numbers', 'reading'].forEach(function (s) {
      var i = el('i');
      if (done.indexOf(s) !== -1) i.className = 'on';
      dots.appendChild(i);
    });
    $('homeAvatar').textContent = day.unit === 1 ? '🚀' : (day.unit === 2 ? '🦎' : '⚙️');
    $('tileStarCount').textContent = Progress.data.totals.stars;

    var hw = window.Homework ? Homework.packs().filter(function (p) {
      return !Progress.stationDone(p.id, 'homework');
    }).length : 0;
    var hwBadge = $('tileHwCount');
    hwBadge.textContent = hw;
    hwBadge.hidden = !hw;

    // words still to fly this week
    var rk = window.Rocket ? Rocket.tileCount() : 0, rkBadge = $('tileRocketCount');
    if (rkBadge) { rkBadge.textContent = rk; rkBadge.hidden = !rk; }

    var streak = Progress.data.streak.count;
    $('homeGreeting').textContent = streak > 1
      ? 'Hi ' + Progress.data.name + '! ' + streak + ' days in a row. 🔥'
      : 'Hi ' + Progress.data.name + '! Tap a picture to start.';

    var wp = Progress.weekProgress(), mp = Progress.monthProgress();
    $('goalWeekText').textContent = wp.done + ' of ' + wp.goal + ' days' + (wp.met ? ' ✅' : '');
    $('goalWeekBar').style.width = wp.pct + '%';
    $('goalMonthText').textContent = mp.done + ' of ' + mp.goal + ' days' + (mp.met ? ' ✅' : '');
    $('goalMonthBar').style.width = mp.pct + '%';
  }

  function startMission(day) {
    var done = Progress.dayStationsDone(day.id);
    var next = ['discover', 'numbers', 'reading'].filter(function (s) { return done.indexOf(s) === -1; })[0];
    if (!next) next = 'discover';   // replaying a finished day is allowed
    go('mission', { day: day, station: next });
  }

  /* --------------------- end of a station / day ------------------- */
  function stationFinished(day, station, res, done, summary) {
    setActions([], { bare: true });   // the reward sheet carries its own buttons
    var all = done.length >= 3;
    var names = { discover: 'Science', numbers: 'Numbers', reading: 'Read & Say' };

    if (!all) {
      burst(10);
      Voice.say(Phrases.stationDone);
      var remaining = ['discover', 'numbers', 'reading'].filter(function (s) { return done.indexOf(s) === -1; });
      sheet([
        big('⭐'),
        h3(names[station] + ' done!'),
        p('That is ' + Progress.data.totals.stars + (Progress.data.totals.stars === 1 ? ' star' : ' stars') +
          '. ' + remaining.length + ' stop' + (remaining.length > 1 ? 's' : '') + ' left in today\'s mission.'),
        row([
          btn('➡️', 'Keep going', function () {
            closeSheet();
            go('mission', { day: day, station: remaining[0] });
          }),
          btn('🏠', 'Home', function () { closeSheet(); go('home'); })
        ])
      ]);
      return;
    }

    // whole day finished
    var out = Progress.completeDay(day.id, summary);
    burst(26);
    Voice.say(Phrases.missionDone);
    var stats = [
      { label: 'stars', value: Progress.data.totals.stars },
      { label: 'first try', value: (summary ? summary.firstTryPct : 0) + '%' },
      { label: 'streak', value: Progress.data.streak.count }
    ];
    var badge = {
      id: 'day-' + day.id, em: day.icon,
      name: 'Day ' + day.n + ': ' + day.title,
      blurb: day.unitName + ' · ' + day.weekTitle,
      date: Progress.today(), who: Progress.data.name
    };
    var nodes = [
      big(out.gem ? '💎' : '🏆'),
      h3('Mission Complete!'),
      p(out.gem
        ? 'Every answer right on the first try. That is a Clear Thinker gem.'
        : (summary ? summary.firstTryPct + '% right on the first try.' : 'Great work today.'))
    ];
    if (out.badges && out.badges.length) {
      var bl = el('div', 'badge-grid');
      out.badges.forEach(function (b) {
        var n = el('div', 'badge');
        n.appendChild(el('span', 'em', b.em));
        n.appendChild(el('div', 'nm', b.name));
        n.appendChild(el('div', 'dt', 'NEW!'));
        bl.appendChild(n);
      });
      nodes.push(el('p', null, out.badges.length > 1 ? 'New badges earned!' : 'New badge earned!'));
      nodes.push(bl);
      Voice.say('You earned a new badge: ' + out.badges[0].name + '!');
    }
    nodes.push(row([
      btn('📤', 'Share it', function () { closeSheet(); shareSheet(out.badges && out.badges[0] ? Object.assign({ who: Progress.data.name }, out.badges[0]) : badge, stats); }),
      btn('🏆', 'My rewards', function () { closeSheet(); go('rewards'); }),
      btn('🏠', 'Home', function () { closeSheet(); go('home'); })
    ]));
    sheet(nodes);
  }

  /* ------------------------------ MAP ---------------------------- */
  function renderMap() {
    var body = $('mapBody');
    body.innerHTML = '';
    var next = Progress.nextDay();
    Curriculum.units().forEach(function (u) {
      var uh = el('div', 'week-title');
      uh.appendChild(el('span', 'em', u.em));
      uh.appendChild(el('span', null, 'UNIT ' + u.n + ' · ' + u.name.toUpperCase() + ' — ' + u.blurb));
      body.appendChild(uh);
      u.weeks.forEach(function (w) {
        var block = el('div', 'week-block');
        var wt = el('div', 'week-title');
        wt.appendChild(el('span', 'em', w.em));
        wt.appendChild(el('span', null, 'Week ' + w.n + ' · ' + w.title + ' · badge: ' + w.badge));
        block.appendChild(wt);
        var row2 = el('div', 'day-row');
        Curriculum.daysInWeek(w.n).forEach(function (d) {
          var chip = el('button', 'day-chip');
          if (Progress.isDayDone(d.id)) chip.classList.add('done');
          if (next && next.id === d.id) chip.classList.add('today');
          chip.appendChild(el('span', 'em', Progress.isDayDone(d.id) ? '⭐' : d.icon));
          chip.appendChild(el('span', 'n', 'Day ' + d.n));
          chip.appendChild(el('span', 't', d.title));
          chip.addEventListener('click', function () { startMission(d); });
          row2.appendChild(chip);
        });
        block.appendChild(row2);
        body.appendChild(block);
      });
    });
  }

  /* ---------------------------- REWARDS -------------------------- */
  function renderRewards() {
    var body = $('rewardsBody');
    body.innerHTML = '';
    var t = Progress.data.totals, wp = Progress.weekProgress(), mp = Progress.monthProgress();

    var stats = el('div', 'stat-row');
    [[t.stars, 'stars'], [t.gems, 'gems 💎'], [Progress.data.streak.count, 'day streak'],
     [Progress.countDone(), 'missions done'], [t.wordsSpoken, 'words said']].forEach(function (s) {
      var n = el('div', 'stat');
      n.appendChild(el('b', null, String(s[0])));
      n.appendChild(el('i', null, s[1]));
      stats.appendChild(n);
    });
    body.appendChild(stats);

    var goals = el('div', 'goal-strip');
    [['📅', 'Weekly goal', wp, '5 mission days in one week'],
     ['🎖️', 'Monthly goal', mp, '20 mission days in one month']].forEach(function (g) {
      var n = el('div', 'goal');
      n.appendChild(el('span', 'goal-icon', g[0]));
      var d = el('div');
      d.appendChild(el('b', null, g[1] + (g[2].met ? ' ✅' : '')));
      d.appendChild(el('i', null, g[2].done + ' of ' + g[2].goal + ' — ' + g[3]));
      n.appendChild(d);
      var bar = el('div', 'bar');
      var sp = el('span');
      sp.style.width = g[2].pct + '%';
      bar.appendChild(sp);
      n.appendChild(bar);
      goals.appendChild(n);
    });
    body.appendChild(goals);

    body.appendChild(el('div', 'week-title', 'BADGES EARNED — tap one to send it to family'));
    var earned = Progress.badgeList();
    var grid = el('div', 'badge-grid');
    if (!earned.length) {
      grid.appendChild(el('p', null, 'No badges yet. Finish today\'s mission to earn your first one!'));
    }
    earned.forEach(function (b) {
      var n = el('div', 'badge');
      n.appendChild(el('span', 'em', b.em));
      n.appendChild(el('div', 'nm', b.name));
      n.appendChild(el('div', 'dt', b.date));
      n.addEventListener('click', function () {
        shareSheet(Object.assign({ who: Progress.data.name }, b), [
          { label: 'stars', value: t.stars },
          { label: 'missions', value: Progress.countDone() },
          { label: 'streak', value: Progress.data.streak.count }
        ]);
      });
      grid.appendChild(n);
    });
    body.appendChild(grid);

    var locked = Progress.lockedMilestones();
    if (locked.length) {
      body.appendChild(el('div', 'week-title', 'STILL TO EARN'));
      var lg = el('div', 'badge-grid');
      locked.forEach(function (m) {
        var n = el('div', 'badge locked');
        n.appendChild(el('span', 'em', m.em));
        n.appendChild(el('div', 'nm', m.name));
        n.appendChild(el('div', 'dt', m.blurb));
        lg.appendChild(n);
      });
      body.appendChild(lg);
    }
  }

  /* --------------------------- WORD WALL ------------------------- */
  function renderWordWall() {
    var body = $('wordwallBody');
    body.innerHTML = '';
    body.appendChild(el('p', null, 'Every word from every mission. Tap a word to hear it sounded out.'));
    var byWeek = {};
    Curriculum.wordWall().forEach(function (w) {
      (byWeek[w.week] = byWeek[w.week] || []).push(w);
    });
    Object.keys(byWeek).sort(function (a, b) { return a - b; }).forEach(function (wk) {
      var meta = Curriculum.weekMeta(+wk);
      var t = el('div', 'week-title');
      t.appendChild(el('span', 'em', meta ? meta.em : '📖'));
      t.appendChild(el('span', null, 'Week ' + wk + ' · ' + (meta ? meta.phonics : '')));
      body.appendChild(t);
      var grid = el('div', 'badge-grid');
      byWeek[wk].forEach(function (w) {
        var n = el('div', 'badge');
        // block-level, so the word sits above its split instead of
        // running into it ("sunsetsun · set")
        n.appendChild(el('div', 'nm', w.w));
        n.appendChild(el('div', 'dt', w.parts.join(' · ')));
        n.addEventListener('click', function () {
          Voice.stop();
          Voice.soundOut(w.w, w.parts);
        });
        grid.appendChild(n);
      });
      body.appendChild(grid);
    });
  }

  /* ---------------------------- SHEETS --------------------------- */
  function sheet(nodes) {
    var s = $('sheet');
    s.innerHTML = '';
    nodes.forEach(function (n) { s.appendChild(n); });
    $('overlay').hidden = false;
  }
  function closeSheet() { $('overlay').hidden = true; }
  function big(em) { return el('div', 'big-em', em); }
  function h3(t) { return el('h3', null, t); }
  function p(t) { return el('p', null, t); }
  function row(btns) {
    var r = el('div', 'row');
    btns.forEach(function (b) { r.appendChild(b); });
    return r;
  }
  function btn(em, label, fn) {
    var b = el('button', 'share-btn');
    b.appendChild(el('span', 'em', em));
    b.appendChild(el('span', null, label));
    b.addEventListener('click', fn);
    return b;
  }

  /* ------------------------- SHARE A REWARD ---------------------- */
  /* Draws the badge as a real PNG, then offers the iOS share sheet
     (Messages / Mail / AirDrop / Photos all attach the picture),
     plus plain text and email fallbacks. */
  function shareSheet(badge, stats) {
    var canvas = Rewards.drawCard(badge, stats);
    var status = el('p', null, 'Send this to Papa, Mom, or anybody you want.');
    var nodes = [
      h3('Share your reward'),
      canvas,
      status,
      row([
        btn('📤', 'Share / AirDrop', function () {
          status.textContent = 'Opening share sheet…';
          Rewards.share(badge, canvas, Progress.data.name).then(function (r) {
            status.textContent = r === 'shared' || r === 'shared-text' ? 'Sent! 🎉'
              : (r === 'cancelled' ? 'No problem — try another way.' : 'Sharing is not available here. Try Save or Text.');
          });
        }),
        btn('💬', 'Text it', function () { Rewards.textIt(badge, Progress.data.name); }),
        btn('✉️', 'Email it', function () { Rewards.emailIt(badge, Progress.data.name); })
      ]),
      row([
        btn('💾', 'Save picture', function () {
          Rewards.download(badge, canvas).then(function () { status.textContent = 'Saved to your device. 📥'; });
        }),
        btn('📋', 'Copy text', function () {
          Rewards.copyIt(badge, Progress.data.name).then(function (ok) {
            status.textContent = ok ? 'Copied — paste it anywhere.' : 'Could not copy here.';
          });
        }),
        btn('✖️', 'Close', function () { closeSheet(); go('home'); })
      ])
    ];
    sheet(nodes);
  }

  /* ------------------------------ BOOT --------------------------- */
  /* ---------------------- STOP, EVERYWHERE ----------------------
     Inside a lesson, Stop lives in the bottom bar. Everywhere else —
     the Word Wall, the picture menu, the grown-up area, the voice
     booth — a stop sign floats up the moment the app starts talking
     and goes away when it is quiet. So whenever there is sound, there
     is a way to make it stop. */
  function setupStopButton() {
    var b = el('button', 'float-stop');
    b.setAttribute('aria-label', 'Stop talking');
    b.appendChild(el('span', null, '🛑'));
    b.appendChild(el('span', null, 'Stop'));
    b.hidden = true;
    b.addEventListener('click', function () {
      Voice.stop();
      hideCoach();
      b.hidden = true;
    });
    document.body.appendChild(b);
    Voice.onTalking(function (talking) {
      // the lesson bar and the rocket game already carry their own Stop
      b.hidden = !talking || currentScreen === 'mission' || !!(window.Rocket && Rocket.inGame());
    });
  }

  function boot() {
    ['home', 'mission', 'map', 'rewards', 'wordwall', 'grownup', 'studio', 'homework', 'hwedit', 'rocket', 'body', 'stories', 'starshow'].forEach(function (k) {
      screens[k] = $('screen-' + k);
    });

    /* Every tap re-confirms that audio is allowed. Unlocking only on
       the first tap was one of the reasons the sound could vanish: a
       home-screen app coming back from the background can need a
       fresh gesture, and there would never be another one. Cheap when
       nothing needs doing — both calls return straight away. */
    var unlock = function () {
      Voice.unlock();
      if (window.Recordings) Recordings.unlock();
    };
    document.addEventListener('touchstart', unlock, { passive: true });
    document.addEventListener('click', unlock);

    setupStopButton();

    document.body.addEventListener('click', function (e) {
      var t = e.target.closest('[data-go]');
      if (!t) return;
      var v = t.getAttribute('data-go');
      if (v.indexOf('station:') === 0) {
        var day = Progress.nextDay();
        go('mission', { day: day, station: v.split(':')[1] });
      } else if (v === 'home' && currentScreen === 'mission') {
        confirmHome();          // same check as the bottom Home button
      } else {
        go(v);
      }
    });

    $('todayCard').addEventListener('click', function () { startMission(Progress.nextDay()); });
    $('todayCard').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') startMission(Progress.nextDay());
    });
    $('btnGrownups').addEventListener('click', function () { go('grownup'); });
    $('btnReplay').addEventListener('click', function () {
      Voice.repair();            // inside a tap, so iOS accepts the re-unlock
      if (replayFn) replayFn();
    });
    $('overlay').addEventListener('click', function (e) { if (e.target === $('overlay')) closeSheet(); });

    go('home');
  }

  // If the scripts are inlined at the end of the document (single-file
  // builds), DOMContentLoaded may already have fired by now.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  return {
    go: go, setActions: setActions, showCoach: showCoach, hideCoach: hideCoach,
    setThinkMeter: setThinkMeter, setPips: setPips, setReplay: setReplay, burst: burst,
    stationFinished: stationFinished, startMission: startMission,
    homeworkFinished: homeworkFinished, showPhoto: showPhoto, reloadWhenHome: reloadWhenHome,
    sheet: sheet, closeSheet: closeSheet, shareSheet: shareSheet,
    ui: { el: el, big: big, h3: h3, p: p, row: row, btn: btn }
  };
})();
