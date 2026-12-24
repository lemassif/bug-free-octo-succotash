/* Builds golf/<name>.bin and golf/<name>.json: the three golfers in Mulligan Cup.

   usage: node tools/build-golf-body.js <makehuman/data> <ara3d-data/assets> [pip|boulder|zippy ...]

   Both sources are CC0 1.0:
   - makehumancommunity/makehuman, makehuman/data: base mesh, body shapes, skeleton, skin weights
   - ara3d-data (npm): MakeHuman's own clothes, hair, eyes and shoes, repacked

   Each golfer is a body of their own (build, age and face), smoothed to four times the detail where
   skin shows, wearing a tucked-in shirt with a real collar, trousers with a belt, golf shoes, a cap or
   visor modelled onto their own head, and one glove. Everything ends up in metres, facing +x, the
   body's right on +z, soles on y = 0, on one skeleton. Shade (how much open sky each point sees) is
   baked per vertex. */
const fs = require('fs'), path = require('path'), lib = require('./mh-lib.js');
const [, , DATA, ASSETS, ...ONLY] = process.argv;
if (!DATA || !ASSETS) { console.error('usage: node tools/build-golf-body.js <makehuman/data> <ara3d-data/assets> [names]'); process.exit(1); }
const OUT = path.join(__dirname, '../golf'); fs.mkdirSync(OUT, { recursive: true });
const M = lib.open(DATA, ASSETS), NV = M.NV;
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], clamp = (x, a, b) => Math.max(a, Math.min(b, x)), sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (v) => { const L = Math.hypot(...v) || 1; return v.map(x => x / L); };

