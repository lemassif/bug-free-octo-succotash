/* Builds winter/rider.bin and winter/rider.json: the skier and snowboarder in Powder Cup.

   usage: node tools/build-snow-rider.js <makehuman/data> <ara3d-data/assets>

   Both sources are CC0 1.0:
   - makehumancommunity/makehuman, makehuman/data: base mesh, body shapes, skeleton, skin weights
   - ara3d-data (npm): MakeHuman's own clothes, repacked (the jacket and pants start from them)

   The helmet, goggles, collar, jacket hem and boots are grown from this body here. The hair, the board,
   the skis and the poles are made in winter-rider.js. The format is the same as golf/<name>.bin:
   metres, facing +x, y up, +z to the right. */
const fs = require('fs'), path = require('path'), lib = require('./mh-lib.js');
const [, , DATA, ASSETS] = process.argv;
if (!DATA || !ASSETS) { console.error('usage: node tools/build-snow-rider.js <makehuman/data> <ara3d-data/assets>'); process.exit(1); }
const OUT = path.join(__dirname, '../winter'); fs.mkdirSync(OUT, { recursive: true });
const M = lib.open(DATA, ASSETS), NV = M.NV;
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], clamp = (x, a, b) => Math.max(a, Math.min(b, x)), sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (v) => { const L = Math.hypot(...v) || 1; return v.map(x => x / L); };

/* ---------- who ---------- */
const both = (o) => { const r = {}; for (const [k, w] of Object.entries(o)) for (const s of ['l', 'r']) r[k.replace('*', s)] = w; return r; };
const uni = (sex, age, o) => Object.fromEntries(Object.entries(o).map(([k, w]) => [`macrodetails/universal-${sex}-${age}-${k}`, w]));
const who = { height: 1.72, mix: Object.assign(uni('female', 'young', { 'averagemuscle-averageweight': .5, 'maxmuscle-averageweight': .35, 'averagemuscle-minweight': .15 }), { 'macrodetails/caucasian-female-young': 1, 'macrodetails/proportions/female-young-averagemuscle-averageweight-idealproportions': .5, 'head/head-oval': .4, 'chin/chin-width-decr': .15, 'mouth/mouth-angles-up': .55, 'nose/nose-scale-horiz-decr': .1 }, both({ 'cheek/*-cheek-bones-incr': .4 })) };

/* ---------- skeleton (the same bones as the players in Super Strikers) ---------- */
const mergeInto = (n) => /^toe/.test(n) ? n.replace(/^toe.*(\.[LR])$/, 'toe2-1$1') : /^metacarpal/.test(n) ? n.replace(/^metacarpal\d/, 'wrist') : /^breast/.test(n) ? 'spine02' : /^tongue/.test(n) ? 'jaw' : n;
const parentOf = (n) => { let p = M.skel.bones[n].parent; return p ? mergeInto(p) : null; };
const order = [], idx = {};
const visit = (n) => { if (n in idx) return; const p = parentOf(n); if (p) visit(p); idx[n] = order.length; order.push(n); };
Object.keys(M.skel.bones).filter(n => mergeInto(n) === n).forEach(visit);
const W = Array.from({ length: NV }, () => new Map());
for (const [b, list] of Object.entries(M.weights)) { if (!M.skel.bones[b]) continue; const k = idx[mergeInto(b)]; for (const [v, w] of list) W[v].set(k, (W[v].get(k) || 0) + w); }
const dom = Array.from({ length: NV }, (_, v) => { let b = 0, m = -1; for (const [k, x] of W[v]) if (x > m) { m = x; b = k; } return order[b]; });
const mixW = (list) => { const m = new Map(); for (const [w, k] of list) if (k) for (const [b, x] of w) m.set(b, (m.get(b) || 0) + x * k); return m; };
const isArm = (v) => /^(shoulder01|upperarm|lowerarm|wrist|finger)/.test(dom[v]), isLeg = (v) => /^(pelvis|upperleg|lowerleg|foot|toe)/.test(dom[v]), isHead = (v) => /^neck0[23]$/.test(dom[v]) || (!isArm(v) && !isLeg(v) && !/^(spine|root|clavicle|breast|neck01)/.test(dom[v]));

