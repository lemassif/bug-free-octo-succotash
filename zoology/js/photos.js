/* ============================================================
   photos.js — Katie's own photographs, in every section.

   Pictures are kept in this browser's IndexedDB, not in the
   progress blob (localStorage holds about 5 MB, a dozen photos).
   Each picture is redrawn at a sensible size before it is stored,
   which also drops the location a phone hides inside the file.
   Nothing is uploaded anywhere.

   A photo belongs to a key: 'fungi/f123', 'dissect/frog', 'owls'.
   Photos.box(key, opts) returns a panel that Photos.hydrate()
   fills in; Media.hydrate() calls it, so any section can print one.

   opts: title, hint   heading and one line of advice
         where         what this belongs to, shown on My Photos
         slots         [{ id, icon, name, hint }] named shots to collect
         pins          names offered when she labels a picture
         prefix        also show photos filed under key + '/…'
         strip         small thumbnails only, nothing when empty
   ============================================================ */
window.Photos = (function () {
  var DB = 'katie.photos.v1', FULL = 1800, THUMB = 360;
  var esc = Media.esc, dbp = null, urls = {}, boxes = {}, nbox = 0;

  /* ------------------------------------------------ storage */
  function open() {
    if (dbp) return dbp;
    dbp = new Promise(function (res, rej) {
      if (!window.indexedDB) return rej(new Error('This browser cannot store photos.'));
      var r = indexedDB.open(DB, 1);
      r.onupgradeneeded = function () {
        var m = r.result.createObjectStore('meta', { keyPath: 'id' }); m.createIndex('key', 'key');
        r.result.createObjectStore('thumb'); r.result.createObjectStore('full');
      };
      r.onsuccess = function () { r.result.onversionchange = function () { r.result.close(); dbp = null; }; res(r.result); };
      r.onerror = function () { dbp = null; rej(r.error); };
    });
    return dbp;
  }
  /* run fn(stores) in one transaction; resolves with the request's result once it is safely written */
  function tx(names, mode, fn) {
    return open().then(function (db) {
      return new Promise(function (res, rej) {
        var t = db.transaction(names, mode), s = {}, out;
        names.forEach(function (n) { s[n] = t.objectStore(n); });
        out = fn(s);
        t.oncomplete = function () { res(out && 'result' in out ? out.result : out); };
        t.onerror = t.onabort = function () { rej(t.error || new Error('The photo could not be saved.')); };
      });
    });
  }
  function byDate(a, b) { return (b.date || '').localeCompare(a.date || '') || (b.added || 0) - (a.added || 0); }
  function all() { return tx(['meta'], 'readonly', function (s) { return s.meta.getAll(); }).then(function (l) { return l.sort(byDate); }); }
  function list(key, prefix) {
    return tx(['meta'], 'readonly', function (s) {
      return s.meta.index('key').getAll(prefix ? IDBKeyRange.bound(key, key + '/\uffff') : IDBKeyRange.only(key));
    }).then(function (l) { return l.filter(function (m) { return m.key === key || m.key.indexOf(key + '/') === 0; }).sort(byDate); });
  }
  function put(meta) { return tx(['meta'], 'readwrite', function (s) { return s.meta.put(meta); }); }
  function putAll(meta, full, thumb) { return tx(['meta', 'full', 'thumb'], 'readwrite', function (s) { s.meta.put(meta); s.full.put(full, meta.id); s.thumb.put(thumb, meta.id); }); }
  /* buffers, not Blobs: some Safari versions refuse to store a Blob */
  function buffer(kind, id) { return tx([kind], 'readonly', function (s) { return s[kind].get(id); }); }
  function url(kind, id) {
    var k = kind + id; if (urls[k]) return Promise.resolve(urls[k]);
    return buffer(kind, id).then(function (b) { if (!b) return ''; if (!urls[k]) urls[k] = URL.createObjectURL(new Blob([b], { type: 'image/jpeg' })); return urls[k]; });
  }
  function forget(id) { ['thumb', 'full'].forEach(function (k) { if (urls[k + id]) { URL.revokeObjectURL(urls[k + id]); delete urls[k + id]; } }); }
  function drop(ids) {
    return tx(['meta', 'full', 'thumb'], 'readwrite', function (s) { ids.forEach(function (id) { s.meta.delete(id); s.full.delete(id); s.thumb.delete(id); }); })
      .then(function () { ids.forEach(forget); return reindex(); });
  }
  function removeKey(key) { return list(key, true).then(function (l) { return drop(l.map(function (m) { return m.id; })); }); }

  /* a small tally in the progress blob, so badges and lists can count without opening the database */
  function reindex() {
    return all().then(function (l) {
      var by = {}; l.forEach(function (m) { var k = by[m.key] = by[m.key] || {}; var s = m.slot || '_'; k[s] = (k[s] || 0) + 1; });
      var next = { count: l.length, by: by };
      if (JSON.stringify(next) !== JSON.stringify(Store.data.photos)) { Store.data.photos = next; Store.save(); window.dispatchEvent(new Event('photos:changed')); }
      return l;
    });
  }
  function count(key) { var b = Store.get('photos', { by: {} }).by[key] || {}; return Object.keys(b).reduce(function (n, s) { return n + b[s]; }, 0); }
  function hasSlot(key, slot) { var b = Store.get('photos', { by: {} }).by[key]; return !!(b && b[slot]); }

  /* ------------------------------------------------ taking a picture in */
  /* the date the picture was taken, from the EXIF block of a JPEG */
  function exifDate(buf) {
    try {
      var v = new DataView(buf), p = 2; if (v.getUint16(0) !== 0xFFD8) return '';
      while (p + 4 < v.byteLength) {
        var mark = v.getUint16(p), len = v.getUint16(p + 2);
        if (mark === 0xFFE1 && v.getUint32(p + 4) === 0x45786966) {
          var t = p + 10, le = v.getUint16(t) === 0x4949;
          var find = function (ifd, tag) { var n = v.getUint16(ifd, le); for (var i = 0; i < n; i++) { var e = ifd + 2 + i * 12; if (v.getUint16(e, le) === tag) return v.getUint32(e + 8, le); } return 0; };
          var ex = find(t + v.getUint32(t + 4, le), 0x8769); if (!ex) return '';
          var at = find(t + ex, 0x9003); if (!at) return '';
          var s = ''; for (var i = 0; i < 10; i++) s += String.fromCharCode(v.getUint8(t + at + i));
          s = s.replace(/:/g, '-'); return /^(19|20)\d\d-\d\d-\d\d$/.test(s) ? s : '';
        }
        if ((mark & 0xFF00) !== 0xFF00 || mark === 0xFFDA) return '';
        p += 2 + len;
      }
    } catch (e) {}
    return '';
  }
  function decode(file) {
    return new Promise(function (res, rej) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { res({ im: im, done: function () { URL.revokeObjectURL(u); } }); };
      im.onerror = function () {
        URL.revokeObjectURL(u);
        rej(new Error(/hei[cf]/i.test(file.type + file.name) ? 'This browser cannot open iPhone HEIC pictures. Add it from the iPhone itself, or set Settings → Camera → Formats → Most Compatible.' : '“' + file.name + '” is not a picture this browser can open.'));
      };
      im.src = u;
    });
  }
  function shrink(im, max, q) {
    var k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
    var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height);
    return new Promise(function (res, rej) {
      c.toBlob(function (b) { if (!b) return rej(new Error('That picture is too large for this device to process.')); var w = c.width, h = c.height; c.width = c.height = 0; b.arrayBuffer().then(function (buf) { res({ buf: buf, w: w, h: h }); }, rej); }, 'image/jpeg', q);
    });
  }
  function add(file, key, o) {
    o = o || {};
    return Promise.all([decode(file), file.slice(0, 262144).arrayBuffer()]).then(function (r) {
      var d = r[0];
      return shrink(d.im, FULL, 0.86).then(function (full) {
        return shrink(d.im, THUMB, 0.8).then(function (th) {
          d.done();
          var meta = { id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), key: key, slot: o.slot || '', where: o.where || '', link: o.link || location.hash, date: exifDate(r[1]) || Store.today(), added: Date.now(), caption: '', w: full.w, h: full.h, size: full.buf.byteLength + th.buf.byteLength, pins: [] };
          return putAll(meta, full.buf, th.buf).then(function () { return meta; });
        });
      }, function (e) { d.done(); throw e; });
    });
  }
  /* one at a time: a phone runs out of memory decoding ten at once */
  function addMany(files, key, o) {
    files = Array.prototype.slice.call(files); var ok = 0, bad = [];
    if (!files.length) return Promise.resolve(0);
    App.toast(files.length > 1 ? 'Adding ' + files.length + ' photos…' : 'Adding photo…', 20000);
    return files.reduce(function (p, f) {
      return p.then(function () { return add(f, key, o).then(function () { ok++; }, function (e) { bad.push(e && e.name === 'QuotaExceededError' ? 'This device is out of space for photos. Export a backup, then delete some.' : (e && e.message) || 'A photo could not be saved.'); }); });
    }, Promise.resolve()).then(reindex).then(function () {
      if (ok) { Store.touch(); Store.save(); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {}); }
      if (bad.length) App.checkBadges(); // first, so a badge never hides the reason a photo failed
      App.toast(bad.length ? (ok ? ok + ' added. ' : '') + bad[0] : ok > 1 ? ok + ' photos added' : 'Photo added', bad.length ? 7000 : 2200);
      refresh(); if (!bad.length) App.checkBadges(); return ok;
    });
  }
  function choose(opts, cb) {
    var old = document.getElementById('phPick'); if (old) old.remove();
    var i = document.createElement('input'); i.type = 'file'; i.id = 'phPick'; i.accept = 'image/*'; i.style.display = 'none';
    if (opts.camera) i.setAttribute('capture', 'environment'); else i.multiple = true;
    i.onchange = function () { var f = i.files; cb(f); i.remove(); };
    document.body.appendChild(i); i.click();
  }

  /* ------------------------------------------------ the panel */
  function box(key, opts) {
    var n = 'b' + (++nbox); boxes[n] = Object.assign({ key: key }, opts || {});
    return '<div class="ph-box' + (opts && opts.strip ? ' ph-strip' : '') + '" data-ph="' + n + '"></div>';
  }
  function hydrate(root) {
    (root || document).querySelectorAll('.ph-box[data-ph]').forEach(function (el) { if (!el.getAttribute('data-ready')) { el.setAttribute('data-ready', '1'); draw(el); } });
  }
  function refresh() { document.querySelectorAll('.ph-box[data-ready]').forEach(draw); }
  function tile(m) {
    return '<button type="button" class="ph-tile" data-id="' + m.id + '" aria-label="Open photo: ' + esc(m.caption || m.where || m.date) + '"><img data-th="' + m.id + '" alt="">' + (m.pins.length ? '<span class="ph-n">🏷 ' + m.pins.length + '</span>' : '') + (m.caption ? '<span class="ph-cap">' + esc(m.caption) + '</span>' : '') + '</button>';
  }
  function fillThumbs(root) { root.querySelectorAll('img[data-th]').forEach(function (im) { var id = im.getAttribute('data-th'); im.removeAttribute('data-th'); url('thumb', id).then(function (u) { if (u) im.src = u; }); }); }
  function wireTiles(root, l, o) { root.querySelectorAll('.ph-tile[data-id]').forEach(function (t) { t.onclick = function (e) { e.preventDefault(); e.stopPropagation(); view(l, l.findIndex(function (m) { return m.id === t.getAttribute('data-id'); }), o); }; }); }
  /* an iPhone or iPad keeps a website's storage apart from its Home Screen app, and only the app's is spared the seven-day clear-out */
  function apple() { return /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1; }
  function inSafari() { return apple() && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches; }
  function keepSafe() {
    if (!apple()) return '';
    return (inSafari() ? '<div class="danger small"><p><b>You are in the browser, not the app.</b> Photos added here can be cleared, and they will not show in the Home Screen app. Close this and open Field Station from its Home Screen icon. <a href="#/photos">How to set it up</a></p></div>' : '') +
      '<p class="small muted" style="margin:8px 0 0">To keep an original too, take the picture with the iPhone Camera, then tap Choose photos. Pictures taken with the button here do not go to your photo library.</p>';
  }
  function draw(el) {
    var o = boxes[el.getAttribute('data-ph')]; if (!o) return;
    var into = function (slot) { return { slot: slot || '', where: o.where || o.title || '', link: o.link }; };
    list(o.key, o.prefix).then(function (l) {
      if (o.strip) { el.innerHTML = l.slice(0, 6).map(tile).join(''); wireTiles(el, l, o); fillThumbs(el); return; }
      var slots = o.slots || [], ids = slots.map(function (s) { return s.id; });
      var rest = l.filter(function (m) { return ids.indexOf(m.slot) < 0; });
      el.innerHTML = '<div class="row between"><h3 class="ph-h">📷 ' + esc(o.title || 'My photos') + '</h3><span class="tag">' + l.length + (l.length === 1 ? ' photo' : ' photos') + '</span></div>' +
        (o.hint ? '<p class="small muted" style="margin:4px 0 10px">' + esc(o.hint) + '</p>' : '') +
        (slots.length ? '<div class="ph-slots">' + slots.map(function (s) {
          var mine = l.filter(function (m) { return m.slot === s.id; });
          return '<div class="ph-slot"><div class="ph-frame">' + (mine.length ? tile(mine[0]) + '<button type="button" class="ph-more" data-slot="' + s.id + '" aria-label="Add another: ' + esc(s.name) + '">＋</button>' + (mine.length > 1 ? '<span class="ph-n l">' + mine.length + '</span>' : '')
            : '<button type="button" class="ph-empty" data-slot="' + s.id + '" aria-label="Add photo: ' + esc(s.name) + '"><i>' + (s.icon || '📷') + '</i><span>＋ add</span></button>') + '</div><b>' + esc(s.name) + '</b><span class="small muted">' + esc(s.hint || '') + '</span></div>';
        }).join('') + '</div>' : '') +
        (rest.length ? (slots.length ? '<h4 class="small" style="margin:12px 0 6px">Other photos</h4>' : '') + '<div class="ph-grid">' + rest.map(tile).join('') + '</div>' : '') +
        '<div class="row" style="margin-top:12px"><button type="button" class="btn sm primary ph-cam">📷 Take a photo</button><button type="button" class="btn sm ph-lib">🖼 Choose photos</button></div>' + keepSafe();
      el.querySelector('.ph-cam').onclick = function () { choose({ camera: true }, function (f) { addMany(f, o.key, into()); }); };
      el.querySelector('.ph-lib').onclick = function () { choose({}, function (f) { addMany(f, o.key, into()); }); };
      el.querySelectorAll('[data-slot]').forEach(function (b) { b.onclick = function () { choose({}, function (f) { addMany(f, o.key, into(b.getAttribute('data-slot'))); }); }; });
      el.ondragover = function (e) { e.preventDefault(); el.classList.add('over'); };
      el.ondragleave = function () { el.classList.remove('over'); };
      el.ondrop = function (e) { e.preventDefault(); el.classList.remove('over'); if (e.dataTransfer && e.dataTransfer.files.length) addMany(e.dataTransfer.files, o.key, into()); };
      wireTiles(el, l, o); fillThumbs(el);
    }).catch(function () { el.innerHTML = o.strip ? '' : '<p class="small muted">Photos cannot be stored in this browser window. A private or incognito window blocks it; open the app in a normal one.</p>'; });
  }

  /* ------------------------------------------------ the viewer: caption, date, labels, quiz, share, delete */
  function view(l, at, o) {
    o = o || {}; var i = Math.max(0, at), mode = '', sel = -1, pending = null, shown = {};
    var v = document.createElement('div'); v.className = 'ph-view'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', 'Photo'); document.body.appendChild(v);
    var before = document.body.style.overflow; document.body.style.overflow = 'hidden';
    function close() { flush(); v.remove(); document.body.style.overflow = before; window.removeEventListener('keydown', keys, true); window.removeEventListener('hashchange', close); refresh(); }
    function typing(e) { return /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName); }
    function keys(e) {
      if (e.key === 'Escape') { e.stopPropagation(); if (pending) { pending = null; drawPins(); drawSide(); } else close(); }
      else if (!typing(e) && e.key === 'ArrowRight') go(1); else if (!typing(e) && e.key === 'ArrowLeft') go(-1);
    }
    window.addEventListener('keydown', keys, true); window.addEventListener('hashchange', close);
    function flush() { var c = v.querySelector('#phCap'), d = v.querySelector('#phDate'), m = l[i]; if (!m || !c) return; if (c.value.trim() !== m.caption || (d.value && d.value !== m.date)) { m.caption = c.value.trim(); m.date = d.value || m.date; put(m); } }
    function go(n) { if (l.length < 2) return; flush(); i = (i + n + l.length) % l.length; pending = null; sel = -1; shown = {}; mode = mode === 'quiz' ? 'quiz' : ''; render(); }
    function render() {
      var m = l[i];
      v.innerHTML = '<div class="ph-bar"><button type="button" class="iconbtn" id="phPrev" aria-label="Previous photo"' + (l.length < 2 ? ' disabled' : '') + '>‹</button><span>' + (i + 1) + ' of ' + l.length + '</span><button type="button" class="iconbtn" id="phNext" aria-label="Next photo"' + (l.length < 2 ? ' disabled' : '') + '>›</button><b class="ph-where">' + esc(m.where) + '</b><button type="button" class="iconbtn" id="phX" aria-label="Close photo">✕</button></div>' +
        '<div class="ph-main"><div class="ph-stage"><div class="ph-img" id="phImg" style="--r:' + (m.w / m.h) + '"><img alt="' + esc(m.caption || m.where || 'Photo') + '"><div id="phPins"></div></div></div><div class="ph-side" id="phSide"></div></div>';
      url('full', m.id).then(function (u) { var im = v.querySelector('#phImg img'); if (im && l[i] === m) im.src = u; });
      v.querySelector('#phPrev').onclick = function () { go(-1); }; v.querySelector('#phNext').onclick = function () { go(1); }; v.querySelector('#phX').onclick = close;
      v.querySelector('#phImg').onclick = function (e) {
        if (mode !== 'label' || e.target.closest('.ph-pin')) return;
        var r = this.getBoundingClientRect(); flush(); pending = { x: +((e.clientX - r.left) / r.width).toFixed(4), y: +((e.clientY - r.top) / r.height).toFixed(4) }; sel = -1; drawPins(); drawSide(); var q = v.querySelector('#phName'); if (q) q.focus();
      };
      drawPins(); drawSide();
    }
    function drawPins() {
      var b = v.querySelector('#phPins'), m = l[i];
      b.innerHTML = m.pins.map(function (p, k) { var hide = mode === 'quiz' && !shown[k]; return '<button type="button" class="ph-pin' + (k === sel ? ' sel' : '') + (p.x > .6 ? ' left' : '') + '" data-k="' + k + '" style="left:' + p.x * 100 + '%;top:' + p.y * 100 + '%"><i>' + (hide ? '?' : k + 1) + '</i>' + (hide ? '' : '<span>' + esc(p.t) + '</span>') + '</button>'; }).join('') + (pending ? '<div class="ph-pin new" style="left:' + pending.x * 100 + '%;top:' + pending.y * 100 + '%"><i>＋</i></div>' : '');
      b.querySelectorAll('button').forEach(function (x) { x.onclick = function (e) { e.stopPropagation(); var k = +x.getAttribute('data-k'); if (mode === 'quiz') shown[k] = !shown[k]; else sel = sel === k ? -1 : k; drawPins(); if (mode !== 'quiz') { flush(); drawSide(); } }; });
    }
    function drawSide() {
      var s = v.querySelector('#phSide'), m = l[i];
      if (pending) {
        s.innerHTML = '<h3>What is this?</h3><div class="row"><input id="phName" placeholder="Type a name" autocomplete="off" style="flex:1;min-width:140px"><button type="button" class="btn sm primary" id="phOk">Add label</button><button type="button" class="btn sm" id="phNo">Cancel</button></div><div class="chips ph-sug" id="phSug"></div>';
        var q = s.querySelector('#phName'), names = (o.pins || m.names || []), used = {}; m.pins.forEach(function (p) { used[p.t.toLowerCase()] = 1; });
        var save = function (t) { t = (t || '').trim(); if (!t) return; m.pins.push({ x: pending.x, y: pending.y, t: t }); pending = null; put(m); drawPins(); drawSide(); };
        var sug = function () { var t = q.value.trim().toLowerCase(); var hit = names.filter(function (n) { return !used[n.toLowerCase()] && n.toLowerCase().indexOf(t) >= 0; }).slice(0, 14); s.querySelector('#phSug').innerHTML = hit.map(function (n) { return '<button type="button" class="chip">' + esc(n) + '</button>'; }).join(''); s.querySelectorAll('#phSug .chip').forEach(function (c) { c.onclick = function () { save(c.textContent); }; }); };
        q.oninput = sug; q.onkeydown = function (e) { if (e.key === 'Enter') save(q.value); }; s.querySelector('#phOk').onclick = function () { save(q.value); }; s.querySelector('#phNo').onclick = function () { pending = null; drawPins(); drawSide(); }; sug(); return;
      }
      s.innerHTML = '<div class="row"><button type="button" class="btn sm' + (mode === 'label' ? ' monarch' : '') + '" id="phLab">🏷 ' + (mode === 'label' ? 'Done labelling' : 'Label the parts') + '</button>' + (m.pins.length ? '<button type="button" class="btn sm' + (mode === 'quiz' ? ' monarch' : '') + '" id="phQuiz">❓ ' + (mode === 'quiz' ? 'Show labels' : 'Quiz me') + '</button>' : '') + '</div>' +
        '<p class="small muted" style="margin:8px 0">' + (mode === 'label' ? 'Tap the photo exactly where the part is.' : mode === 'quiz' ? 'Say the name out loud, then tap the pin to check.' : m.pins.length ? 'Tap a pin to select it.' : 'Put a named pin on each part you can identify. Then quiz yourself on your own specimen.') + '</p>' +
        (sel >= 0 ? '<div class="callout"><b>' + esc(m.pins[sel].t) + '</b> <button type="button" class="btn sm" id="phUnpin">Remove this label</button></div>' : '') +
        '<div class="field"><label for="phCap">Caption</label><textarea id="phCap" style="min-height:64px" placeholder="What is it, and what should you notice?">' + esc(m.caption) + '</textarea></div>' +
        '<div class="row" style="align-items:flex-end"><div class="field" style="flex:1;min-width:150px;margin:0"><label for="phDate">Date taken</label><input id="phDate" type="date" value="' + esc(m.date) + '"></div>' +
        (o.slots ? '<div class="field" style="flex:1;min-width:150px;margin:0"><label for="phSlot">Shows</label><select id="phSlot"><option value="">Other</option>' + o.slots.map(function (x) { return '<option value="' + x.id + '"' + (x.id === m.slot ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></div>' : '') + '</div>' +
        '<div class="row" style="margin-top:14px">' + (o.links && m.link ? '<a class="btn sm" href="' + esc(m.link) + '">Open its page</a>' : '') + '<button type="button" class="btn sm" id="phShare">⬆︎ Save or share</button><button type="button" class="btn sm" id="phDel" style="color:var(--bad)">Delete</button></div>';
      s.querySelector('#phLab').onclick = function () { flush(); mode = mode === 'label' ? '' : 'label'; sel = -1; drawPins(); drawSide(); };
      var qz = s.querySelector('#phQuiz'); if (qz) qz.onclick = function () { flush(); mode = mode === 'quiz' ? '' : 'quiz'; shown = {}; sel = -1; drawPins(); drawSide(); };
      var un = s.querySelector('#phUnpin'); if (un) un.onclick = function () { flush(); m.pins.splice(sel, 1); sel = -1; put(m); drawPins(); drawSide(); };
      s.querySelector('#phCap').onchange = s.querySelector('#phDate').onchange = flush;
      var sl = s.querySelector('#phSlot'); if (sl) sl.onchange = function () { m.slot = sl.value; put(m).then(reindex).then(App.checkBadges); };
      s.querySelector('#phShare').onclick = function () { flush(); share(m); };
      s.querySelector('#phDel').onclick = function () { if (!confirm('Delete this photo from the app? This cannot be undone.')) return; drop([m.id]).then(function () { l.splice(i, 1); if (!l.length) { i = 0; v.innerHTML = ''; return close(); } i = i % l.length; sel = -1; render(); }); };
    }
    render();
  }
  function saveBlob(blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000); }
  function share(m) {
    buffer('full', m.id).then(function (b) {
      var name = ((m.caption || m.where || 'photo').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'photo') + '-' + m.date + '.jpg', f = new File([b], name, { type: 'image/jpeg' });
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f] }).catch(function () {}); else saveBlob(f, name);
    });
  }

  /* ------------------------------------------------ backup: one JSON line of progress, then one line per photo.
     Written and read line by line so a few hundred photos never sit in memory as one string. */
  /* a phone gets the share sheet, where Save to Files is; it must follow a tap, so this is called from a button */
  function saveFile(blob, name) {
    var f = new File([blob], name, { type: blob.type });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [f] })) return navigator.share({ files: [f] }).then(function () { return true; }, function (e) { if (e && e.name === 'AbortError') return false; saveBlob(blob, name); return true; });
    saveBlob(blob, name); return Promise.resolve(true);
  }
  function b64(buf) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result.split(',')[1] || ''); }; r.onerror = function () { rej(r.error); }; r.readAsDataURL(new Blob([buf])); }); }
  function unb64(s) { var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; }
  function backup() {
    var parts = [JSON.stringify({ fieldstation: 2, progress: Store.data }) + '\n'];
    return all().catch(function () { return []; }).then(function (l) {
      return l.reduce(function (p, m) { return p.then(function () { return Promise.all([buffer('full', m.id), buffer('thumb', m.id)]).then(function (r) { return Promise.all([b64(r[0]), b64(r[1])]); }).then(function (r) { parts.push(new Blob([JSON.stringify({ meta: m, full: r[0], thumb: r[1] }) + '\n'])); }); }); }, Promise.resolve()).then(function () { return { blob: new Blob(parts, { type: 'application/json' }), n: l.length }; });
    });
  }
  function eachLine(file, fn) {
    var dec = new TextDecoder(), rest = '', at = 0, STEP = 4 << 20;
    function next() {
      if (at >= file.size) { rest += dec.decode(); return rest.trim() ? fn(rest) : Promise.resolve(); }
      var end = Math.min(file.size, at + STEP);
      return file.slice(at, end).arrayBuffer().then(function (b) {
        at = end; var ls = (rest + dec.decode(b, { stream: true })).split('\n'); rest = ls.pop();
        return ls.reduce(function (p, x) { return p.then(function () { return x.trim() ? fn(x) : null; }); }, Promise.resolve());
      }).then(next);
    }
    return next();
  }
  /* Photos are added to what is here; a photo already present is simply replaced by its own copy. */
  function restore(file) {
    return file.slice(0, 40).text().then(function (head) {
      if (!/^\s*\{"fieldstation":2/.test(head)) return file.text().then(function (t) { Store.importJSON(t); return 0; });
      var first = true, n = 0;
      return eachLine(file, function (line) {
        var j = JSON.parse(line);
        if (first) { first = false; Store.importJSON(JSON.stringify(j.progress)); return Promise.resolve(); }
        forget(j.meta.id); return putAll(j.meta, unb64(j.full), unb64(j.thumb)).then(function () { n++; });
      }).then(function () { return n; });
    }).then(function (n) { return reindex().catch(function () {}).then(function () { return n; }); });
  }

  /* the tally follows what is really in the database, even if the browser has cleared it */
  window.addEventListener('load', function () { reindex().catch(function () {}); });

  return { box: box, hydrate: hydrate, refresh: refresh, all: all, list: list, count: count, hasSlot: hasSlot, view: view, tile: tile, fillThumbs: fillThumbs, wireTiles: wireTiles, removeKey: removeKey, drop: drop, backup: backup, restore: restore, saveBlob: saveBlob, saveFile: saveFile };
})();
