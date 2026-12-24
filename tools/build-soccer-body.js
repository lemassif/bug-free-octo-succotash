/* Builds soccer/body.bin and soccer/body.json: the realistic players in Super Strikers.

   usage: node tools/build-soccer-body.js <makehuman/data> <ara3d-data/assets> [fans-folder]
   With a third argument it writes the people for the crowd picture (see build-soccer-crowd.js) there instead.

   Both sources are CC0 1.0:
   - makehumancommunity/makehuman, makehuman/data: base mesh, body shapes, skeleton, skin weights
   - ara3d-data (npm): MakeHuman's own clothes, hair, eyes and shoes, repacked

   What it makes, all in one vertex list with one skeleton:
   - an athletic adult man (skin, eyes, brows, lashes, teeth), only where skin shows
   - a match kit: loose jersey, shorts cut from the trouser block with a flared leg, socks over
     shin guards, boots with studs, a keeper's undersleeves and gloves
   - four haircuts
   - "morphs" (offsets for every vertex and joint) that the game mixes so no two players have the
     same face or build, plus the giant legs of your #10
   Everything ends up in metres, facing +x, the body's right on +z, soles on y = 0. */
const fs = require('fs'), path = require('path'), lib = require('./mh-lib.js');
const [, , DATA, ASSETS, FANS] = process.argv;
if (!DATA || !ASSETS) { console.error('usage: node tools/build-soccer-body.js <makehuman/data> <ara3d-data/assets>'); process.exit(1); }
const OUT = FANS || path.join(__dirname, '../soccer'), M = lib.open(DATA, ASSETS), NV = M.NV;

/* ---------- body shapes ---------- */
const U = 'macrodetails/universal-male-young-', both = (o) => { const r = {}; for (const [k, w] of Object.entries(o)) for (const s of ['l', 'r']) r[k.replace('*', s)] = w; return r; };
const race = (a, b, c) => ({ 'macrodetails/african-male-young': a, 'macrodetails/asian-male-young': b, 'macrodetails/caucasian-male-young': c });
const BASE = Object.assign({ [U + 'averagemuscle-averageweight']: .25, [U + 'maxmuscle-averageweight']: .4, [U + 'maxmuscle-minweight']: .25, [U + 'averagemuscle-minweight']: .1 }, race(1 / 3, 1 / 3, 1 / 3),
  { 'head/head-age-decr': .12, 'torso/torso-vshape-incr': .25, 'neck/neck-scale-horiz-incr': .15 });
const MORPHS = {
  african: race(2 / 3, -1 / 3, -1 / 3), asian: race(-1 / 3, 2 / 3, -1 / 3), caucasian: race(-1 / 3, -1 / 3, 2 / 3),
  bulk: { [U + 'maxmuscle-averageweight']: .5, [U + 'averagemuscle-minweight']: -.5 },
  legs: Object.assign({ 'measure/measure-thigh-circ-incr': .62, 'measure/measure-calf-circ-incr': .55, 'measure/measure-knee-circ-incr': .25, 'buttocks/buttocks-volume-incr': .35 }, both({ 'armslegs/*-upperleg-muscle-incr': 1, 'armslegs/*-lowerleg-muscle-incr': 1 })),
  faceA: { 'head/head-square': .45, 'chin/chin-prominent-incr': .5, 'chin/chin-width-incr': .5, 'nose/nose-scale-horiz-incr': .25, 'eyebrows/eyebrows-trans-forward': .5, 'nose/nose-hump-incr': .35 },
  faceB: Object.assign({ 'head/head-oval': .7, 'nose/nose-scale-horiz-decr': .5, 'nose/nose-point-up': .35, 'chin/chin-width-decr': .4 }, both({ 'cheek/*-cheek-bones-incr': .6 })),
  faceC: Object.assign({ 'head/head-triangular': -.0, 'head/head-invertedtriangular': .5, 'nose/nose-hump-incr': .6, 'nose/nose-scale-depth-incr': .35, 'chin/chin-triangle': .5, 'forehead/forehead-scale-vert-incr': .3 }, both({ 'cheek/*-cheek-volume-decr': .5 })),
  faceD: Object.assign({ 'head/head-round': .55, 'mouth/mouth-lowerlip-volume-incr': .4, 'mouth/mouth-upperlip-volume-incr': .3, 'mouth/mouth-scale-horiz-incr': .4, 'nose/nose-flaring-incr': .3, 'chin/chin-height-decr': .3 }, both({ 'eyes/*-eye-scale-incr': .25 })),
};
if (FANS) {   // the crowd also has women, children and older people
  const swap = (to, k = 1) => { const o = {}; for (const m of ['universal-', 'african-', 'asian-', 'caucasian-']) { if (m[0] === 'u') continue; o['macrodetails/' + m + 'male-young'] = -k / 3; o['macrodetails/' + m + to] = k / 3; } for (const n of ['averagemuscle-averageweight', 'maxmuscle-averageweight', 'maxmuscle-minweight', 'averagemuscle-minweight']) o[U + n] = -k * BASE[U + n]; o['macrodetails/universal-' + to + '-averagemuscle-averageweight'] = k; o['torso/torso-vshape-incr'] = -.25 * k; o['neck/neck-scale-horiz-incr'] = -.15 * k; return o; };
  Object.assign(MORPHS, { woman: swap('female-young'), boy: swap('male-child'), girl: swap('female-child'), old: swap('male-old'), heavy: { [U + 'averagemuscle-maxweight']: .7, [U + 'averagemuscle-minweight']: -.4, [U + 'maxmuscle-averageweight']: -.3 } });
}
const P0 = M.base.slice(); { const d = M.delta(BASE); for (let i = 0; i < NV * 3; i++) P0[i] += d[i]; }
const mNames = Object.keys(MORPHS), bodies = [P0, ...mNames.map(n => { const d = M.delta(MORPHS[n]); return P0.map((x, i) => x + d[i]); })];

