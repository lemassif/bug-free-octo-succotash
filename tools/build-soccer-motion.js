/* Builds soccer/motion.bin and soccer/motion.json: how the players in Super Strikers move.

   usage: node tools/build-soccer-motion.js <cmu-mocap/data>

   The movement is real motion capture from the CMU Graphics Lab Motion Capture Database
   (mocap.cs.cmu.edu, created with funding from NSF EIA-0196217), free to use, in Bruce Hahne's BVH
   conversion. It includes real soccer kicks. Each clip is carried over to the 23 joints below on
   the body made by tools/build-soccer-body.js (run that first).

   A joint's turn is stored relative to its parent, with the body's rest pose as zero, in the
   game's frame (facing +x, right on +z), so it fits any player's build. */
const fs = require('fs'), path = require('path'), { q: Q, read } = require('./bvh-lib.js');
const DATA = process.argv[2]; if (!DATA) { console.error('usage: node tools/build-soccer-motion.js <cmu-mocap/data>'); process.exit(1); }
const OUT = path.join(__dirname, '../soccer'), body = JSON.parse(fs.readFileSync(path.join(OUT, 'body.json'), 'utf8')), B = Object.fromEntries(body.bones.map(b => [b.name, b]));
// name, parent, CMU joint, [bone where it starts, bone where the next one starts] (its rest direction), CMU joint at its far end
const JT = [
  ['hips', -1, 'Hips'], ['waist', 0, 'LowerBack'], ['chest', 1, 'Spine'], ['upper', 2, 'Spine1'], ['neck', 3, 'Neck1'], ['head', 4, 'Head'],
  ['clavL', 3, 'LeftShoulder'], ['armL', 6, 'LeftArm', ['upperarm01.L', 'lowerarm01.L'], 'LeftForeArm'], ['foreL', 7, 'LeftForeArm', ['lowerarm01.L', 'wrist.L'], 'LeftHand'], ['handL', 8, 'LeftHand', 'fore'],
  ['clavR', 3, 'RightShoulder'], ['armR', 10, 'RightArm', ['upperarm01.R', 'lowerarm01.R'], 'RightForeArm'], ['foreR', 11, 'RightForeArm', ['lowerarm01.R', 'wrist.R'], 'RightHand'], ['handR', 12, 'RightHand', 'fore'],
  ['thighL', 0, 'LeftUpLeg', ['upperleg01.L', 'lowerleg01.L'], 'LeftLeg'], ['shinL', 14, 'LeftLeg', ['lowerleg01.L', 'foot.L'], 'LeftFoot'], ['footL', 15, 'LeftFoot'], ['toeL', 16, 'LeftToeBase'],
  ['thighR', 0, 'RightUpLeg', ['upperleg01.R', 'lowerleg01.R'], 'RightLeg'], ['shinR', 18, 'RightLeg', ['lowerleg01.R', 'foot.R'], 'RightFoot'], ['footR', 19, 'RightFoot'], ['toeR', 20, 'RightToeBase'],
];
const conv = (v) => [v[2], v[1], -v[0]], convQ = (q) => [q[2], q[1], -q[0], q[3]], sub = (a, b) => a.map((x, i) => x - b[i]), yaw = (a) => [0, Math.sin(a / 2), 0, Math.cos(a / 2)];
const legLen = (B['upperleg01.R'].head[1] - B['foot.R'].head[1]);

