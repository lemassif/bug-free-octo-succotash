/* ============================================================
   ideas.js: 💡 "My idea for Claude"

   Chance can change his own app. He taps 💡, says or types what he
   wants ("make the black hole purple", "add a story about my dog"),
   and it is saved on the iPad. Then "Send to Papa" opens the iPad's
   share sheet (Messages, Mail, AirDrop) with every new idea written
   as a command:

       Chance says: make the black hole purple

   Papa pastes that into Claude. Claude reads CLAUDE.md in this repo
   ("Chance's commands"), makes the change, publishes a new version,
   and the iPad picks it up through the updater like any other fix.

   The ideas live in localStorage under chance.ideas. Nothing is
   uploaded by the app itself; sending always goes through a grown-up.
   ============================================================ */

window.Ideas = (function () {

  var KEY = 'chance.ideas';

  function load() {
    try { var a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; }
    catch (e) { return []; }
  }
  function save(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {} }
  function unsent() { return load().filter(function (i) { return !i.sent; }); }

  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function add(text, where) {
    text = String(text || '').trim();
    if (!text) return null;
    var list = load();
    var idea = { text: text, where: where || 'Home', day: today() };
    list.push(idea);
    save(list);
    refreshTile();
    return idea;
  }

  /* The text Papa pastes into Claude. One command per line. */
  function message(list) {
    var name = (window.Progress && Progress.data && Progress.data.name) || 'Chance';
    return list.map(function (i) {
      return name + ' says: ' + i.text + (i.where && i.where !== 'Home' ? ' (in ' + i.where + ')' : '');
    }).join('\n') + '\n\n(Ideas from Chance Academy. Paste this into Claude to make the changes.)';
  }

  function markSent() {
    var list = load();
    list.forEach(function (i) { i.sent = true; });
    save(list);
    refreshTile();
  }

  /* iPad share sheet first, then the clipboard, then the text on screen
     to copy by hand. Returns what happened. */
  function send(status, box) {
    var list = unsent();
    if (!list.length) { status.textContent = 'No new ideas to send yet.'; return; }
    var text = message(list);
    if (navigator.share) {
      navigator.share({ title: 'Chance has an idea for Claude', text: text }).then(function () {
        markSent(); status.textContent = 'Sent! 🎉'; draw(box);
      }).catch(function (e) {
        if (e && e.name === 'AbortError') status.textContent = 'No problem. Send it any time.';
        else copy(text, status, box);
      });
      return;
    }
    copy(text, status, box);
  }
  function copy(text, status, box) {
    var done = function () { markSent(); status.textContent = 'Copied. Paste it into Claude.'; draw(box); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { showText(text, status); });
    } else showText(text, status);
  }
  function showText(text, status) {
    status.textContent = 'Copy this and paste it into Claude:';
    var ta = document.createElement('textarea');
    ta.className = 'idea-box'; ta.readOnly = true; ta.value = text;
    status.after(ta); ta.select();
  }

  var currentBox = null;
  function draw(box) {
    if (!box) return;
    box.innerHTML = '';
    var list = load().slice(-6).reverse();
    if (!list.length) return;
    var u = App.ui;
    box.appendChild(u.el('p', 'idea-list-title', 'Your ideas'));
    list.forEach(function (i) {
      var li = u.el('div', 'idea-item' + (i.sent ? ' sent' : ''));
      li.appendChild(u.el('span', 'em', i.sent ? '✅' : '💡'));
      li.appendChild(u.el('span', null, i.text));
      box.appendChild(li);
    });
  }

  function open(where) {
    var u = App.ui;
    where = where || 'Home';
    Voice.stop();
    Voice.say('What should Claude change? Tap the microphone and tell me, or type it.');

    var ta = document.createElement('textarea');
    ta.className = 'idea-box';
    ta.rows = 3;
    ta.placeholder = 'Make the black hole purple…';
    ta.setAttribute('aria-label', 'Your idea');
    var status = u.p('Papa sends your idea to Claude, and Claude changes the app.');
    var listBox = u.el('div', 'idea-list');
    currentBox = listBox;

    var buttons = [];
    if (Voice.canListen && Voice.canListen()) {
      buttons.push(u.btn('🎤', 'Say it', function (e) {
        var b = e.currentTarget;
        Voice.stop();
        b.disabled = true;
        status.textContent = 'Listening…';
        Voice.listen({ ms: 10000, onInterim: function (t) { ta.value = t; } }).then(function (r) {
          b.disabled = false;
          if (r.transcript) { ta.value = r.transcript; status.textContent = 'Is that right? Tap Save my idea.'; }
          else status.textContent = r.reason === 'denied' ? 'The microphone is off. Type it instead.' : 'I didn’t hear it. Try again, or type it.';
        });
      }));
    }
    buttons.push(u.btn('✅', 'Save my idea', function () {
      var idea = add(ta.value, where);
      if (!idea) { status.textContent = 'Say or type your idea first.'; return; }
      ta.value = '';
      status.textContent = 'Saved! Now tap Send to Papa.';
      Voice.stop(); Voice.say('Great idea! Now tap Send to Papa.');
      App.burst(6);
      draw(listBox);
    }));

    App.sheet([
      u.big('💡'),
      u.h3('My idea for Claude'),
      ta,
      u.row(buttons),
      status,
      u.row([
        u.btn('📨', 'Send to Papa', function () { send(status, listBox); }),
        u.btn('✖️', 'Close', function () { Voice.stop(); App.closeSheet(); })
      ]),
      listBox
    ]);
    draw(listBox);
  }

  function refreshTile() {
    var c = document.getElementById('tileIdeaCount');
    if (!c) return;
    var n = unsent().length;
    c.textContent = n; c.hidden = !n;
  }

  document.addEventListener('DOMContentLoaded', function () {
    var t = document.getElementById('tileIdea');
    if (t) t.addEventListener('click', function () { open('Home'); });
    refreshTile();
  });

  return { open: open, add: add, list: load, unsent: unsent, message: message, refreshTile: refreshTile };
})();