/* ---------- skeleton: every body bone, both hands, and the face (for blinking, shouting, smiling) ---------- */
const mergeInto = (n) => /^toe/.test(n) ? n.replace(/^toe.*(\.[LR])$/, 'toe2-1$1') : /^metacarpal/.test(n) ? n.replace(/^metacarpal\d/, 'wrist') : /^breast/.test(n) ? 'spine02' : /^tongue/.test(n) ? 'jaw' : n;
const parentOf = (n) => { let p = M.skel.bones[n].parent; return p ? mergeInto(p) : null; };
const order = [], idx = {};
const visit = (n) => { if (n in idx) return; const p = parentOf(n); if (p) visit(p); idx[n] = order.length; order.push(n); };
Object.keys(M.skel.bones).filter(n => mergeInto(n) === n).forEach(visit);
const W = Array.from({ length: NV }, () => new Map());
for (const [b, list] of Object.entries(M.weights)) { if (!M.skel.bones[b]) continue; const k = idx[mergeInto(b)]; for (const [v, w] of list) W[v].set(k, (W[v].get(k) || 0) + w); }
const boneHead = (n, P) => M.joint(M.skel.bones[n].head, P), boneTail = (n, P) => M.joint(M.skel.bones[n].tail, P);

/* ---------- output vertex list ----------
   A vertex keeps one position per body shape, a uv, weights, and a weld id (vertices split only by a
   uv seam share one, so normals stay smooth across it). */
const S = bodies.length, vPos = Array.from({ length: S }, () => []), vUV = [], vW = [], vWeld = []; let weldN = 0;
const parts = {};
const addVert = (ps, uv, w, weld) => { for (let s = 0; s < S; s++) vPos[s].push(...ps[s]); vUV.push(uv[0], uv[1]); vW.push(w); vWeld.push(weld); return vWeld.length - 1; };
const part = (name, fn) => { const tris = []; const v0 = vWeld.length; fn(tris); parts[name] = { v0, vn: vWeld.length - v0, tris }; console.log(name.padEnd(12), vWeld.length - v0, 'verts', tris.length / 3, 'tris'); };
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mixW = (list) => { const m = new Map(); for (const [w, k] of list) for (const [b, x] of w) m.set(b, (m.get(b) || 0) + x * k); return m; };