function load(file) {
  const b = read(path.join(DATA, file)), T = b.world(0), id = b.id;
  const TR = JT.map(j => convQ(T.R[id[j[2]]])), TP = (n) => conv(T.P[id[n]]);
  const A = JT.map(j => { if (!Array.isArray(j[3])) return [0, 0, 0, 1]; const [p, q] = j[3]; return Q.between(sub(B[q].head, B[p].head), sub(TP(j[4]), TP(j[2]))); });
  JT.forEach((j, i) => { if (j[3] === 'fore') A[i] = A[j[1]]; });
  const sLeg = TP('RightUpLeg')[1] - TP('RightFoot')[1], scale = legLen / sLeg;
  const at = (f) => { const w = b.world(f), R = JT.map((j, i) => Q.norm(Q.mul(Q.mul(convQ(w.R[id[j[2]]]), Q.inv(TR[i])), A[i]))); return { R, hip: conv(w.P[id.Hips]).map(x => x * scale), toeR: conv(w.P[id.RightToeBase]).map(x => x * scale), toeL: conv(w.P[id.LeftToeBase]).map(x => x * scale), ankR: conv(w.P[id.RightFoot]).map(x => x * scale) }; };
  return { b, at, fps: 1 / b.dt, n: b.n };
}
// a stretch of a recording: world turns, turned so `dir` points along +x
const grab = (m, f0, f1, fps) => { f1 = Math.min(f1, m.n - 1); const out = []; const step = m.fps / fps; for (let f = f0; f <= f1 + 1e-6; f += step) out.push(m.at(Math.min(m.n - 1, Math.round(f)))); return out; };
const turn = (fr, a) => { const q = yaw(a), r = (v) => Q.rot(q, v); return fr.map(o => ({ R: o.R.map(x => Q.mul(q, x)), hip: r(o.hip), toeR: r(o.toeR), toeL: r(o.toeL), ankR: r(o.ankR) })); };
const dirOf = (d) => Math.atan2(d[2], d[0]);         // turning by this about y brings d onto +x
const local = (o) => JT.map((j, i) => j[1] < 0 ? o.R[i] : Q.norm(Q.mul(Q.inv(o.R[j[1]]), o.R[i])));
const clips = {};
const put = (name, fr, fps, extra) => {               // fr: [{ q: local turns, p: hip offset }]
  let prev = null; for (const f of fr) { if (prev) f.q = f.q.map((q, i) => q[0] * prev[i][0] + q[1] * prev[i][1] + q[2] * prev[i][2] + q[3] * prev[i][3] < 0 ? q.map(x => -x) : q); prev = f.q; }
  clips[name] = Object.assign({ fps, n: fr.length, fr }, extra);
  console.log(name.padEnd(8), fr.length, 'frames', (fr.length / fps).toFixed(2) + 's', JSON.stringify(extra));
};
const angle = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3])));
const LEGS = [14, 15, 18, 19, 11, 12, 7, 8, 0];

/* Running and walking: find one whole stride (two steps) that joins up best with itself, straighten
   it, close the join, and start it when the right foot is farthest forward. */
function cycle(name, file, minT, maxT, from = 1, to = 1e9) {
  const m = load(file), all = grab(m, from, Math.min(to, m.n - 1), 60), L = all.map(local); let best = { e: 1e9 };
  for (let T = Math.round(minT * 60); T <= maxT * 60; T++) for (let i = 0; i + T < all.length; i++) { let e = 0; for (const j of LEGS) e += angle(L[i][j], L[i + T][j]) ** 2; e += ((all[i].hip[1] - all[i + T].hip[1]) * 6) ** 2; if (e < best.e) best = { e, i, T }; }
  const { i, T } = best, h0 = all[i].hip, h1 = all[i + T].hip, d = sub(h1, h0), stride = Math.hypot(d[0], d[2]);
  let fr = turn(all.slice(i, i + T + 1), dirOf(d));
  const H0 = fr[0].hip, H1 = fr[T].hip;
  const loc = fr.map(local), err = loc[0].map((q, j) => Q.mul(Q.inv(loc[T][j]), q));
  let out = fr.slice(0, T).map((o, k) => { const u = k / T; return { q: loc[k].map((q, j) => Q.norm(Q.mul(q, Q.slerp([0, 0, 0, 1], err[j], u)))), p: [o.hip[0] - H0[0] - (H1[0] - H0[0]) * u, o.hip[1] - (H1[1] - H0[1]) * u, o.hip[2] - H0[2] - (H1[2] - H0[2]) * u], reach: o.ankR[0] - o.hip[0] }; });
  const mean = [0, 2].map(a => out.reduce((s, o) => s + o.p[a], 0) / T); out.forEach(o => { o.p[0] -= mean[0]; o.p[2] -= mean[1]; });
  // centre the hips so he neither drifts off heading nor leans to one side
  const yw = out.reduce((s, o) => { const f = Q.rot(o.q[0], [1, 0, 0]); return s + Math.atan2(-f[2], f[0]); }, 0) / T; out.forEach(o => { o.q[0] = Q.mul(yaw(-yw), o.q[0]); });
  const s = out.reduce((b, o, k) => o.reach > out[b].reach ? k : b, 0); out = out.slice(s).concat(out.slice(0, s));
  put(name, out, 60, { loop: true, stride: +stride.toFixed(3), speed: +(stride / (T / 60)).toFixed(2), err: +best.e.toFixed(3) });
}
/* One-off moves. The hips keep their height; sideways travel is kept only when asked. */
function shot(name, file, f0, f1, dir, opt = {}) {
  const m = load(file), fps = opt.fps || 60; let fr = grab(m, f0, f1, fps); fr = turn(fr, dir(m)); const h = fr[0].hip, e = fr[fr.length - 1].hip;
  put(name, fr.map((o, k) => ({ q: local(o), p: [opt.travel ? o.hip[0] - h[0] : 0, o.hip[1], opt.travel ? o.hip[2] - h[2] : 0] })), fps, opt.extra || {}); void e;
}
const footDir = (f, w = 3) => (m) => { const a = m.at(f - w).toeR, b = m.at(f + w).toeR; return dirOf(sub(b, a)); };
const faceDir = (f) => (m) => { const v = Q.rot(m.at(f).R[0], [1, 0, 0]); return dirOf(v); };
function looped(name, file, f0, f1, blend, opt = {}) {   // a standing loop: the end melts back into the start
  const m = load(file), fps = 30, nb = Math.round(blend * fps); let fr = turn(grab(m, f0, f1, fps), faceDir(f0)(m)); const L = fr.map(local), n = fr.length - nb, mean = [0, 2].map(a => fr.reduce((s, o) => s + o.hip[a], 0) / fr.length), P = fr.map(o => [o.hip[0] - mean[0], o.hip[1], o.hip[2] - mean[1]]), out = [];
  for (let k = 0; k < n; k++) { if (k < nb) { const u = k / nb, w = u * u * (3 - 2 * u); out.push({ q: L[k].map((q, j) => Q.slerp(L[n + k][j], q, w)), p: P[k].map((x, a) => P[n + k][a] + (x - P[n + k][a]) * w) }); } else out.push({ q: L[k], p: P[k] }); }
  put(name, out, fps, Object.assign({ loop: true }, opt.extra));
}
cycle('walk', '035/35_01.bvh', .9, 1.3);
cycle('jog', '035/35_17.bvh', .6, .9);
cycle('run', '009/09_06.bvh', .55, .85);
looped('idle', '082/82_08.bvh', 60, 760, .7);
looped('dance', '111/111_05.bvh', 30, 900, .5);
shot('shot', '011/11_01.bvh', 407 - 54, 407 + 66, footDir(407), { extra: { hit: 54 / 120 } });
shot('pass', '010/10_01.bvh', 599 - 54, 599 + 66, footDir(599), { extra: { hit: 54 / 120 } });
shot('flip', '088/88_01.bvh', 8, 196, faceDir(8), { travel: true });