/* ---------- who they are ---------- */
const both = (o) => { const r = {}; for (const [k, w] of Object.entries(o)) for (const s of ['l', 'r']) r[k.replace('*', s)] = w; return r; };
const uni = (sex, age, o) => Object.fromEntries(Object.entries(o).map(([k, w]) => [`macrodetails/universal-${sex}-${age}-${k}`, w]));
const WHO = {
  pip: { height: 1.79, hair: 'hair_short02', brow: 'eyebrows_eyebrow001', hat: 'cap', sleeve: .62, ease: .05,          // a trim young man
    mix: Object.assign(uni('male', 'young', { 'averagemuscle-averageweight': .45, 'maxmuscle-averageweight': .3, 'averagemuscle-minweight': .25 }), { 'macrodetails/caucasian-male-young': 1, 'macrodetails/proportions/male-young-averagemuscle-averageweight-idealproportions': .5, 'torso/torso-vshape-incr': .25, 'neck/neck-scale-horiz-incr': .1,
      'head/head-oval': .35, 'chin/chin-prominent-incr': .25, 'chin/chin-width-incr': .15, 'nose/nose-scale-horiz-decr': .15, 'mouth/mouth-angles-up': .35, 'eyebrows/eyebrows-trans-forward': .25 }, both({ 'cheek/*-cheek-bones-incr': .35, 'eyes/*-eye-scale-incr': .12, 'ears/*-ear-wing-decr': .4 })) },
  boulder: { height: 1.93, hair: 'hair_short01', brow: 'eyebrows_eyebrow001', hat: 'backwards', sleeve: .66, ease: .07, beard: true,   // a big, bearded man of about 45
    mix: Object.assign(uni('male', 'young', { 'maxmuscle-maxweight': .42, 'averagemuscle-maxweight': .13, 'maxmuscle-averageweight': .15 }), uni('male', 'old', { 'maxmuscle-maxweight': .2, 'averagemuscle-averageweight': .1 }), { 'macrodetails/caucasian-male-young': .7, 'macrodetails/caucasian-male-old': .3, 'macrodetails/proportions/male-young-maxmuscle-maxweight-idealproportions': .3, 'neck/neck-scale-horiz-incr': .35,
      'head/head-square': .55, 'chin/chin-width-incr': .55, 'nose/nose-volume-incr': .35, 'nose/nose-scale-horiz-incr': .3, 'eyebrows/eyebrows-trans-forward': .6, 'eyebrows/eyebrows-angle-down': .15, 'stomach/stomach-tone-decr': .25, 'mouth/mouth-angles-up': .2 }, both({ 'eyes/*-eye-bag-incr': .25, 'eyes/*-eye-scale-decr': .1 })) },
  zippy: { height: 1.70, hair: 'hair_ponytail01', brow: 'eyebrows_eyebrow003', hat: 'visor', sleeve: .5, ease: .02, woman: true,        // a quick, slender young woman
    mix: Object.assign(uni('female', 'young', { 'averagemuscle-averageweight': .55, 'maxmuscle-averageweight': .2, 'averagemuscle-minweight': .25 }), { 'macrodetails/asian-female-young': .8, 'macrodetails/caucasian-female-young': .2, 'macrodetails/proportions/female-young-averagemuscle-averageweight-idealproportions': .5,
      'head/head-oval': .4, 'chin/chin-width-decr': .25, 'mouth/mouth-angles-up': .4, 'nose/nose-scale-horiz-decr': .15 }, both({ 'cheek/*-cheek-bones-incr': .3, 'eyes/*-eye-scale-incr': .2 })) },
};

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
  const upArm = along(shoulder, elbow), loArm = along(elbow, wrist), shinT = (p) => (knee[1] - p[1]) / (knee[1] - ankle[1]);

  /* ---------- the hat: a cap or a visor grown from this head ---------- */
  const eyeY = J('eye.L')[1], headF = M.groups.body.filter(f => f.every(([v]) => isHead(v))), HC = [0, eyeY + .28, J('head')[2] + .34], skull = [];   // middle of the skull
  for (const f of headF) for (let k = 1; k < f.length - 1; k++) skull.push([at(f[0][0]), at(f[k][0]), at(f[k + 1][0])]);
  const ray = (T, D) => { let best = 0; for (const [a, b, c] of T) { const e1 = sub(b, a), e2 = sub(c, a), h = cross(D, e2), d = dot(e1, h); if (Math.abs(d) < 1e-9) continue; const s = sub(HC, a), u = dot(s, h) / d; if (u < 0 || u > 1) continue; const q = cross(s, e1), v = dot(D, q) / d; if (v < 0 || u + v > 1) continue; const t = dot(e2, q) / d; if (t > best) best = t; } return best; };
  const back = who.hat === 'backwards', visor = who.hat === 'visor', AZ = 72, EL = 18, dirAt = (az, el) => [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
  const hairPx = M.proxy(who.hair), hairAll = fromProxy(hairPx);
  // the rim: just above the brows in front, dipping towards the nape behind
  const rimEl = (az) => { const front = (Math.cos(az) + 1) / 2; return visor ? .02 + .3 * front : back ? .03 + .26 * front : .0 + .33 * front - .04 * Math.sin(az) ** 2; };
  let R = []; for (let i = 0; i <= EL; i++) { const row = []; for (let j = 0; j < AZ; j++) { const az = j / AZ * 2 * Math.PI, el = rimEl(az) + (Math.PI / 2 - rimEl(az)) * i / EL; row.push(ray(skull, dirAt(az, el))); } R.push(row); }
  if (visor) { const tri = []; for (const f of hairAll.faces) { const c = f.reduce((s, [i]) => s + hairAll.verts[i].p[2] / f.length, 0); if (c > HC[2] - .95 && f.every(([i]) => hairAll.verts[i].p[1] > HC[1] - .5)) for (let k = 1; k < f.length - 1; k++) tri.push([0, k, k + 1].map(q => hairAll.verts[f[q][0]].p)); } R = R.map((row, i) => i > 6 ? row : row.map((r, j) => { const az = j / AZ * 2 * Math.PI, el = rimEl(az) + (Math.PI / 2 - rimEl(az)) * i / EL; return Math.max(r, Math.min(r + .28, ray(tri, dirAt(az, el)))); })); }
  for (let k = 0; k < 3; k++) R = R.map((row, i) => row.map((r, j) => { let s = 0, n = 0; for (let a = -1; a <= 1; a++) for (let b = -2; b <= 2; b++) { const q = R[clamp(i + a, 0, EL)][(j + b + AZ) % AZ]; s += q; n++; } return Math.max(r - .005, s / n); }));
  const face = back ? Math.PI : 0;                                             // which way the brim points
  const crownR = (az, i) => { const t = i / EL, f = Math.max(0, Math.cos(az - face)); return R[i][Math.round(az / 2 / Math.PI * AZ) % AZ] + (visor ? .05 : .07 + .13 * Math.sin(Math.PI * Math.min(1, t * 1.25)) * (.45 + .75 * f) + .1 * sm(.5, 1, t)); };
  const hatP = (az, i, grow = 0) => { const el = rimEl(az) + (Math.PI / 2 - rimEl(az)) * i / EL, d = dirAt(az, el), r = crownR(az, i) + grow; return HC.map((c, a) => c + d[a] * r); };
  const headW = new Map([[idx.head, 1]]);
  const underHat = (p) => { const d = sub(p, HC), r = Math.hypot(...d), el = Math.asin(d[1] / r), az = (Math.atan2(d[0], d[2]) + 2 * Math.PI) % (2 * Math.PI), t = (el - rimEl(az)) / (Math.PI / 2 - rimEl(az)); return { t, r, R: t > 0 ? crownR(az, Math.min(EL, Math.floor(t * EL))) : 9, d }; };

  /* ---------- hair: what shows under the cap, tucked in where the cap sits ---------- */
  const hair = { verts: hairAll.verts, faces: hairAll.faces }; const H = hair.verts.map(v => underHat(v.p));
  if (!visor) { hair.faces = hair.faces.filter(f => f.some(([i]) => H[i].t < .1)); }
  hair.verts.forEach((v, i) => { const h = H[i]; if (visor ? h.t > -.02 && h.t < .3 && v.p[2] > HC[2] - .95 : h.t > -.03) { const k = Math.min(1, (h.R - .035) / h.r); v.p = HC.map((c, a) => c + h.d[a] * k); } else if (!visor && h.t > -.3) { const over = Math.max(0, h.r - Math.hypot(...sub(hatP((Math.atan2(h.d[0], h.d[2]) + 2 * Math.PI) % (2 * Math.PI), 0), HC))) * sm(-.3, 0, h.t) * .7; const k = (h.r - over) / h.r; v.p = HC.map((c, a) => c + h.d[a] * k); } });

  /* ---------- skin ---------- */
  const cellK = (p) => p.map(x => Math.floor(x / .12)).join(), grid = new Map(); { const used = new Set(hair.faces.flatMap(f => f.map(c => c[0]))); used.forEach(i => { const p = hair.verts[i].p, k = cellK(p); (grid.get(k) || grid.set(k, []).get(k)).push(p); }); }
  const nearHair = (p) => { let d = 9; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) for (const q of grid.get(cellK([p[0] + a * .12, p[1] + b * .12, p[2] + c * .12])) || []) d = Math.min(d, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])); return d; };
  const earZ = J('head')[2] + .2; const neckY = J('neck01')[1] - .75, gloved = (v) => side(at(v)) > 0 && /^(wrist|finger|lowerarm02)/.test(dom[v]) && loArm(at(v)) > .93;
  const skinSel = M.groups.body.filter(f => f.some(([v]) => isHead(v)) || f.every(([v]) => { const p = at(v); if (isArm(v)) return upArm(p) > who.sleeve - .32; return !isLeg(v) && (p[1] > neckY && Math.abs(p[0]) < 1.02 || p[1] > neckY - .9 && Math.abs(p[0]) < .55 && p[2] > J('neck01')[2]); }));
  const whole = smooth(fromFaces(skinSel));
  whole.verts.forEach(v => { if (v.p[1] > HC[1] - 1.4 && !visor || v.p[1] > HC[1] - 1.4) v.scalp = 255 * sm(.17, .04, nearHair(v.p)) * sm(earZ + .22, earZ - .06, v.p[2]); if (v.p[1] > HC[1]) { const d = sub(v.p, HC), el = Math.asin(d[1] / Math.hypot(...d)), e0 = rimEl(Math.atan2(d[0], d[2])); v.scalp = Math.max(v.scalp || 0, 255 * sm(visor ? .08 : .04, visor ? .16 : .12, (el - e0) / (Math.PI / 2 - e0))); } });
  { const near = whole.verts.map(() => new Set()); for (const f of whole.faces) f.forEach(([a], i) => { const b = f[(i + 1) % f.length][0]; near[a].add(b); near[b].add(a); }); for (let k = 0; k < 4; k++) { const c = whole.verts.map((v, i) => { let q = v.scalp || 0, n = 1; for (const b of near[i]) { q += whole.verts[b].scalp || 0; n++; } return q / n; }); whole.verts.forEach((v, i) => { v.scalp = c[i]; }); } whole.verts.forEach(v => { v.scalp = Math.round(v.scalp); }); }
  const isGlove = (p) => p[0] > 0 && loArm(p) > .955;
  part('skin', t => { const sf = { verts: whole.verts.map(v => ({ ...v })), faces: whole.faces.filter(f => !f.every(([i]) => isGlove(whole.verts[i].p) && loArm(whole.verts[i].p) > 1.02)) }; emit(sf, t); });
  part('glove', t => { const sf = { verts: whole.verts.map(v => ({ ...v })), faces: whole.faces.filter(f => f.some(([i]) => isGlove(whole.verts[i].p))) }; const map = new Map(), verts = []; sf.faces = sf.faces.map(f => f.map(([i, u, v]) => { let k = map.get(i); if (k == null) { map.set(i, k = verts.length); verts.push(sf.verts[i]); } return [k, u, v]; })); sf.verts = verts; cut(sf, p => loArm(p) - .955); inflate(sf, (p) => .022 + .03 * sm(1.0, .955, loArm(p))); emit(sf, t); });
  part('eyes', t => emit(fromProxy(M.proxy('eyes_high-poly')), t)); part('brows', t => emit(fromProxy(M.proxy(who.brow)), t)); part('lashes', t => emit(fromProxy(M.proxy(who.woman ? 'eyelashes_eyelashes02' : 'eyelashes_eyelashes01')), t));
  part('teeth', t => { const sf = fromFaces(M.groups['helper-upper-teeth']); sf.verts.forEach(v => { v.p[2] -= .05; }); emit(sf, t); });

  /* ---------- clothes ---------- */
  const suit = M.proxy('outfit_male_casualsuit01'), isl = Array.from({ length: suit.uvs.length / 2 }, (_, i) => i), fd = (i) => isl[i] === i ? i : (isl[i] = fd(isl[i])); for (const f of suit.faces) for (const c of f) isl[fd(c[1])] = fd(f[0][1]);
  const box = {}; for (const f of suit.faces) for (const [, t] of f) { const r = fd(t), o = box[r] = box[r] || [9, 9, -9, -9], u = suit.uvs[t * 2], v = suit.uvs[t * 2 + 1]; o[0] = Math.min(o[0], u); o[1] = Math.min(o[1], v); o[2] = Math.max(o[2], u); o[3] = Math.max(o[3], v); }
  const kind = (f) => { const [u0, v0, u1, v1] = box[fd(f[0][1])]; return u0 > .3 && u1 < .75 && v1 - v0 > .3 ? 'trousers' : (u1 < .32 && v0 > .66) || (u0 > .7 && v0 > .79 && v1 - v0 < .1) ? 'shoes' : 'shirt'; };
  const breast = who.woman ? sm : null;
  part('shirt', t => {
    const sf = fromProxy(suit, f => kind(f) === 'shirt'); const armK = [...Array(order.length).keys()].filter(k => /^(upperarm|lowerarm|wrist|finger)/.test(order[k])), armW = (v) => armK.reduce((a, k) => a + (v.w.get(k) || 0), 0); cut(sf, (p, v) => armW(v) < .35 ? 1 : who.sleeve - upArm(p));
    sf.verts.forEach(v => { const p = v.p, u = upArm(p); if (u > .05 && armW(v) > .5) { const s = side(p), c = lerp3(shoulder, elbow, u), d = [p[0] - s * c[0], p[1] - c[1], p[2] - c[2]], ax = unit(sub(elbow, shoulder)), k = dot(d, [s * ax[0], ax[1], ax[2]]), r = d.map((x, a) => x - k * [s * ax[0], ax[1], ax[2]][a]), L = Math.hypot(...r) || 1, g = (who.woman ? .05 : .1) * sm(.3, who.sleeve, u); v.p = p.map((x, a) => x + r[a] / L * g); } });   // short sleeves hang a little open
    inflate(sf, who.ease); void breast;
    // the shirt is cut for raised arms: take in the shoulder so that it lies flat when the arms hang
    sf.verts.forEach(v => { const p = v.p, s = side(p), d = [p[0] - s * shoulder[0], p[1] - shoulder[1], p[2] - shoulder[2]], L = Math.hypot(...d), up = sm(-.5, .5, d[1] + s * d[0] * .6), k = (who.woman ? .2 : .24) * sm(2.1, .7, L) * up; v.p = p.map((x, a) => x - d[a] * k); });
    // a turned-under hem gives the sleeve edge some thickness
    const nn = normals(sf), lip = new Map(), add = []; const cnt = new Map(); for (const f of sf.faces) f.forEach(([a], i) => { const b = f[(i + 1) % f.length][0], k = a < b ? a + '_' + b : b + '_' + a; cnt.set(k, (cnt.get(k) || 0) + 1); });
    const inner = (i) => { let k = lip.get(i); if (k == null) { const v = sf.verts[i]; lip.set(i, k = sf.verts.length); sf.verts.push({ p: v.p.map((x, a) => x - nn[i][a] * .05), w: v.w }); } return k; };
    for (const f of sf.faces) f.forEach((A, i) => { const B = f[(i + 1) % f.length], k = A[0] < B[0] ? A[0] + '_' + B[0] : B[0] + '_' + A[0]; if (cnt.get(k) === 1 && sf.verts[A[0]].hem && sf.verts[B[0]].hem) add.push([B, A, [inner(A[0]), A[1], A[2]], [inner(B[0]), B[1], B[2]]]); }); sf.faces.push(...add); emit(sf, t);
  });
  part('trousers', t => { const sf = fromProxy(suit, f => kind(f) === 'trousers'); if (!who.woman) inflate(sf, .015); emit(sf, t); });
  let soleY = Infinity;
  const shoePx = M.proxy('shoes_shoes01'), sock = (f) => f.every(([, t]) => shoePx.uvs[t * 2] > .825 && shoePx.uvs[t * 2 + 1] > .735);
  part('shoes', t => { const sf = smooth(fromProxy(shoePx, f => !sock(f))); inflate(sf, .012); sf.verts.forEach(v => { soleY = Math.min(soleY, v.p[1]); }); emit(sf, t); });
  part('socks', t => { const sf = fromProxy(shoePx, sock); cut(sf, p => shinT(p) - .86); inflate(sf, -.02); emit(sf, t); });
  part('hair', t => emit(hair, t));

  /* ---------- cap or visor: crown (upper half of its picture) and brim (lower half) ---------- */
  part('hat', t => {
    const sf = { verts: [], faces: [] }, V = (p) => { sf.verts.push({ p, w: headW }); return sf.verts.length - 1; }, top = visor ? 5 : EL, ringOf = (g) => { const rows = []; for (let i = 0; i <= top; i++) { const row = []; for (let j = 0; j < AZ; j++) row.push(V(hatP(j / AZ * 2 * Math.PI, i, g))); rows.push(row); } return rows; };
    const uv = (i, j) => [(((j / AZ + .5 - face / 2 / Math.PI) % 1) + 1) % 1, .5 + .5 * i / EL], quad = (A, B, C, D, flip) => sf.faces.push(flip ? [D, C, B, A] : [A, B, C, D]);
    const skin = (rows, flip) => { for (let i = 0; i < top; i++) for (let j = 0; j < AZ; j++) { const k = (j + 1) % AZ, u0 = uv(i, j)[0], u1 = u0 + 1 / AZ, v0 = uv(i, 0)[1], v1 = uv(i + 1, 0)[1]; quad([rows[i][j], u0, v0], [rows[i][k], u1, v0], [rows[i + 1][k], u1, v1], [rows[i + 1][j], u0, v1], flip); } };
    const outer = ringOf(0), inner = ringOf(-.03); skin(outer, false); skin(inner, true);
    for (const i of visor ? [0, top] : [0]) for (let j = 0; j < AZ; j++) { const k = (j + 1) % AZ, u0 = uv(0, j)[0], v = uv(i, 0)[1]; quad([inner[i][j], u0, v], [inner[i][k], u0 + 1 / AZ, v], [outer[i][k], u0 + 1 / AZ, v], [outer[i][j], u0, v], i > 0); }
    // the brim: curved down at the sides, a few millimetres thick
    const nu = 28, nv = 9, span = visor ? 1.1 : 1.02, len = visor ? .78 : .74; const sheet = (dy) => { const g = []; for (let b = 0; b <= nv; b++) { const row = []; for (let a = 0; a <= nu; a++) { const s = (a / nu * 2 - 1), az = face + s * span, base = hatP((az + 4 * Math.PI) % (2 * Math.PI), 0, -.01), L = len * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s), 2.4)), .62), w = b / nv, dir = unit([Math.sin(face + s * span * .55), 0, Math.cos(face + s * span * .55)]), p = base.map((x, k) => x + dir[k] * L * w); p[1] += -.05 * w * L - .34 * s * s * w * L / len - .06 * w * w + dy * (1 - .5 * w) + .035; row.push(V(p)); } g.push(row); } return g; };
    const up = sheet(.018), dn = sheet(-.018), bu = (a, b, lo) => [.02 + .46 * a / nu + (lo ? .5 : 0), .47 - .44 * b / nv];
    for (let b = 0; b < nv; b++) for (let a = 0; a < nu; a++) { const q = (g, lo) => [[g[b][a], ...bu(a, b, lo)], [g[b + 1][a], ...bu(a, b + 1, lo)], [g[b + 1][a + 1], ...bu(a + 1, b + 1, lo)], [g[b][a + 1], ...bu(a + 1, b, lo)]]; sf.faces.push(q(up, 0)); sf.faces.push(q(dn, 1).reverse()); }
    for (let a = 0; a < nu; a++) sf.faces.push([[up[nv][a], ...bu(a, nv)], [dn[nv][a], ...bu(a, nv)], [dn[nv][a + 1], ...bu(a + 1, nv)], [up[nv][a + 1], ...bu(a + 1, nv)]]);
    if (!visor) { const c = hatP(0, EL, .0); const n = 12, rows = []; for (let i = 0; i <= 4; i++) { const e = i / 4 * Math.PI / 2, row = []; for (let j = 0; j < n; j++) { const a = j / n * 2 * Math.PI; row.push(V([c[0] + Math.sin(a) * Math.cos(e) * .075, c[1] - .01 + Math.sin(e) * .055, c[2] + Math.cos(a) * Math.cos(e) * .075])); } rows.push(row); } for (let i = 0; i < 4; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; sf.faces.push([[rows[i][j], .985, .97], [rows[i][k], .985, .97], [rows[i + 1][k], .985, .97], [rows[i + 1][j], .985, .97]]); } }
    emit(sf, t);
  });

  /* ---------- into the game's frame ---------- */
  const N = vWeld.length, root = J('root'); let hi = 0; for (let i = parts.skin.v0; i < parts.skin.v0 + parts.skin.vn; i++) hi = Math.max(hi, vPos[i * 3 + 1]);
  const SC = who.height / (hi - soleY), conv = (p) => [(p[2] - root[2]) * SC, (p[1] - soleY) * SC, -p[0] * SC], pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) pos.set(conv(vPos.slice(i * 3, i * 3 + 3)), i * 3);
  const bones = order.map(n => ({ name: n, parent: parentOf(n) ? idx[parentOf(n)] : -1, head: conv(J(n)).map(x => +x.toFixed(5)) }));
  const si = new Uint8Array(N * 4), sw = new Uint8Array(N * 4); vW.forEach((m, i) => { const e = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), tot = e.reduce((s, x) => s + x[1], 0) || 1; let acc = 0; for (let k = e.length - 1; k >= 0; k--) { const [b, w] = e[k], q = k === 0 ? 255 - acc : Math.floor(w / tot * 255); si[i * 4 + k] = b; sw[i * 4 + k] = q; acc += q; } });
  const nor = new Float64Array(weldN * 3); for (const p of Object.values(parts)) for (let t = 0; t < p.tris.length; t += 3) { const [a, b, c] = [p.tris[t] * 3, p.tris[t + 1] * 3, p.tris[t + 2] * 3], n = cross([pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]], [pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]]); for (let q = 0; q < 3; q++) for (let k = 0; k < 3; k++) nor[vWeld[p.tris[t + q]] * 3 + k] += n[k]; }
  for (let i = 0; i < weldN; i++) { const L = Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) nor[i * 3 + k] /= L; }

  /* ---------- soft shading: how much open sky each vertex sees ---------- */
  const ao = new Uint8Array(N).fill(255); {
    const G = 640, HALF = 1.1, buf = new Float32Array(G * G), cy = .92, all = Object.keys(parts), jobs = [[['skin', 'glove', 'shirt', 'trousers', 'shoes', 'socks', 'hat'], all.filter(n => n !== 'hair')], [['skin', 'shirt', 'hair', 'hat'], ['hair']]];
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
  if (N > 65535) throw new Error('too many vertices ' + N);
  const arr = [['pos', q16], ['nor', n8], ['uv', Uint16Array.from(vUV, x => Math.round(clamp(x / 1.05, 0, 1) * 65535))], ['si', si], ['sw', sw], ['ao', ao], ['scalp', Uint8Array.from(vScalp)], ...Object.entries(parts).map(([k, p]) => ['t_' + k, Uint16Array.from(p.tris)])];
  let off = 0; const layout = {}, bufs = arr.map(([k, a]) => { const pad = (4 - off % 4) % 4; off += pad; layout[k] = { off, len: a.length, type: a.constructor.name }; off += a.byteLength; return Buffer.concat([Buffer.alloc(pad), Buffer.from(a.buffer, a.byteOffset, a.byteLength)]); });
  fs.writeFileSync(path.join(OUT, name + '.bin'), Buffer.concat(bufs));
  fs.writeFileSync(path.join(OUT, name + '.json'), JSON.stringify({ note: 'Made by tools/build-golf-body.js from CC0 MakeHuman data. Metres, facing +x.', vertices: N, height: who.height, lo, step: 1 / 25000, uvMax: 1.05, layout, parts: Object.fromEntries(Object.entries(parts).map(([k, p]) => [k, { v0: p.v0, vn: p.vn }])), bones }));
  console.log(name, 'verts', N, 'tris', Object.values(parts).reduce((s, p) => s + p.tris.length / 3, 0), 'bytes', off);
}
for (const [n, w] of Object.entries(WHO)) if (!ONLY.length || ONLY.includes(n)) build(n, w);