/* A surface being cut and shaped before it goes in: verts = { p: [pos per shape], w }, faces = polygons of [vert, u, v]. */
const surfFromBody = (keep, grow) => {
  const map = new Map(), verts = [], faces = [];
  for (const f of M.groups.body) { if (!keep(f)) continue; faces.push(f.map(([v, t]) => { let i = map.get(v); if (i == null) { map.set(v, i = verts.length); verts.push({ src: v, p: bodies.map(P => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]), w: W[v] }); } return [i, M.VT[t * 2], M.VT[t * 2 + 1]]; })); }
  if (grow) inflate(verts, faces, grow);
  return { verts, faces };
};
const surfFromProxy = (name, keep) => {
  const px = M.proxy(name), P = bodies.map(b => M.fit(px, b)), map = new Map(), verts = [], faces = [];
  px.faces.forEach(f => {
    const c = f.reduce((s, [v, t]) => [s[0] + P[0][v * 3] / f.length, s[1] + P[0][v * 3 + 1] / f.length, s[2] + P[0][v * 3 + 2] / f.length, s[3] + px.uvs[t * 2] / f.length, s[4] + px.uvs[t * 2 + 1] / f.length], [0, 0, 0, 0, 0]);
    if (keep && !keep(c)) return;
    faces.push(f.map(([v, t]) => { let i = map.get(v); if (i == null) { map.set(v, i = verts.length); verts.push({ p: P.map(Q => [Q[v * 3], Q[v * 3 + 1], Q[v * 3 + 2]]), w: mixW([0, 1, 2].map(r => [W[px.refs[v * 3 + r]], Math.max(0, px.weights[v * 3 + r])])) }); } return [i, px.uvs[t * 2], px.uvs[t * 2 + 1]]; }));
  });
  return { verts, faces };
};
const normalsOf = (verts, faces, s) => {
  const n = verts.map(() => [0, 0, 0]);
  for (const f of faces) for (let k = 1; k < f.length - 1; k++) { const a = verts[f[0][0]].p[s], b = verts[f[k][0]].p[s], c = verts[f[k + 1][0]].p[s], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const i of [f[0][0], f[k][0], f[k + 1][0]]) for (let q = 0; q < 3; q++) n[i][q] += m[q]; }
  return n.map(v => { const L = Math.hypot(...v) || 1; return v.map(x => x / L); });
};
function inflate(verts, faces, grow) { for (let s = 0; s < S; s++) { const n = normalsOf(verts, faces, s); verts.forEach((v, i) => { const g = typeof grow === 'function' ? grow(v.p[0], v, n[i]) : grow; v.p[s] = v.p[s].map((x, k) => x + n[i][k] * g); }); } }
// keep only the side of a surface where f(position) >= 0, cutting faces exactly along f = 0 so hems are clean
const cut = (sf, f) => {
  const val = sf.verts.map(v => f(v.p[0], v)), edge = new Map(), out = [];
  for (const poly of sf.faces) {
    const q = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], fa = val[a[0]], fb = val[b[0]];
      if (fa >= 0) q.push(a);
      if ((fa >= 0) !== (fb >= 0)) {
        const lo = a[0] < b[0] ? a : b, hi = lo === a ? b : a, key = lo[0] + '_' + hi[0], t = val[lo[0]] / (val[lo[0]] - val[hi[0]]); let e = edge.get(key);
        if (e == null) { const A = sf.verts[lo[0]], B = sf.verts[hi[0]]; e = sf.verts.length; edge.set(key, e); sf.verts.push({ p: A.p.map((p, s) => lerp3(p, B.p[s], t)), w: mixW([[A.w, 1 - t], [B.w, t]]), hem: true }); val.push(0); }
        q.push([e, lo[1] + (hi[1] - lo[1]) * t, lo[2] + (hi[2] - lo[2]) * t]);
      }
    }
    if (q.length > 2) out.push(q);
  }
  sf.faces = out; return sf;
};
const emit = (sf, tris, uvFn) => {
  const map = new Map(), w0 = weldN; weldN += sf.verts.length;
  for (const f of sf.faces) {
    const g = f.map(([i, u, v]) => { const uv = uvFn ? uvFn(sf.verts[i], u, v, f) : [u, v], key = i + '_' + uv[0].toFixed(5) + '_' + uv[1].toFixed(5); let o = map.get(key); if (o == null) map.set(key, o = addVert(sf.verts[i].p, uv, sf.verts[i].w, w0 + i)); return o; });
    for (let k = 1; k < g.length - 1; k++) tris.push(g[0], g[k], g[k + 1]);
  }
};