/* ---------- tidy: the foot markers jump now and then, so feet and toes are held to what an ankle can do and smoothed ---------- */
for (const c of Object.values(clips)) {
  const at = (k) => c.loop ? (k + c.n) % c.n : Math.max(0, Math.min(c.n - 1, k));
  JT.forEach(([name], j) => {
    const foot = /^(foot|toe)/.test(name), sig = foot ? 1.8 : .7, R = Math.ceil(sig * 2.5);
    const src = c.fr.map(f => { const q = f.q[j]; if (!foot) return q; const a = 2 * Math.acos(Math.min(1, Math.abs(q[3]))), cap = 1.05; return a > cap ? Q.slerp([0, 0, 0, 1], q, cap / a) : q; });
    c.fr.forEach((f, k) => { const s = [0, 0, 0, 0], q0 = src[k]; for (let d = -R; d <= R; d++) { const q = src[at(k + d)], w = Math.exp(-d * d / (2 * sig * sig)) * (q[0] * q0[0] + q[1] * q0[1] + q[2] * q0[2] + q[3] * q0[3] < 0 ? -1 : 1); for (let a = 0; a < 4; a++) s[a] += q[a] * w; } f.q[j] = Q.norm(s); });
  });
}

/* ---------- write: turns as int16, hips in tenths of a millimetre ---------- */
let off = 0; const meta = {}, bufs = [], NJ = JT.length;
for (const [n, c] of Object.entries(clips)) {
  const a = new Int16Array(c.n * (NJ * 4 + 3)); let k = 0;
  for (const f of c.fr) { for (const q of f.q) for (const x of q) a[k++] = Math.round(x * 32767); for (const x of f.p) a[k++] = Math.round(x * 10000); }
  const { fr, ...m } = c; meta[n] = Object.assign({ off: off / 2 }, m); bufs.push(Buffer.from(a.buffer)); off += a.byteLength;
}
fs.writeFileSync(path.join(OUT, 'motion.bin'), Buffer.concat(bufs));
fs.writeFileSync(path.join(OUT, 'motion.json'), JSON.stringify({ note: 'Made by tools/build-soccer-motion.js. Motion data: CMU Graphics Lab Motion Capture Database, mocap.cs.cmu.edu (NSF EIA-0196217).', joints: JT.map(j => [j[0], j[1]]), clips: meta }));
console.log('bytes', off);