function build(name, who) {
  const P = M.base.slice(); { const d = M.delta(who.mix); for (let i = 0; i < NV * 3; i++) P[i] += d[i]; }
  const at = (v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], J = (n) => M.joint(M.skel.bones[n].head, P);
  const vPos = [], vUV = [], vW = [], vWeld = [], vScalp = []; let weldN = 0; const parts = {};
  const part = (n, fn) => { const tris = [], v0 = vWeld.length; fn(tris); parts[n] = { v0, vn: vWeld.length - v0, tris }; console.log(name, n.padEnd(9), vWeld.length - v0, 'verts', tris.length / 3, 'tris'); };

  /* a surface: verts [{p, w}], faces = polygons of [vert, u, v] */
  const fromFaces = (list) => { const map = new Map(), verts = [], faces = []; for (const f of list) faces.push(f.map(([v, t]) => { let i = map.get(v); if (i == null) { map.set(v, i = verts.length); verts.push({ src: v, p: at(v), w: W[v] }); } return [i, M.VT[t * 2], M.VT[t * 2 + 1]]; })); return { verts, faces }; };
  const fromProxy = (px, keep) => { const F = M.fit(px, P), map = new Map(), verts = [], faces = []; px.faces.forEach((f, k) => { if (keep && !keep(f, k, F)) return; faces.push(f.map(([v, t]) => { let i = map.get(v); if (i == null) { map.set(v, i = verts.length); verts.push({ p: [F[v * 3], F[v * 3 + 1], F[v * 3 + 2]], w: mixW([0, 1, 2].map(r => [W[px.refs[v * 3 + r]], Math.max(0, px.weights[v * 3 + r])])) }); } return [i, px.uvs[t * 2], px.uvs[t * 2 + 1]]; })); }); return { verts, faces }; };
  const normals = (sf) => { const n = sf.verts.map(() => [0, 0, 0]); for (const f of sf.faces) for (let k = 1; k < f.length - 1; k++) { const a = sf.verts[f[0][0]].p, m = cross(sub(sf.verts[f[k][0]].p, a), sub(sf.verts[f[k + 1][0]].p, a)); for (const i of [f[0][0], f[k][0], f[k + 1][0]]) for (let q = 0; q < 3; q++) n[i][q] += m[q]; } return n.map(unit); };
  const inflate = (sf, g) => { const n = normals(sf); sf.verts.forEach((v, i) => { const k = typeof g === 'function' ? g(v.p, v, n[i]) : g; v.p = v.p.map((x, a) => x + n[i][a] * k); }); return sf; };
  // keep the side where f(point) >= 0, cutting faces exactly along f = 0
  const cut = (sf, f) => {
    const val = sf.verts.map(v => f(v.p, v)), edge = new Map(), out = [];
    for (const poly of sf.faces) { const q = []; for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], fa = val[a[0]], fb = val[b[0]]; if (fa >= 0) q.push(a);
      if ((fa >= 0) !== (fb >= 0)) { const lo = a[0] < b[0] ? a : b, hi = lo === a ? b : a, key = lo[0] + '_' + hi[0], t = val[lo[0]] / (val[lo[0]] - val[hi[0]]); let e = edge.get(key); if (e == null) { const A = sf.verts[lo[0]], B = sf.verts[hi[0]]; e = sf.verts.length; edge.set(key, e); sf.verts.push({ p: lerp3(A.p, B.p, t), w: mixW([[A.w, 1 - t], [B.w, t]]), hem: true }); val.push(0); } q.push([e, lo[1] + (hi[1] - lo[1]) * t, lo[2] + (hi[2] - lo[2]) * t]); }
    } if (q.length > 2) out.push(q); }
    sf.faces = out; return sf;
  };
  // Catmull-Clark: four times the faces, and round instead of faceted
  const smooth = (sf) => {
    const V = sf.verts, nV = V.length, F = sf.faces, out = [], edges = new Map(), vf = V.map(() => []), ve = V.map(() => []);
    F.forEach((f, k) => { const c = [0, 0, 0]; for (const [i] of f) { for (let a = 0; a < 3; a++) c[a] += V[i].p[a] / f.length; vf[i].push(k); } out.push({ p: c, w: mixW(f.map(([i]) => [V[i].w, 1 / f.length])) }); });
    F.forEach((f, k) => f.forEach(([a], i) => { const b = f[(i + 1) % f.length][0], key = a < b ? a * 1e6 + b : b * 1e6 + a; let e = edges.get(key); if (!e) { edges.set(key, e = { a, b, f: [], i: 0 }); ve[a].push(e); ve[b].push(e); } e.f.push(k); }));
    const verts = V.map(() => null), fi = nV; for (const o of out) verts.push(o);
    for (const e of edges.values()) { e.i = verts.length; const A = V[e.a], B = V[e.b], m = lerp3(A.p, B.p, .5); verts.push({ p: e.f.length === 2 ? m.map((x, a) => (x + (out[e.f[0]].p[a] + out[e.f[1]].p[a]) / 2) / 2) : m, w: mixW([[A.w, .5], [B.w, .5]]) }); }
    V.forEach((v, i) => { const n = vf[i].length, rim = ve[i].filter(e => e.f.length !== 2); if (rim.length) { verts[i] = { p: rim.length === 2 ? v.p.map((x, a) => x * .75 + rim.reduce((s, e) => s + V[e.a === i ? e.b : e.a].p[a], 0) * .125) : v.p, w: v.w }; return; } const m = ve[i].length; verts[i] = { p: v.p.map((x, a) => (vf[i].reduce((s, k) => s + out[k].p[a], 0) / n + 2 * ve[i].reduce((s, e) => s + (V[e.a].p[a] + V[e.b].p[a]) / 2, 0) / m + (m - 3) * x) / m), w: v.w }; });
    const faces = []; F.forEach((f, k) => { const n = f.length, cu = f.reduce((s, c) => s + c[1], 0) / n, cv = f.reduce((s, c) => s + c[2], 0) / n, em = f.map(([a, u, v], i) => { const [b, u2, v2] = f[(i + 1) % n]; return [edges.get(a < b ? a * 1e6 + b : b * 1e6 + a).i, (u + u2) / 2, (v + v2) / 2]; }); for (let i = 0; i < n; i++) faces.push([f[i], em[i], [fi + k, cu, cv], em[(i + n - 1) % n]]); });
    return { verts, faces };
  };
  const emit = (sf, tris, uvFn) => {
    const map = new Map(), w0 = weldN; weldN += sf.verts.length;
    for (const f of sf.faces) { const g = f.map(([i, u, v]) => { const uv = uvFn ? uvFn(sf.verts[i], u, v, f) : [u, v], key = i + '_' + uv[0].toFixed(5) + '_' + uv[1].toFixed(5); let o = map.get(key); if (o == null) { map.set(key, o = vWeld.length); vPos.push(...sf.verts[i].p); vUV.push(uv[0], uv[1]); vW.push(sf.verts[i].w); vWeld.push(w0 + i); vScalp.push(sf.verts[i].scalp || 0); } return o; }); for (let k = 1; k < g.length - 1; k++) tris.push(g[0], g[k], g[k + 1]); }
  };

  const hip = J('upperleg01.L'), knee = J('lowerleg01.L'), ankle = J('foot.L'), shoulder = J('upperarm01.L'), elbow = J('lowerarm01.L'), wrist = J('wrist.L');
  const side = (p) => p[0] >= 0 ? 1 : -1, along = (a, b) => { const d = sub(b, a), L = dot(d, d); return (p) => dot([side(p) * p[0] - a[0], p[1] - a[1], p[2] - a[2]], d) / L; };
  const upArm = along(shoulder, elbow), loArm = along(elbow, wrist), shinT = along(knee, ankle), thighT = along(hip, knee), TAU = 2 * Math.PI;
  const rayTo = (O, T, D) => { let best = 0; for (const [a, b, c] of T) { const e1 = sub(b, a), e2 = sub(c, a), h = cross(D, e2), d = dot(e1, h); if (Math.abs(d) < 1e-9) continue; const s = sub(O, a), u = dot(s, h) / d; if (u < 0 || u > 1) continue; const q = cross(s, e1), v = dot(D, q) / d; if (v < 0 || u + v > 1) continue; const t = dot(e2, q) / d; if (t > best) best = t; } return best; };
  const triOf = (sf) => { const T = []; for (const f of sf.faces) for (let k = 1; k < f.length - 1; k++) T.push([sf.verts[f[0][0]].p, sf.verts[f[k][0]].p, sf.verts[f[k + 1][0]].p]); return T; };
  let footY = 9; for (let v = 0; v < NV; v++) if (/^(foot|toe)/.test(dom[v]) && P[v * 3 + 1] < footY && M.groups.body.length) footY = Math.min(footY, P[v * 3 + 1]);
  { footY = 9; for (const f of M.groups.body) for (const [v] of f) footY = Math.min(footY, P[v * 3 + 1]); }
  const soleY = footY - .22, headTop = (() => { let m = -9; for (const f of M.groups.body) for (const [v] of f) m = Math.max(m, P[v * 3 + 1]); return m; })(), SC0 = who.height / (headTop - footY);
  const near = (() => { const c = []; for (const f of M.groups.body) for (const [v] of f) c.push(v); const ids = [...new Set(c)], cell = .5, g = new Map(), key = (p) => p.map(x => Math.floor(x / cell)); for (const v of ids) { const k = key(at(v)).join(); (g.get(k) || g.set(k, []).get(k)).push(v); }
    return (p, ok) => { const [a, b, c2] = key(p); for (let r = 1; r < 9; r++) { let best = -1, bd = 1e9; for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) for (const v of g.get([a + i, b + j, c2 + k].join()) || []) { if (ok && !ok(v)) continue; const d = Math.hypot(p[0] - P[v * 3], p[1] - P[v * 3 + 1], p[2] - P[v * 3 + 2]); if (d < bd) { bd = d; best = v; } } if (best >= 0 && bd < r * cell) return best; } return ids[0]; }; })();

  /* ---------- head and neck ---------- */
  const eyeY = J('eye.L')[1], eyeZ = J('eye.L')[2], neckY = J('neck01')[1] - .35;
  const headF = M.groups.body.filter(f => f.every(([v]) => isHead(v))), HC = [0, eyeY + .28, J('head')[2] + .34];
  const skull = []; for (const f of headF) for (let k = 1; k < f.length - 1; k++) skull.push([at(f[0][0]), at(f[k][0]), at(f[k + 1][0])]);
  part('teeth', t => { const sf = fromFaces(M.groups['helper-upper-teeth']); sf.verts.forEach(v => { v.p[2] -= .05; }); emit(sf, t); });

  /* ---------- helmet: a smooth shell grown from the skull, low over the ears ---------- */
  const headW = new Map([[idx.head, 1]]), AZ = 120, EL = 30, dirAt = (az, el) => [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
  const RIM = [[0, .335], [30, .31], [52, .1], [70, -.3], [88, -.6], [112, -.66], [140, -.5], [180, -.4]];
  const rimEl = (az) => { let d = az * 180 / Math.PI; d = ((d % 360) + 360) % 360; if (d > 180) d = 360 - d; let i = 0; while (i < RIM.length - 2 && d > RIM[i + 1][0]) i++; const P0 = RIM[Math.max(0, i - 1)], A = RIM[i], B = RIM[i + 1], P3 = RIM[Math.min(RIM.length - 1, i + 2)], u = (d - A[0]) / (B[0] - A[0]), h = B[0] - A[0]; const ma = i === 0 ? 0 : (B[1] - P0[1]) / (B[0] - P0[0]) * h, mb = i + 2 >= RIM.length ? 0 : (P3[1] - A[1]) / (P3[0] - A[0]) * h; const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * A[1] + (u3 - 2 * u2 + u) * ma + (-2 * u3 + 3 * u2) * B[1] + (u3 - u2) * mb; };
  // the head measured on a regular grid, then smoothed until nothing of the ears or hairline shows
  const NE = 44, elAt = (i) => -.95 + (Math.PI / 2 + .95) * i / NE; let G0 = []; for (let i = 0; i <= NE; i++) { const row = []; for (let j = 0; j < AZ; j++) row.push(rayTo(HC, skull, dirAt(j / AZ * TAU, elAt(i)))); G0.push(row); }
  const raw = G0.map(r => r.slice()); for (let k = 0; k < 26; k++) G0 = G0.map((row, i) => row.map((r, j) => { let s = 0, n = 0; for (let a = -1; a <= 1; a++) for (let b = -2; b <= 2; b++) { s += G0[clamp(i + a, 0, NE)][(j + b + AZ) % AZ]; n++; } const m = s / n; return i >= NE - 1 ? G0[NE].reduce((x, y) => x + y, 0) / AZ : m; }));
  let over = 0; for (let i = 0; i <= NE; i++) for (let j = 0; j < AZ; j++) if (elAt(i) > rimEl(j / AZ * TAU)) over = Math.max(over, raw[i][j] - G0[i][j]);
  const gridR = (az, el) => { const x = ((az / TAU * AZ) % AZ + AZ) % AZ, y = clamp((el + .95) / (Math.PI / 2 + .95) * NE, 0, NE), i = Math.min(NE - 1, Math.floor(y)), j = Math.floor(x), fx = x - j, fy = y - i, j1 = (j + 1) % AZ; return (G0[i][j % AZ] * (1 - fx) + G0[i][j1] * fx) * (1 - fy) + (G0[i + 1][j % AZ] * (1 - fx) + G0[i + 1][j1] * fx) * fy; };
  const shellR = (az, el) => gridR(az, el) + .2 + Math.min(.16, over) * .6 + .07 * sm(-.1, .8, el);
  const polar = (az, el, r) => { const d = dirAt(az, el); return HC.map((c, a) => c + d[a] * r); };
  console.log('helmet: ears stand', over.toFixed(3), 'out of the smoothed skull');
  part('helmet', t => {
    const sf = { verts: [], faces: [] }, V = (p) => { sf.verts.push({ p, w: headW }); return sf.verts.length - 1; }, elOf = (az, i) => rimEl(az) + (Math.PI / 2 - rimEl(az)) * i / EL;
    // section through the shell: inside, round the edge, outside. v in the picture: 0..0.12 lining, 0.15 rim, 0.2..1 outside
    const lip = [[-.24, 0, .02], [-.2, -.035, .06], [-.13, -.06, .1], [-.05, -.055, .14], [0, -.02, .17]], rows = [];
    for (let i = 7; i >= 1; i--) rows.push([(az) => polar(az, elOf(az, i), shellR(az, elOf(az, i)) - .24), .015]);
    for (const [dr, de, v] of lip) rows.push([(az) => polar(az, elOf(az, 0) + de, shellR(az, elOf(az, 0)) + dr), v]);
    for (let i = 1; i <= EL; i++) rows.push([(az) => { const el = elOf(az, i); let r = shellR(az, el);
      const back = Math.cos(az); r += .035 * Math.sin(Math.min(1, i / 7) * Math.PI) * sm(.2, -.6, back);                                          // a soft bulge behind
      for (const s of [-1, 1]) { const x = Math.sin(az) * Math.cos(el) * s, z = Math.cos(az) * Math.cos(el); r += .045 * Math.exp(-(((x - .42) / .09) ** 2)) * sm(-.75, -.3, z) * sm(.93, .5, z) * sm(.15, .5, el); }   // two ridges front to back
      return polar(az, el, r); }, .2 + .8 * i / EL]);
    const id = rows.map(([f]) => Array.from({ length: AZ }, (_, j) => V(f(j / AZ * TAU)))); for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < AZ; j++) { const k = (j + 1) % AZ, u0 = j / AZ, u1 = (j + 1) / AZ; sf.faces.push([[id[i][j], u0, rows[i][1]], [id[i][k], u1, rows[i][1]], [id[i + 1][k], u1, rows[i + 1][1]], [id[i + 1][j], u0, rows[i + 1][1]]]); }
    emit(sf, t);
  });

  part('skin', t => { const sf = smooth(fromFaces(M.groups.body.filter(f => f.some(([v]) => isHead(v)) || f.every(([v]) => !isArm(v) && !isLeg(v) && at(v)[1] > neckY && Math.abs(at(v)[0]) < .8)))); const seen = sf.verts.map(({ p }) => { const d = sub(p, HC), L = Math.hypot(...d), el = Math.asin(d[1] / L), az = Math.atan2(d[0], d[2]); return el < rimEl(az) + .55 && !(L < .75 && d[2] < .75) && p[1] > J('neck02')[1] - .1; }); sf.faces = sf.faces.filter(f => f.some(([i]) => seen[i])); emit(sf, t); });

  /* ---------- goggles: lens, frame, foam and strap ---------- */
  const faceT = triOf(fromFaces(headF)), noseZ = (y) => rayTo([0, y, HC[2]], faceT, [0, 0, 1]) + HC[2];
  const gy = eyeY + .06, half = .92, hh = .46, front = Math.max(noseZ(eyeY + .1), noseZ(eyeY + .42)) + .17, Rl = 1.22, zc = front - Rl;      // the lens is part of a barrel this wide
  const lensP = (a, b, d = 0) => { const v = b * hh, r = Rl + d - .16 * b * b, h = half * a, th = h / Rl; return [Math.sin(th) * r, gy + v, zc + Math.cos(th) * r]; };
  // outline: a wide rounded shape with a notch for the nose
  const outline = (q, k) => { const c = Math.cos(q), s = Math.sin(q), n = 3.1, r = Math.pow(Math.pow(Math.abs(c), n) + Math.pow(Math.abs(s), n), -1 / n); let a = c * r, b = s * r; if (b < 0) b *= 1 - .52 * Math.exp(-((a / .2) ** 2)); if (b > 0) b *= .94 + .06 * (1 - a * a); a *= 1.06; return [a * k, b * k + (1 - k) * .04]; };
  const ringN = 112;
  part('lens', t => { const sf = { verts: [], faces: [] }, V = (p) => { sf.verts.push({ p, w: headW }); return sf.verts.length - 1; }, K = 14, id = []; for (let i = 1; i <= K; i++) id.push(Array.from({ length: ringN }, (_, j) => { const [a, b] = outline(j / ringN * TAU, i / K * .95); return [V(lensP(a, b, .015 * (1 - (i / K) ** 6))), .5 + a / 2.2, .5 + b / 2.2]; })); const c = [V(lensP(0, .04, .015)), .5, .52]; for (let j = 0; j < ringN; j++) { const k = (j + 1) % ringN; sf.faces.push([c, id[0][j], id[0][k]]); for (let i = 0; i < K - 1; i++) sf.faces.push([id[i][j], id[i + 1][j], id[i + 1][k], id[i][k]]); } emit(sf, t); });
  part('frame', t => {
    const sf = { verts: [], faces: [] }, V = (p) => { sf.verts.push({ p, w: headW }); return sf.verts.length - 1; };
    const sect = [[.93, -.02, .02], [.945, .03, .05], [.985, .05, .1], [1.03, .035, .15], [1.05, -.02, .2], [1.05, -.1, .3], [1.04, -.16, .45]], rows = sect.map(([k, d, v]) => [(q) => { const [a, b] = outline(q, k); return lensP(a, b, d); }, v]);
    // foam: from the frame back to the face
    const foam = (w) => (q) => { const [a, b] = outline(q, 1.02), A = lensP(a, b, -.16), O = [0, A[1], HC[2]], D = unit([A[0], 0, Math.max(.05, A[2] - HC[2])]), r = Math.max(.75, rayTo(O, faceT, D) - .03), F = O.map((x, i) => x + D[i] * r), B = lensP(a, b, -.16 - .55 * a * a); const deep = Math.hypot(A[0], A[2] - HC[2]) < r ? A : F; return lerp3(A, lerp3(B, deep, .8), w); };
    rows.push([foam(.4), .6], [foam(1), .75]); const id = rows.map(([f]) => Array.from({ length: ringN }, (_, j) => V(f(j / ringN * TAU))));
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < ringN; j++) { const k = (j + 1) % ringN; sf.faces.push([[id[i][j], j / ringN, rows[i][1]], [id[i + 1][j], j / ringN, rows[i + 1][1]], [id[i + 1][k], (j + 1) / ringN, rows[i + 1][1]], [id[i][k], (j + 1) / ringN, rows[i][1]]]); } emit(sf, t);
  });
  part('strap', t => {
    const sf = { verts: [], faces: [] }, V = (p) => { sf.verts.push({ p, w: headW }); return sf.verts.length - 1; }, n = 120, a0 = 48 / 180 * Math.PI, W2 = .2, tip = lensP(1.06, .04, -.08);
    const mid = (az) => { const back = (1 - Math.cos(az)) / 2; return lerp3([.12], [.02], back)[0] ; }, pos = (s, w, d) => { const az = a0 + (TAU - 2 * a0) * s, m = Math.min(s, 1 - s) * n, el = mid(az) + w * W2 * .9 / 1.1, r = Math.max(shellR(az, Math.max(el, rimEl(az))), 0) + .03 + d, p = polar(az, el, r), k = sm(0, 13, m), E = lensP(s < .5 ? 1.07 : -1.07, .04 + w * .36, -.09 + d); return lerp3(E, p, k); };
    const sec = [[-1, -.025], [-1, .012], [-.9, .025], [.9, .025], [1, .012], [1, -.025]], id = sec.map(([w, d]) => Array.from({ length: n + 1 }, (_, i) => V(pos(i / n, w, d)))); void tip;
    for (let k = 0; k < sec.length - 1; k++) for (let i = 0; i < n; i++) sf.faces.push([[id[k][i], i / n, k / 5], [id[k][i + 1], (i + 1) / n, k / 5], [id[k + 1][i + 1], (i + 1) / n, (k + 1) / 5], [id[k + 1][i], i / n, (k + 1) / 5]]);
    emit(sf, t);
  });

  /* ---------- pants and jacket ---------- */
  const suit = M.proxy('outfit_male_casualsuit01'), isl = Array.from({ length: suit.uvs.length / 2 }, (_, i) => i), fd = (i) => isl[i] === i ? i : (isl[i] = fd(isl[i])); for (const f of suit.faces) for (const c of f) isl[fd(c[1])] = fd(f[0][1]);
  const box = {}; for (const f of suit.faces) for (const [, t] of f) { const r = fd(t), o = box[r] = box[r] || [9, 9, -9, -9], u = suit.uvs[t * 2], v = suit.uvs[t * 2 + 1]; o[0] = Math.min(o[0], u); o[1] = Math.min(o[1], v); o[2] = Math.max(o[2], u); o[3] = Math.max(o[3], v); }
  const kind = (f) => { const [u0, v0, u1, v1] = box[fd(f[0][1])]; return u0 > .3 && u1 < .75 && v1 - v0 > .3 ? 'trousers' : (u1 < .32 && v0 > .66) || (u0 > .7 && v0 > .79 && v1 - v0 < .1) ? 'shoes' : 'shirt'; };
  const relax = (sf, n, k, ok) => { const N0 = sf.verts.map(() => new Set()); for (const f of sf.faces) f.forEach(([a], i) => { const b = f[(i + 1) % f.length][0]; N0[a].add(b); N0[b].add(a); }); for (let q = 0; q < n; q++) { const o = sf.verts.map(v => v.p); sf.verts.forEach((v, i) => { const w = ok ? ok(v.p, v) : 1; if (!w || !N0[i].size) return; const c = [0, 0, 0]; for (const b of N0[i]) for (let a = 0; a < 3; a++) c[a] += o[b][a] / N0[i].size; v.p = lerp3(o[i], c, k * w); }); } return sf; };
  // push cloth out from the bone line until it is at least r away
  const loosen = (sf, sel, a, b, rAt) => { const d = sub(b, a), L = dot(d, d); for (const v of sf.verts) { const s = side(v.p), k = sel(v); if (k <= 0) continue; const q = [v.p[0] * s, v.p[1], v.p[2]], u = dot(sub(q, a), d) / L, c = lerp3(a, b, clamp(u, -.3, 1.5)), e = sub(q, c), r = Math.hypot(...e) || 1e-6, want = rAt(u, e); if (r < want) { const m = r + (want - r) * k; const z = c.map((x, i) => x + e[i] / r * m); v.p = [z[0] * s, z[1], z[2]]; } } return sf; };
  const legK = [...Array(order.length).keys()].filter(k => /^(upperleg|lowerleg|foot|toe)/.test(order[k])), armK = [...Array(order.length).keys()].filter(k => /^(upperarm|lowerarm|wrist|finger)/.test(order[k])), sum = (v, K) => K.reduce((a, k) => a + (v.w.get(k) || 0), 0);
  const thicken = (sf, g) => { const nn = normals(sf), lip = new Map(), add = [], cnt = new Map(); for (const f of sf.faces) f.forEach(([a], i) => { const b = f[(i + 1) % f.length][0], k = a < b ? a + '_' + b : b + '_' + a; cnt.set(k, (cnt.get(k) || 0) + 1); }); const inner = (i) => { let k = lip.get(i); if (k == null) { const v = sf.verts[i]; lip.set(i, k = sf.verts.length); sf.verts.push({ p: v.p.map((x, a) => x - nn[i][a] * g), w: v.w }); } return k; }; for (const f of sf.faces) f.forEach((A, i) => { const B = f[(i + 1) % f.length], k = A[0] < B[0] ? A[0] + '_' + B[0] : B[0] + '_' + A[0]; if (cnt.get(k) === 1) add.push([B, A, [inner(A[0]), A[1], A[2]], [inner(B[0]), B[1], B[2]]]); }); sf.faces.push(...add); return sf; };
  // even out how strongly each bone pulls, so that cloth bends in curves and not in creases
  const softW = (sf, n) => { const N0 = sf.verts.map(() => new Set()); for (const f of sf.faces) f.forEach(([a], i) => { const b = f[(i + 1) % f.length][0]; N0[a].add(b); N0[b].add(a); }); for (let q = 0; q < n; q++) { const o = sf.verts.map(v => v.w); sf.verts.forEach((v, i) => { const k = [...N0[i]]; if (k.length) v.w = mixW([[o[i], .4], ...k.map(b => [o[b], .6 / k.length])]); }); } };
  let pants = fromProxy(suit, f => kind(f) === 'trousers');
  pants = relax(pants, 5, .5); inflate(pants, .13); { const lowP = Math.min(...pants.verts.map(v => v.p[1])), want = soleY + .95; for (const v of pants.verts) { const t = shinT(v.p); if (t > .45) v.p[1] += (want - lowP) * sm(.45, 1, t); } }
  loosen(pants, v => sm(.3, .8, sum(v, legK)), knee, ankle, (u) => .84 + .26 * sm(-.1, .7, u)); loosen(pants, v => sm(.5, .9, sum(v, legK)) * sm(.25, .6, thighT(v.p)), hip, knee, (u) => .98 - .1 * u); relax(pants, 3, .5); softW(pants, 5); pants = smooth(pants); thicken(pants, .06);
  part('pants', t => emit(pants, t));
  const y2_ = hip[1] - .95; let jk = fromProxy(suit, f => kind(f) === 'shirt'); jk = relax(jk, 4, .5); inflate(jk, .16);
  jk.verts.forEach(v => { const p = v.p, s = side(p), d = [p[0] - s * shoulder[0], p[1] - shoulder[1], p[2] - shoulder[2]], L = Math.hypot(...d), up = sm(-.5, .5, d[1] + s * d[0] * .6), k = .12 * sm(2.1, .7, L) * up; v.p = p.map((x, a) => x - d[a] * k); });
  loosen(jk, v => sm(.5, .9, sum(v, armK)), shoulder, elbow, (u) => .8 - .1 * u); loosen(jk, v => sm(.5, .9, sum(v, armK)), elbow, wrist, (u) => .74 - .16 * u); relax(jk, 3, .5);
  { // the jacket hangs over the hips: carry the bottom edge down outside the pants
    const cnt = new Map(); for (const f of jk.faces) f.forEach((A, i) => { const B = f[(i + 1) % f.length], k = A[0] < B[0] ? A[0] + '_' + B[0] : B[0] + '_' + A[0], e = cnt.get(k); if (e) e.n++; else cnt.set(k, { n: 1, A, B }); }); const low = (i) => jk.verts[i].p[1] < J('spine03')[1] + .6 && Math.abs(jk.verts[i].p[0]) < 2.4 && sum(jk.verts[i], armK) < .3, edges = [...cnt.values()].filter(e => e.n === 1 && low(e.A[0]) && low(e.B[0])), pt = triOf(pants), hem = new Map(), RN = 7, y1 = Math.min(...edges.map(e => jk.verts[e.A[0]].p[1])), y2 = hip[1] - .95;
    const col = (i) => { let c = hem.get(i); if (c) return c; const v = jk.verts[i]; c = [i]; const cx = [0, 0, J('spine05')[2]], az = Math.atan2(v.p[0] - cx[0], v.p[2] - cx[2]); let r0 = Math.hypot(v.p[0], v.p[2] - cx[2]); for (let k = 1; k <= RN; k++) { const y = v.p[1] + (y2 - v.p[1]) * k / RN, D = [Math.sin(az), 0, Math.cos(az)]; let r = 0; for (const q of [-.12, 0, .12]) for (const dy of [-.15, 0, .15]) r = Math.max(r, rayTo([cx[0], y + dy, cx[2]], pt, [Math.sin(az + q), 0, Math.cos(az + q)])); r0 = Math.max(r0 * .955, r + .07); const p = [cx[0] + D[0] * r0, y, cx[2] + D[2] * r0]; jk.verts.push({ p, w: W[near(p, q => !isArm(q))] }); c.push(jk.verts.length - 1); } hem.set(i, c); return c; };
    for (const { A, B } of edges) { const a = col(A[0]), b = col(B[0]); for (let k = 0; k < RN; k++) jk.faces.push([[b[k], B[1], B[2]], [a[k], A[1], A[2]], [a[k + 1], A[1], A[2] - .0001 * (k + 1)], [b[k + 1], B[1], B[2] - .0001 * (k + 1)]]); } void y1; console.log('hem edges', edges.length);
  }
  relax(jk, 3, .5, (p) => sm(J('spine03')[1] + .7, J('spine04')[1], p[1])); jk = relax(jk, 5, .5, (p) => sm(J('spine04')[1] + .2, J('spine05')[1], p[1]) * sm(y2_ + .05, y2_ + .4, p[1])); jk = smooth(jk);
  { // below the waist the jacket moves exactly as the pants under it do, so they never pass through each other
    const cell = .4, g = new Map(), key = (p) => p.map(x => Math.floor(x / cell)); pants.verts.forEach((v) => { const k = key(v.p).join(); (g.get(k) || g.set(k, []).get(k)).push(v); }); const nearest = (p) => { const [a, b, c] = key(p); for (let q = 1; q < 8; q++) { let best = null, bd = 1e9; for (let i = -q; i <= q; i++) for (let j = -q; j <= q; j++) for (let k = -q; k <= q; k++) for (const v of g.get([a + i, b + j, c + k].join()) || []) { const d = Math.hypot(p[0] - v.p[0], p[1] - v.p[1], p[2] - v.p[2]); if (d < bd) { bd = d; best = v; } } if (best && bd < q * cell) return best; } return null; };
    for (const v of jk.verts) { if (sum(v, armK) > .2 && v.p[1] > hip[1] + 1) continue; const k = sm(J('spine04')[1] + .7, J('spine04')[1] - .1, v.p[1]) * (Math.abs(v.p[0]) < 2.4 ? 1 : 0); if (k > 0) { const q = nearest(v.p); if (q) v.w = mixW([[v.w, 1 - k], [q.w, k]]); } } }
  // cuffs: a gathered band at the wrist, over the glove
  cut(jk, (p, v) => sum(v, armK) < .35 ? 1 : 1.02 - loArm(p)); thicken(jk, .07); part('jacket', t => emit(jk, t));

  /* ---------- collar: a tall soft funnel round the neck ---------- */
  part('collar', t => {
    const neckT = triOf(fromFaces(M.groups.body.filter(f => f.every(([v]) => !isArm(v) && !isLeg(v) && at(v)[1] > neckY - 1)))), y0 = J('neck01')[1] - .1, y1 = J('neck03')[1] + .16, n = 80, K = 12, sf = { verts: [], faces: [] }, cz = (y) => J('neck01')[2] + (J('head')[2] - J('neck01')[2]) * clamp((y - J('neck01')[1]) / (J('head')[1] - J('neck01')[1]), -1, 1.5) + .1;
    const nw = (y) => { const names = ['spine01', 'neck01', 'neck02', 'neck03'], h = names.map(k => J(k)[1]); let i = 0; while (i < 2 && y > h[i + 1]) i++; const u = clamp((y - h[i]) / (h[i + 1] - h[i]), 0, 1) * .85; return new Map([[idx[names[i]], 1 - u], [idx[names[i + 1]], u]]); };
    const R0 = (az, u) => { const y = y0 + (y1 - y0) * u, yy = Math.min(y, J('neck03')[1] - .15); let r = 0, c = 0; for (let q = -4; q <= 4; q++) { r += Math.min(1.25, rayTo([0, yy, cz(yy)], neckT, [Math.sin(az + q * .12), 0, Math.cos(az + q * .12)])); c++; } r /= c; const fr = Math.max(0, Math.cos(az)); return r + .2 + .1 * u + .34 * (1 - sm(0, .3, u)) + .1 * fr * u; };
    const rows = []; for (let k = 0; k <= K; k++) rows.push([k / K, 0, k / K * .8]); rows.push([1.02, -.05, .84], [1.01, -.11, .88], [.93, -.14, .94], [.6, -.14, 1]);
    const id = rows.map(([u, d]) => Array.from({ length: n }, (_, j) => { const az = j / n * TAU, dip = .16 * (Math.cos(az) + 1) / 2, y = y0 + (y1 - y0) * u - dip * u, r = R0(az, Math.min(1, u)) + d + .03 * Math.sin(u * 9.5) * (1 - u) * 1.2, p = [Math.sin(az) * r, y, cz(y) + Math.cos(az) * r]; sf.verts.push({ p, w: nw(y) }); return sf.verts.length - 1; }));
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; sf.faces.push([[id[i][j], j / n, rows[i][2]], [id[i][k], (j + 1) / n, rows[i][2]], [id[i + 1][k], (j + 1) / n, rows[i + 1][2]], [id[i + 1][j], j / n, rows[i + 1][2]]]); } emit(sf, t);
  });

  /* ---------- gloves ---------- */
  part('gloves', t => { const sf = fromFaces(M.groups.body.filter(f => f.every(([v]) => isArm(v)) && f.some(([v]) => loArm(at(v)) > .82))); inflate(sf, (p) => .075 + .05 * sm(1.05, .9, loArm(p))); relax(sf, 2, .5); inflate(sf, .03); emit(sf, t); });

  /* ---------- boots: rounded shapes melted together, then meshed ---------- */
  const net = (f, lo, hi, h) => {   // surface nets
    const n = [0, 1, 2].map(k => Math.ceil((hi[k] - lo[k]) / h) + 1), id = (i, j, k) => (i * n[1] + j) * n[2] + k, val = new Float32Array(n[0] * n[1] * n[2]), pt = (i, j, k) => [lo[0] + i * h, lo[1] + j * h, lo[2] + k * h]; for (let i = 0; i < n[0]; i++) for (let j = 0; j < n[1]; j++) for (let k = 0; k < n[2]; k++) val[id(i, j, k)] = f(pt(i, j, k));
    const cell = new Map(), V = [], F = [], C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (let i = 0; i < n[0] - 1; i++) for (let j = 0; j < n[1] - 1; j++) for (let k = 0; k < n[2] - 1; k++) { const v = C.map(c => val[id(i + c[0], j + c[1], k + c[2])]); if (v.every(x => x > 0) || v.every(x => x <= 0)) continue; const s = [0, 0, 0]; let m = 0; for (const [a, b] of E) if ((v[a] > 0) !== (v[b] > 0)) { const u = v[a] / (v[a] - v[b]); for (let q = 0; q < 3; q++) s[q] += C[a][q] + (C[b][q] - C[a][q]) * u; m++; } cell.set(id(i, j, k), V.length); V.push([lo[0] + (i + s[0] / m) * h, lo[1] + (j + s[1] / m) * h, lo[2] + (k + s[2] / m) * h]); }
    for (let i = 1; i < n[0] - 1; i++) for (let j = 1; j < n[1] - 1; j++) for (let k = 1; k < n[2] - 1; k++) { const a = val[id(i, j, k)] > 0, q = (b, w) => { const r = w.map(c => cell.get(id(...c))); F.push(a ? r : r.reverse()); void b; }; if (a !== (val[id(i + 1, j, k)] > 0)) q(0, [[i, j - 1, k - 1], [i, j, k - 1], [i, j, k], [i, j - 1, k]]); if (a !== (val[id(i, j + 1, k)] > 0)) q(1, [[i - 1, j, k - 1], [i - 1, j, k], [i, j, k], [i, j, k - 1]]); if (a !== (val[id(i, j, k + 1)] > 0)) q(2, [[i - 1, j - 1, k], [i, j - 1, k], [i, j, k], [i - 1, j, k]]); }
    return { V, F };
  };
  const smin = (a, b, k) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k / 4; }, cone = (p, a, b, ra, rb, sx = 1) => { const d = sub(b, a), u = clamp(dot(sub(p, a), d) / dot(d, d), 0, 1), c = lerp3(a, b, u); return Math.hypot(p[0] - c[0], p[1] - c[1], (p[2] - c[2]) / sx) - (ra + (rb - ra) * u); };
  const toeJ = J('toe2-1.L'), fd2 = unit([toeJ[0] - ankle[0], 0, toeJ[2] - ankle[2]]), sd2 = [fd2[2], 0, -fd2[0]], shin = sub(knee, ankle), toFoot = (p) => [dot(sub(p, ankle), fd2), p[1] - soleY, dot(sub(p, ankle), sd2)], aY = ankle[1] - soleY, sh = toFoot(knee), up = (y) => { const u = (y - aY) / (sh[1] - aY); return [sh[0] * u, y, sh[2] * u]; }; void shin;
  // a: forward from the ankle, b: up from the sole, c: outwards
  const soleW = (a) => .47 + .1 * sm(.2, 1.5, a) - .02 * sm(-.2, -.7, a), soleSdf = (p, g) => { const a = clamp(p[0], -.28 - g * .5, 1.72 + g * .5), w = soleW(p[0]) + g; return Math.max(Math.hypot(p[0] - a, p[2] * (w / w)) - w, p[1] - .34 - .1 * sm(1.4, 2.4, p[0]), -p[1] + .02 * 0); };
  const bootSdf = (p) => { let d = cone(p, [-.12, .66, 0], [1.62, .52, 0], .52, .5, 1.02); d = smin(d, cone(p, [.3, .95, 0], [1.2, .7, 0], .5, .46, 1), .3); d = smin(d, cone(p, up(aY - .05), up(2.4), .6, .7, .96), .35); d = Math.max(d, p[1] - 1.8 - .25 * sm(-.3, .6, p[0]), .2 - p[1]); const groove = .03 * Math.exp(-(((p[1] - 1.62 - p[0] * .25) / .05) ** 2)); return smin(d + groove, soleSdf(p, .06), .06); };
  const mesh = net(bootSdf, [-1.1, -.12, -.95], [2.6, 3.6, .95], .095); console.log('boot', mesh.V.length);
  part('boots', t => { const footW = new Map([[idx['foot.L'], 1]]), shinW = new Map([[idx['lowerleg02.L'], 1]]), sw = (m, s) => { if (s > 0) return m; const o = new Map(); for (const [k, w] of m) o.set(idx[order[k].replace(/\.L$/, '.R')], w); return o; };
    for (const s of [1, -1]) { const sf = { verts: mesh.V.map(q => { const p = ankle.map((x, a) => x + fd2[a] * q[0] + sd2[a] * q[2]); p[1] = soleY + q[1]; p[0] *= s; const k = sm(aY - .1, aY + .9, q[1]); return { p, w: sw(mixW([[footW, 1 - k], [shinW, k]]), s), q }; }), faces: mesh.F.map(f => { const g = f.map(i => [i, clamp((mesh.V[i][0] + 1.1) / 3.7, 0, 1), clamp(mesh.V[i][1] / 3.5, 0, 1)]); return s > 0 ? g : g.reverse(); }) }; relax(sf, 2, .4, (p, v) => sm(.05, .2, v.q[1])); emit(sf, t); } });

  const conv0 = (p) => [(p[2] - J('root')[2]) * SC0, (p[1] - soleY) * SC0, -p[0] * SC0].map(x => +x.toFixed(4)), rimOut = Array.from({ length: 72 }, (_, i) => { const az = i / 72 * TAU, el = rimEl(az); return [...conv0(polar(az, el + .1, gridR(az, el + .1) + .02)), ...conv0(polar(az, el - .06, shellR(az, el) - .1))]; });      // where hair leaves the helmet: a point inside, a point just below the edge

  /* ---------- into the game's frame ---------- */
  const N = vWeld.length, root = J('root'); let hi = 0; for (let i = parts.skin.v0; i < parts.skin.v0 + parts.skin.vn; i++) hi = Math.max(hi, vPos[i * 3 + 1]);
  const SC = SC0, conv = (p) => [(p[2] - root[2]) * SC, (p[1] - soleY) * SC, -p[0] * SC], pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) pos.set(conv(vPos.slice(i * 3, i * 3 + 3)), i * 3);
  const bones = order.map(n => ({ name: n, parent: parentOf(n) ? idx[parentOf(n)] : -1, head: conv(J(n)).map(x => +x.toFixed(5)) }));
  const si = new Uint8Array(N * 4), sw = new Uint8Array(N * 4); vW.forEach((m, i) => { const e = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), tot = e.reduce((s, x) => s + x[1], 0) || 1; let acc = 0; for (let k = e.length - 1; k >= 0; k--) { const [b, w] = e[k], q = k === 0 ? 255 - acc : Math.floor(w / tot * 255); si[i * 4 + k] = b; sw[i * 4 + k] = q; acc += q; } });
  const nor = new Float64Array(weldN * 3); for (const p of Object.values(parts)) for (let t = 0; t < p.tris.length; t += 3) { const [a, b, c] = [p.tris[t] * 3, p.tris[t + 1] * 3, p.tris[t + 2] * 3], n = cross([pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]], [pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]]); for (let q = 0; q < 3; q++) for (let k = 0; k < 3; k++) nor[vWeld[p.tris[t + q]] * 3 + k] += n[k]; }
  for (let i = 0; i < weldN; i++) { const L = Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) nor[i * 3 + k] /= L; }

  /* ---------- soft shading: how much open sky each vertex sees ---------- */
  const ao = new Uint8Array(N).fill(255); {
    const G = 640, HALF = 1.1, buf = new Float32Array(G * G), cy = .92, all = Object.keys(parts), jobs = [[all, all]];
    for (const [occ, recv] of jobs) {
      const sum = new Float64Array(N), tot = new Float64Array(N), DIRS = recv.length > 1 ? 150 : 60;
      for (let d = 0; d < DIRS; d++) {
        const y = 1 - 2 * (d + .5) / DIRS, r = Math.sqrt(1 - y * y), f = d * 2.399963, D = [Math.cos(f) * r, y, Math.sin(f) * r], Rv = unit(cross(Math.abs(D[1]) < .9 ? [0, 1, 0] : [1, 0, 0], D)), Uv = cross(D, Rv), sc = G / 2 / HALF, X = new Float32Array(N), Yp = new Float32Array(N), Zd = new Float32Array(N);
        for (let i = 0; i < N; i++) { const q = [pos[i * 3], pos[i * 3 + 1] - cy, pos[i * 3 + 2]]; X[i] = dot(q, Rv) * sc + G / 2; Yp[i] = dot(q, Uv) * sc + G / 2; Zd[i] = dot(q, D); } buf.fill(-9);
        for (const o of occ) { const t = parts[o].tris; for (let q = 0; q < t.length; q += 3) { const a = t[q], b = t[q + 1], c = t[q + 2], ar = (X[b] - X[a]) * (Yp[c] - Yp[a]) - (X[c] - X[a]) * (Yp[b] - Yp[a]); if (Math.abs(ar) < 1e-9) continue; const x0 = Math.max(0, Math.ceil(Math.min(X[a], X[b], X[c]) - .5)), x1 = Math.min(G - 1, Math.floor(Math.max(X[a], X[b], X[c]) + .5)), y0 = Math.max(0, Math.ceil(Math.min(Yp[a], Yp[b], Yp[c]) - .5)), y1 = Math.min(G - 1, Math.floor(Math.max(Yp[a], Yp[b], Yp[c]) + .5)); for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) { const b1 = ((xx - X[a]) * (Yp[c] - Yp[a]) - (X[c] - X[a]) * (yy - Yp[a])) / ar, b2 = ((X[b] - X[a]) * (yy - Yp[a]) - (xx - X[a]) * (Yp[b] - Yp[a])) / ar; if (b1 < -.02 || b2 < -.02 || b1 + b2 > 1.02) continue; const z = Zd[a] + (Zd[b] - Zd[a]) * b1 + (Zd[c] - Zd[a]) * b2; if (z > buf[yy * G + xx]) buf[yy * G + xx] = z; } } }
        for (const n of recv) for (let i = parts[n].v0; i < parts[n].v0 + parts[n].vn; i++) { const w = vWeld[i] * 3, nn = [nor[w], nor[w + 1], nor[w + 2]], c = dot(nn, D); if (c <= .05) continue; const xx = Math.round(X[i] + .004 * dot(nn, Rv) * sc), yy = Math.round(Yp[i] + .004 * dot(nn, Uv) * sc); tot[i] += c; if (xx < 0 || yy < 0 || xx >= G || yy >= G || Zd[i] + .009 > buf[yy * G + xx]) sum[i] += c; }
      }
      for (const n of recv) for (let i = parts[n].v0; i < parts[n].v0 + parts[n].vn; i++) ao[i] = Math.round(255 * (tot[i] ? sum[i] / tot[i] : 1));
    }
    for (const p of Object.values(parts)) { const acc = new Map(); for (let t = 0; t < p.tris.length; t += 3) for (let a = 0; a < 3; a++) { const w = vWeld[p.tris[t + a]], e = acc.get(w) || [0, 0]; for (let b = 0; b < 3; b++) { e[0] += ao[p.tris[t + b]] * (b === a ? 2 : 1); e[1] += b === a ? 2 : 1; } acc.set(w, e); } for (let i = p.v0; i < p.v0 + p.vn; i++) { const e = acc.get(vWeld[i]); if (e) ao[i] = Math.round(e[0] / e[1]); } }
  }

  /* ---------- write: positions to a twentieth of a millimetre ---------- */
  const lo = [0, 1, 2].map(k => { let m = 9; for (let i = 0; i < N; i++) m = Math.min(m, pos[i * 3 + k]); return m; }), q16 = Uint16Array.from(pos, (x, i) => Math.round((x - lo[i % 3]) * 25000)), n8 = new Int8Array(N * 4); for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) n8[i * 4 + k] = Math.round(nor[vWeld[i] * 3 + k] * 127);
  const arr = [['pos', q16], ['nor', n8], ['uv', Uint16Array.from(vUV, x => Math.round(clamp(x / 1.05, 0, 1) * 65535))], ['si', si], ['sw', sw], ['ao', ao], ['scalp', Uint8Array.from(vScalp)], ...Object.entries(parts).map(([k, p]) => ['t_' + k, (N > 65535 ? Uint32Array : Uint16Array).from(p.tris)])];
  let off = 0; const layout = {}, bufs = arr.map(([k, a]) => { const pad = (4 - off % 4) % 4; off += pad; layout[k] = { off, len: a.length, type: a.constructor.name }; off += a.byteLength; return Buffer.concat([Buffer.alloc(pad), Buffer.from(a.buffer, a.byteOffset, a.byteLength)]); });
  fs.writeFileSync(path.join(OUT, name + '.bin'), Buffer.concat(bufs));
  fs.writeFileSync(path.join(OUT, name + '.json'), JSON.stringify({ note: 'Made by tools/build-snow-rider.js from CC0 MakeHuman data. Metres, facing +x.', vertices: N, height: who.height, lo, step: 1 / 25000, uvMax: 1.05, layout, parts: Object.fromEntries(Object.entries(parts).map(([k, p]) => [k, { v0: p.v0, vn: p.vn }])), bones, rim: rimOut }));
  console.log(name, 'verts', N, 'tris', Object.values(parts).reduce((s, p) => s + p.tris.length / 3, 0), 'bytes', off);
}
build('rider', who);