/* ---------- landmarks on the base shape (decimetres, facing +z, his left on +x) ---------- */
const J = (n) => boneHead(n, P0), hip = J('upperleg01.L'), knee = J('lowerleg01.L'), ankle = J('foot.L'), shoulder = J('upperarm01.L'), elbow = J('lowerarm01.L'), wrist = J('wrist.L');
const legT = (p) => (hip[1] - p[1]) / (hip[1] - knee[1]);                     // 0 at the hip, 1 at the knee
const shinT = (p) => (knee[1] - p[1]) / (knee[1] - ankle[1]);                 // 0 at the knee, 1 at the ankle
const side = (p) => p[0] >= 0 ? 1 : -1;
const along = (a, b) => { const d = b.map((x, k) => x - a[k]), L = d.reduce((s, x) => s + x * x, 0); return (p) => (side(p) * p[0] - a[0]) * d[0] / L + (p[1] - a[1]) * d[1] / L + (p[2] - a[2]) * d[2] / L; };
const upArm = along(shoulder, elbow), loArm = along(elbow, wrist);
const dom = Array.from({ length: NV }, (_, v) => { let b = 0, m = -1; for (const [k, x] of W[v]) if (x > m) { m = x; b = k; } return order[b]; });
const isArm = (v) => /^(shoulder01|upperarm|lowerarm|wrist|finger)/.test(dom[v]), isLeg = (v) => /^(pelvis|upperleg|lowerleg|foot|toe)/.test(dom[v]), isHead = (v) => /^neck0[23]$/.test(dom[v]) || (!isArm(v) && !isLeg(v) && !/^(spine|root|clavicle|breast|neck01)/.test(dom[v]));
const HEM = .74, SOCK = .2, SLEEVE = .5, TOPLINE = .9;                                       // shorts stop above the knee, socks just below it, sleeves mid upper arm

/* ---------- the parts ---------- */
part('skin', t => {                                                            // head and neck, arms from inside the sleeve down, knees
  const neckY = J('neck01')[1] - .55;
  const sf = surfFromBody(f => f.some(([v]) => isHead(v)) || f.every(([v]) => { const p = [P0[v * 3], P0[v * 3 + 1], P0[v * 3 + 2]]; if (isArm(v)) return upArm(p) > SLEEVE - .28; if (isLeg(v)) return legT(p) > HEM - .3 && shinT(p) < SOCK + .12; return p[1] > neckY && Math.abs(p[0]) < 1.6; }));
  emit(sf, t);
});
const proxyPart = (name, src, keep) => part(name, t => emit(surfFromProxy(src, keep), t));
proxyPart('eyes', 'eyes_high-poly'); proxyPart('brows', 'eyebrows_eyebrow001'); proxyPart('lashes', 'eyelashes_eyelashes01');
part('teeth', t => { for (const g of ['helper-upper-teeth']) { const map = new Map(), sf = { verts: [], faces: [] }; for (const f of M.groups[g]) sf.faces.push(f.map(([v]) => { let i = map.get(v); if (i == null) { map.set(v, i = sf.verts.length); sf.verts.push({ p: bodies.map(P => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2] - .05]), w: W[v] }); } return [i, 0, 0]; })); emit(sf, t); } });

