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
        '<ul><li><b>They are only as safe as this browser.</b> Clearing website data deletes them. Keep the originals in your camera roll.</li><li><b>On an iPhone or iPad, use the Home Screen icon.</b> Safari can clear a website’s stored data after about a week without a visit; an app on the Home Screen keeps its own storage. The two do not share, so pick one and stay with it.</li><li><b>Back up.</b> The file includes every photo and everything else in the app.</li></ul>' +
        '<div class="row"><button class="btn primary sm" id="phBack">⬇︎ Export backup file</button></div></div>';
      order.forEach(function (k, i) { Photos.wireTiles(b.querySelectorAll('.ph-grid')[i], by[k], { links: true }); });
      Photos.fillThumbs(b);
      document.getElementById('phBack').onclick = App.exportBackup;
    }).catch(function () { b.innerHTML = '<div class="card"><p>Photos cannot be stored in this browser window. A private or incognito window blocks it; open the app in a normal one.</p></div>'; });
  }
  App.register({ id: 'photos', title: 'My Photos', icon: '📷', blurb: 'Every photograph you have added, from every section, with captions, labels and a self-quiz.', photos: null, render: render });
})();
