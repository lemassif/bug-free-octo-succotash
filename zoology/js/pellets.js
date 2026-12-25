/* ============================================================
   pellets.js — My pellets: a record for every real owl pellet
   Katie collects, cleans, sorts and rebuilds. Lives under Owls.
   ============================================================ */
window.Pellets = (function () {
  var esc = Media.esc;
  /* per = how many one animal has; pair = count left and right, good for working out how many animals */
  var BONES = [
    { id: 'skull', n: 'Skull', per: 1, pair: 1, d: 'The one that names the animal. Broken backs are normal.' },
    { id: 'jaw', n: 'Lower jaw halves', per: 2, pair: 1, d: 'Splits down the chin in small rodents.' },
    { id: 'scapula', n: 'Shoulder blades', per: 2, pair: 1, d: 'Thin triangle with a ridge down it.' },
    { id: 'humerus', n: 'Humerus (upper arm)', per: 2, pair: 1, d: 'Twisted, with a fin on the shaft.' },
    { id: 'radius', n: 'Radius', per: 2, pair: 1, d: 'The slim forearm bone.' },
    { id: 'ulna', n: 'Ulna', per: 2, pair: 1, d: 'Forearm bone with a hook at the elbow.' },
    { id: 'pelvis', n: 'Pelvis halves', per: 2, pair: 1, d: 'A long loop with a socket for the femur.' },
    { id: 'femur', n: 'Femur (thigh)', per: 2, pair: 1, d: 'A round ball at one end, set to the side.' },
    { id: 'tibia', n: 'Tibia with fibula', per: 2, pair: 1, d: 'Longest leg bone; the two join low down into a narrow bow.' },
    { id: 'neck', n: 'Neck vertebrae', per: 7, d: 'Seven, the same as you and a giraffe. The first is a ring.' },
    { id: 'chest', n: 'Chest vertebrae', per: 13, d: 'About 13, each with a spike on its back.' },
    { id: 'rib', n: 'Ribs', per: 26, d: 'About 13 pairs, fine as thread.' },
    { id: 'low', n: 'Lower back vertebrae', per: 6, d: 'About 6, the biggest, with side wings.' },
    { id: 'sacrum', n: 'Sacrum', per: 1, d: 'Several fused together, between the hips.' },
    { id: 'tail', n: 'Tail vertebrae', per: 0, d: 'Little cylinders. Few in a vole, many in a mouse.' },
    { id: 'foot', n: 'Feet and toes', per: 0, d: 'Dozens. Keep them in a bottle cap.' }
  ];
  var SLOTS = [
    { id: 'whole', icon: '📏', name: 'Whole pellet', hint: 'Beside a ruler, before you touch it' },
    { id: 'site', icon: '🌲', name: 'Where you found it', hint: 'The tree, barn or perch above' },
    { id: 'open', icon: '🥢', name: 'Teased apart', hint: 'Fur and bones as they come out' },
    { id: 'sorted', icon: '🦴', name: 'Clean and sorted', hint: 'By kind, on something dark' },
    { id: 'skull', icon: '💀', name: 'Skull, from above', hint: 'As close as it will focus' },
    { id: 'teeth', icon: '🦷', name: 'Skull, underneath', hint: 'The teeth decide the species' },
    { id: 'layout', icon: '🧩', name: 'Laid out', hint: 'The skeleton before any glue' },
    { id: 'built', icon: '🏆', name: 'Rebuilt skeleton', hint: 'Glued, labelled, finished' }
  ];
  var PINS = ['skull', 'incisors', 'cheek teeth', 'zygomatic arch', 'eye socket', 'lower jaw', 'atlas', 'axis', 'neck vertebrae', 'chest vertebrae', 'lower back vertebrae', 'sacrum', 'tail vertebrae', 'ribs', 'shoulder blade', 'humerus', 'radius', 'ulna', 'forefoot', 'pelvis', 'femur', 'tibia', 'fibula', 'hind foot', 'fur', 'beak', 'insect shell'];
  var OWLS = ['', 'Not sure', 'Great horned owl', 'Barred owl', 'Eastern screech-owl', 'Long-eared owl', 'Short-eared owl', 'Northern saw-whet owl', 'Snowy owl', 'Barn owl', 'A hawk, not an owl'];
  var PREY = ['', 'Vole', 'Mouse', 'Shrew', 'Mole', 'Rat', 'Bird', 'Several kinds', 'Not sure yet'];
  function P() { return Store.data.pellets = Store.data.pellets || []; }
  function key(p) { return 'owls/pellet/' + p.id; }
  function stage(p) { var h = function (s) { return Photos.hasSlot(key(p), s); }; return h('built') ? 'Rebuilt' : h('layout') ? 'Laid out' : h('sorted') || total(p) ? 'Sorting bones' : h('open') ? 'Taken apart' : 'Collected'; }
  function total(p) { var c = p.bones || {}; return Object.keys(c).reduce(function (n, k) { return n + (c[k] || 0); }, 0); }
  /* the fewest animals that could account for these bones: archaeologists call it the MNI */
  function animals(p) { var c = p.bones || {}, best = { n: 0 }; BONES.forEach(function (b) { if (b.pair && c[b.id]) { var n = Math.ceil(c[b.id] / b.per); if (n > best.n) best = { n: n, b: b }; } }); return best; }

  function render(b, args) {
    var p = args[0] && P().filter(function (x) { return x.id === args[0]; })[0]; if (p) return record(b, p);
    var l = P().slice().sort(function (x, y) { return (y.date || '').localeCompare(x.date || '') || y.no - x.no; });
    b.innerHTML = '<div class="row between"><p class="lede" style="margin:0">Your own pellets, from the forest floor to the finished skeleton.</p><button class="btn monarch" id="pNew">＋ Record a pellet</button></div>' +
      (l.length ? '<div class="grid" style="margin-top:14px">' + l.map(function (p) { var a = animals(p); return '<div class="card"><div class="row between"><b>Pellet ' + p.no + '</b><span class="tag ' + (stage(p) === 'Rebuilt' ? 'ok' : '') + '">' + stage(p) + '</span></div><p class="small muted" style="margin:4px 0 8px">' + esc([p.date, p.place, p.owl].filter(Boolean).join(' · ')) + '</p>' + Photos.box(key(p), { strip: true, slots: SLOTS, pins: PINS }) + '<div class="row between" style="margin-top:10px"><span class="small muted">' + total(p) + ' bones' + (a.n ? ', at least ' + a.n + (a.n === 1 ? ' animal' : ' animals') : '') + (p.prey ? ', ' + esc(p.prey.toLowerCase()) : '') + '</span><a class="btn sm" href="#/owls/pellets/' + p.id + '">Open</a></div></div>'; }).join('') + '</div>'
        : '<div class="card" style="margin-top:14px"><h3>Got one on the table?</h3><p style="margin:0">Record it before you open it. The first photograph, whole and beside a ruler, is the only one you can never take again.</p></div>') + guide();
    document.getElementById('pNew').onclick = function () { var r = { id: 'o' + Date.now(), no: P().reduce(function (m, x) { return Math.max(m, x.no || 0); }, 0) + 1, date: Store.today(), place: '', bones: {} }; P().push(r); Store.touch(); Store.save(); App.checkBadges(); location.hash = '#/owls/pellets/' + r.id; };
  }

  function sel(id, label, list, v) { return '<div class="field"><label for="p_' + id + '">' + label + '</label><select id="p_' + id + '" data-f="' + id + '">' + list.map(function (o) { return '<option value="' + esc(o) + '"' + (o === (v || '') ? ' selected' : '') + '>' + esc(o || 'Not noted') + '</option>'; }).join('') + '</select></div>'; }
  function txt(p, id, label, ph) { return '<div class="field"><label for="p_' + id + '">' + label + '</label><input id="p_' + id + '" data-f="' + id + '" value="' + esc(p[id] || '') + '" placeholder="' + esc(ph) + '"></div>'; }
  function record(b, p) {
    p.bones = p.bones || {};
    b.innerHTML = '<p><a href="#/owls/pellets">← My pellets</a></p><h2 style="margin-top:0">Pellet ' + p.no + '</h2>' +
      Photos.box(key(p), { title: 'From pellet to skeleton', where: 'Owl pellet ' + p.no, link: '#/owls/pellets/' + p.id, hint: 'One photo at each stage. Tap any of them to pin the bone names, then quiz yourself.', slots: SLOTS, pins: PINS }) +
      '<div class="card" style="margin-top:14px"><h3>The find</h3><div class="fz-form"><div class="field"><label for="p_date">Date found</label><input type="date" id="p_date" data-f="date" value="' + esc(p.date) + '"></div>' + txt(p, 'place', 'Place', 'under the white pines, Rice Creek') + sel('owl', 'Which owl, do you think?', OWLS, p.owl) + txt(p, 'size', 'Length and width', '4 cm x 2 cm') + sel('prey', 'What it had eaten', PREY, p.prey) + '<div class="field wide"><label for="p_notes">Notes</label><textarea id="p_notes" data-f="notes" placeholder="What gave the prey away? What is missing or broken?">' + esc(p.notes || '') + '</textarea></div></div></div>' +
      '<h2>Bone count</h2><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))"><div class="card">' + BONES.map(function (x) { return '<div class="bn"><div><b class="small">' + esc(x.n) + '</b>' + (x.per ? ' <span class="small muted">of ' + x.per + '</span>' : '') + '<br><span class="small muted">' + esc(x.d) + '</span></div><button type="button" class="btn" data-b="' + x.id + '" data-s="-1" aria-label="One fewer: ' + esc(x.n) + '">−</button><output id="n_' + x.id + '">0</output><button type="button" class="btn" data-b="' + x.id + '" data-s="1" aria-label="One more: ' + esc(x.n) + '">+</button></div>'; }).join('') + '</div>' +
      '<div><div class="card"><h3>What you have so far</h3><div class="studio-stage" style="touch-action:auto">' + skeleton() + '</div><p class="small muted" style="margin:8px 0 0"><b>Orange:</b> some found. <b>White, green edge:</b> enough for one animal. A flat layout like this, seen from above, is also the easiest way to mount one on card.</p></div><div class="card" style="margin-top:14px"><h3>How many animals?</h3><p id="pMni" style="margin:0"></p></div></div></div>' + guide() +
      '<p class="row" style="margin-top:16px"><button type="button" class="btn sm" id="pDel" style="color:var(--bad)">Delete this pellet</button></p>';
    b.querySelectorAll('[data-f]').forEach(function (i) { i.addEventListener(i.tagName === 'SELECT' || i.type === 'date' ? 'change' : 'input', function () { p[i.getAttribute('data-f')] = i.value; Store.touch(); Store.save(); }); });
    b.querySelectorAll('[data-s]').forEach(function (x) { x.onclick = function () { var id = x.getAttribute('data-b'); p.bones[id] = Math.max(0, (p.bones[id] || 0) + +x.getAttribute('data-s')); Store.touch(); Store.save(); show(); }; });
    function show() {
      BONES.forEach(function (x) { var n = p.bones[x.id] || 0; document.getElementById('n_' + x.id).textContent = n; b.querySelectorAll('.bone[data-k="' + x.id + '"]').forEach(function (e) { e.setAttribute('class', 'bone' + (n && n >= (x.per || 1) ? ' full' : n ? ' some' : '')); }); });
      var a = animals(p);
      document.getElementById('pMni').innerHTML = a.n ? '<b>At least ' + a.n + '.</b> You have ' + p.bones[a.b.id] + ' × ' + esc(a.b.n.toLowerCase()) + ', and one animal has ' + a.b.per + '. Archaeologists use the same reasoning on ancient bones and call it the minimum number of individuals. Sorting lefts from rights can push it higher.' : 'Count skulls, jaws or any paired bone and this works out the smallest number of animals they could have come from.';
    }
    document.getElementById('pDel').onclick = function () { var n = Photos.count(key(p)); if (!confirm('Delete pellet ' + p.no + (n ? ' and its ' + n + (n === 1 ? ' photo' : ' photos') : '') + '? This cannot be undone.')) return; Store.data.pellets = P().filter(function (x) { return x.id !== p.id; }); Store.save(); Photos.removeKey(key(p)).catch(function () {}).then(function () { location.hash = '#/owls/pellets'; }); };
    show();
  }

  /* a small rodent laid flat, seen from above, head to the left; every piece carries its bone id */
  function skeleton() {
    var s = '', B = function (k, d) { s += '<path class="bone" data-k="' + k + '" d="' + d + '"/>'; }, R = function (k, x, y, w, h, r) { s += '<rect class="bone" data-k="' + k + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (r || 2) + '"/>'; };
    /* a long bone from a to b with knobbed ends */
    var L = function (k, a, b, w) { var dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy), ang = Math.atan2(dy, dx) * 180 / Math.PI, h = w * .9; s += '<path class="bone" data-k="' + k + '" transform="translate(' + a[0] + ' ' + a[1] + ') rotate(' + ang.toFixed(1) + ')" d="M0 ' + -h + ' Q -4 0 0 ' + h + ' Q ' + w * 1.6 + ' ' + w * .4 + ' ' + n * .3 + ' ' + w * .45 + ' L ' + n * .7 + ' ' + w * .45 + ' Q ' + (n - w * 1.6) + ' ' + w * .4 + ' ' + n + ' ' + h + ' Q ' + (n + 4) + ' 0 ' + n + ' ' + -h + ' Q ' + (n - w * 1.6) + ' ' + -w * .4 + ' ' + n * .7 + ' ' + -w * .45 + ' L ' + n * .3 + ' ' + -w * .45 + ' Q ' + w * 1.6 + ' ' + -w * .4 + ' 0 ' + -h + ' Z"/>'; };
    var i, x;
    for (i = 0; i < 13; i++) { x = 204 + i * 11; var len = 34 + Math.sin((i + 1) / 14 * Math.PI) * 20; [-1, 1].forEach(function (d) { s += '<path class="bone" data-k="rib" style="stroke-width:1" d="M' + x + ' ' + (160 + d * 7) + ' q 16 ' + d * len * .5 + ' 2 ' + d * len + ' l 3 0 q 15 ' + -d * len * .5 + ' -1 ' + -d * len + ' Z"/>'; }); }
    B('skull', 'M24 160 C 30 146 58 144 74 134 C 98 122 128 132 134 148 L 134 172 C 128 188 98 198 74 186 C 58 176 30 174 24 160 Z');
    s += '<g fill="#6b5436" opacity=".55"><ellipse cx="78" cy="146" rx="10" ry="6"/><ellipse cx="78" cy="174" rx="10" ry="6"/></g><path d="M20 156 l8 1 v6 l-8 1 z" fill="#e0862c"/>';
    B('jaw', 'M30 236 C 46 226 74 226 98 218 L 104 210 L 108 222 L 116 226 L 104 236 C 80 244 50 246 30 240 Z'); B('jaw', 'M30 86 C 46 96 74 96 98 104 L 104 112 L 108 100 L 116 96 L 104 86 C 80 78 50 76 30 82 Z');
    for (i = 0; i < 7; i++) R('neck', 138 + i * 8.6, 153, 7, 14);
    for (i = 0; i < 13; i++) R('chest', 200 + i * 11, 153, 9, 14);
    for (i = 0; i < 6; i++) B('low', 'M' + (344 + i * 14) + ' 152 h 11 v 16 h -11 z m 1 -1 l -5 -9 h 5 l 5 9 z m 0 18 l -5 9 h 5 l 5 -9 z');
    B('sacrum', 'M429 149 L 470 154 L 470 166 L 429 171 Z');
    for (i = 0; i < 12; i++) R('tail', 474 + i * 11.4, 157 + i * .12, 9.6, 6 - i * .24, 2);
    [1, -1].forEach(function (d) {
      var y = function (v) { return 160 + d * v; };
      B('scapula', 'M196 ' + y(26) + ' L 244 ' + y(20) + ' L 238 ' + y(42) + ' Z');
      L('humerus', [194, y(32)], [174, y(70)], 5); L('radius', [170, y(76)], [142, y(104)], 3); L('ulna', [178, y(78)], [148, y(110)], 3.4);
      for (var k = 0; k < 4; k++) R('foot', 128 + k * 5, y(112 + k * 3) - 1.5, 10, 3, 1.5);
      B('pelvis', 'M414 ' + y(14) + ' L 446 ' + y(16) + ' Q 476 ' + y(16) + ' 484 ' + y(30) + ' Q 466 ' + y(38) + ' 446 ' + y(26) + ' L 414 ' + y(20) + ' Z');
      L('femur', [446, y(30)], [404, y(66)], 6); L('tibia', [404, y(72)], [462, y(104)], 4.6);
      s += '<path class="bone" data-k="tibia" d="M412 ' + y(84) + ' Q 428 ' + y(102) + ' 446 ' + y(99) + ' l 1 ' + d * 2 + ' Q 426 ' + y(106) + ' 410 ' + y(86) + ' Z"/>';
      for (k = 0; k < 4; k++) R('foot', 468 + k * 2, y(104 + k * 5) - 1.5, 26, 3, 1.5);
    });
    return '<svg viewBox="0 20 620 284" role="img" aria-label="Skeleton of a small rodent, coloured by the bones you have counted"><rect y="20" width="620" height="284" fill="#23302a"/>' + s + '</svg>';
  }

  function guide() {
    return '<h2>How to do it well</h2><div class="grid"><div class="card"><h3>Collect and open</h3><ul class="small"><li>Look under dense conifers, barn beams and big lone trees: grey, furry, no smell of dung, whitewash nearby.</li><li><b>Do not flush the owl</b> to get at its pellets, least of all in winter. Come back when it is gone, and never post a roost online.</li><li><b>Assume every pellet carries Salmonella.</b> That is the CDC’s advice. In 2001 pellets from one captive owl led to 40 cases at two schools, most of them where the work was done on a lunch table.</li><li>Audubon’s advice is to wrap a wild one in foil and bake it before opening. School suppliers use dry heat, one of them 250 °F for at least four hours. There is no tested recipe for a home oven, so treat a baked pellet as cleaner, not sterile.</li><li>Gloves from the moment you pick it up. Never work in the kitchen or on a table used for meals. Disinfect the surface and tools, then wash your hands. Mist a dry pellet with water first so you do not breathe the dust.</li><li>Soak in warm water for an hour, or work dry with two needles. Go slowly round the skull.</li></ul></div>' +
      '<div class="card"><h3>Clean</h3><ul class="small"><li>Rinse in a fine strainer over a tub, so toe bones are not lost. Keep both for pellets only, and stay out of the kitchen sink.</li><li>Tease the last fur off with a soft wet brush.</li><li>To whiten: 3% hydrogen peroxide for 5 to 10 minutes, then air-dry. More is not better.</li><li>No bleach and no boiling. Both make bone chalky, and it flakes for years afterwards.</li><li>Dry a full day before any glue.</li></ul></div>' +
      '<div class="card"><h3>Rebuild</h3><ol class="small"><li>Sort by kind on dark cloth. Then split pairs into left and right: they are mirror images.</li><li>If there are two animals, keep bones of matching size together.</li><li>Lay out everything first, spine down the middle, largest vertebrae at the small of the back. Photograph it.</li><li>Glue with a dot of white glue on a toothpick, spine first, then hips and shoulders, limbs last. White glue lets go in water, so mistakes can be undone.</li><li>Missing bones are normal. Leave the gap or draw it in; do not borrow without saying so on the label.</li><li>Label: date, place, owl, prey, your name.</li></ol></div></div>' +
      '<h2>Who was dinner? Read the skull</h2><div class="card"><ol><li><b>A beak, or hollow, paper-light bones?</b> A bird.</li><li><b>Two long curved front teeth, then a gap?</b> A rodent. Look at the cheek teeth: flat tops with zigzag edges are a <b>vole</b>; rounded bumps are a <b>mouse</b>, or a <b>rat</b> if the skull is over about 3.5 cm (a young rat’s is smaller).</li><li><b>No gap, a row of sharp little teeth?</b> An insect-eater. Dark red tips are a <b>shrew</b>. No red, a skull about 3 cm or longer and a broad paddle of an upper arm bone: a <b>mole</b>.</li></ol><p class="small muted" style="margin:0">Practise first in the <a href="#/owls/pellet">Pellet lab</a>. Which prey turns up most, pellet after pellet, is real data about what lives in that field.</p></div>' +
      '<div class="callout owl"><b>The law, briefly.</b> The US Fish &amp; Wildlife Service does not treat owl pellets as protected, as long as you do not disturb the bird or its nest. Feathers are different: keeping one from an owl, even found on the ground, is illegal without a permit. Photograph it and leave it.</div>' +
      '<p class="row"><a class="btn sm" href="https://www.birds.cornell.edu/k12/bone-identification" target="_blank" rel="noopener">Bone identification, Cornell Lab ↗</a><a class="btn sm" href="https://www.audubon.org/magazine/owl-pellet-explained" target="_blank" rel="noopener">Pellets explained, Audubon ↗</a><a class="btn sm" href="https://mammal.org.uk/blog/2023/10/behind-the-lens-a-photographic-guide-to-small-mammal-bones-in-barn-owl-pellets" target="_blank" rel="noopener">Photo guide to the bones, Mammal Society (UK) ↗</a><a class="btn sm" href="https://www.fws.gov/lab/featheratlas/feathers-and-the-law.php" target="_blank" rel="noopener">Feathers and the law ↗</a></p>' +
      '<h2>Watch it done</h2>' + Media.videoGrid(VIDEOS.pellets);
  }
  return { render: render, BONES: BONES, SLOTS: SLOTS };
})();