const CS = 'outfit_male_casualsuit06', VSPLIT = .565;
part('shirt', t => {                                                           // the T-shirt half of the outfit; its uv island fills a 2.4:1 texture
  const sf = surfFromProxy(CS, c => c[4] > VSPLIT);
  inflate(sf.verts, sf.faces, (p) => .05 + .1 * Math.max(0, Math.min(1, (J('spine02')[1] - p[1]) / 3)));   // a match shirt hangs a little loose at the waist
  emit(sf, t, (v, a, b) => [a, (b - VSPLIT) / (1 - VSPLIT)]);
});
part('shorts', t => {                                                          // trousers cut above the knee, the leg flared so it swings free of the thigh
  const sf = surfFromProxy(CS, c => c[4] <= VSPLIT); cut(sf, p => HEM - legT(p));
  for (let s = 0; s < S; s++) {
    const hp = boneHead('upperleg01.L', bodies[s]), kn = boneHead('lowerleg01.L', bodies[s]);
    for (const v of sf.verts) {
      const p = v.p[s], sd = side(p), u = Math.max(0, Math.min(1, (hp[1] - p[1]) / (hp[1] - kn[1]) / HEM)), ax = sd * (hp[0] + (kn[0] - hp[0]) * u), az = hp[2] + (kn[2] - hp[2]) * u, dx = p[0] - ax, dz = p[2] - az, r = Math.hypot(dx, dz) || 1;
      const inner = Math.max(0, -sd * dx / r), g = (.1 + .5 * u * u) * (1 - .72 * inner);                     // less on the inside so the legs do not cross
      p[0] += dx / r * g; p[2] += dz / r * g; if (sd * p[0] < .06 && u > .12) p[0] = sd * .06;
    }
  }
  const lo = .06;                                                              // uv: the trouser island above the cut
  emit(sf, t, (v, a, b) => [a, (b - lo) / (VSPLIT - lo)]);
});
part('socks', t => {
  const sf = surfFromBody(f => f.every(([v]) => isLeg(v) && shinT([0, P0[v * 3 + 1]]) > SOCK - .14));
  cut(sf, p => shinT(p) - SOCK); cut(sf, p => .985 - shinT(p));
  for (let s = 0; s < S; s++) {
    const n = normalsOf(sf.verts, sf.faces, s);
    sf.verts.forEach((v, i) => { const p = v.p[0], h = shinT(p), front = Math.max(0, n[i][2]), guard = front * Math.max(0, 1 - Math.abs((h - .55) / .3)) ** .5 * .07, cuff = h < SOCK + .05 ? .035 : 0; const g = .012 + (.033 + guard + cuff) * Math.max(0, Math.min(1, (.97 - h) / .1)); v.p[s] = v.p[s].map((x, k) => x + n[i][k] * g); });
  }
  const c0 = [(knee[0] + ankle[0]) / 2, 0, (knee[2] + ankle[2]) / 2];          // uv: round the leg, down the leg
  emit(sf, t, (v, a, b, f) => { const p = v.p[0], c = f.reduce((q, [i]) => { const w = sf.verts[i].p[0]; return [q[0] + w[0], q[1] + w[2]]; }, [0, 0]).map(x => x / f.length), sd = side(p); const ang = (x, z) => Math.atan2(-(z - c0[2]), sd * x - c0[0]) / (2 * Math.PI) + .5; let u = ang(p[0], p[2]); const uc = ang(c[0], c[1]); if (u - uc > .5) u -= 1; if (uc - u > .5) u += 1; return [u, 1 - (shinT(p) - SOCK) / (1.13 - SOCK)]; });
});
let soleY = Infinity;
part('boots', t => { const sf = surfFromProxy('shoes_shoes05'); cut(sf, p => shinT(p) - TOPLINE); inflate(sf.verts, sf.faces, () => .035); sf.verts.forEach(v => { soleY = Math.min(soleY, v.p[0][1]); }); emit(sf, t); });
part('studs', t => {                                                           // short moulded studs under each boot
  const sf = surfFromProxy('shoes_shoes05'), low = sf.verts.filter(v => v.p[0][1] < soleY + .16);
  for (const sd of [1, -1]) {
    const mine = low.filter(v => side(v.p[0]) === sd), z0 = Math.min(...mine.map(v => v.p[0][2])), z1 = Math.max(...mine.map(v => v.p[0][2]));
    for (const [fz, fx] of [[.1, -.45], [.1, .45], [.27, -.42], [.27, .42], [.58, -.62], [.58, .62], [.73, -.6], [.73, .6], [.73, 0], [.87, -.4], [.87, .4]]) {
      const z = z0 + (z1 - z0) * fz, band = mine.filter(v => Math.abs(v.p[0][2] - z) < .32), x0 = Math.min(...band.map(v => v.p[0][0])), x1 = Math.max(...band.map(v => v.p[0][0])), x = (x0 + x1) / 2 + fx * (x1 - x0) / 2;
      const near = mine.reduce((a, v) => { const d = Math.hypot(v.p[0][0] - x, v.p[0][2] - z); return d < a.d ? { d, v } : a; }, { d: 1e9 }).v, st = { verts: [], faces: [] }, R = 7;
      for (const [y, r] of [[.07, .075], [-.11, .05]]) for (let k = 0; k < R; k++) { const a = k / R * 2 * Math.PI, o = [x + Math.cos(a) * r - near.p[0][0], y, z + Math.sin(a) * r - near.p[0][2]]; st.verts.push({ p: near.p.map(q => [q[0] + o[0], q[1] + o[1], q[2] + o[2]]), w: near.w }); }
      for (let k = 0; k < R; k++) { const n = (k + 1) % R; st.faces.push([[k, 0, 0], [n, 0, 0], [R + n, 0, 0], [R + k, 0, 0]]); }
      st.faces.push([...Array(R).keys()].map(k => [R + k, 0, 0])); emit(st, t);
    }
  }
});
part('sleeves', t => {                                                         // a keeper's long undersleeves
  const sf = surfFromBody(f => f.every(([v]) => isArm(v)) && f.every(([v]) => { const p = [P0[v * 3], P0[v * 3 + 1], P0[v * 3 + 2]]; return upArm(p) > SLEEVE - .28 && loArm(p) < 1.02; }), .045);
  emit(sf, t);
});
part('gloves', t => {                                                          // keeper gloves: the hand, padded, with a cuff over the wrist
  const sf = surfFromBody(f => f.every(([v]) => /^(wrist|finger|lowerarm02)/.test(dom[v]) && loArm([P0[v * 3], P0[v * 3 + 1], P0[v * 3 + 2]]) > .74));
  cut(sf, p => loArm(p) - .8);
  inflate(sf.verts, sf.faces, (p, v) => { let f = 0; for (const [b, x] of v.w) if (/^finger/.test(order[b])) f += x; return .1 + .03 * f; });
  emit(sf, t);
});
for (const [n, src] of [['hairCrop', 'hair_short01'], ['hairMessy', 'hair_short02'], ['hairSwept', 'hair_short04'], ['hairSlick', 'hair_culturalibre_hair_02'], ...(FANS ? [['hairLong', 'hair_long01'], ['hairTail', 'hair_ponytail01'], ['hairBob', 'hair_bob01'], ['hairBraid', 'hair_braid01']] : [])]) proxyPart(n, src);

