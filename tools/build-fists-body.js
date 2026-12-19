/* Builds fists-body.bin and fists-body.json for Speed Fists from the
   MakeHuman base mesh, targets and skeleton (all CC0 1.0, from
   https://github.com/makehumancommunity/makehuman, makehuman/data).

   usage: node tools/build-fists-body.js <path to makehuman/data>

   What it does:
   - reads the base mesh (only the "body" faces, no helper geometry)
   - shapes it into a 7-year-old boy with MakeHuman's own macro targets
     (40% baby + 60% child, male, average muscle and weight, the three
     ethnic targets mixed evenly, as MakeHuman does by default)
   - builds the skeleton from MakeHuman's joint definitions, keeping the
     spine, neck, head, arms, hands, every finger bone, and the legs (74
     bones); weights of the other bones (face, toes, tongue, helpers) go
     to the nearest kept parent
   - turns him to face -z, scales him so his eyes are 1.5 m up, feet on 0
   - marks which faces are hands, tank top, shorts and hair
   Output: one binary file (positions, skin indices and weights, triangle
   lists) and a small JSON file describing it. */
const fs = require('fs'), path = require('path');
const DATA = process.argv[2];
if (!DATA) { console.error('usage: node tools/build-fists-body.js <makehuman/data>'); process.exit(1); }
const OUT = path.join(__dirname, '..');

/* ---------- mesh ---------- */
const obj = fs.readFileSync(path.join(DATA, '3dobjs/base.obj'), 'utf8').split('\n');
const V = []; const faces = []; let group = '';
for (const line of obj) {
  if (line.startsWith('v ')) { const p = line.split(/\s+/); V.push([+p[1], +p[2], +p[3]]); }
  else if (line.startsWith('g ')) group = line.slice(2).trim();
  else if (line.startsWith('f ') && group === 'body') faces.push(line.trim().split(/\s+/).slice(1).map(t => parseInt(t.split('/')[0], 10) - 1));
}
console.log('vertices', V.length, 'body faces', faces.length);

/* ---------- targets: a 7-year-old boy ---------- */
function applyTarget(file, w) {
  if (!w) return;
  const txt = fs.readFileSync(path.join(DATA, 'targets/macrodetails', file), 'utf8').split('\n');
  for (const l of txt) { if (!l || l[0] === '#') continue; const p = l.trim().split(/\s+/); const i = +p[0]; V[i][0] += w * +p[1]; V[i][1] += w * +p[2]; V[i][2] += w * +p[3]; }
}
const AGE = { baby: 0.4, child: 0.6 };
for (const [age, w] of Object.entries(AGE)) {
  applyTarget(`universal-male-${age}-averagemuscle-averageweight.target`, w);
  for (const race of ['african', 'asian', 'caucasian']) applyTarget(`${race}-male-${age}.target`, w / 3);
}

/* ---------- skeleton ---------- */
const skel = JSON.parse(fs.readFileSync(path.join(DATA, 'rigs/default.mhskel'), 'utf8'));
const joint = (name) => { const ids = skel.joints[name]; const c = [0, 0, 0]; ids.forEach(i => { c[0] += V[i][0]; c[1] += V[i][1]; c[2] += V[i][2]; }); return c.map(x => x / ids.length); };
const KEEP = new Set(['root', 'spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01', 'neck02', 'neck03', 'head']);
['L', 'R'].forEach(s => {
  ['clavicle', 'shoulder01', 'upperarm01', 'upperarm02', 'lowerarm01', 'lowerarm02', 'wrist', 'metacarpal1', 'metacarpal2', 'metacarpal3', 'metacarpal4', 'pelvis', 'upperleg01', 'upperleg02', 'lowerleg01', 'lowerleg02', 'foot'].forEach(b => KEEP.add(`${b}.${s}`));
  for (let f = 1; f <= 5; f++) for (let k = 1; k <= 3; k++) KEEP.add(`finger${f}-${k}.${s}`);
});
const keptOf = (name) => { let n = name; while (n && !KEEP.has(n)) n = skel.bones[n].parent; return n || 'root'; };
// order bones so parents come first
const order = []; const seen = new Set();
const visit = (n) => { if (seen.has(n)) return; const p = skel.bones[n].parent; if (p && KEEP.has(p)) visit(p); seen.add(n); order.push(n); };
[...KEEP].forEach(visit);
const idx = Object.fromEntries(order.map((n, i) => [n, i]));
const RAW_HEAD = Object.fromEntries(order.map(n => [n, joint(skel.bones[n].head)]));
const RAW_TAIL = Object.fromEntries(order.map(n => [n, joint(skel.bones[n].tail)]));

