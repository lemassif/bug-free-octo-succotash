/* Decathlon in 3D. decathlon.html runs the events and hands over what is happening each frame (G.sc);
   this file stages it: where everybody stands, runs and lands, what they do, and where the camera is.
   The people are in deca-athletes.js and the stadium in decathlon-stadium.js. Metres; y is up. */
import * as THREE from './three.module.min.js';
import { loadAthletes } from './deca-athletes.js';
import { buildStadium, lanePos, SITE, STR, NL, LANE, CX, CZ } from './decathlon-stadium.js';

const TAU = Math.PI * 2, RAD = Math.PI / 180, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, V = (x, y, z) => new THREE.Vector3(x, y, z);
const D3 = window.Deca3D = { ok: false, loading: true, simOk: true };
const fail = (e) => { if (e) console.error(e); D3.ok = false; D3.loading = false; const c = document.getElementById('c3'); if (c) c.style.display = 'none'; };

/* Long races are run on a fast clock. So that people still run at a human speed, the camera shows real-speed pieces of the race and
   cuts between them, as television does. Each piece: from, to, and the spot where true and shown distance agree. */
const CUTS = { '400': [[0, 120, 0], [120, 262, 190], [262, 1e9, 400]], '1500': [[0, 230, 0], [230, 640, 440], [640, 1080, 860], [1080, 1e9, 1500]] };