/* ---------- into the game's frame: metres, facing +x, right on +z, studs on the ground ---------- */
const N = vWeld.length, SC = .1, rootZ = J('root')[2], g0 = Math.min(...parts.studs.tris.map(i => vPos[0][i * 3 + 1]));
const conv = (p) => [(p[2] - rootZ) * SC, (p[1] - g0) * SC, -p[0] * SC];
const pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) pos.set(conv(vPos[0].slice(i * 3, i * 3 + 3)), i * 3);
const morphs = mNames.map((n, m) => { const d = new Float64Array(N * 3); let mx = 0; for (let i = 0; i < N; i++) { const q = conv(vPos[m + 1].slice(i * 3, i * 3 + 3)); for (let k = 0; k < 3; k++) { d[i * 3 + k] = q[k] - pos[i * 3 + k]; mx = Math.max(mx, Math.abs(d[i * 3 + k])); } } const sc = mx / 32767; return { name: n, scale: sc, d: Int16Array.from(d, x => Math.round(x / sc)) }; });
const bones = order.map(n => { const h = bodies.map(b => conv(boneHead(n, b))), t = bodies.map(b => conv(boneTail(n, b))), r = (a) => a.map(x => +x.toFixed(5)); return { name: n, parent: parentOf(n) ? idx[parentOf(n)] : -1, head: r(h[0]), tail: r(t[0]), dHead: h.slice(1).map(q => r(q.map((x, k) => x - h[0][k]))) }; });
const si = new Uint8Array(N * 4), sw = new Uint8Array(N * 4);
vW.forEach((m, i) => { const e = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), tot = e.reduce((s, x) => s + x[1], 0) || 1; let acc = 0; for (let k = e.length - 1; k >= 0; k--) { const [b, w] = e[k], q = k === 0 ? 255 - acc : Math.floor(w / tot * 255); si[i * 4 + k] = b; sw[i * 4 + k] = q; acc += q; } });