/* ---------- weights ---------- */
const mhw = JSON.parse(fs.readFileSync(path.join(DATA, 'rigs/default_weights.mhw'), 'utf8')).weights;
const NV = V.length, W = Array.from({ length: NV }, () => new Map());
for (const [bone, list] of Object.entries(mhw)) {
  if (!skel.bones[bone]) continue;
  const k = idx[keptOf(bone)];
  for (const [v, w] of list) W[v].set(k, (W[v].get(k) || 0) + w);
}

/* ---------- which vertices we keep (only those used by body faces) ---------- */
const used = new Int32Array(NV).fill(-1); const keep = [];
faces.forEach(f => f.forEach(v => { if (used[v] < 0) { used[v] = keep.length; keep.push(v); } }));
const N = keep.length;
console.log('kept vertices', N, 'bones', order.length);

/* ---------- turn to face -z, scale (eyes at 1.5 m), feet on the floor ---------- */
const eye = joint(skel.bones['eye.L'].head).map((x, i) => (x + joint(skel.bones['eye.R'].head)[i]) / 2);
let minY = Infinity; keep.forEach(v => { minY = Math.min(minY, V[v][1]); });
const S = 1.5 / (eye[1] - minY);
const T = (p) => [-(p[0] - eye[0]) * S, (p[1] - minY) * S, -(p[2] - eye[2]) * S];   // eyes end up at x 0, z 0
const pos = new Float32Array(N * 3);
keep.forEach((v, i) => pos.set(T(V[v]), i * 3));
const bones = order.map(n => ({ name: n, parent: skel.bones[n].parent && KEEP.has(skel.bones[n].parent) ? idx[skel.bones[n].parent] : (n === 'root' ? -1 : idx[keptOf(skel.bones[n].parent)]), head: T(RAW_HEAD[n]).map(x => +x.toFixed(5)), tail: T(RAW_TAIL[n]).map(x => +x.toFixed(5)) }));