async function start() {
  const canvas = document.getElementById('c3'); let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { return fail(); }      // no WebGL: the 2D view keeps running
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.outputColorSpace = THREE.SRGBColorSpace;
  canvas.addEventListener('webglcontextlost', () => fail());
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, .1, 1500), [A, ST] = await Promise.all([loadAthletes(renderer), buildStadium(renderer, scene)]);

  /* ---------------- what they throw and carry ---------------- */
  const std = (o) => new THREE.MeshLambertMaterial(o), put = (m) => { m.castShadow = true; m.visible = false; scene.add(m); return m; }, tint = (g, c) => new THREE.Mesh(g, std({ color: c }));
  const shot = put(new THREE.Mesh(new THREE.SphereGeometry(.061, 20, 14), new THREE.MeshPhongMaterial({ color: 0x5a616c, shininess: 60, specular: 0x8a92a0 })));
  const disc = put(new THREE.Mesh(new THREE.LatheGeometry([[0, -.022], [.03, -.022], [.09, -.012], [.108, -.006], [.11, 0], [.108, .006], [.09, .012], [.03, .022], [0, .022]].map(([x, y]) => new THREE.Vector2(x, y)), 28), new THREE.MeshPhongMaterial({ color: 0xe2b765, shininess: 50, specular: 0x777777, side: THREE.DoubleSide }))); { const rim = new THREE.Mesh(new THREE.TorusGeometry(.105, .008, 8, 28).rotateX(Math.PI / 2), std({ color: 0xb8c0cb })), hub = new THREE.Mesh(new THREE.CylinderGeometry(.028, .028, .047, 16), std({ color: 0xb8c0cb })); disc.add(rim, hub); }
  const jav = put(new THREE.Group()); { const pts = [[0, 1.35], [.004, 1.33], [.0125, 1.05], [.0155, .4], [.0155, 0], [.013, -.7], [.004, -1.3], [0, -1.32]].map(([x, y]) => new THREE.Vector2(x, y)), b = new THREE.Mesh(new THREE.LatheGeometry(pts.reverse(), 10).rotateZ(-Math.PI / 2), std({ color: 0xf1f4f8 })), band = (x, l, c) => { const m = tint(new THREE.CylinderGeometry(.0172, .0172, l, 10).rotateZ(-Math.PI / 2), c); m.position.x = x; return m; }; b.castShadow = true; jav.add(b, band(.62, .22, 0xe23b3b), band(-.62, .3, 0x2f6fd6), band(0, .16, 0x222831)); }
  const flagG = put(new THREE.Group()); { const p = tint(new THREE.CylinderGeometry(.008, .008, .5, 6), 0xe8ecf2), f = new THREE.Mesh(new THREE.PlaneGeometry(.26, .16), std({ color: 0xff3d5e, side: THREE.DoubleSide })); p.position.y = .25; f.position.set(.13, .42, 0); flagG.add(p, f); }
  const trailN = 26, trailP = new Float32Array(trailN * 6), trailG = new THREE.BufferGeometry(); trailG.setAttribute('position', new THREE.BufferAttribute(trailP, 3)); { const ix = []; for (let i = 0; i < trailN - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } trailG.setIndex(ix); const al = new Float32Array(trailN * 2); for (let i = 0; i < trailN; i++) al[i * 2] = al[i * 2 + 1] = i / trailN; trailG.setAttribute('a', new THREE.BufferAttribute(al, 1)); }
  const trail = new THREE.Mesh(trailG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute float a; varying float vA; void main() { vA = a; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1. ); }', fragmentShader: 'varying float vA; void main() { gl_FragColor = vec4( 1., .93, .62, vA * vA * .8 ); }' })); trail.frustumCulled = false; trail.visible = false; scene.add(trail);
  // medals for the ceremony
  const medals = [0xf5c431, 0xcfd6de, 0xc8803f].map(c => { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.CylinderGeometry(.052, .052, .01, 28).rotateZ(Math.PI / 2), new THREE.MeshPhongMaterial({ color: c, shininess: 90, specular: 0xffffff })), r = (s) => { const q = tint(new THREE.BoxGeometry(.006, .3, .022), 0x2f6fd6); q.position.set(-.012, .165, s * .052); q.rotation.set(s * -.34, 0, .1); return q; }; m.castShadow = true; g.add(m, r(1), r(-1)); g.visible = false; scene.add(g); return g; });
  // the pole: a tube bent afresh every frame
  const PN = 22, PS = 8, poleP = new Float32Array((PN + 1) * PS * 3), poleNo = new Float32Array((PN + 1) * PS * 3), poleC = new Float32Array((PN + 1) * PS * 3), poleGeo = new THREE.BufferGeometry(); { const ix = [], c = new THREE.Color(); for (let i = 0; i <= PN; i++) for (let k = 0; k < PS; k++) { const f = i / PN; c.set(f > .8 ? 0x1f2530 : f > .74 || f < .03 ? 0xe23b3b : 0xf4d24a); poleC.set([c.r, c.g, c.b], (i * PS + k) * 3); if (i < PN) { const a = i * PS + k, b = i * PS + (k + 1) % PS; ix.push(a, b, a + PS, b, b + PS, a + PS); } } poleGeo.setIndex(ix); for (const [n, a] of [['position', poleP], ['normal', poleNo], ['color', poleC]]) poleGeo.setAttribute(n, new THREE.BufferAttribute(a, 3)); }
  const pole = put(new THREE.Mesh(poleGeo, std({ vertexColors: true }))); pole.frustumCulled = false;
  const pt = V(0, 0, 0), pn = V(0, 0, 0), pa = V(0, 0, 0), pb = V(0, 0, 0), side = V(0, 0, 0);
  /* a point f of the way up a pole from a to b that bows by `bend` toward n */
  const onPole = (a, b, n, bend, f, out) => out.copy(a).lerp(b, f).addScaledVector(n, Math.sin(Math.PI * Math.pow(f, .92)) * bend);
  function drawPole(a, b, n, bend) {
    const ext = 1 + .22 / Math.max(1, a.distanceTo(b)); pole.visible = true; for (let i = 0; i <= PN; i++) { const f = i / PN * ext; onPole(a, b, n, f > 1 ? 0 : bend, Math.min(1, f), pt); if (f > 1) pt.addScaledVector(pa.copy(b).sub(a).normalize(), (f - 1) * a.distanceTo(b)); onPole(a, b, n, bend, Math.min(1, f + .02), pb); pa.copy(b).sub(a).normalize(); if (f < .97) pa.copy(pb).sub(pt).normalize(); side.crossVectors(pa, n).normalize(); if (side.lengthSq() < .5) side.set(0, 0, 1); pn.crossVectors(side, pa).normalize(); for (let k = 0; k < PS; k++) { const c = Math.cos(k / PS * TAU), s = Math.sin(k / PS * TAU), q = (i * PS + k) * 3, r = .0195; for (const [j, e] of [[0, 'x'], [1, 'y'], [2, 'z']]) { const u = side[e] * c + pn[e] * s; poleNo[q + j] = u; poleP[q + j] = pt[e] + u * r; } } }
    poleGeo.attributes.position.needsUpdate = poleGeo.attributes.normal.needsUpdate = true;
  }

  /* ---------------- athletes ---------------- */
  const rigs = new Map(), DEMO = [0, 1, 6, 3, 7].map((look, i) => ({ look, color: ['#ffc93c', '#4fc3ff', '#ff6b8a', '#7be37b', '#c49bff'][i], bib: i + 1, name: '' })), keyOf = (a) => [a.look, a.color, a.bib, a.name].join('|');
  const rigOf = (a) => { const k = keyOf(a); let r = rigs.get(k); if (!r) { r = { ready: false, used: 0, S: null }; rigs.set(k, r); A.create(a).then(st => { r.st = st; r.ready = true; st.root.visible = false; scene.add(st.root); setEnv(st); }, fail); } return r; };
  const setEnv = (st) => { const k = ST.hour === 'night' ? .55 : ST.hour === 'golden' ? .85 : 1; for (const m of Object.values(st.mats)) if (m.envMapIntensity != null) { if (m.userData.env == null) m.userData.env = m.envMapIntensity; m.envMapIntensity = m.userData.env * k; } };
  let clock = 0, frameNo = 0, shown = [];
  function pose(a, S, dt, near) { const r = rigOf(a); r.used = frameNo; if (!r.ready) return null; const st = r.st; st.root.visible = true; A.update(st, S, dt, clock, near); shown.push(r); return st; }
  const wait = (as) => Promise.all(as.map(a => { const r = rigOf(a); return new Promise(res => { const f = () => r.ready || !D3.ok ? res() : setTimeout(f, 30); f(); }); }));

  /* ---------------- camera ---------------- */
  const base = V(0, 0, 0), off = V(0, 0, 0), look = V(0, 0, 0), focus = V(0, 0, 0); let camOk = false, DM = 1, shake = 0;
  /* The camera rides with a point (b). Where it sits from there and what it looks at ease from shot to shot, so nothing lags at speed. */
  function shoot(b, o, l, dt, cut, rate = 3.2) { base.copy(b); const w = pt.set(o.x * DM, o.y, o.z * DM); if (!camOk || cut) { off.copy(w); look.copy(l); camOk = true; } const k = 1 - Math.exp(-dt * rate); off.lerp(w, k); look.lerp(l, k); focus.copy(base).add(look); camera.position.copy(base).add(off); if (camera.position.y < .35) camera.position.y = .35; if (shake > 0) { camera.position.y += Math.sin(clock * 60) * shake * .02; shake = Math.max(0, shake - dt * 3); } camera.lookAt(focus); }

  /* ---------------- everything that happens in between ---------------- */
  let L = {}, take = null, lastKey = '', lastSc = null; const P = V(0, 0, 0), Q = V(0, 0, 0), H = V(0, 0, 0), tmp = {}, m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), eu = new THREE.Euler(), one = V(1, 1, 1), zero = V(0, 0, 0);
  const good = (sc) => sc.good !== false, moodOf = (sc) => sc && sc.cheer > 0 ? Math.min(1, sc.cheer) : 0;
  function crowdRound(sc, athletes, dt, spots, at, act) { let k = 0; athletes.forEach((a, i) => { if (i === sc.ai || k >= spots.length) return; const [x, z] = spots[k++]; const S = { act: act || 'idle', t: L.after || 0, x, z, head: Math.atan2(-(at.z - z), at.x - x) + .3 * Math.sin(i * 5), look: at }; pose(a, S, dt, true); }); }
  const line = (id, n) => { const s = SITE[id]; return id === 'lj' ? [[s.x + 30, s.z - 2.4], [s.x + 28.6, s.z - 2.9], [s.x + 24, s.z - 2.5], [s.x + 22.8, s.z - 3.1]] : id === 'hj' ? [[s.x + 9, s.z - 6.4], [s.x + 7.7, s.z - 6.9], [s.x + 5.2, s.z - 6.2], [s.x + 4, s.z - 6.8]] : id === 'pv' ? [[s.x + 20, s.z - 3.1], [s.x + 18.7, s.z - 3.6], [s.x + 15, s.z - 3.0], [s.x + 13.8, s.z - 3.6]] : id === 'jt' ? [[s.x + 16, s.z - 3.8], [s.x + 14.7, s.z - 4.3], [s.x + 11, s.z - 3.7], [s.x + 9.7, s.z - 4.3]] : [[s.x - 3.3, s.z - 4.6], [s.x - 4.6, s.z - 4.1], [s.x - 5.5, s.z - 2.4], [s.x - 1.9, s.z - 5.3]]; void n; };

  /* ----- races ----- */
  function race(sc, dt, athletes, cut) {
    const e = sc.ev, me = sc.runners.find(r => r.idx === sc.human), long = CUTS[e.id], seg = long ? long.findIndex(c => me.d < c[1]) : 0, own = e.id === '400', pack = e.id === '1500', n = sc.runners.length, set = sc.phase === 'marks' || sc.phase === 'set', going = !set;
    if (L.seg !== seg) { L.seg = seg; cut = true; } const c = long && long[seg], shownD = c ? c[2] + (me.d - c[2]) / e.scale : me.d; let fp = null;
    const laneOf = (r) => n - r.lane + (e.id === '100' || e.id === '110h' ? 1 : 0), over = sc.over || 0;
    for (const r of sc.runners) {
      const a = athletes[r.idx], mine = r === me, M = L['m' + r.idx] || (L['m' + r.idx] = { d: -1, act: '' }), v = r.v; let d = shownD + (r.d - me.d), lane = laneOf(r);
      if (pack) { const slot = mine ? 0 : 1 + sc.runners.filter(o => o !== me && o.lane > r.lane).length; lane = going ? lerp(slot * .95, .12 + (slot % 3) * .62, sm(0, 45, r.d)) : slot * .95; }
      const done = r.d >= e.dist; let act = sc.phase === 'marks' ? (pack ? 'line' : 'marks') : sc.phase === 'set' || (r.d < .02 && v < .3) ? (pack ? 'line' : 'set') : 'run', S = {};
      if (r.hk != null && r.hk > 0 && r.hk < 1 && !done) { act = 'hurdle'; S = { k: r.hk, y: .4 * Math.sin(Math.PI * clamp(r.hk * .92 + .06, 0, 1)) }; }
      if (done && (M.stop || v < 2.4 || (mine && over > 1.7))) { if (!M.stop) { M.stop = 1; M.at = d; M.t = 0; } M.t += dt; act = mine && good(sc) ? 'cheer' : (r.idx % 2 ? 'puff' : 'idle'); d = M.at; }
      const p = lanePos(e.dist - d, lane, tmp, own); M.d = d;
      const st = pose(a, Object.assign(S, { act, t: M.t, v: act === 'run' || act === 'hurdle' ? Math.min(v, 11) : 0, x: p.x, z: p.z, head: Math.atan2(-p.hz, p.hx), drive: act === 'run' && !pack ? 1 - sm(3, e.hurdles ? 11 : 22, r.d) : 0, cut, tired: over > 0, style: 0 }), cut ? .02 : dt, true); void st;
      if (mine) fp = { x: p.x, z: p.z, hx: p.hx, hz: p.hz, d };
    }
    let nb = 0; if (!pack && set || (shownD < 25 && !pack)) for (const r of sc.runners) { const p = lanePos(e.dist, laneOf(r), tmp, own); m4.compose(P.set(p.x, 0, p.z), q4.setFromEuler(eu.set(0, Math.atan2(-p.hz, p.hx), 0)), one); ST.blocks.setMatrixAt(nb++, m4); } ST.blocks.count = nb; ST.blocks.instanceMatrix.needsUpdate = true;
    let nh = 0; if (e.hurdles) { const HD = window.Deca.HURDLES, mineL = laneOf(me); for (let l = mineL; l < NL; l++) for (let i = 0; i < 10; i++) { const down = l === mineL && sc.knocked.includes(i); if (down) { L['h' + i] = Math.min(1, (L['h' + i] || 0) + dt * 4.5); if (!L['b' + i]) { L['b' + i] = 1; shake = 1; } } const f = down ? L['h' + i] : 0; m4.compose(P.set(HD[i] + f * .1, f * .02, (l + .5) * LANE), q4.setFromEuler(eu.set(0, 0, -f * f * 1.5)), one); ST.hurdles.setMatrixAt(nh++, m4); } } ST.hurdles.count = nh; ST.hurdles.instanceMatrix.needsUpdate = true;
    if (!fp) return; P.set(fp.x, 0, fp.z); const al = (f, i, y) => V(fp.hx * f + fp.hz * i, y, fp.hz * f - fp.hx * i);      // forward, toward the infield, up
    const rem = e.dist - me.d, LA = camera.aspect < 1 ? .25 : 1; if (sc.replay) { shoot(P, al(4.2, 2.6, 1.0), al(.3, -.5, 1.15), dt, cut, 2); return; }
    if (set) shoot(P, al(sc.phase === 'set' ? 3.4 : 4.4, 3.1, .85), al(.1, -1.2, .62), dt, cut, 1.6);
    else if (over > 0) shoot(P, al(4.9, 2.6, 1.5), al(0, -.95, 1.6), dt, cut, 2.2);
    else if (e.hurdles) shoot(P, al(-2.2, 6.6, 1.9), al(2.7 * LA, -.6, .85), dt, cut, 2.4);
    else if (long && seg === 1) shoot(P, al(4.6, 3.6, 1.5), al(-.6, -.7, 1.05), dt, cut, 2);
    else if (long && seg === 2 && pack) shoot(P, al(-4.2, 3.0, 2.2), al(1.8 * LA, -.6, 1.0), dt, cut, 2);
    else if (rem < 22 && !long) shoot(P, al(4.0, 4.6, 1.35), al(.1, -.8, 1.0), dt, cut, 1.5);
    else shoot(P, al(2.0, 6.0, 1.55), al(.7 * LA - (1 - LA) * .35, -1.0, .95), dt, cut, 1.8);
  }

  /* ----- long jump ----- */
  function longJump(sc, dt, athletes, cut) {
    const s = SITE.lj, a = athletes[sc.ai], B = s.x + sc.board, x = s.x + sc.x, end = B + sc.mark, ph = sc.phase; let S;
    if (ph === 'ready') S = { act: 'idle', x: s.x, look: V(B, 1, s.z) }; else if (ph === 'run') S = { act: 'run', v: sc.v, x, drive: .5 * (1 - sm(0, 9, sc.x)) }; else if (ph === 'angle') S = { act: 'ljoff', k: .1 + .9 * sm(0, 26, sc.angle), x };
    else if (sc.foul) { L.run = L.run == null ? sc.v0 : L.run * Math.exp(-dt * 1.6); L.fx = (L.fx || 0) + L.run * dt; S = L.run > 1 ? { act: 'run', v: L.run, x: x + L.fx } : { act: 'sad', t: (L.sad = (L.sad || 0) + dt), x: x + L.fx }; }
    else if (ph === 'flight') { const k = sc.k, top = .18 + .5 * Math.sin(clamp(sc.angle, 8, 60) * RAD); S = { act: 'ljfly', k, x: lerp(x + .3, end - .62, k), y: lerp(1.05, .5, k) + 4 * top * k * (1 - k) }; }
    else { const t = sc.since; if (!L.hit) { L.hit = 1; ST.burst('sand', end - .1, .05, s.z, 70, 1.2); ST.burst('dust', end, .05, s.z, 10, .5); } S = t < 1.12 ? { act: 'ljland', t, x: end } : { act: good(sc) ? 'cheer' : 'idle', t: t - 1.12, x: end + .32, style: 0 }; ST.dent.visible = true; ST.dent.position.set(end, .042, s.z); flagG.visible = true; flagG.position.set(end, 0, s.z - 1.75); }
    S.z = s.z; S.head = 0; S.cut = cut; pose(a, S, dt, true); P.set(S.x, 0, s.z); crowdRound(sc, athletes, dt, line('lj'), V(S.x, 1.2, s.z), ph === 'land' && !sc.foul && good(sc) && sc.since > .3 ? 'cheer' : 0);
    if (sc.replay) { shoot(P.set(lerp(B + .5, end, .6), 0, s.z), V(5.2, 1.0, 2.6), V(-.8, .9, 0), dt, cut, 3); return; }
    if (ph === 'ready') shoot(P, V(4.2, 1.5, 3.0), V(.4, 1.0, -.2), dt, cut); else if (ph === 'run') shoot(P, V(lerp(1.2, .2, sm(14, 30, sc.x)), 1.45, 6.4), V(lerp(1.6, 2.1, sm(14, 30, sc.x)), .95, 0), dt, cut, 2);
    else if (ph === 'angle') shoot(P, V(1.6, 1.15, 5.0), V(.8, 1.0, 0), dt, cut, 2.4); else if (ph === 'flight') shoot(P, V(1.4, 1.35, 5.8), V(.4, 1.0, 0), dt, cut, 3); else if (sc.foul) shoot(P, V(2.2, 1.5, 5.6), V(0, 1.45, 0), dt, cut, 2.5); else shoot(P, V(3.0, 1.3, 4.0), V(0, .75, 0), dt, cut, 1.8);
  }

  /* ----- throws ----- */
  const REL = { sp: .17, dt: .1, jt: .13 }, RUNOFF = 1.9;
  function throwing(sc, dt, athletes, cut) {
    const id = sc.ev.id, J = id === 'jt', s = SITE[id], a = athletes[sc.ai], ph = sc.phase, x = J ? s.x + sc.x : s.x, tFly = sc.k * sc.dur + (ph === 'land' ? sc.since : 0), dir = id === 'dt' ? sc.dev * RAD : 0; let S;
    ST.cage.visible = id === 'dt'; ST.toe.visible = id === 'sp'; ST.arcs(id); const flying = ph === 'flight' || (ph === 'land' && !sc.foul), wild = sc.foul && id === 'dt' && sc.rel, spent = sc.foul && !wild;
    if (wild) L.wt = (L.wt || 0) + dt; const T = wild ? L.wt : tFly, over = T > 1.55;
    if (id === 'sp') S = ph === 'ready' ? { act: 'spready' } : ph === 'power' ? { act: 'sprock', p: sc.pwT * 1.15, power: sc.power } : ph === 'angle' ? { act: 'spaim', k: Math.min(1.6, sc.angle / 55 * 1.5) } : flying && !over ? { act: 'spput', t: T, ang: sc.angle * RAD } : null;
    else if (id === 'dt') S = ph === 'ready' ? { act: 'dtready' } : ph === 'power' ? { act: 'dtspin', yaw: .75 + sc.pwT * 520 * RAD } : (flying || wild) && !over ? { act: 'dtthrow', t: T, head: dir } : null;
    else S = ph === 'ready' ? { act: 'jtready' } : ph === 'run' ? { act: 'run', hold: 'jav', v: sc.v, draw: sm(sc.line - 7.5, sc.line - 3, sc.x), drive: 0 } : ph === 'angle' ? { act: 'jtaim', k: Math.min(1.5, .12 + sc.angle / 55 * 1.6) } : flying && !over ? { act: 'jtthrow', t: T } : null;
    if (!S) { L.end = (L.end || 0) + dt; S = sc.foul || !good(sc) ? { act: sc.foul ? 'sad' : 'idle', t: L.end } : { act: 'cheer', t: L.end, style: 2 }; L.after = L.end; }
    const done = S.act === 'cheer' || S.act === 'sad' || S.act === 'idle'; S.x = done ? x + (sc.foul && !wild ? 0 : J ? 1.5 : id === 'sp' ? .5 : .22) : x; S.z = s.z; if (S.head == null) S.head = done ? dir : 0; S.cut = cut; const rel = REL[id], aloft = (flying || wild) && T > rel; if (aloft && id !== 'jt') S.look = null;
    const st = pose(a, S, dt, true), it = id === 'sp' ? shot : id === 'dt' ? disc : jav; crowdRound(sc, athletes, dt, line(id), V(x, 1.3, s.z), ph === 'land' && good(sc) && !sc.foul ? 'cheer' : 0);
    const held = !aloft && !spent && !done;
    if (st) A.palm(st, 'R', H); else H.set(x, 1.6, s.z);
    if (held) { it.visible = true; if (id === 'sp') { it.position.copy(H); if (st) { A.bone(st, 'wrist.R').getWorldQuaternion(q4); it.position.addScaledVector(P.copy(st.hand.R.pn).applyQuaternion(q4), .034); } } else if (id === 'dt') { if (st) { A.bone(st, 'wrist.R').getWorldQuaternion(q4); it.position.copy(H).addScaledVector(P.copy(st.hand.R.pn).applyQuaternion(q4), .012).addScaledVector(Q.copy(st.hand.R.fi).applyQuaternion(q4), .02); it.quaternion.setFromUnitVectors(V(0, 1, 0), P); } } else { const pitch = ph === 'ready' ? .06 : ph === 'run' ? lerp(.04, .24, S.draw || 0) : clamp(ph === 'angle' ? lerp(.24, sc.angle * RAD, .85) : sc.angle * RAD, .12, 1.1); it.position.copy(H); it.rotation.set(0, 0, pitch); } L.hand = H.clone(); }
    trail.visible = false; it.scale.setScalar(1); if (aloft && !L.rel) L.rel = L.hand ? L.hand.clone() : H.clone();
    const ox = J ? s.x + sc.line + RUNOFF : s.x + (id === 'sp' ? 1.17 : 1.25) - 1.2, far = wild ? 40 : sc.mark, ex = V(ox + Math.cos(dir) * far, 0, s.z - Math.sin(dir) * far); if (!wild) ex.z = s.z - Math.sin(dir) * far;
    if (aloft) {
      const R = L.rel, D = Math.hypot(ex.x - R.x, ex.z - R.z), ang = clamp(id === 'dt' ? 34 : sc.angle, 4, 70) * RAD, top = (D * Math.tan(ang) + R.y) / 4, at = (k, o) => o.set(lerp(R.x, ex.x, k), R.y * (1 - k) + 4 * top * k * (1 - k), lerp(R.z, ex.z, k)), span = Math.max(.3, sc.dur - rel); let k = clamp((T - rel) / (wild ? 1.7 : span), 0, 1);
      if (wild && Math.abs(sc.dev) > 52) { const net = 4.0 / D; if (k > net) { L.drop = (L.drop || 0) + dt; at(net, P); P.y = Math.max(.03, P.y - 4.9 * L.drop * L.drop); k = -1; } } if (k >= 0) at(k, P); it.visible = true; it.position.copy(P); { const f = 1 + (id === 'sp' ? .35 : .9) * sm(0, .12, k) * (1 - sm(.93, 1, k)); it.scale.set(J ? 1 : f, f, f); } if (k > 0 && k < 1) { at(Math.min(1, k + .01), Q).sub(P); if (id === 'jt') it.quaternion.setFromUnitVectors(V(1, 0, 0), Q.clone().normalize()); else if (id === 'dt') it.rotation.set(-dir * .2, T * 34, .22 - .3 * k); else it.rotation.set(0, 0, -T * 5); }
      if (k === 1 || (ph === 'land' && !wild)) { if (id === 'jt') { it.quaternion.setFromUnitVectors(V(1, 0, 0), V(Math.cos(.62), -Math.sin(.62), 0)); it.position.set(ex.x - .98, .72 + (L.hit ? Math.sin(T * 60) * .02 * Math.exp(-(sc.since || 0) * 5) : 0), ex.z); } else { const r = Math.min(1, (sc.since || 0) / .7), roll = (id === 'sp' ? .5 : 1.4) * r * (2 - r); it.position.set(ex.x + roll, (id === 'sp' ? .058 : .03) + Math.abs(Math.sin(r * Math.PI * 2)) * .1 * (1 - r), ex.z); if (id === 'dt') it.rotation.set(.04, roll * 3, .05); }
        if (!L.hit) { L.hit = 1; ST.burst('turf', ex.x, 0, ex.z, id === 'sp' ? 40 : 24, 1); ST.burst('dust', ex.x, 0, ex.z, 6); } if (!wild) { flagG.visible = true; flagG.position.set(ex.x, 0, ex.z - .25); } }
      else if (k > .02) { trail.visible = true; for (let i = 0; i < trailN; i++) { const kk = k * lerp(.25, 1, i / (trailN - 1)); at(kk, Q); const w = (id === 'jt' ? .03 : .075) * (.3 + .7 * i / trailN) * Math.max(1, camera.position.distanceTo(Q) / 14); trailP.set([Q.x, Q.y + w, Q.z, Q.x, Q.y - w, Q.z], i * 6); } trailG.attributes.position.needsUpdate = true; }
    } else if (done && sc.foul && !wild) { it.visible = true; it.position.set(x + .6, id === 'jt' ? .02 : .06, s.z + .9); it.rotation.set(0, .5, 0); }
    // the camera waits for the release, then goes with it
    if (sc.replay) { if (aloft && T > rel + .55) shoot(it.position.clone().setY(Math.max(.6, it.position.y)), V(id === 'sp' ? 3 : 5.5, 1.0, id === 'sp' ? 3.5 : 6), V(0, .1, 0), dt, L.rc ? 0 : (L.rc = 1), 4); else shoot(P.set(x, 0, s.z), J ? V(3.7, .9, 2.4) : id === 'dt' ? V(5.4, 1.5, -3.0) : V(3.4, 1.1, 2.4), V(.4, 1.3, 0), dt, cut, 3); return; }
    P.set(x, 0, s.z);
    if (aloft && !wild && T > rel + (id === 'sp' ? .22 : .06)) { if (!L.go) { L.go = 1; look.add(base).sub(it.position); off.add(base).sub(it.position); } const near = ph === 'land' ? sm(0, .8, sc.since) : 0, big = id === 'sp' ? .55 : 1; if (id !== 'sp') { const up = sm(0, .75, sc.k); shoot(it.position, V(lerp(-6.4, 2.6, near), lerp(lerp(.7, 2.0, up), 1.6, near), lerp(3.2, 4.6, near)), V(lerp(camera.aspect < 1 ? 2.2 : 4, 0, near), lerp(lerp(.2, -1.7, up), .3, near), 0), dt, false, 6); } else shoot(it.position, V(lerp(-5.2, 2.4, near) * big, lerp(Math.max(.9, 1.8 - it.position.y * .25), 1.6, near), lerp(J ? 7.4 : 6.2, 4.4, near) * big), V(lerp(1.1, 0, near) * big, lerp(-.35, .3, near), 0), dt, false, 2.6); if (camera.position.y < 1.1) { camera.position.y = 1.1; camera.lookAt(focus); } }
    else if (J) ph === 'ready' ? shoot(P, V(3.6, 1.45, 3.4), V(.2, 1.25, 0), dt, cut) : ph === 'run' ? shoot(P, V(lerp(2.2, 1.2, sm(8, 20, sc.x)), 1.5, 6.2), V(1.1, 1.15, 0), dt, cut, 2) : shoot(P, V(2.8, 1.25, 4.8), V(.6, 1.35, 0), dt, cut, 2.6);
    else if (id === 'dt') shoot(P, ph === 'ready' ? V(5.4, 1.6, 3.4) : V(5.9, 1.7, 3.0), V(0, 1.05, -.1), dt, cut, 2);
    else shoot(P, ph === 'ready' ? V(-1.2, 1.4, 5.0) : ph === 'power' ? V(.4, 1.25, 4.9) : V(1.5, 1.3, 5.2), V(ph === 'power' || ph === 'ready' ? -.75 : .1, 1.0, 0), dt, cut, 2);
  }

  /* ----- high jump and pole vault ----- */
  function heights(sc, dt, athletes, cut) {
    const pv = sc.pv, id = pv ? 'pv' : 'hj', s = SITE[id], R = pv ? ST.PV : ST.HJ, a = athletes[sc.ai], ph = sc.phase, bx = s.x + sc.barX, bar = sc.bar; let S, camAt = null;
    R.g.position.set(bx, 0, s.z); R.set(bar); const miss = !sc.ok && !sc.why, k = sc.k || 0, t = sc.since || 0, air = ph === 'fly' || ph === 'rise' || (ph === 'land' && !sc.why);
    // the bar: rests, trembles if brushed, or is knocked down
    const struck = air && ph !== 'rise' && miss && (k >= (pv ? .5 : .52) || ph === 'land'); if (struck) L.bt = (L.bt || 0) + dt; const bt = L.bt || 0; { const g = 4.9 * bt * bt, floor = R.top + .03, y = Math.max(floor, bar - g); R.bar.position.set(Math.min(1.1, bt * 1.3), y, 0); R.bar.rotation.set(Math.PI / 2 + (y > floor ? Math.sin(bt * 5) * .25 : 0), 0, struck ? Math.min(1, bt * 2) * .5 : 0); if (!struck && sc.ok && air && k > .45 && k < .75 && sc.Hj - bar < .06) R.bar.position.y += Math.sin(clock * 70) * .006; }
    if (sc.why) { L.run = L.run == null ? sc.v : L.run * Math.exp(-dt * 3); L.fx = (L.fx || 0) + L.run * dt * .6; }
    if (!pv) {      // a curved run from the right, off the left foot, back to the bar
      const n = 14, zOf = (q) => s.z + 4.6 * (1 - Math.pow(clamp(q / n, 0, 1), 2.2)), hd = (q) => Math.atan(4.6 * 2.2 / n * Math.pow(clamp(q / n, 0, 1), 1.2)), x = s.x + sc.x, z = zOf(sc.x), h0 = hd(sc.x);
      if (ph === 'ready') S = { act: 'idle', x: s.x, z: zOf(0), head: 0, look: V(bx, bar, s.z) };
      else if (ph === 'run') S = { act: 'run', v: sc.v * 1.08, x, z, head: h0, roll: -.24 * sm(5, 11, sc.x) * sm(3, 6, sc.v) };
      else if (sc.why) S = { act: 'sad', t, x: x + Math.min(L.fx, .3), z: z - .1, head: h0 };
      else if (air && ph !== 'land') { const j = sc.jt != null ? sc.jt : 0;
        if (k < .07) S = { act: 'hjoff', k: k / .07, x, z, head: h0 };
        else { const f = (k - .07) / .93, top = ph === 'rise' ? bar + .2 : sc.ok ? bar + .16 + Math.min(.25, (sc.Hj - bar) * .6) : Math.max(1.1, Math.min(bar + .02, sc.Hj + .05)); L.top = L.top == null ? top : lerp(L.top, top, 1 - Math.exp(-dt * 9)); const px = f < .52 ? lerp(x + .24, bx + .04, f / .52) : lerp(bx + .04, bx + 1.25, (f - .52) / .48), py = f < .52 ? lerp(1.02, L.top, Math.sin(Math.PI / 2 * f / .52)) : lerp(L.top, R.top + .26, Math.pow((f - .52) / .48, 1.7)); S = { act: 'hjfly', k: f, x: px, y: py, z: z - .95 * f, head: 0, yaw: lerp(h0, Math.PI, sm(.02, .44, f)), arch: sc.arch < 0 ? (ph === 'rise' ? .6 : .35) : sc.arch }; } void j; }
      else { if (!L.hit) { L.hit = 1; ST.burst('dust', bx + 1.3, R.top, s.z - .9, 5); shake = .5; } S = { act: 'mat', t, ok: sc.ok, x: bx + 1.25, z: z - .95, y: R.top, yaw: Math.PI, head: 0 }; }
    } else {
      const LAG = 2.6, x = s.x + sc.x - LAG, boxP = Q.set(bx - .15, .03, s.z), grip = clamp(bar + .35, 3.5, 4.55), plant = ph === 'run' ? sm(sc.mark - 7, sc.mark - .2, sc.x) : 0, swing = clamp(sc.swingT / 1.4, 0, 1), BN = V(0, 0, 0);
      const poleAt = (q, o) => { const th = lerp(Math.asin(clamp(2.12 / grip, 0, .9)), 1.36, Math.pow(q, .85)), b = Math.sin(Math.PI * clamp(q * .9 + .04, 0, 1)), ch = grip * (1 - .24 * b); o.set(boxP.x - Math.cos(th) * ch, boxP.y + Math.sin(th) * ch, s.z); BN.set(Math.sin(th) * -1, -Math.cos(th), 0).negate(); return b * grip * .29; };
      if (ph === 'ready') S = { act: 'pvready', x: s.x - LAG, look: V(bx, bar, s.z) };
      else if (ph === 'run') S = { act: 'run', hold: 'pole', v: sc.v, plant, x };
      else if (sc.why) S = { act: 'sad', t, x: x + Math.min(1.2, L.fx) };
      else if (ph === 'swing' || (ph === 'fly' && k < .36)) {
        const q0 = swing, q = ph === 'swing' ? swing * .86 : lerp(q0 * .86, 1.0, sm(0, .2, k)), bend = poleAt(q, H) * (ph === 'fly' ? 1 - sm(0, .2, k) : 1), PW = [0, .14, .32, .5, .72, 1], up = pitchAt(q0, k, ph === 'fly'), hx = H.x + .5 * Math.sin(up) + .06, hy = H.y - .54 - .5 * Math.cos(up); void PW; const start = sm(0, .16, swing); let X0 = lerp(x + .3, hx, start), Y0 = lerp(1.02, hy, start);
        const hl = onPole(boxP, H, BN, bend, 1 - .5 / grip, V(0, 0, 0));
        if (ph === 'fly') { const u = sm(.06, .36, k); const top = L.topv = sc.ok ? bar + .22 + Math.min(.3, (sc.Hj - bar) * .5) : Math.max(1.6, Math.min(bar, sc.Hj) - .02); X0 = lerp(X0, lerp(H.x, bx, .7), u); Y0 = lerp(Y0, lerp(H.y, top, .82), u); L.px = X0; L.py = Y0; }
        S = { act: ph === 'swing' ? 'pvswing' : 'pvfly', from: q0, k: ph === 'swing' ? swing * .9 : k, x: X0, y: Y0, hr: [H.x - X0, H.y, H.z - s.z + .03], hl: [hl.x - X0, hl.y, hl.z - s.z - .03], w: ph === 'swing' ? 1 : 1 - sm(.24, .35, k), wl: ph === 'swing' ? 1 : 1 - sm(.13, .22, k) }; drawPole(boxP, H, BN, bend); L.pole = [H.clone(), grip]; }
      else if (ph === 'fly') { const top = L.topv || bar, f = (k - .36) / .64; const px = f < .22 ? lerp(L.px, bx + .02, f / .22) : lerp(bx + .02, bx + 2.7, (f - .22) / .78), py = f < .22 ? lerp(L.py, top, Math.sin(Math.PI / 2 * f / .22)) : lerp(top, R.top + .3, Math.pow((f - .22) / .78, 1.75)); S = { act: 'pvfly', k, x: px, y: py, w: 0, wl: 0 }; }
      else { if (!L.hit) { L.hit = 1; shake = .7; ST.burst('dust', bx + 2.7, R.top, s.z, 6); } S = { act: 'mat', t, ok: sc.ok, x: bx + 2.7, y: R.top, yaw: Math.PI }; }
      S.z = s.z; S.head = 0;
      if (L.pole && (ph === 'land' || (ph === 'fly' && k >= .36))) { L.pf = (L.pf || 0) + dt; const th = 1.5 + .5 * L.pf * L.pf * 2.2; if (th < 3.05) drawPole(boxP, H.set(boxP.x + Math.cos(th) * L.pole[1], Math.max(.05, Math.sin(th) * L.pole[1]), s.z - .35 * Math.min(1, L.pf)), V(0, 0, 1), 0); }
    }
    S.cut = cut; const st = pose(a, S, dt, true);
    if (pv && st && (ph === 'ready' || ph === 'run')) { A.palm(st, 'R', H); A.palm(st, 'L', P); const d = P.clone().sub(H).normalize(), plant = ph === 'run' ? sm(sc.mark - 7, sc.mark - .2, sc.x) : 0, grip = clamp(bar + .35, 3.5, 4.55); d.y = Math.max(d.y, lerp(.12, -.6, plant)); const tip = H.clone().addScaledVector(d.normalize(), grip); tip.lerp(Q.set(bx - .15, .04, s.z), Math.pow(plant, 1.6)); drawPole(tip, H, V(0, 1, 0), -.05); }
    crowdRound(sc, athletes, dt, line(id), V(S.x, 1.4, S.z), ph === 'land' && sc.ok ? 'cheer' : 0);
    P.set(S.x, 0, S.z); camAt = V(bx, 0, s.z); const near = clamp((S.x - (bx - (pv ? 12 : 9))) / (pv ? 8 : 6), 0, 1), hb = pv ? clamp(bar * .56, 1.7, 3.2) : bar * .62;
    if (sc.replay) { shoot(camAt, pv ? V(5.6, 1.4, 6.0) : V(5.4, 1.5, 1.4), V(-.3, pv ? bar * .62 : bar * .66, 0), dt, cut, 3); return; }
    if (ph === 'ready') { if (pv) shoot(P, V(4.4, 1.5, 3.4), V(.5, 1.15, 0), dt, cut); else shoot(P, V(3.6, 1.45, 3.2), V(.3, 1.1, -.2), dt, cut); return; }
    // slide from the runner to a fixed view of the bar
    const u = sm(0, 1, near); L.bx = L.bx == null ? 0 : L.bx; if (ph === 'land') { shoot(P.lerp(camAt, camera.aspect < 1 ? .08 : .25), V(pv ? 4.6 : 4.0, pv ? 2.2 : 2.0, pv ? 6.2 : 3.7), V(0, pv ? 1.3 : 1.05, 0), dt, cut || (!L.lc && (L.lc = 1) && reBase(P)), 4); return; }
    const tall = camera.aspect < 1; if (!pv) { const w = sm(0, 13, sc.x), v = ph === 'run' ? .6 * sm(.6, 1, near) : lerp(.6, tall ? .45 : .85, sm(0, .4, k)); P.lerpVectors(P, camAt, v); shoot(P, V((bx + lerp(-7, 4.5, w) - P.x) / DM, lerp(1.5, 1.95, w), (s.z + lerp(10.5, 4.6, w) - P.z) / DM), V(0, lerp(1.0, hb, v), 0), dt, cut, 7); return; }
    if (ph === 'run') { const w = sm(sc.mark - 12, sc.mark - .5, sc.x), v = .45 * sm(.55, 1, near); P.lerpVectors(P, camAt, v); shoot(P, V((lerp(S.x + 1.4, bx - 3.6, w) - P.x) / DM, lerp(1.5, 1.7, w), lerp(6.2, 7.8, w)), V(lerp(tall ? .5 : 1.4, 0, w), lerp(1.05, hb, v), 0), dt, cut, 6); return; }
    if (!L.uu) { L.uu = 1; reBase(camAt); } P.copy(camAt); shoot(P, V(-3.6, 1.7, 7.8), V(-.7, hb, 0), dt, cut, 3); void u;
  }
  const reBase = (b) => { look.add(base).sub(b); off.add(base).sub(b); return false; };      // hand the camera to a new point without a jump
  // how far back the vaulter is tipped at a moment of the swing (matches the athletes' own key positions)
  const PK = [[0, .02], [.14, -.12], [.32, .35], [.5, 1.05], [.72, 1.9], [1, 2.65]], pitchAt = (q, k, fly) => { q *= .9; let p = 2.65; for (let i = 0; i < PK.length - 1; i++) if (q >= PK[i][0] && q <= PK[i + 1][0]) p = lerp(PK[i][1], PK[i + 1][1], (q - PK[i][0]) / (PK[i + 1][0] - PK[i][0])); return fly ? lerp(p, 2.85, sm(0, .2, k)) : p; };

  /* ----- before, between and after ----- */
  let idleT = 0;
  function lobby(sc, dt, athletes, cut) {      // the field lines up on the home straight, or waits at the next event
    idleT += dt; const list = athletes && athletes.length ? athletes : DEMO, n = list.length, ev = sc && sc.ev ? sc.ev.id : '100', s = SITE[ev], x0 = s ? s.x + (ev === 'hj' ? 9 : ev === 'pv' ? 22 : ev === 'lj' ? 26 : 8) : 96, z0 = s ? s.z + (ev === 'hj' ? 5.2 : 2.6) : 4.9, w = 1.0, far = camera.aspect < 1 ? 1.32 : 1;
    list.forEach((a, i) => { const k = i - (n - 1) / 2; pose(a, { act: sc && sc.wave && (i + Math.floor(clock / 2.5)) % n === 0 ? 'wave' : 'idle', x: x0 + k * w * (s ? 1 : .0) + (s ? 0 : -Math.abs(k) * .28), z: z0 + (s ? Math.abs(k) * -.22 : k * w), head: s ? -Math.PI / 2 : 0, look: V(camera.position.x, 1.5, camera.position.z), cut }, dt, true); });
    const a = Math.sin(idleT * .13) * .5; P.set(x0, 0, z0); const d = (3.1 + n * .62) * far; shoot(P, s ? V(Math.sin(a) * d, 1.35, Math.cos(a) * d) : V(Math.cos(a) * d, 1.35, Math.sin(a) * d), V(0, sc && sc.low ? .55 : 1.0, 0), dt, cut, 1.2);
  }
  function ceremony(sc, dt, athletes, cut) {
    L.t = (L.t || 0) + dt; ST.podium.visible = true; const o = ST.podium.position, tops = [[0, .8], [-1.35, .5], [1.35, .35]]; if (L.t > .4) { L.c = (L.c || 0) - dt; if (L.c < 0) { L.c = .12; ST.burst('confetti', o.x, 5.5, o.z + .8, 6); } }
    sc.order.forEach((idx, r) => { const a = athletes[idx], S = r < 3 ? { act: 'podium', place: r + 1, x: o.x + tops[r][0], py: tops[r][1], z: o.z } : { act: 'cheer', t: L.t, style: 0, x: o.x + (r === 3 ? -2.9 : 2.9), z: o.z - .2 }; S.head = -Math.PI / 2; S.cut = cut; const st = pose(a, S, dt, true); if (st && r < 3) { const m = medals[r]; m.visible = true; A.bone(st, 'spine01').getWorldPosition(P); A.bone(st, 'neck01').getWorldPosition(Q); A.bone(st, 'spine02').getWorldQuaternion(q4); const f = P.set(1, 0, 0).applyQuaternion(q4).setY(0).normalize(); m.position.copy(Q).addScaledVector(f, .155 * a_k(st)); m.position.y -= .3; m.rotation.y = Math.atan2(-f.z, f.x); } });
    const a = Math.sin(L.t * .22) * .45, d = lerp(9.5, 7.2, sm(0, 5, L.t)); P.copy(o); shoot(P, V(Math.sin(a) * d, lerp(2.6, 1.55, sm(0, 5, L.t)), Math.cos(a) * d), V(0, sc.low ? 1.0 : 1.45, 0), dt, cut, 2.5);
  }
  const a_k = (st) => st.look.height / 1.8;

  /* ---------------- per frame ---------------- */
  let quality = 2, slow = 0, seen = 0, lastSize = ''; const isTouch = matchMedia && matchMedia('(pointer: coarse)').matches; void isTouch;
  function step(q) { quality = q; renderer.setPixelRatio(q === 2 ? Math.min(2, devicePixelRatio || 1) : q === 1 ? Math.min(1.5, devicePixelRatio || 1) : 1); ST.quality(q); lastSize = ''; }
  D3.render = function (sc, dt, athletes, lay) {
    const W = lay.W, Hh = lay.H; if (!W || !Hh) return; clock += dt; frameNo++;
    if (++seen > 90 && quality > 0 && !sc?.replay) { slow = dt > .03 ? slow + dt : Math.max(0, slow - dt * .6); if (slow > 2.2) { step(quality - 1); slow = 0; } }      // a tired device gets a lighter picture
    const size = W + 'x' + Hh; if (size !== lastSize) { lastSize = size; renderer.setSize(W, Hh, false); }
    const asp = W / Hh, wide = asp >= 1; camera.aspect = asp; camera.fov = wide ? 40 : Math.min(62, 2 * Math.atan(Math.tan(17.5 * RAD) / asp) / RAD); DM = wide ? 1 : 1.12;
    const kind = sc ? sc.kind : 'lobby', ev = sc && sc.ev ? sc.ev.id : '100', key = kind + ev + (sc && sc.take || 0), cut = key !== lastKey; if (cut) { lastKey = key; L = {}; if (ST.light(ev)) for (const r of rigs.values()) if (r.ready) setEnv(r.st); }
    const play = kind !== 'lobby' && kind !== 'podium', ty = play ? clamp(lay.GY - Hh * .16, Hh * (Hh < 480 ? .46 : .3), Hh * .6) : Hh * (sc && sc.low ? .3 : .5); camera.setViewOffset(W, Hh, 0, Hh / 2 - ty, W, Hh); camera.updateProjectionMatrix();
    shown = []; for (const o of [shot, disc, jav, flagG, pole, trail, ...medals]) o.visible = false; ST.dent.visible = ST.podium.visible = false; ST.cage.visible = kind !== 'throw'; ST.toe.visible = false; if (kind !== 'throw') ST.arcs(''); ST.blocks.count = ST.hurdles.count = 0;
    if (kind === 'race') race(sc, dt, athletes, cut); else if (kind === 'lj') longJump(sc, dt, athletes, cut); else if (kind === 'throw') throwing(sc, dt, athletes, cut); else if (kind === 'height') heights(sc, dt, athletes, cut); else if (kind === 'podium') ceremony(sc, dt, athletes, cut); else lobby(sc, dt, athletes, cut);
    for (const [k, r] of rigs) if (r.ready && r.used !== frameNo) { r.st.root.visible = false; r.st.first = true; if (frameNo - r.used > 900 && rigs.size > 5) { A.remove(r.st); rigs.delete(k); } }
    camera.updateMatrixWorld(); const d = camera.position.distanceTo(focus); ST.aim(pt.copy(focus).setY(1), clamp(d * 1.05, 7, 30)); ST.update(dt, clock, kind === 'podium' ? .8 : moodOf(sc), camera, Hh * renderer.getPixelRatio());
    if (sc && sc.table) ST.board(sc.table.title, sc.table.rows, sc.table.head); if (!D3.__skip) renderer.render(scene, camera); lastSc = sc;
  };
  const lap = {}; D3.lapPoint = (rem) => { lanePos(rem, 0, lap); const e = clamp(lap.x, 0, STR); return { x: (e - CX) / CX, z: (lap.z - CZ) / 28.95, r: (lap.x - e) / 28.95 }; };      // for the little map: along the straight, across, and out round the bend
  D3.prepare = (athletes) => wait(athletes && athletes.length ? athletes : DEMO); D3.debug = { scene, camera, rigs, renderer, ST, A, step, get L() { return L; }, get quality() { return quality; } }; void take; void zero; void lastSc;
  D3.ok = true; D3.prepare(window.__dec && window.__dec.G.athletes).then(() => { D3.ready = true; }); D3.loading = false; if (D3.onready) D3.onready();
}
start().catch(fail);