/* ---------- soft shading: how much open sky each vertex sees, from 160 directions (a small depth picture for each) ---------- */
const ao = new Uint8Array(N).fill(255); {
  const nor = new Float64Array(weldN * 3); for (const p of Object.values(parts)) for (let t = 0; t < p.tris.length; t += 3) { const [a, b, c] = p.tris.slice(t, t + 3), u = [0, 1, 2].map(k => pos[b * 3 + k] - pos[a * 3 + k]), v = [0, 1, 2].map(k => pos[c * 3 + k] - pos[a * 3 + k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const i of [a, b, c]) for (let k = 0; k < 3; k++) nor[vWeld[i] * 3 + k] += n[k]; }
  for (let i = 0; i < weldN; i++) { const L = Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) nor[i * 3 + k] /= L; }
  const G = 560, HALF = 1.05, buf = new Float32Array(G * G), cy = .9, body = ['skin', 'shirt', 'shorts', 'socks', 'boots'], jobs = [[body.concat('hairCrop'), Object.keys(parts).filter(n => !/^hair/.test(n))], ...Object.keys(parts).filter(n => /^hair/.test(n)).map(n => [['skin', 'shirt', n], [n]])];
  for (const [occ, recv] of jobs) {
    const sum = new Float64Array(N), tot = new Float64Array(N), DIRS = /^hair/.test(recv[0]) ? 64 : 160;
    for (let d = 0; d < DIRS; d++) {
      const y = 1 - 2 * (d + .5) / DIRS, r = Math.sqrt(1 - y * y), f = d * 2.399963, D = [Math.cos(f) * r, y, Math.sin(f) * r], A = Math.abs(D[1]) < .9 ? [0, 1, 0] : [1, 0, 0];
      let Rv = [A[1] * D[2] - A[2] * D[1], A[2] * D[0] - A[0] * D[2], A[0] * D[1] - A[1] * D[0]]; const L = Math.hypot(...Rv); Rv = Rv.map(x => x / L); const Uv = [D[1] * Rv[2] - D[2] * Rv[1], D[2] * Rv[0] - D[0] * Rv[2], D[0] * Rv[1] - D[1] * Rv[0]], sc = G / 2 / HALF;
      const pr = (i, V, o = 0) => (pos[i * 3] * V[0] + (pos[i * 3 + 1] - cy) * V[1] + pos[i * 3 + 2] * V[2]) + o; buf.fill(-9);
      for (const o of occ) { const t = parts[o].tris; for (let q = 0; q < t.length; q += 3) {
        const X = [], Yp = [], Zd = []; for (let k = 0; k < 3; k++) { X.push(pr(t[q + k], Rv) * sc + G / 2); Yp.push(pr(t[q + k], Uv) * sc + G / 2); Zd.push(pr(t[q + k], D)); }
        const ar = (X[1] - X[0]) * (Yp[2] - Yp[0]) - (X[2] - X[0]) * (Yp[1] - Yp[0]); if (Math.abs(ar) < 1e-9) continue;
        const x0 = Math.max(0, Math.ceil(Math.min(...X) - .5)), x1 = Math.min(G - 1, Math.floor(Math.max(...X) + .5)), y0 = Math.max(0, Math.ceil(Math.min(...Yp) - .5)), y1 = Math.min(G - 1, Math.floor(Math.max(...Yp) + .5));
        for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) { const b1 = ((xx - X[0]) * (Yp[2] - Yp[0]) - (X[2] - X[0]) * (yy - Yp[0])) / ar, b2 = ((X[1] - X[0]) * (yy - Yp[0]) - (xx - X[0]) * (Yp[1] - Yp[0])) / ar; if (b1 < -.02 || b2 < -.02 || b1 + b2 > 1.02) continue; const z = Zd[0] + (Zd[1] - Zd[0]) * b1 + (Zd[2] - Zd[0]) * b2; if (z > buf[yy * G + xx]) buf[yy * G + xx] = z; }
      } }
      for (const n of recv) for (let i = parts[n].v0; i < parts[n].v0 + parts[n].vn; i++) { const w = vWeld[i] * 3, c = nor[w] * D[0] + nor[w + 1] * D[1] + nor[w + 2] * D[2]; if (c <= .05) continue; const off = .004, xx = Math.round((pr(i, Rv) + off * (nor[w] * Rv[0] + nor[w + 1] * Rv[1] + nor[w + 2] * Rv[2])) * sc + G / 2), yy = Math.round((pr(i, Uv) + off * (nor[w] * Uv[0] + nor[w + 1] * Uv[1] + nor[w + 2] * Uv[2])) * sc + G / 2); tot[i] += c; if (xx < 0 || yy < 0 || xx >= G || yy >= G || pr(i, D) + .009 > buf[yy * G + xx]) sum[i] += c; }
    }
    for (const n of recv) for (let i = parts[n].v0; i < parts[n].v0 + parts[n].vn; i++) ao[i] = Math.round(255 * (tot[i] ? sum[i] / tot[i] : 1));
  }
  for (const p of Object.values(parts)) { const acc = new Map(); for (let t = 0; t < p.tris.length; t += 3) for (let a = 0; a < 3; a++) { const w = vWeld[p.tris[t + a]], e = acc.get(w) || [0, 0]; for (let b = 0; b < 3; b++) { e[0] += ao[p.tris[t + b]] * (b === a ? 2 : 1); e[1] += b === a ? 2 : 1; } acc.set(w, e); } for (let i = p.v0; i < p.v0 + p.vn; i++) { const e = acc.get(vWeld[i]); if (e) ao[i] = Math.round(e[0] / e[1]); } }
}

