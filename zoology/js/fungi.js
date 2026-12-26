/* ============================================================
   fungi.js — Fungi & Mushrooms: a collector's notebook.

   finds    one record per mushroom, saved as she types, with a slot
            for each photograph an identifier would ask for, and a check
            of her notes against the name she has picked
  touch     what is safe to handle, and how
   parts    tappable anatomy, then a find-the-part test
   prints   how to make a spore print, and what the colour means
   groups   first cut of every key: what is under the cap
   season   what is fruiting near Oswego, live from iNaturalist
   alike    look-alikes, and what to do about a poisoning
   doit     collecting, drying, clubs, video

   Rules for anyone editing this: the section never says or implies
   that something is safe to eat, and never says a name is certain.
   ============================================================ */
(function () {
  var esc = Media.esc, OSWEGO = { lat: 43.4311, lng: -76.5565 };
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function F() { var f = Store.data.fungi = Store.data.fungi || {}; f.finds = f.finds || []; return f; }
  function find(id) { return F().finds.filter(function (x) { return x.id === id; })[0]; }
  function key(f) { return 'fungi/' + f.id; }
  function name(f) { return f.guess ? f.guess.common || f.guess.sci : f.nick || 'Unidentified fungus'; }
  function shots(f) { return FUNGI.slots.filter(function (s) { return Photos.hasSlot(key(f), s.id); }).length; }

  var RULE = '<div class="danger"><p><b>This section is for learning and collecting. It is never a reason to eat anything.</b> No app, photo or web page can tell you a wild mushroom is safe, and that includes this one. <b>Wear gloves</b> and wash your hands after: you will not know what it is until later. <a href="#/fungi/touch">What is safe to touch →</a></p></div>';

  function render(el, args) {
    var tab = args[0] || 'finds';
    var tabs = [['finds', 'My finds'], ['touch', 'Safe to touch?'], ['parts', 'Parts of a mushroom'], ['prints', 'Spore prints'], ['groups', 'Under the cap'], ['season', 'Fruiting now'], ['alike', 'Look-alikes & safety'], ['doit', 'Collect, dry, join']];
    el.innerHTML = '<section class="hero bark"><h1>Fungi &amp; Mushrooms</h1><p class="lede">A mushroom rots in two days; a good record of it lasts. Photograph each find the way an expert would ask you to, note what the camera cannot see, and work out what it is.</p></section>' +
      '<div class="chips" style="margin-bottom:14px">' + tabs.map(function (t) { return '<a class="chip ' + (tab === t[0] || (tab === 'find' && t[0] === 'finds') ? 'on' : '') + '" href="#/fungi/' + t[0] + '" style="text-decoration:none">' + t[1] + '</a>'; }).join('') + '</div><div id="fbody"></div>';
    var b = document.getElementById('fbody');
    if (tab === 'find' && find(args[1])) record(b, find(args[1])); else if (tab === 'touch') touch(b); else if (tab === 'parts') parts(b); else if (tab === 'prints') prints(b); else if (tab === 'groups') groups(b); else if (tab === 'season') season(b); else if (tab === 'alike') alike(b); else if (tab === 'doit') doit(b); else finds(b);
  }

  /* ------------------------------------------------------------ my finds */
  function newFind() {
    var f = F(), n = f.finds.reduce(function (m, x) { return Math.max(m, x.no || 0); }, 0) + 1;
    var r = { id: 'f' + Date.now(), no: n, date: Store.today(), place: '', nick: '' };
    f.finds.push(r); Store.touch(); Store.save(); App.checkBadges(); location.hash = '#/fungi/find/' + r.id;
  }
  function finds(b) {
    var l = F().finds.slice().sort(function (x, y) { return (y.date || '').localeCompare(x.date || '') || (y.no || 0) - (x.no || 0); });
    var named = {}; l.forEach(function (f) { if (f.guess) named[f.guess.sci] = 1; });
    b.innerHTML = RULE + '<div class="row"><button class="btn monarch" id="fNew">＋ Record a mushroom</button>' + (l.length ? '<span class="muted">' + l.length + (l.length === 1 ? ' find, ' : ' finds, ') + Object.keys(named).length + ' species named</span>' : '') + '</div>' +
      (l.length ? '<div class="grid" style="margin-top:14px">' + l.map(function (f) {
        return '<div class="card"><div class="row between"><b>No. ' + f.no + '</b><span class="small muted">' + esc(f.date) + '</span></div><h3 style="margin:6px 0 2px">' + esc(name(f)) + '</h3><p class="small muted" style="margin:0 0 8px">' + (f.guess ? '<span class="sci">' + esc(f.guess.sci) + '</span> · ' + (f.sure === 'expert' ? 'confirmed by ' + esc(f.by || 'an expert') : f.sure === 'matches' && check(f).ok ? 'every check passed, not yet confirmed' : 'a guess so far') : esc(f.place || 'no name yet')) + '</p>' + Photos.box(key(f), { strip: true, slots: FUNGI.slots, pins: FUNGI.pins }) +
          '<div class="row between" style="margin-top:10px"><span class="small muted">' + shots(f) + ' of ' + FUNGI.slots.length + ' key photos</span><a class="btn sm" href="#/fungi/find/' + f.id + '">Open</a></div></div>';
      }).join('') + '</div>' : '<div class="card" style="margin-top:14px"><h3>Start with one mushroom</h3><p>Gloves on. Pick a fresh one, dig up the whole base, and press the button while you are still standing next to it: the tree it grows on is the clue people forget. Already have some at home? Record those too.</p><p class="small muted" style="margin:0">Nothing fresh out there in winter? Shelf fungi such as turkey tail stay on their logs all year.</p></div>');
    document.getElementById('fNew').onclick = newFind;
  }

  /* ------------------------------------------------------------ is it really that? */
  function ticks(f) { return (f.ticks && f.guess && f.ticks[f.guess.sci]) || {}; }
  function touchFor(sci) { return FUNGI.touch.filter(function (t) { return t.re.test(sci || ''); })[0]; }
  function nameOf(list, id) { var x = list.filter(function (y) { return y.id === id; })[0]; return x ? (x.n || x.name).toLowerCase() : id; }
  /* bad: a note contradicts the name. todo: evidence not recorded yet. odd: possible but unusual. ok: nothing left to do here. */
  function check(f) {
    var sci = f.guess ? f.guess.sci : '', c = FUNGI.checks[sci === 'Mycena leaiana' ? 'Mycena leana' : sci], bad = [], todo = [], odd = [], t = ticks(f);
    var or = function (l, list) { return l.map(function (x) { return nameOf(list, x); }).join(' or '); };
    if (!f.under) todo.push('Note what is under the cap.');
    else if (c && c.u.indexOf(f.under) < 0) bad.push('You noted ' + nameOf(FUNGI.groups, f.under) + '. This species has: ' + or(c.u, FUNGI.groups) + '.');
    if (f.under === 'gills' || c && c.p && c.u[0] === 'gills') {
      if (!f.print || f.print === 'none') todo.push('Make a spore print and note its colour.');
      if (!f.volva || f.volva === 'unknown') todo.push('Dig up a whole base and note whether there is a volva.');
      if (!f.ring) todo.push('Note whether there is a ring.');
    }
    if (c && c.p && f.print && f.print !== 'none' && c.p.indexOf(f.print) < 0) bad.push('Your spore print is ' + nameOf(FUNGI.spores, f.print) + '. This species gives ' + or(c.p, FUNGI.spores) + '.');
    if (c && c.v === 'yes' && f.volva === 'no') bad.push('You found no volva. This species always has one.');
    if (c && c.v === 'no' && f.volva === 'yes') bad.push('You found a volva. This species never has one. Think Amanita.');
    if (c && c.r === 'no' && f.ring === 'yes') bad.push('You found a ring. This species has none.');
    if (!f.sub) todo.push('Note what it was growing on.');
    else if (c && c.s && c.s.indexOf(FUNGI.where[f.sub]) < 0) odd.push('You noted “' + f.sub.toLowerCase() + '”, which is not its usual place.');
    var m = +(f.date || '').slice(5, 7); if (c && c.m && m && (m < c.m[0] || m > c.m[1])) odd.push('It is normally seen from ' + MONTHS[c.m[0] - 1] + ' to ' + MONTHS[c.m[1] - 1] + '.');
    var g = f.under || c && c.u[0], need = (FUNGI.need[g] || ['top', 'under', 'side']).filter(function (s) { return !Photos.hasSlot(key(f), s); });
    if (/^Gyromitra/.test(sci)) need = need.filter(function (s) { return s !== 'cut'; });
    if (need.length) todo.push('Photograph: ' + need.map(function (s) { return nameOf(FUNGI.slots, s); }).join(', ') + '.');
    if (c && c.must.some(function (_, i) { return !t[i]; })) todo.push('Tick every feature above.');
    return { c: c, bad: bad, todo: todo, odd: odd, ok: !!f.guess && !bad.length && !todo.length };
  }

  /* ------------------------------------------------------------ one record; every change is saved as it is made */
  var FIELDS = [
    ['On what', 'sub', ['', 'Soil or leaf litter', 'Living tree', 'Dead log, stump or stick', 'Buried wood or roots', 'Lawn or meadow', 'Moss', 'Dung', 'Another fungus', 'An insect']],
    ['Growing', 'habit', ['', 'Alone', 'Scattered', 'In a tight cluster', 'Overlapping shelves', 'In a ring or arc']],
    ['Under the cap', 'under', [''].concat(FUNGI.groups.map(function (g) { return [g.id, g.n]; }))],
    ['Gills meet the stem', 'attach', [''].concat(FUNGI.attach.map(function (a) { return [a.id, a.n + ': ' + a.d.toLowerCase()]; }))],
    ['Ring on the stem', 'ring', ['', ['yes', 'Yes'], ['no', 'No'], ['gone', 'Traces, or not sure']]],
    ['Volva (sac at the base)', 'volva', ['', ['yes', 'Yes'], ['no', 'No, I dug up the whole base'], ['unknown', 'Did not dig it up']]],
    ['Spore print', 'print', ['', ['none', 'Tried, got nothing']].concat(FUNGI.spores.map(function (s) { return [s.id, s.n]; }))]
  ];
  function opts(list, v) { return list.map(function (o) { var id = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o || 'Not noted'; return '<option value="' + esc(id) + '"' + (id === (v || '') ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join(''); }
  function text(f, k, label, ph, cls) { return '<div class="field ' + (cls || '') + '"><label for="f_' + k + '">' + label + '</label><input id="f_' + k + '" data-f="' + k + '" value="' + esc(f[k] || '') + '" placeholder="' + esc(ph || '') + '"></div>'; }
  function record(b, f) {
    b.innerHTML = '<p><a href="#/fungi/finds">← My finds</a></p><div class="row between"><h2 style="margin:0" id="fTitle">No. ' + f.no + ': ' + esc(name(f)) + '</h2><span class="small muted" id="fSaved">Saves as you go</span></div>' +
      '<div style="margin-top:12px">' + Photos.box(key(f), { title: 'The key photographs', where: 'Mushroom no. ' + f.no, link: '#/fungi/find/' + f.id, hint: 'Take the first two before you touch it, then put gloves on. Tap a photo to pin names on the parts.', slots: FUNGI.slots, pins: FUNGI.pins }) + '</div>' +
      '<div class="card" style="margin-top:14px"><h3>Where and when</h3><div class="fz-form"><div class="field"><label for="f_date">Date found</label><input id="f_date" data-f="date" type="date" value="' + esc(f.date) + '"></div>' + text(f, 'place', 'Place', 'Trail, park, whose land') + text(f, 'trees', 'Trees within reach', 'hemlock, sugar maple, oak…') +
      '<div class="field"><button class="btn sm" id="fGeo" type="button">📍 Use my location</button> <span class="small muted" id="fGeoMsg">' + (f.lat ? (+f.lat).toFixed(4) + ', ' + (+f.lng).toFixed(4) : '') + '</span></div></div></div>' +
      '<div class="card" style="margin-top:14px"><h3>What the camera cannot see</h3><div class="fz-form">' +
      FIELDS.map(function (x) { return '<div class="field"><label for="f_' + x[1] + '">' + x[0] + '</label><select id="f_' + x[1] + '" data-f="' + x[1] + '">' + opts(x[2], f[x[1]]) + '</select></div>'; }).join('') +
      text(f, 'size', 'Cap width and height', '6 cm wide, 9 cm tall') + text(f, 'smell', 'Smell', 'flour, anise, radish, nothing') + text(f, 'bruise', 'Cut or bruised, it turns', 'blue in seconds, no change') +
      '<div class="field wide"><label for="f_notes">Notes</label><textarea id="f_notes" data-f="notes" placeholder="Colours when fresh, texture, how many, what the weather had been doing">' + esc(f.notes || '') + '</textarea></div></div><div id="fThink"></div></div>' +
      '<div class="card" style="margin-top:14px"><h3>Working name <span class="tag ok">live</span></h3><p class="small muted">Work it out with a field guide first, then look the name up here and compare photographs. A name stays a guess until every feature fits and a person who knows agrees. Photo-naming apps are a lead, not an answer: when three were tested on 78 mushrooms, the best got about half right.</p><div id="fGuess"></div>' +
      '<div class="row"><input id="fQ" placeholder="turkey tail, Mycena, honey mushroom…" style="flex:1;min-width:180px" aria-label="Look up a fungus name"><button class="btn primary" id="fGo" type="button">Look up</button></div><div id="fRes" class="grid tight" style="margin-top:10px"></div>' + text(f, 'nick', 'Or a nickname until you know', 'little orange one by the stump', 'nick') + '</div>' +
      '<details style="margin-top:14px"><summary>Label for the dried specimen</summary><p class="small muted" style="margin-top:8px">Copy this onto a slip of paper and keep it in the bag with the dried mushroom. A specimen without a label is just an old mushroom.</p><div class="label-paper" id="fLabel" style="font-size:13px;padding:10px 12px"></div></details>' +
      '<p class="row" style="margin-top:16px"><button class="btn sm" id="fDel" type="button" style="color:var(--bad)">Delete this find</button></p>';
    function after() { Store.touch(); Store.save(); document.getElementById('fTitle').textContent = 'No. ' + f.no + ': ' + name(f); document.getElementById('fSaved').textContent = 'Saved'; think(); verdict(); label(); }
    b.querySelectorAll('[data-f]').forEach(function (i) { i.addEventListener(i.tagName === 'SELECT' || i.type === 'date' ? 'change' : 'input', function () { f[i.getAttribute('data-f')] = i.value; after(); }); });
    document.getElementById('fGeo').onclick = function () {
      if (!navigator.geolocation) { App.toast('No location on this device'); return; }
      navigator.geolocation.getCurrentPosition(function (p) { f.lat = p.coords.latitude; f.lng = p.coords.longitude; document.getElementById('fGeoMsg').textContent = f.lat.toFixed(4) + ', ' + f.lng.toFixed(4); after(); }, function () { App.toast('Location not available'); });
    };
    /* reads her notes back as an identifier would: where they point, and what is still missing */
    function think() {
      var box = document.getElementById('fThink'), say = [], g = FUNGI.groups.filter(function (x) { return x.id === f.under; })[0], sp = FUNGI.spores.filter(function (x) { return x.id === f.print; })[0], warn = '';
      if (g) say.push('<b>' + esc(g.n) + '.</b> ' + esc(g.more));
      if (sp) say.push('<b>' + esc(sp.n) + ' spores.</b> ' + esc(sp.g));
      if (f.under === 'gills' && !f.print) say.push('Gills and no print yet: <a href="#/fungi/prints">make a spore print</a> while the cap is fresh. It is the best next step.');
      if (f.volva === 'unknown') say.push('You did not dig up the base, so an Amanita cannot be ruled out. If there is another one, dig it.');
      if (f.under === 'gills' && f.volva === 'yes') warn = 'Gills and a volva: this is the <b>Amanita pattern</b>. The genus includes the deadliest mushrooms known. A beautiful specimen to study.';
      else if (f.under === 'gills' && f.print === 'rusty') warn = 'Gills and rusty-brown spores: this is the pattern of <b>Galerina and Cortinarius</b>, both with deadly species.';
      else if (f.under === 'ball') warn = 'Slice it top to bottom. If you see the outline of a cap and stem, it is an unopened Amanita, not a puffball.';
      box.innerHTML = (warn ? '<div class="danger"><p>' + warn + '</p></div>' : '') + (say.length ? '<div class="callout moss"><b>Where your notes point</b><ul class="small" style="margin:6px 0 0;padding-left:20px"><li>' + say.join('</li><li>') + '</li></ul></div>' : '');
    }
    /* does the evidence she has recorded support the name she picked? */
    function verdict() {
      var box = document.getElementById('fCheck'); if (!box || !f.guess) return;
      var r = check(f), t = touchFor(f.guess.sci), c = r.c;
      if (f.sure === 'matches' && !r.ok) { f.sure = ''; Store.save(); document.getElementById('f_sure').value = ''; label(); }
      box.innerHTML = (t ? '<div class="danger"><p><b>' + esc(t.n) + ': ' + esc(t.do) + '</b> ' + esc(t.d) + '</p></div>' : '') +
        '<div class="callout ' + (r.bad.length ? '' : 'moss') + '"><b>' + (r.bad.length ? 'Something does not fit this name' : r.ok ? 'Everything recorded fits. Now ask a person.' : 'Is it really this one? Not settled yet') + '</b>' +
        (r.bad.length ? '<ul class="small fz-bad">' + r.bad.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul><p class="small">Check the note again. If the note is right, the name is wrong.</p>' : '') +
        (c ? '<p class="small" style="margin:8px 0 4px"><b>Tick only what you can see on yours:</b></p>' + c.must.map(function (m, i) { return '<label class="fz-tick small"><input type="checkbox" data-t="' + i + '"' + (ticks(f)[i] ? ' checked' : '') + '> ' + esc(m) + '</label>'; }).join('') : '<p class="small" style="margin:8px 0 4px">There is no checklist here for this species. Use a field guide, and get it confirmed.</p>') +
        (r.todo.length ? '<p class="small" style="margin:8px 0 4px"><b>Still open:</b></p><ul class="small" style="margin:0;padding-left:20px">' + r.todo.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
        (r.odd.length ? '<p class="small"><b>Unusual, so look twice:</b> ' + r.odd.map(esc).join(' ') + '</p>' : '') +
        (c ? '<p class="small"><b>Mistaken for:</b> ' + esc(c.not) + '</p>' : '') + (c && c.lim ? '<p class="small"><b>What a photo cannot settle:</b> ' + esc(c.lim) + '</p>' : '') +
        '<p class="small" style="margin-bottom:0"><a href="https://www.inaturalist.org/observations/upload" target="_blank" rel="noopener">Post the photographs on iNaturalist ↗</a> or take it to a club table for a second opinion.</p></div>';
      box.querySelectorAll('[data-t]').forEach(function (i) { i.onchange = function () { f.ticks = f.ticks || {}; var k = f.guess.sci, a = f.ticks[k] = f.ticks[k] || {}; a[i.getAttribute('data-t')] = i.checked; after(); }; });
    }
    function label() {
      var sub = f.sub ? f.sub.toLowerCase() : '', L = [f.guess ? '<i>' + esc(f.guess.sci) + '</i>' + (f.sure === 'expert' ? '' : ' (tentative)') : 'Undetermined', esc(f.place || 'Place?') + (f.lat ? '  ' + (+f.lat).toFixed(4) + ', ' + (+f.lng).toFixed(4) : ''), [sub && 'On ' + esc(sub), f.trees && 'near ' + esc(f.trees)].filter(Boolean).join(', '), esc(f.date) + '   ' + esc(Store.data.settings.collector) + '  no. ' + f.no, f.sure === 'expert' && f.by ? 'det. ' + esc(f.by) : ''];
      document.getElementById('fLabel').innerHTML = L.filter(Boolean).join('<br>');
    }
    function guess() {
      var box = document.getElementById('fGuess'), g = f.guess; if (!g) { box.innerHTML = ''; return; }
      box.innerHTML = '<div class="row" style="align-items:flex-start;margin-bottom:12px"><div style="width:130px">' + Media.photoHTML(g.sci, { cls: 'sq', alt: g.common, icon: '🍄' }) + '</div><div style="flex:1;min-width:200px"><b>' + esc(g.common) + '</b><br><span class="sci muted">' + esc(g.sci) + '</span><div class="ranks" id="fLin" style="margin:8px 0"></div><div class="row"><a class="btn sm" href="https://www.inaturalist.org/taxa/' + (+g.id) + '" target="_blank" rel="noopener">Compare photos ↗</a><button class="btn sm" id="fAdd" type="button">Add to my classification project</button><button class="btn sm ghost" id="fClr" type="button">Clear the name</button></div></div></div>' +
        '<div id="fCheck"></div><div class="fz-form"><div class="field"><label for="f_sure">How sure?</label><select id="f_sure">' + opts([['', 'A guess'], ['matches', 'Every check below passes'], ['expert', 'Confirmed by a person who knows']], f.sure) + '</select></div><div class="field"><label for="f_by">Confirmed by</label><input id="f_by" value="' + esc(f.by || '') + '" placeholder="club member, professor, iNaturalist user"></div></div>';
      Media.hydrate(box);
      verdict();
      Media.lineage(+g.id).then(function (l) { var x = document.getElementById('fLin'); if (x && l) x.innerHTML = ['phylum', 'class', 'order', 'family'].map(function (r) { return l.ranks[r] ? '<span class="rank"><b>' + r + '</b>' + esc(l.ranks[r]) + '</span>' : ''; }).join(''); });
      document.getElementById('f_sure').onchange = function () {
        if (this.value === 'matches' && !check(f).ok) { this.value = f.sure = ''; App.toast('Not yet. Look at what is still open in the check.', 4000); after(); return; }
        f.sure = this.value; after();
      };
      document.getElementById('f_by').oninput = function () { f.by = this.value; after(); };
      document.getElementById('fClr').onclick = function () { f.guess = null; f.sure = ''; after(); guess(); };
      document.getElementById('fAdd').onclick = function () { TaxonomyProject.add({ id: +g.id, sci: g.sci, common: g.common }).then(function (sp) { if (sp) location.hash = '#/taxonomy/project/' + sp.id; else App.toast('No full classification came back for that one (or you are offline).', 4000); }); };
    }
    function look() {
      var q = document.getElementById('fQ').value.trim(), box = document.getElementById('fRes'); if (q.length < 3) { App.toast('Type at least three letters.'); return; }
      box.innerHTML = '<p class="small muted">Searching iNaturalist…</p>';
      Media.searchSpecies(q, FUNGI.TAXON).then(function (rs) {
        rs = rs.filter(function (r) { return r.group === 'Fungi'; });
        if (!rs.length) { box.innerHTML = '<p class="small muted">No fungus matched, or you are offline. Try the scientific name, or just the genus.</p>'; return; }
        box.innerHTML = rs.map(function (r, i) { return '<button type="button" class="card spec" data-i="' + i + '" style="text-align:left;font:inherit;color:inherit"><div class="photo sq">' + (r.thumb ? '<img class="loaded" src="' + esc(r.thumb) + '" alt="">' : '<span class="ph">🍄</span>') + '</div><span class="nm">' + esc(r.common) + '</span><span class="sc">' + esc(r.sci) + '</span></button>'; }).join('');
        box.querySelectorAll('.spec').forEach(function (c) { c.onclick = function () { var r = rs[+c.getAttribute('data-i')]; f.guess = { id: r.id, sci: r.sci, common: r.common }; f.sure = ''; f.by = ''; box.innerHTML = ''; after(); guess(); }; });
      });
    }
    document.getElementById('fGo').onclick = look; document.getElementById('fQ').onkeydown = function (e) { if (e.key === 'Enter') look(); };
    document.getElementById('fDel').onclick = function () {
      var n = Photos.count(key(f)); if (!confirm('Delete find no. ' + f.no + (n ? ' and its ' + n + (n === 1 ? ' photo' : ' photos') : '') + '? This cannot be undone.')) return;
      F().finds = F().finds.filter(function (x) { return x.id !== f.id; }); Store.save(); Photos.removeKey(key(f)).catch(function () {}).then(function () { location.hash = '#/fungi/finds'; });
    };
    /* photographs are saved by photos.js, which says so with this event */
    window.addEventListener('photos:changed', function again() { if (!document.body.contains(b) || !document.getElementById('fCheck') && !document.getElementById('fGuess')) { window.removeEventListener('photos:changed', again); return; } verdict(); });
    guess(); think(); label();
  }

  /* ------------------------------------------------------------ handling */
  function touch(b) {
    b.innerHTML = '<h2 style="margin-top:0">Can a mushroom poison you through your skin?</h2><div class="card"><p><b>None from around here is known to.</b> Mushroom poisons do their harm when they are swallowed. When researchers put the death cap’s main toxin on the skin of mice, none was absorbed and none were harmed. The destroying angel carries the same toxin.</p><p style="margin:0">What touching can do is give some people a rash, and what is on your fingers can reach your mouth. You will not know what you are holding until after you have held it, so treat every one the same way.</p></div>' +
      '<div class="grid" style="margin-top:14px"><div class="card"><h3>Every time</h3><ul class="small"><li><b>Photograph first, gloves second, dig third.</b> Thin nitrile gloves, a fresh pair each trip.</li><li>Hands away from your eyes and mouth. No snacks until you have washed.</li><li>Soap and water after, even with gloves. Hand gel does not wash anything off.</li><li><b>Never taste one</b>, not even to spit it out. Some field guides suggest it. Skip that test.</li><li>Keep a knife, board, bowl and drying rack for fungi only. Do not work where food is made.</li><li>Keep finds away from small children and pets.</li></ul></div>' +
      '<div class="card"><h3>If something goes wrong</h3><ul class="small"><li><b>Itch or rash:</b> wash with soap and cool water, stop handling that kind, photograph the rash and see a doctor if it spreads or blisters.</li><li><b>Any swallowed, by anyone:</b> <a href="tel:18002221222"><b>1-800-222-1222</b></a>, Poison Help, straight away. Do not wait for symptoms.</li><li><b>Trouble breathing, swelling of the face, collapse:</b> <a href="tel:911"><b>911</b></a>.</li></ul></div></div>' +
      '<h2>Four that need more than gloves and soap</h2><div class="grid">' + FUNGI.touch.map(function (t) { return '<div class="card">' + Media.photoHTML(t.sci, { alt: t.n, icon: '🍄' }) + '<h3 style="margin:10px 0 2px">' + esc(t.n) + '</h3><p class="small"><b>' + esc(t.do) + '</b></p><p class="small" style="margin:0">' + esc(t.d) + '</p></div>'; }).join('') + '</div>' +
      '<h2>The plants beside it are the bigger risk</h2><p class="muted small">Look at what you are about to kneel in before you look at the mushroom.</p><div class="grid">' +
      [['Heracleum mantegazzianum', 'Giant hogweed', 'Up to 14 feet tall, purple-blotched stem with coarse hairs, white umbrellas of flowers. Sap plus sunlight causes severe burns and scars.'], ['Pastinaca sativa', 'Wild parsnip', 'Waist to head high, flat yellow flower heads, common on roadsides and field edges. Its sap burns the same way.'], ['Toxicodendron radicans', 'Poison ivy', 'Leaves in threes, on the ground or climbing a trunk by a hairy vine. The oil is there in winter too, on bare stems.']].map(function (p) { return '<div class="card">' + Media.photoHTML(p[0], { alt: p[1], icon: '🌿' }) + '<h3 style="margin:10px 0 2px">' + p[1] + '</h3><p class="small" style="margin:0">' + p[2] + '</p></div>'; }).join('') + '</div>' +
      '<div class="callout"><b>Hogweed or parsnip sap on your skin:</b> wash with soap and water at once and keep that skin out of the sun for 48 hours. Long trousers and sleeves prevent most of this, and help with ticks. Check for ticks when you get home.</div>' +
      '<p class="row"><a class="btn sm" href="https://namyco.org/interests/toxicology/mushroom-poisoning-syndromes/" target="_blank" rel="noopener">Mushroom poisonings, NAMA ↗</a><a class="btn sm" href="https://pubmed.ncbi.nlm.nih.gov/?term=Dermal+absorption+and+toxicity+of+alpha+amanitin+in+mice" target="_blank" rel="noopener">The skin study ↗</a><a class="btn sm" href="https://www.cdc.gov/mmwr/preview/mmwrhtml/00032029.htm" target="_blank" rel="noopener">Puffball illness, CDC ↗</a><a class="btn sm" href="https://dec.ny.gov/nature/animals-fish-plants/plants/harmful-plants" target="_blank" rel="noopener">Harmful plants, NY DEC ↗</a></p>';
  }

  /* ------------------------------------------------------------ parts */
  function parts(b) {
    var P = FUNGI.parts, test = null;
    var svg = '<svg viewBox="0 0 600 460" role="group" aria-label="Diagram of a gilled mushroom"><rect width="600" height="380" fill="#e6ead8"/><rect y="372" width="600" height="88" fill="#6b5436"/>' +
      '<g stroke="#e9dfc6" fill="none" stroke-width="2">' + [[-1, 90, 30], [-1, 60, 62], [-1, 24, 70], [1, 20, 66], [1, 64, 60], [1, 100, 28], [1, 46, 36], [-1, 40, 34]].map(function (r) { var x = 300 + r[0] * r[1], y = 384 + r[2]; return '<path d="M300 386 Q ' + (300 + r[0] * r[1] * .3) + ' ' + (y - 6) + ' ' + x + ' ' + y + ' m0 0 l' + r[0] * 16 + ' 5 m' + -r[0] * 26 + ' -9 l' + r[0] * 6 + ' 14"/>'; }).join('') + '</g>' +
      '<path d="M276 372 C 280 300 282 240 284 180 L 316 180 C 318 240 320 300 324 372 C 326 396 274 396 276 372 Z" fill="#f6efdc" stroke="#8a7a5a" stroke-width="2.5"/>' +
      '<path d="M252 352 C 246 402 354 402 348 352 C 340 362 332 356 326 366 C 312 356 290 356 274 366 C 268 356 260 362 252 352 Z" fill="#fffaf0" stroke="#8a7a5a" stroke-width="2.5"/>' +
      '<path d="M278 238 C 262 252 258 262 252 274 C 282 264 318 264 348 274 C 342 262 338 252 322 238 Z" fill="#fffaf0" stroke="#8a7a5a" stroke-width="2.5"/>' +
      '<path d="M112 176 C 180 184 240 176 288 160 L 312 160 C 360 176 420 184 488 176 C 440 214 360 214 314 196 L 286 196 C 240 214 160 214 112 176 Z" fill="#fff8e6" stroke="#8a7a5a" stroke-width="2.5"/><g stroke="#b5a47c" stroke-width="1.6">' + Array.from({ length: 23 }, function (_, i) { var x = 134 + i * 14.6; if (x > 280 && x < 320) return ''; var k = Math.abs(x - 300); return '<path d="M' + (300 + (x - 300) * .94) + ' ' + (178 - (k < 90 ? (90 - k) * .12 : 0)) + ' L ' + x + ' ' + (205 - Math.pow(k / 190, 3) * 26) + '"/>'; }).join('') + '</g>' +
      '<path d="M108 178 C 120 70 220 40 300 40 C 380 40 480 70 492 178 C 430 182 360 176 312 160 L 288 160 C 240 176 170 182 108 178 Z" fill="#e39a3b" stroke="#8a4a05" stroke-width="3"/><path d="M300 40 C 380 40 480 70 492 178 C 430 182 360 176 312 160 L 300 160 Z" fill="#fff3da" stroke="#8a4a05" stroke-width="2"/><path d="M300 40 C 380 40 480 70 492 178 C 480 90 380 54 300 54 Z" fill="#e39a3b"/>' +
      '<g fill="#fffaf0" stroke="#c9a86a">' + [[226, 92, 11], [180, 118, 9], [264, 66, 9], [206, 146, 7], [262, 116, 8], [150, 150, 6]].map(function (w) { return '<circle cx="' + w[0] + '" cy="' + w[1] + '" r="' + w[2] + '"/>'; }).join('') + '</g>' +
      '<g fill="#7a5a34">' + Array.from({ length: 34 }, function (_, i) { return '<circle cx="' + (404 + (i * 37) % 96) + '" cy="' + (222 + (i * 53) % 118) + '" r="1.7"/>'; }).join('') + '</g>' +
      P.map(function (p) { return '<g class="fz-hot" data-p="' + p.id + '" tabindex="0" role="button" aria-label="' + esc(p.n) + '"><circle cx="' + p.x + '" cy="' + p.y + '" r="24" fill="transparent"/><circle class="fz-dot" cx="' + p.x + '" cy="' + p.y + '" r="9"/></g>'; }).join('') + '</svg>';
    b.innerHTML = '<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))"><div class="studio-stage">' + svg + '</div><div class="card"><div id="pInfo"><h3>Tap a dot</h3><p>The left half is the outside; the right half is cut open. When you know all ' + P.length + ', take the test.</p></div><button class="btn primary" id="pTest" type="button">' + (F().parts ? 'Test me again' : 'Test me') + '</button></div></div>' +
      '<h2>How the gills meet the stem</h2><p class="muted small">Slice the mushroom in half lengthwise to see this. Field guides ask for it on every gilled species.</p><div class="grid tight">' + FUNGI.attach.map(function (a) { return '<div class="card">' + attachSVG(a.id) + '<h3 style="margin:8px 0 0">' + esc(a.n) + '</h3><p class="small muted" style="margin:0">' + esc(a.d) + '</p></div>'; }).join('') + '</div>';
    var info = document.getElementById('pInfo');
    function ask() {
      if (!test.left.length) { var clean = !test.miss; F().parts = Store.today(); Store.touch(); Store.save(); App.checkBadges(); info.innerHTML = '<h3>' + (clean ? 'All ' + P.length + ', no mistakes' : 'All ' + P.length + ' found') + '</h3><p>' + (clean ? 'Now find them on a real one: photograph it, then use “Label the parts”.' : test.miss + (test.miss === 1 ? ' wrong tap' : ' wrong taps') + '. Run it again until it is clean.') + '</p>'; test = null; return; }
      info.innerHTML = '<h3>Find: ' + esc(test.left[0].n) + '</h3><p class="small muted">' + (P.length - test.left.length) + ' of ' + P.length + ' done</p><p id="pMsg" class="small"></p>';
    }
    function tap(g) {
      var p = P.filter(function (x) { return x.id === g.getAttribute('data-p'); })[0];
      if (!test) { b.querySelectorAll('.fz-hot').forEach(function (x) { x.classList.toggle('on', x === g); }); info.innerHTML = '<h3>' + esc(p.n) + '</h3><p>' + esc(p.d) + '</p>'; return; }
      if (g.classList.contains('on')) return;
      if (p === test.left[0]) { g.classList.add('on'); test.left.shift(); ask(); } else { test.miss++; document.getElementById('pMsg').textContent = 'That is the ' + p.n.toLowerCase() + '. Try again.'; }
    }
    b.querySelectorAll('.fz-hot').forEach(function (g) { g.onclick = function () { tap(g); }; g.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(g); } }; });
    document.getElementById('pTest').onclick = function () { b.querySelectorAll('.fz-hot').forEach(function (x) { x.classList.remove('on'); }); test = { miss: 0, left: P.slice().sort(function () { return Math.random() - .5; }) }; ask(); };
  }
  function attachSVG(id) {
    var g = { free: 'M20 62 L 74 62 C 72 78 40 84 20 62 Z', adnate: 'M20 62 L 86 62 L 86 82 C 60 88 36 82 20 62 Z', notched: 'M20 62 L 86 62 L 86 70 C 80 70 78 88 64 88 C 44 88 30 78 20 62 Z', decurrent: 'M20 62 L 86 62 L 86 122 C 74 92 40 88 20 62 Z' }[id];
    return '<svg viewBox="0 0 200 150" style="display:block;width:100%;background:#e6ead8;border-radius:10px" aria-hidden="true"><path d="M86 56 h28 v94 h-28 z" fill="#fff8e6" stroke="#8a7a5a" stroke-width="2"/><g fill="#c98a5a" stroke="#6b4a2a" stroke-width="2"><path d="' + g + '"/><path d="' + g + '" transform="translate(200 0) scale(-1 1)"/></g><path d="M12 64 C 20 12 180 12 188 64 C 150 60 50 60 12 64 Z" fill="#e39a3b" stroke="#8a4a05" stroke-width="2"/></svg>';
  }

  /* ------------------------------------------------------------ spore prints */
  function prints(b) {
    b.innerHTML = '<div class="grid"><div class="card"><h3>Make one tonight</h3><div class="steps">' + ['<b>Choose a cap that is open and fresh.</b> Too young and it has no ripe spores; too old and they are gone.', '<b>Cut the stem off</b> level with the gills or pores.', '<b>Lay it gills down</b> half on white paper, half on black. White spores vanish on white paper. A piece of glass works too: slide any colour behind it.', '<b>A drop of water on top, a bowl over it.</b> Use a bowl that is never used for food, away from the kitchen. The bowl keeps drafts from smearing the print. Tilt one edge if it sweats.', '<b>Wait overnight.</b> Some print in an hour or two; most need 6 to 24.', '<b>Lift the cap straight up, photograph at once</b> in daylight, and name the colour before it dries.'].map(function (s) { return '<div class="step"><div>' + s + '</div></div>'; }).join('') + '</div></div>' +
      '<div class="card"><h3>What the colour tells you</h3>' + FUNGI.spores.map(function (s) { return '<div class="row" style="flex-wrap:nowrap;align-items:flex-start;padding:8px 0;border-bottom:1px solid var(--line)"><span class="fz-sw" style="background:' + s.c + '"></span><div><b>' + esc(s.n) + '</b><br><span class="small muted">' + esc(s.g) + '</span></div></div>'; }).join('') + '<p class="small muted" style="margin:10px 0 0">A print narrows the list. It never settles the question alone.</p></div></div>' +
      '<div class="callout moss"><b>Keep the good ones.</b> A light mist of artist’s fixative from a distance holds the spores. Dated, numbered to match your find and framed in a row, prints are as much art as science.</div>' +
      '<h2>Watch it done</h2>' + Media.videoGrid(VIDEOS.fungi);
  }

  /* ------------------------------------------------------------ under the cap */
  function groups(b) {
    b.innerHTML = '<p class="lede">Every field guide starts with the same question: what makes the spores? Turn it over before you look at the colour of the top.</p><div class="grid">' + FUNGI.groups.map(function (g) {
      return '<div class="card">' + Media.photoHTML(g.sci, { alt: g.n, icon: g.icon }) + '<h3 style="margin:10px 0 2px">' + g.icon + ' ' + esc(g.n) + '</h3><p class="small muted sci" style="margin:0 0 6px">' + esc(g.sci) + '</p><p class="small"><b>Look for:</b> ' + esc(g.look) + '</p><p class="small" style="margin:0">' + esc(g.more) + '</p></div>'; }).join('') + '</div>' +
      '<div class="callout moss">Twenty-seven local species are waiting in the classification project: <a href="#/taxonomy/project/set/fungi">Fungi of the Northeast</a>.</div>';
  }

  /* ------------------------------------------------------------ what is fruiting */
  function season(b) {
    var m = new Date().getMonth() + 1;
    b.innerHTML = '<h2 style="margin-top:0">What people find here, month by month <span class="tag ok">live</span></h2><p class="muted small">Species most often recorded within 100 km of Oswego, all years together, from iNaturalist.</p><div class="chips" id="fmon">' + MONTHS.map(function (x, i) { return '<button type="button" class="chip" data-m="' + (i + 1) + '">' + x.slice(0, 3) + '</button>'; }).join('') + '</div><p id="fcount" class="small muted" style="margin:10px 0"></p><div class="grid tight" id="fsp"></div>' +
      '<h2>Newest records nearby</h2><p class="muted small">Tap one to see its photographs and who named it.</p><div class="grid tight" id="fnew"><p class="small muted">Loading…</p></div>';
    var want = 0;
    function month(k) {
      want = k; b.querySelectorAll('#fmon .chip').forEach(function (c) { c.classList.toggle('on', +c.getAttribute('data-m') === k); });
      var box = document.getElementById('fsp'), cnt = document.getElementById('fcount'); box.innerHTML = '<p class="small muted">Loading…</p>'; cnt.textContent = '';
      Media.cached('fsc:' + k, 'https://api.inaturalist.org/v1/observations/species_counts?taxon_id=' + FUNGI.TAXON + '&lat=' + OSWEGO.lat + '&lng=' + OSWEGO.lng + '&radius=100&quality_grade=research&per_page=12&month=' + k, 7 * 864e5, function (j) {
        return { n: j.total_results || 0, l: (j.results || []).map(function (r) { var t = r.taxon || {}, p = t.default_photo || {}; return { c: r.count, id: t.id, sci: t.name, common: t.preferred_common_name || t.name, img: p.medium_url || '', attr: p.attribution || '' }; }) };
      }).then(function (v) {
        if (want !== k || !document.body.contains(box)) return;
        if (!v) { box.innerHTML = '<p class="small muted">Nothing loaded. iNaturalist needs an internet connection.</p>'; return; }
        cnt.textContent = v.n + ' species confirmed in ' + MONTHS[k - 1] + '. The most recorded:';
        box.innerHTML = v.l.map(function (s) { return '<a class="card spec" href="https://www.inaturalist.org/taxa/' + (+s.id) + '" target="_blank" rel="noopener" style="text-decoration:none;color:inherit"><div class="photo sq">' + (s.img ? '<img class="loaded" loading="lazy" src="' + esc(s.img) + '" alt=""><span class="credit">' + esc(s.attr.replace(/^\(c\)\s*/, '© ')) + '</span>' : '<span class="ph">🍄</span>') + '</div><div class="nm">' + esc(s.common) + '</div><div class="sc">' + esc(s.sci) + '</div><div class="small muted">' + s.c + (s.c === 1 ? ' record' : ' records') + '</div></a>'; }).join('');
      });
    }
    b.querySelectorAll('#fmon .chip').forEach(function (c) { c.onclick = function () { month(+c.getAttribute('data-m')); }; }); month(m);
    Media.nearby({ lat: OSWEGO.lat, lng: OSWEGO.lng, radius: 60, n: 12, taxon_id: FUNGI.TAXON }).then(function (obs) {
      var box = document.getElementById('fnew'); if (!box) return; if (!obs.length) { box.innerHTML = '<p class="small muted">Nothing loaded. iNaturalist needs an internet connection.</p>'; return; }
      box.innerHTML = obs.map(function (o) { return '<a class="card spec" href="' + esc(o.link) + '" target="_blank" rel="noopener" style="text-decoration:none;color:inherit"><div class="photo sq"><img class="loaded" src="' + esc(o.url) + '" alt="" loading="lazy"><span class="credit">' + esc((o.attr || '').replace(/^\(c\)\s*/, '© ')) + '</span></div><div class="nm">' + esc(o.common || o.sci) + '</div><div class="sc">' + esc(o.sci) + '</div><div class="small muted">' + esc(o.date) + ' · ' + esc(o.place) + '</div></a>'; }).join('');
    });
  }

  /* ------------------------------------------------------------ look-alikes and safety */
  function alike(b) {
    function side(x) { return '<div>' + Media.photoHTML(x.sci, { cls: 'sq', alt: x.n, icon: '🍄' }) + '<p class="small"><b>' + esc(x.n) + '</b>' + (x.bad ? ' <span class="tag" style="background:#f8e2de;color:#7a1f12;border-color:#e4b3a8">poisonous</span>' : '') + '<br><span class="sci muted">' + esc(x.sci) + '</span></p></div>'; }
    b.innerHTML = RULE + '<h2>Five pairs that fool people</h2><p class="muted">Study both pictures before you read the answer.</p><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(300px,1fr))">' + FUNGI.pairs.map(function (p) { return '<div class="card"><h3>' + esc(p.t) + '</h3><div class="fz-pair">' + side(p.a) + side(p.b) + '</div><details><summary>How to tell them apart</summary><p class="small" style="margin:8px 0 0">' + esc(p.d) + '</p></details></div>'; }).join('') + '</div>' +
      '<h2>If anyone, or any pet, has eaten a wild mushroom</h2><div class="danger"><p><b>Do not wait to see if they feel sick.</b> In the US call <a href="tel:18002221222"><b>1-800-222-1222</b></a>, Poison Help: free, day and night, and in Oswego it reaches the Upstate New York Poison Center in Syracuse. Collapse, seizure or trouble breathing: call <a href="tel:911"><b>911</b></a>. For a pet, call a vet.</p><p>The deadliest mushrooms do nothing for 6 to 24 hours. Then comes vomiting, then a stretch of feeling better while the liver fails. Feeling fine is not a sign of being fine.</p><p>Do not delay the call to look for the mushroom, but if some is left, keep it whole in a paper bag. Your photographs and spore print can help the people identifying it.</p></div>' +
      '<p class="row"><a class="btn sm" href="https://www.poison.org/articles/wild-mushroom-warning" target="_blank" rel="noopener">Poison Control on wild mushrooms ↗</a><a class="btn sm" href="https://www.upstate.edu/poison/about/index.php" target="_blank" rel="noopener">Upstate New York Poison Center ↗</a></p>' +
      '<h2>Folk tests that are all false</h2><div class="card"><ul style="margin:0"><li>“It is safe if animals have eaten it.” Squirrels and slugs eat Amanitas.</li><li>“Poisonous ones turn silver black.” None do.</li><li>“It is safe if it peels.” Destroying angels peel nicely.</li><li>“Cooking makes it safe.” The deadly toxins survive boiling.</li><li>“White means pure.” See the destroying angel.</li></ul></div>';
  }

  /* ------------------------------------------------------------ collecting, drying, people */
  function doit(b) {
    b.innerHTML = '<div class="grid"><div class="card"><h3>In the field</h3><ul class="small"><li>Photograph first, then gloves on, then dig under the base with a knife or trowel. Never pull.</li><li>One kind to a paper bag or wax-paper twist, with its number. Plastic turns mushrooms to soup by the time you are home.</li><li>Take one or two good specimens at different ages and leave the rest.</li><li>Ask before collecting on anyone’s land. Parks, preserves and field stations set their own rules, Rice Creek included.</li><li>Look up as well as down: dead branches overhead fall.</li></ul></div>' +
      '<div class="card"><h3>Drying a specimen to keep</h3><ul class="small"><li><b>Never dry a false morel.</b> Its poison evaporates into the room. No ripe puffballs either.</li><li>Do it the same day, after the photographs and with a spore print already started.</li><li>Slice thick ones in half. Low, moving, warm air, around 100 °F, until they snap like a cracker. High heat cooks them. Do not use a dehydrator that is also used for food.</li><li>Seal in a zip bag with the paper label. A few days in the freezer kills any insects inside.</li><li>Colour and shape will go. That is why the photographs and notes are made first.</li></ul></div>' +
      '<div class="card"><h3>Getting a name confirmed</h3><ul class="small"><li>Compare the find with a regional field guide, feature by feature, and write down what does not fit.</li><li>Post your set of photographs to <a href="https://www.inaturalist.org/observations/upload" target="_blank" rel="noopener">iNaturalist ↗</a>. Underside and base included, people can actually answer.</li><li>Best of all, put it on the table at a club foray and ask.</li></ul></div></div>' +
      '<h2>People who will teach you</h2><p class="muted small">Mushroom clubs run free or cheap walks and are glad to see a beginner with a notebook. Check each club’s own page for this season’s dates.</p><div class="grid">' +
      [['Central New York Mycological Society', 'The Syracuse-area club, the closest to Oswego. Its foray list has included Mexico Point State Park. News is on its Facebook page.', 'https://www.facebook.com/CNYMS/'], ['Rochester Area Mycological Association', 'Two forays a year at Letchworth State Park are open to the public, usually early June and mid-September.', 'https://rocmyco.org/'], ['Northeast Mycological Federation', 'Lists member clubs across the Northeast and holds a big yearly foray.', 'https://www.nemf.org/member-clubs'], ['North American Mycological Association', 'The national body: annual foray and a directory of clubs.', 'https://namyco.org/'], ['Cornell Plant Pathology Herbarium', 'Known as the Mushroom Museum: about 400,000 dried fungi in Ithaca, with free public open houses twice a year. Time a Cornell visit to match one.', 'https://cup-herbarium.cals.cornell.edu/annual-cup-open-house/']].map(function (c) { return '<div class="card"><h3>' + esc(c[0]) + '</h3><p class="small">' + esc(c[1]) + '</p><a class="btn sm" href="' + c[2] + '" target="_blank" rel="noopener">Website ↗</a></div>'; }).join('') + '</div>' +
      '<h2>Watch</h2>' + Media.videoGrid(VIDEOS.fungi);
  }

  App.register({ id: 'fungi', title: 'Fungi & Mushrooms', icon: '🍄', blurb: 'A mushroom collector’s notebook with photo slots, spore prints, anatomy, look-alikes, and what is fruiting near Oswego now.', render: render,
    photos: function (args) { return args[0] === 'find' ? null : { hint: 'Everything from your finds, together. Photos added here are not tied to a find; use “Record a mushroom” for that.', pins: FUNGI.pins }; } });
})();
