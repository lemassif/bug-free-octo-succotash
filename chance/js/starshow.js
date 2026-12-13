/* ============================================================
   starshow.js: the Star Show (🌌 tile)

   A 60-second 3D show in Zoe's voice: a red supergiant collapses,
   explodes as a supernova and leaves a black hole with a glowing
   disk of gas. Then the camera is his: drag to look around, pinch
   to zoom, tap a star to hear its name, its distance from Earth and
   a fun fact.

   Everything a child might ask to change (words, colors, stars)
   lives in data/starshow.js. This file is the engine.

   three.js is the copy already in the repo (../three.module.min.js),
   loaded the first time the tile is opened and cached by sw.js, so
   the show works offline like the rest of the app.

   The narration goes through Voice.say, so it uses the same voice,
   speed, mute and Stop as every other screen. The show's clock
   waits at the start of a line while the line before it is still
   being said, so the pictures never get ahead of the words.
   ============================================================ */

window.StarShow = (function () {

  var D = window.STARSHOW;
  var THREE = null, loading = null;
  var box = null, ui = {}, built = false, raf = 0;
  var renderer, scene, cam, parts = {}, targets = [];
  var mode = 'intro', T = 0, li = 0, boomed = false, last = 0, idle = 0;
  var sph = null, picked = null, ac = null;
  var LEN = 60, BOOM = 27;

  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }
  function button(em, label, cls, fn) {
    var b = el('button', 'ss-btn ' + (cls || ''));
    if (em) b.appendChild(el('span', 'em', em));
    b.appendChild(el('span', null, label));
    b.addEventListener('click', fn);
    return b;
  }
  var clamp = function (x, a, b) { a = a == null ? 0 : a; b = b == null ? 1 : b; return Math.min(b, Math.max(a, x)); };
  var ease = function (x) { x = clamp(x); return x * x * (3 - 2 * x); };
  var lerp = function (a, b, k) { return a + (b - a) * k; };
  var R = Math.random;
  function childName() { return (window.Progress && Progress.data && Progress.data.name) || 'space explorer'; }
  function lineText(i) { return D.lines[i].text.replace(/\{name\}/g, childName()); }

  /* ------------------------------ page ------------------------------ */
  function buildUI() {
    box.innerHTML = '';
    ui.canvas = el('canvas', 'ss-canvas');
    ui.canvas.setAttribute('aria-label', '3D view of space');
    ui.flash = el('div', 'ss-flash');
    ui.labels = el('div', 'ss-labels');

    ui.intro = el('div', 'ss-intro');
    var inner = el('div', 'ss-intro-in');
    inner.appendChild(el('div', 'ss-intro-em', '🌌'));
    inner.appendChild(el('h3', null, D.title));
    inner.appendChild(el('p', null, D.sub));
    ui.play = button('▶️', 'Play the show', 'ss-play', play);
    ui.status = el('p', 'ss-status');
    inner.appendChild(ui.play);
    inner.appendChild(ui.status);
    ui.intro.appendChild(inner);

    ui.cap = el('div', 'ss-cap');
    ui.prog = el('div', 'ss-prog');
    ui.bar = el('i');
    ui.prog.appendChild(ui.bar);
    ui.skip = button('⏭️', 'Skip to the stars', 'ss-skip', function () { toExplore(true); });

    ui.hint = el('div', 'ss-hint');
    ui.hint.appendChild(el('b', null, D.explore.hint));
    ui.hint.appendChild(el('span', null, D.explore.help));
    ui.tools = el('div', 'ss-tools');
    ui.tools.appendChild(button('🔁', 'Watch again', 'ss-again', play));
    ui.tools.appendChild(button('💡', 'My idea for Claude', 'ss-idea', function () {
      if (window.Ideas) Ideas.open('Star Show');
    }));

    ui.card = el('div', 'ss-card');
    ui.cardX = button(null, '✖️', 'ss-x', closeCard);
    ui.cardX.setAttribute('aria-label', 'Close');
    ui.cn = el('h3'); ui.ck = el('div', 'ss-kind'); ui.cd = el('div', 'ss-dist');
    ui.cl = el('div', 'ss-light'); ui.cf = el('p', 'ss-fact');
    ui.again = button('🔊', 'Hear it again', '', function () { if (picked) speak(picked.speak, true); });
    [ui.cardX, ui.cn, ui.ck, ui.cd, ui.cl, ui.cf, ui.again].forEach(function (n) { ui.card.appendChild(n); });
    ui.card.appendChild(el('small', null, 'A light-year is how far light travels in one year: about 6 trillion miles.'));

    [ui.canvas, ui.flash, ui.labels, ui.intro, ui.prog, ui.skip, ui.cap, ui.hint, ui.tools, ui.card]
      .forEach(function (n) { box.appendChild(n); });
    bindPointer();
  }

  function show(node, on) { node.hidden = !on; }
  function setMode(m) {
    mode = m;
    show(ui.intro, m === 'intro');
    show(ui.prog, m === 'show'); show(ui.skip, m === 'show');
    show(ui.hint, m === 'explore'); show(ui.tools, m === 'explore');
    if (m !== 'explore') closeCard();
    if (m !== 'show') ui.cap.hidden = true;
  }

  /* ----------------------------- three.js --------------------------- */
  function loadThree() {
    if (THREE) return Promise.resolve(THREE);
    if (!loading) {
      var url = new URL('../three.module.min.js', location.href).href;
      loading = import(url).then(function (m) { THREE = m; return m; });
      loading.catch(function () { loading = null; });
    }
    return loading;
  }

  function col(hex) { return new THREE.Color(hex); }
  function grad(stops, size) {
    var c = document.createElement('canvas'); c.width = c.height = size;
    var g = c.getContext('2d'), r = size / 2, gr = g.createRadialGradient(r, r, 0, r, r, r);
    stops.forEach(function (s) { gr.addColorStop(s[0], 'rgba(255,255,255,' + s[1] + ')'); });
    g.fillStyle = gr; g.fillRect(0, 0, size, size);
    var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  function surface(hex) {
    var c = document.createElement('canvas'); c.width = 512; c.height = 256;
    var g = c.getContext('2d'); g.fillStyle = hex; g.fillRect(0, 0, 512, 256);
    for (var i = 0; i < 420; i++) {
      var x = R() * 512, y = R() * 256, r = 6 + R() * 30, hot = R() < .5, gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, hot ? 'rgba(255,200,90,.55)' : 'rgba(60,10,2,.45)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  function sprite(tex, color, scale, opacity, depthTest) {
    var s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex, color: col(color), transparent: true, opacity: opacity == null ? 1 : opacity,
      blending: THREE.AdditiveBlending, depthWrite: false, depthTest: depthTest !== false
    }));
    s.scale.setScalar(scale); return s;
  }
  function cloud(n, fn, size, att, opacity) {
    var P = new Float32Array(n * 3), C = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) { var v = fn(i); P.set(v.slice(0, 3), i * 3); C.set(v.slice(3), i * 3); }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    var p = new THREE.Points(g, new THREE.PointsMaterial({
      size: size, map: parts.dot, vertexColors: true, transparent: true, opacity: opacity == null ? 1 : opacity,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: att
    }));
    p.frustumCulled = false; return p;
  }
  var gauss = function () { return (R() + R() + R() - 1.5) / 1.5; };
  var dir = function () { var u = R() * 2 - 1, a = R() * 6.2832, s = Math.sqrt(1 - u * u); return [s * Math.cos(a), u, s * Math.sin(a)]; };
  var rgb = function (hex, k) { var c = col(hex); k = k == null ? 1 : k; return [c.r * k, c.g * k, c.b * k]; };

  function buildScene() {
    var C = D.colors, pr = Math.min(window.devicePixelRatio || 1, 2);
    renderer = new THREE.WebGLRenderer({ canvas: ui.canvas, antialias: true });
    renderer.setPixelRatio(pr);
    scene = new THREE.Scene();
    scene.background = col(C.sky);
    cam = new THREE.PerspectiveCamera(60, 1, .1, 7000);
    sph = new THREE.Spherical();
    var add = function (o) { scene.add(o); return o; };

    parts.dot = grad([[0, 1], [.2, .85], [.5, .2], [1, 0]], 64);
    parts.soft = grad([[0, .9], [.25, .4], [.6, .08], [1, 0]], 256);
    parts.ring = grad([[0, 0], [.5, 0], [.6, 1], [.68, .35], [.85, .05], [1, 0]], 256);
    var tints = ['#ffffff', '#ffffff', '#b8c8ff', '#ffe6b8', '#ffb080'];

    // far stars
    [[5200, 1.4, .85], [700, 2.6, 1]].forEach(function (s) {
      add(cloud(s[0], function () {
        var d = dir(), r = 2000 + R() * 1600;
        return [d[0] * r, d[1] * r, d[2] * r].concat(rgb(tints[Math.floor(R() * tints.length)], s[2] * (.45 + R() * .55)));
      }, s[1] * pr, false));
    });

    // a spiral galaxy
    parts.GC = new THREE.Vector3(-650, 180, -1500);
    var galaxy = add(new THREE.Group());
    galaxy.position.copy(parts.GC); galaxy.rotation.set(1.1, 0, .35);
    parts.arms = cloud(20000, function (i) {
      var arm = i % 3, r = Math.pow(R(), 1.7) * 520, a = arm * 2.094 + r * .011 + gauss() * .35 * (1 - r / 700), core = r < 70;
      var c = core ? C.galaxyCore : (R() < .08 ? C.galaxySpots : C.galaxyArms);
      return [Math.cos(a) * r + gauss() * 8, gauss() * (core ? 25 : 8), Math.sin(a) * r + gauss() * 8].concat(rgb(c, .35 + R() * .6));
    }, 2.2 * pr, false, .9);
    galaxy.add(parts.arms);
    galaxy.add(sprite(parts.soft, C.galaxyCore, 380, .9));

    // colored clouds of gas far away
    var spots = [[-1300, 400, -1900, 1500, .17], [1500, -300, -1300, 1400, .14], [900, 600, 1700, 1600, .13],
                 [-1700, -500, 900, 1400, .13], [200, -900, -2000, 1200, .09], [1700, 700, 300, 1300, .12]];
    spots.forEach(function (s, i) {
      var sp = add(sprite(parts.soft, C.nebulas[i % C.nebulas.length], s[3], s[4]));
      sp.position.set(s[0], s[1], s[2]);
    });

    // the red supergiant
    parts.giant = add(new THREE.Mesh(new THREE.SphereGeometry(20, 64, 48), new THREE.MeshBasicMaterial({ map: surface(C.giant) })));
    parts.corona = add(sprite(parts.soft, C.giantGlow, 125, .95));
    parts.core = add(sprite(parts.soft, '#ffffff', 0, 1));
    parts.cGlow = col(C.giantGlow); parts.cCollapse = col(C.collapseGlow);

    // the supernova
    var EN = 9000; parts.EN = EN; parts.eDir = new Float32Array(EN * 3); parts.eSpd = new Float32Array(EN);
    parts.blast = add(cloud(EN, function (i) {
      var d = dir(); parts.eDir.set(d, i * 3); parts.eSpd[i] = .3 + Math.pow(R(), .6) * .95;
      return [0, 0, 0].concat(rgb(C.blast[Math.floor(R() * C.blast.length)]));
    }, 3.2, true));
    parts.flash = add(sprite(parts.soft, '#ffffff', 0, 1, false));
    parts.shock = add(sprite(parts.ring, C.shockwave, 0, 1));

    // the black hole
    parts.bh = add(new THREE.Group());
    parts.hole = new THREE.Mesh(new THREE.SphereGeometry(6, 48, 32), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    parts.bh.add(parts.hole);
    var DN = 7000; parts.DN = DN; parts.dR = new Float32Array(DN); parts.dA = new Float32Array(DN); parts.dY = new Float32Array(DN);
    var inner = col(C.diskInner), outer = col(C.diskOuter);
    parts.disk = cloud(DN, function (i) {
      var r = 8.5 + Math.pow(R(), 1.6) * 42; parts.dR[i] = r; parts.dA[i] = R() * 6.2832; parts.dY[i] = gauss() * .5 * (r / 18);
      var k = clamp((r - 8.5) / 40), b = lerp(1, .5, k), c = inner.clone().lerp(outer, k);
      return [0, 0, 0, c.r * b, c.g * b, c.b * b];
    }, 1.3, true, .9);
    var tilt = new THREE.Group(); tilt.rotation.x = .28; tilt.add(parts.disk); parts.bh.add(tilt);
    parts.photon = sprite(parts.ring, C.photonRing, 21, 1, false); parts.bh.add(parts.photon);
    parts.halo = sprite(parts.ring, C.halo, 46, .45, false); parts.bh.add(parts.halo);

    // the stars he can tap, spread in a band around the show
    targets = D.stars.map(function (s, i, all) {
      var a = i / all.length * 6.2832 + .4, e = ((i * 7) % 5 - 2) * .24, r = 225 + (i % 3) * 45;
      var p = new THREE.Vector3(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r);
      var t = { name: s.name, kind: s.kind, fact: s.fact, p: p, galaxy: !!s.galaxy, i: i };
      if (s.galaxy) {
        t.o = add(sprite(parts.soft, s.color, 1, .9)); t.o.scale.set(46, 16, 1); t.o.material.rotation = .5;
        t.g = add(sprite(parts.dot, '#ffe6c0', 10, .8));
      } else {
        t.o = add(sprite(parts.dot, s.color, s.size || 12));
        t.g = add(sprite(parts.soft, s.color, (s.size || 12) * 3, .35));
      }
      t.o.position.copy(p); t.g.position.copy(p);
      t.where = (s.about ? 'About ' : '') + s.ly + ' light-years away';
      t.light = 'Its light takes ' + (s.about ? 'about ' : '') + s.ly + ' years to reach Earth.';
      return t;
    });
    var B = D.blackHole;
    targets.push({ name: B.name, label: 'Black hole', kind: B.kind, where: B.where, light: B.light, fact: B.fact, p: new THREE.Vector3(), hole: true });
    targets.forEach(function (t) {
      t.speak = t.hole ? t.name + '. ' + t.fact : t.name + '. ' + t.where + '. ' + t.fact;
      t.el = el('div', 'ss-lbl', t.label || t.name);
      ui.labels.appendChild(t.el);
    });
    parts.sel = add(sprite(parts.ring, '#ffffff', 0, .9, false));

    // the camera's path through the show: [time, where it is, what it looks at]
    var O = [0, 0, 0], G = parts.GC.toArray();
    var K = [[0, [60, 30, 520], G], [7, [30, 22, 230], [-200, 60, -450]], [11, [10, 14, 105], O], [17, [78, 22, 62], O],
             [26, [38, 10, 48], O], [30, [70, 25, 150], O], [36, [110, 45, 210], O], [44, [24, 12, 72], O],
             [53, [-48, 16, 42], O], [60, [0, 150, 340], O]];
    parts.K = K;
    parts.posC = new THREE.CatmullRomCurve3(K.map(function (k) { return new THREE.Vector3().fromArray(k[1]); }), false, 'centripetal');
    parts.tgtC = new THREE.CatmullRomCurve3(K.map(function (k) { return new THREE.Vector3().fromArray(k[2]); }), false, 'centripetal');
    parts.tgt = new THREE.Vector3(); parts.pv = new THREE.Vector3();
  }

  function resize() {
    if (!renderer) return;
    var w = ui.canvas.clientWidth || innerWidth, h = ui.canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  }
  function pathU(t) {
    var K = parts.K;
    for (var i = 0; i < K.length - 1; i++) if (t < K[i + 1][0]) return (i + (t - K[i][0]) / (K[i + 1][0] - K[i][0])) / (K.length - 1);
    return 1;
  }

  /* --------------------------- the show ----------------------------- */
  function speak(text, cut) {
    if (cut) Voice.stop();
    return Voice.say(text);
  }
  function runLines() {
    while (li < D.lines.length && D.lines[li].at <= T) {
      var text = lineText(li);
      ui.cap.textContent = text; ui.cap.hidden = false;
      speak(text);
      li++;
    }
  }
  function play() {
    if (!renderer) return;
    Voice.stop();
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; } }
    if (ac && ac.state === 'suspended') ac.resume();
    T = 0; li = 0; boomed = false; picked = null;
    setMode('show');
    ui.cap.textContent = '';
    runLines();
  }
  function boom() {
    if (!ac || (Voice.isMuted && Voice.isMuted())) return;
    try {
      var n = ac.sampleRate * 4, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = (R() * 2 - 1) * Math.pow(1 - i / n, 2.5);
      var s = ac.createBufferSource(); s.buffer = b;
      var f = ac.createBiquadFilter(); f.type = 'lowpass';
      f.frequency.setValueAtTime(1600, ac.currentTime);
      f.frequency.exponentialRampToValueAtTime(70, ac.currentTime + 3.5);
      var g = ac.createGain(); g.gain.value = .5;
      s.connect(f); f.connect(g); g.connect(ac.destination); s.start();
    } catch (e) {}
  }
  function toExplore(skipped) {
    if (skipped) Voice.stop();
    T = Math.max(T, LEN); boomed = true;
    setMode('explore');
    sph.setFromVector3(cam.position);
    if (skipped) sph.set(370, 1.15, 0);
    idle = 0;
  }

  /* ----------------------- look around and tap ---------------------- */
  function bindPointer() {
    var ptrs = new Map(), moved = 0, pinch0 = 1, cv = ui.canvas;
    var pd = function () { var v = Array.from(ptrs.values()); return Math.hypot(v[0][0] - v[1][0], v[0][1] - v[1][1]) || 1; };
    cv.addEventListener('pointerdown', function (e) {
      try { cv.setPointerCapture(e.pointerId); } catch (x) {}
      ptrs.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; idle = 0;
      if (ptrs.size === 2) pinch0 = pd();
    });
    cv.addEventListener('pointermove', function (e) {
      if (!ptrs.has(e.pointerId)) return;
      var p = ptrs.get(e.pointerId), dx = e.clientX - p[0], dy = e.clientY - p[1];
      ptrs.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy); idle = 0;
      if (mode !== 'explore') return;
      if (ptrs.size === 1) { sph.theta -= dx * .005; sph.phi = clamp(sph.phi - dy * .005, .2, 2.94); }
      else if (ptrs.size === 2) { var d = pd(); sph.radius = clamp(sph.radius * pinch0 / d, 70, 560); pinch0 = d; }
    });
    cv.addEventListener('pointerup', function (e) {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.delete(e.pointerId);
      if (moved < 10 && mode === 'explore') pick(e.clientX, e.clientY);
    });
    cv.addEventListener('pointercancel', function (e) { ptrs.delete(e.pointerId); });
    cv.addEventListener('wheel', function (e) {
      e.preventDefault();
      if (mode === 'explore') { sph.radius = clamp(sph.radius * (1 + e.deltaY * .001), 70, 560); idle = 0; }
    }, { passive: false });
  }
  function toScreen(p) {
    var v = parts.pv.copy(p).project(cam);
    if (v.z >= 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) return null;
    var r = ui.canvas.getBoundingClientRect();
    return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height];
  }
  function pick(x, y) {
    var best = null, bd = 48;
    targets.forEach(function (t) {
      var q = toScreen(t.p); if (!q) return;
      var d = Math.hypot(q[0] - x, q[1] - y); if (d < bd) { bd = d; best = t; }
    });
    if (best) openCard(best); else closeCard();
  }
  function openCard(t) {
    picked = t;
    ui.cn.textContent = t.name; ui.ck.textContent = t.kind; ui.cd.textContent = t.where;
    ui.cl.textContent = t.light; ui.cf.textContent = t.fact;
    ui.card.hidden = false;
    speak(t.speak, true);
  }
  function closeCard() { if (ui.card) ui.card.hidden = true; picked = null; }

  /* --------------------------- every frame -------------------------- */
  function update(t, dt, time) {
    var P, i, colK = ease((t - 19) / 8);
    parts.giant.visible = t < BOOM; parts.corona.visible = parts.core.visible = t < BOOM + .2;
    if (parts.giant.visible) {
      parts.giant.scale.setScalar(t < 19 ? 1 + .025 * Math.sin(time * 2.2) : lerp(1, .08, colK));
      parts.giant.rotation.y += dt * .05;
    }
    parts.corona.scale.setScalar(lerp(125, 38, colK) * (1 + .03 * Math.sin(time * 1.7)));
    parts.corona.material.color.copy(parts.cGlow).lerp(parts.cCollapse, colK);
    parts.core.scale.setScalar(colK * 30); parts.core.material.opacity = colK;

    var fk = (t - BOOM) / 3; parts.flash.visible = fk >= 0 && fk < 1;
    if (parts.flash.visible) { parts.flash.scale.setScalar(30 + 1100 * ease(fk)); parts.flash.material.opacity = Math.pow(1 - fk, 2); }
    var sk = (t - BOOM) / 6; parts.shock.visible = sk >= 0 && sk < 1;
    if (parts.shock.visible) { parts.shock.scale.setScalar(20 + 900 * sk); parts.shock.material.opacity = (1 - sk) * .9; }
    ui.flash.style.opacity = t >= BOOM && t < BOOM + 1.6 ? .85 * Math.pow(1 - (t - BOOM) / 1.6, 2) : 0;

    parts.blast.visible = t >= BOOM;
    if (parts.blast.visible) {
      var a = t - BOOM, rr = 260 * (1 - Math.exp(-a * .75)) + a * 3;
      P = parts.blast.geometry.attributes.position.array;
      for (i = 0; i < parts.EN; i++) {
        var r = rr * parts.eSpd[i];
        P[i * 3] = parts.eDir[i * 3] * r; P[i * 3 + 1] = parts.eDir[i * 3 + 1] * r; P[i * 3 + 2] = parts.eDir[i * 3 + 2] * r;
      }
      parts.blast.geometry.attributes.position.needsUpdate = true;
      parts.blast.material.opacity = a < 1.5 ? 1 : Math.max(.3, 1 - (a - 1.5) * .07);
      parts.blast.rotation.y += dt * .01;
    }

    var bk = ease((t - 31) / 5); parts.bh.visible = t >= 31;
    if (parts.bh.visible) {
      parts.hole.scale.setScalar(Math.max(.01, bk));
      parts.disk.material.opacity = .9 * bk; parts.photon.material.opacity = bk; parts.halo.material.opacity = .45 * bk;
      P = parts.disk.geometry.attributes.position.array;
      for (i = 0; i < parts.DN; i++) {
        var dr = parts.dR[i]; parts.dA[i] += dt * 2.4 * Math.pow(8.5 / dr, 1.5);
        P[i * 3] = Math.cos(parts.dA[i]) * dr; P[i * 3 + 1] = parts.dY[i]; P[i * 3 + 2] = Math.sin(parts.dA[i]) * dr;
      }
      parts.disk.geometry.attributes.position.needsUpdate = true;
    }
    parts.arms.rotation.y += dt * .012;
    targets.forEach(function (s) { if (s.g) s.g.material.opacity = (s.galaxy ? .7 : .3) + .12 * Math.sin(time * 2 + s.i); });
    parts.sel.visible = !!picked && mode === 'explore';
    if (parts.sel.visible) { parts.sel.position.copy(picked.p); parts.sel.scale.setScalar((picked.hole ? 70 : 28) * (1 + .08 * Math.sin(time * 4))); }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    var dt = Math.min(.05, (now - last) / 1000); last = now;
    var time = now / 1000;
    if (mode === 'show') {
      var next = D.lines[li];
      // hold at the start of a line until the line before it is finished
      var hold = next && li > 0 && T + dt >= next.at && Voice.isTalking();
      if (!hold) T += dt;
      runLines();
      if (T >= BOOM && !boomed) { boomed = true; boom(); }
      ui.bar.style.width = clamp(T / LEN) * 100 + '%';
      if (T >= LEN) toExplore(false);
    }
    var t = mode === 'intro' ? 0 : T;
    update(t, dt, time);
    if (mode === 'explore') {
      idle += dt; if (idle > 3) sph.theta += dt * .05;
      cam.position.setFromSpherical(sph); cam.lookAt(0, 0, 0);
      if (idle > 8 && !Voice.isTalking()) ui.cap.hidden = true;
    } else {
      var u = pathU(t);
      parts.posC.getPoint(u, cam.position); parts.tgtC.getPoint(u, parts.tgt);
      if (mode === 'intro') cam.position.x += Math.sin(time * .3) * 20;
      if (mode === 'show' && T >= BOOM && T < BOOM + 4) {
        var amp = 4 * (1 - (T - BOOM) / 4);
        cam.position.x += (R() - .5) * amp; cam.position.y += (R() - .5) * amp;
      }
      cam.lookAt(parts.tgt);
    }
    var vis = mode === 'explore' ? 1 : (mode === 'show' ? clamp((T - 55) / 5) : 0);
    targets.forEach(function (s) {
      var q = vis > 0 && toScreen(s.p);
      if (q) { s.el.style.transform = 'translate(' + (q[0] + 12) + 'px,' + (q[1] - 8) + 'px)'; s.el.style.opacity = vis; }
      else s.el.style.opacity = 0;
    });
    renderer.render(scene, cam);
  }

  /* ------------------------------ public ---------------------------- */
  function render(container) {
    if (!built || box !== container) { box = container; buildUI(); built = true; renderer = null; }
    setMode('intro');
    T = 0;
    if (renderer) { resize(); start(); return; }
    ui.play.disabled = true;
    ui.status.textContent = 'Getting the stars ready…';
    loadThree().then(function () {
      if (!renderer) buildScene();
      ui.play.disabled = false; ui.status.textContent = '';
      resize(); start();
    }).catch(function () {
      ui.status.textContent = 'The stars could not load. Connect to the internet once, then try again.';
    });
  }
  function start() {
    cancelAnimationFrame(raf);
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    cancelAnimationFrame(raf); raf = 0;
    if (built) setMode('intro');
  }
  window.addEventListener('resize', resize);

  return {
    render: render, stop: stop,
    state: function () { return { mode: mode, T: T, line: li, ready: !!renderer, targets: targets.length }; },
    _pick: function (i) { if (targets[i]) openCard(targets[i]); },
    _skip: function () { toExplore(true); },
    _setT: function (t) { T = t; boomed = t >= BOOM; while (li < D.lines.length && D.lines[li].at <= t) li++; }
  };
})();