/* ---------- face expressions, as bone turns, from MakeHuman's face pose units ---------- */
const FACE = {}; {
  const units = JSON.parse(fs.readFileSync(path.join(DATA, 'poseunits/face-poseunits.json'))).framemapping, lines = fs.readFileSync(path.join(DATA, 'poseunits/face-poseunits.bvh'), 'utf8').split('\n');
  const names = lines.filter(l => /JOINT|ROOT/.test(l)).map(l => l.trim().split(/\s+/)[1]), rows = lines.slice(lines.findIndex(l => l.startsWith('Frame Time')) + 1).filter(l => l.trim()).map(l => l.trim().split(/\s+/).map(Number));
  const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const ax = (k, deg) => { const h = deg * Math.PI / 360, q = [0, 0, 0, Math.cos(h)]; q[k] = Math.sin(h); return q; };
  const get = (list) => { const o = {}; for (const [u, w] of list) { const r = rows[units.indexOf(u)]; names.forEach((n, i) => { if (!(n in idx) || /^(spine|neck|root|head)/.test(n)) return; const c = r.slice(3 + i * 3, 6 + i * 3).map(x => x * w); if (!c.some(x => Math.abs(x) > .05)) return; const q = mul(mul(ax(0, c[0]), ax(1, c[1])), ax(2, c[2])), g = [q[2], q[1], -q[0], q[3]]; o[n] = o[n] ? mul(o[n], g) : g; }); } for (const n in o) o[n] = o[n].map(x => +x.toFixed(5)); return o; };
  const LR = (s, w) => [['Left' + s, w], ['Right' + s, w]];
  FACE.blink = get([...LR('UpperLidClosed', 1), ...LR('LowerLidUp', .4)]);
  FACE.smile = get([['MouthLeftPullUp', .9], ['MouthRightPullUp', .9], ...LR('CheekUp', .7)]);
  FACE.shout = get([['JawDropStretched', 1], ...LR('OuterBrowUp', .5)]);
  FACE.breathe = get([['JawDrop', .35]]);
  FACE.effort = get([...LR('BrowDown', 1), ...LR('LowerLidUp', .5), ...LR('CheekUp', .5), ['UpperLipStretched', .5]]);
  FACE.sad = get([...LR('InnerBrowUp', 1), ['MouthLeftPullDown', .6], ['MouthRightPullDown', .6]]);
}

/* ---------- write ---------- */
const arr = [['pos', pos], ['uv', Float32Array.from(vUV)], ['si', si], ['sw', sw], ['weld', Uint16Array.from(vWeld)], ['ao', ao], ...morphs.map(m => ['m_' + m.name, m.d])];
if (N > 65535 || weldN > 65535) throw new Error('too many vertices');
for (const [k, p] of Object.entries(parts)) arr.push(['t_' + k, Uint16Array.from(p.tris)]);
let off = 0; const layout = {};
const bufs = arr.map(([k, a]) => { const pad = (4 - off % 4) % 4; off += pad; layout[k] = { off, len: a.length, type: a.constructor.name }; off += a.byteLength; return Buffer.concat([Buffer.alloc(pad), Buffer.from(a.buffer, a.byteOffset, a.byteLength)]); });
fs.writeFileSync(path.join(OUT, 'body.bin'), Buffer.concat(bufs));
fs.writeFileSync(path.join(OUT, 'body.json'), JSON.stringify({ note: 'Made by tools/build-soccer-body.js from CC0 MakeHuman data. Metres, facing +x.', vertices: N, layout, morphs: morphs.map(m => ({ name: m.name, scale: m.scale })), parts: Object.fromEntries(Object.entries(parts).map(([k, p]) => [k, { v0: p.v0, vn: p.vn }])), bones, face: FACE }));
let top = 0; for (let i = parts.skin.v0; i < parts.skin.v0 + parts.skin.vn; i++) top = Math.max(top, pos[i * 3 + 1]);
console.log('verts', N, 'bones', order.length, 'bytes', off, 'height', top.toFixed(3), 'm');
