/* ============================================================
   myphotos.js — My Photos: every picture from every section in
   one place, filterable, with a plain statement of where they live.
   ============================================================ */
(function () {
  var esc = Media.esc;
  function mb(n) { return n > 1e9 ? (n / 1e9).toFixed(1) + ' GB' : Math.max(0.1, n / 1e6).toFixed(1) + ' MB'; }
  function render(el, args) {
    var pick = args[0] || '';
    el.innerHTML = '<section class="hero"><h1>My Photos</h1><p class="lede">Every photograph you have added, from every section. Open one to caption it, pin names on the parts, or quiz yourself on your own specimen.</p></section><div id="phAll"><p class="muted small">Opening your photos…</p></div>';
    var b = document.getElementById('phAll');
    Photos.all().then(function (l) {
      if (!document.body.contains(b)) return;
      var groups = {}; l.forEach(function (m) { var g = m.key.split('/')[0]; groups[g] = (groups[g] || 0) + 1; });
      var secs = App.sections().filter(function (s) { return groups[s.id]; });
      var shown = pick ? l.filter(function (m) { return m.key.split('/')[0] === pick; }) : l;
      var by = {}, order = []; shown.forEach(function (m) { var k = m.where || 'Photos'; if (!by[k]) { by[k] = []; order.push(k); } by[k].push(m); });
      b.innerHTML = (l.length ? '<div class="chips" style="margin-bottom:14px"><a class="chip ' + (pick ? '' : 'on') + '" href="#/photos" style="text-decoration:none">All ' + l.length + '</a>' + secs.map(function (s) { return '<a class="chip ' + (pick === s.id ? 'on' : '') + '" href="#/photos/' + s.id + '" style="text-decoration:none">' + s.icon + ' ' + esc(s.title) + ' ' + groups[s.id] + '</a>'; }).join('') + '</div>' +
        order.map(function (k) { return '<h3 style="margin:18px 0 8px">' + esc(k) + '</h3><div class="ph-grid">' + by[k].map(Photos.tile).join('') + '</div>'; }).join('')
        : '<div class="card"><h3>No photos yet</h3><p>There is a photo panel at the bottom of every section. The two built for collecting are <a href="#/fungi">Fungi &amp; Mushrooms</a> and <a href="#/owls/pellets">My pellets</a>.</p></div>') +
        '<h2>Keeping them safe</h2><div class="card small"><p id="phSize">' + (l.length ? l.length + ' photos, about ' + mb(l.reduce(function (n, m) { return n + (m.size || 0); }, 0)) + ', stored on this device.' : 'Photos are stored on this device.') + ' They are not uploaded, and they do not appear on your other devices by themselves.</p>' +
        '<h3>Set up once, on an iPhone</h3><ol><li>Open this page in <b>Safari</b>.</li><li>Tap <b>Share</b>. If you do not see it, tap the page menu button first.</li><li>Tap <b>Add to Home Screen</b>, turn on <b>Open as Web App</b>, tap <b>Add</b>.</li><li>From now on open Field Station only from that icon. Safari can clear a website after about a week without a visit, and it does not share photos with the icon.</li></ol>' +
        '<p><b>Already have photos in Safari?</b> Export a backup there first. Then open the icon and use ⚙︎, Import backup, before you add anything new.</p>' +
        '<h3>Every photo</h3><ol><li>Take it with the <b>iPhone Camera</b>, so the original is in your photo library.</li><li>Open Field Station from its icon and tap <b>Choose photos</b>, or a box marked ＋ add.</li><li>Leave the original where it is.</li></ol>' +
        '<h3>After each outing</h3><ol><li>Tap <b>Export backup file</b> below, then <b>Save the backup</b>.</li><li>Choose <b>Save to Files</b>, <b>iCloud Drive</b>, <b>Save</b>.</li></ol>' +
        '<p>Do not delete the icon, clear website data or use a private window: each one loses whatever is not backed up.</p>' +
        '<div class="row"><button class="btn primary sm" id="phBack">⬇︎ Export backup file</button></div></div>';
      order.forEach(function (k, i) { Photos.wireTiles(b.querySelectorAll('.ph-grid')[i], by[k], { links: true }); });
      Photos.fillThumbs(b);
      document.getElementById('phBack').onclick = App.exportBackup;
    }).catch(function () { b.innerHTML = '<div class="card"><p>Photos cannot be stored in this browser window. A private or incognito window blocks it; open the app in a normal one.</p></div>'; });
  }
  App.register({ id: 'photos', title: 'My Photos', icon: '📷', blurb: 'Every photograph you have added, from every section, with captions, labels and a self-quiz.', photos: null, render: render });
})();