/* ---------- top 4 weights per vertex ---------- */
const si = new Uint8Array(N * 4), sw = new Uint8Array(N * 4), dom = new Int32Array(N);
keep.forEach((v, i) => {
  const e = [...W[v].entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  if (!e.length) e.push([idx.root, 1]);
  const tot = e.reduce((s, x) => s + x[1], 0);
  let acc = 0;
  e.forEach(([b, w], k) => { si[i * 4 + k] = b; const q = k === e.length - 1 ? 255 - acc : Math.round(w / tot * 255); sw[i * 4 + k] = q; acc += q; });
  dom[i] = e[0][0];
});

/* ---------- triangles and regions ---------- */
const tri = []; faces.forEach(f => { const g = f.map(v => used[v]); tri.push([g[0], g[1], g[2]]); if (g.length === 4) tri.push([g[0], g[2], g[3]]); });
const bn = (i) => order[dom[i]];
const Y = (i) => pos[i * 3 + 1], Z = (i) => pos[i * 3 + 2];
const B = (n) => bones[idx[n]];
// the hand ends at the wrist joint (MakeHuman's wrist bone also holds the end of the forearm)
const fore = { L: [B('wrist.L').head, B('lowerarm01.L').head], R: [B('wrist.R').head, B('lowerarm01.R').head] };
const isHand = (i) => {
  const n = bn(i); if (/^(metacarpal|finger)/.test(n)) return true; if (!/^wrist/.test(n)) return false;
  const [w, e] = fore[n.slice(-1)], f = [w[0] - e[0], w[1] - e[1], w[2] - e[2]], L = Math.hypot(...f);
  return ((pos[i * 3] - w[0]) * f[0] + (pos[i * 3 + 1] - w[1]) * f[1] + (pos[i * 3 + 2] - w[2]) * f[2]) / L > -0.008;
};
const waistY = (B('spine04').head[1] + B('spine05').head[1]) / 2 - 0.02;
const kneeY = B('lowerleg01.L').head[1], hipY = B('upperleg01.L').head[1];
const shortsLow = kneeY + 0.42 * (hipY - kneeY);
// clothes are chosen by where each triangle's middle is, so the edges run along the mesh rows (clean hems)
const isArm = (i) => /^(shoulder01|upperarm|lowerarm|wrist|metacarpal|finger)/.test(bn(i));
const sh = { L: B('upperarm01.L').head, R: B('upperarm01.R').head };
const neckY = B('neck01').head[1] - 0.035, clavY = B('clavicle.L').head[1];
const mid = (t) => [0, 1, 2].map(k => (pos[t[0] * 3 + k] + pos[t[1] * 3 + k] + pos[t[2] * 3 + k]) / 3);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// a T-shirt: the torso from the waist to the neck, plus short sleeves (cut square across each upper arm,
// where the mesh rings run round the arm, so the hems are clean)
const el = { L: B('lowerarm01.L').head, R: B('lowerarm01.R').head };
const sleeve = (c) => ['L', 'R'].some(k => { const a = sh[k], e = el[k], ax = [e[0] - a[0], e[1] - a[1], e[2] - a[2]], L2 = ax[0] ** 2 + ax[1] ** 2 + ax[2] ** 2; const t = ((c[0] - a[0]) * ax[0] + (c[1] - a[1]) * ax[1] + (c[2] - a[2]) * ax[2]) / L2; return t > -0.6 && t < 0.38 && Math.sign(c[0]) === Math.sign(a[0]) && Math.abs(c[0]) > Math.abs(a[0]) - 0.05; });
const shirtTri = (t) => {
  if (t.some(i => /^(neck|head|lowerarm|wrist|metacarpal|finger)/.test(bn(i)))) return false;
  const c = mid(t);
  if (c[1] < waistY || c[1] > neckY) return false;
  if (t.some(isArm)) return sleeve(c);
  return true;
};
const shortsTri = (t) => { if (t.some(isArm)) return false; const c = mid(t); return c[1] > shortsLow && c[1] < waistY + 0.025; };
// hair: the top, back and sides of the head above the ears, not the face
const headIs = []; for (let i = 0; i < N; i++) if (bn(i) === 'head') headIs.push(i);
const hTop = Math.max(...headIs.map(Y)), hBot = Math.min(...headIs.map(Y)), hFront = Math.min(...headIs.map(Z)), hBack = Math.max(...headIs.map(Z));
const hairTri = (t) => {
  if (!t.every(i => bn(i) === 'head' || bn(i) === 'neck03')) return false;
  const c = mid(t), y = (c[1] - hBot) / (hTop - hBot), z = (c[2] - hFront) / (hBack - hFront);      // z 0 at the face, 1 at the back
  return (y > 0.76 && z > 0.1) || (y > 0.64 && z > 0.3) || (y > 0.45 && z > 0.6) || (y > 0.3 && z > 0.8);
};
const R = { skin: [], hands: [], shirt: [], shorts: [], hair: [] };
tri.forEach(t => {
  (t.filter(isHand).length >= 2 ? R.hands : R.skin).push(...t);
  if (shirtTri(t)) R.shirt.push(...t);
  if (shortsTri(t)) R.shorts.push(...t);
  if (hairTri(t)) R.hair.push(...t);
});
Object.entries(R).forEach(([k, v]) => console.log(k, v.length / 3, 'triangles'));

/* ---------- write ---------- */
const parts = [['pos', pos], ['si', si], ['sw', sw]];
Object.entries(R).forEach(([k, v]) => parts.push([k, Uint16Array.from(v)]));
let off = 0; const layout = {};
const bufs = parts.map(([k, a]) => { const pad = (4 - (off % 4)) % 4; off += pad; layout[k] = { off, len: a.length, type: a.constructor.name }; const b = Buffer.concat([Buffer.alloc(pad), Buffer.from(a.buffer, a.byteOffset, a.byteLength)]); off += a.byteLength; return b; });
fs.writeFileSync(path.join(OUT, 'fists-body.bin'), Buffer.concat(bufs));
fs.writeFileSync(path.join(OUT, 'fists-body.json'), JSON.stringify({
  note: 'Made by tools/build-fists-body.js from the MakeHuman base mesh, targets and skeleton (CC0 1.0, makehumancommunity/makehuman). Shaped as a 7-year-old boy, facing -z, eyes at 1.5 m.',
  vertices: N, layout, bones
}));
console.log('wrote fists-body.bin', off, 'bytes');
