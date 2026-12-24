/* Builds golf/motion.bin and golf/motion.json: how the golfers in Mulligan Cup swing and putt.

   usage: node tools/build-golf-motion.js <cmu-mocap/data>

   The swing and the putt are motion capture of a real golfer (subject 64) from the CMU Graphics Lab
   Motion Capture Database (mocap.cs.cmu.edu, created with funding from NSF EIA-0196217), free to use,
   in Bruce Hahne's BVH conversion. Run tools/build-golf-body.js first.

   Frame: he faces +x (the ball), up is y, the target is on -z. Each frame holds 22 joint turns
   relative to the parent (rest pose = zero), the hips, the turn of the club and the grip point.
   The club's turn is read from both wrists: at address its shaft runs from the hands to the ball.
   "keys" are the frames of address, top of the backswing, impact and finish. */
const fs = require('fs'), path = require('path'), { q: Q, read } = require('./bvh-lib.js');
const DATA = process.argv[2]; if (!DATA) { console.error('usage: node tools/build-golf-motion.js <cmu-mocap/data>'); process.exit(1); }
const OUT = path.join(__dirname, '../golf'), body = JSON.parse(fs.readFileSync(path.join(OUT, 'pip.json'), 'utf8')), B = Object.fromEntries(body.bones.map(b => [b.name, b]));
const JT = [
  ['hips', -1, 'Hips'], ['waist', 0, 'LowerBack'], ['chest', 1, 'Spine'], ['upper', 2, 'Spine1'], ['neck', 3, 'Neck1'], ['head', 4, 'Head'],
  ['clavL', 3, 'LeftShoulder'], ['armL', 6, 'LeftArm', ['upperarm01.L', 'lowerarm01.L'], 'LeftForeArm'], ['foreL', 7, 'LeftForeArm', ['lowerarm01.L', 'wrist.L'], 'LeftHand'], ['handL', 8, 'LeftHand', 'fore'],
  ['clavR', 3, 'RightShoulder'], ['armR', 10, 'RightArm', ['upperarm01.R', 'lowerarm01.R'], 'RightForeArm'], ['foreR', 11, 'RightForeArm', ['lowerarm01.R', 'wrist.R'], 'RightHand'], ['handR', 12, 'RightHand', 'fore'],
  ['thighL', 0, 'LeftUpLeg', ['upperleg01.L', 'lowerleg01.L'], 'LeftLeg'], ['shinL', 14, 'LeftLeg', ['lowerleg01.L', 'foot.L'], 'LeftFoot'], ['footL', 15, 'LeftFoot'], ['toeL', 16, 'LeftToeBase'],
  ['thighR', 0, 'RightUpLeg', ['upperleg01.R', 'lowerleg01.R'], 'RightLeg'], ['shinR', 18, 'RightLeg', ['lowerleg01.R', 'foot.R'], 'RightFoot'], ['footR', 19, 'RightFoot'], ['toeR', 20, 'RightToeBase'],
];
const conv = (v) => [v[2], v[1], -v[0]], convQ = (q) => [q[2], q[1], -q[0], q[3]], sub = (a, b) => a.map((x, i) => x - b[i]), add = (a, b, k = 1) => a.map((x, i) => x + b[i] * k), unit = (v) => { const L = Math.hypot(...v); return v.map(x => x / L); }, cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], yaw = (a) => [0, Math.sin(a / 2), 0, Math.cos(a / 2)];
const legLen = B['upperleg01.R'].head[1] - B['foot.R'].head[1];
// a turn from three axes (columns)
const fromAxes = (x, y, z) => { const t = x[0] + y[1] + z[2]; let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; } else if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; q = [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; } else if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; q = [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; } else { const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; q = [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s]; } return Q.norm(q); };

const clips = {};
function clip(name, file, f0, f1, out0, opt = {}) {
  const b = read(path.join(DATA, file)), T = b.world(0), id = b.id, TR = JT.map(j => convQ(T.R[id[j[2]]])), TP = (n) => conv(T.P[id[n]]);
  const A = JT.map(j => { if (!Array.isArray(j[3])) return [0, 0, 0, 1]; const [p, q] = j[3]; return Q.between(sub(B[q].head, B[p].head), sub(TP(j[4]), TP(j[2]))); }); JT.forEach((j, i) => { if (j[3] === 'fore') A[i] = A[j[1]]; });
  const scale = legLen / (TP('RightUpLeg')[1] - TP('RightFoot')[1]);
  const w0 = b.world(f0), fl = conv(w0.P[id.LeftFoot]), fr = conv(w0.P[id.RightFoot]), d = sub(fr, fl), ty = yaw(Math.atan2(d[2], d[0]) - Math.PI / 2 );     // left foot towards the target (-z)
  const P = (w, n) => Q.rot(ty, conv(w.P[id[n]]).map(x => x * scale)), mid0 = [(P(w0, 'LeftFoot')[0] + P(w0, 'RightFoot')[0]) / 2, 0, (P(w0, 'LeftFoot')[2] + P(w0, 'RightFoot')[2]) / 2];
  const fr0 = []; for (let f = f0; f <= f1; f++) { const w = b.world(f), R = JT.map((j, i) => Q.norm(Q.mul(ty, Q.mul(Q.mul(convQ(w.R[id[j[2]]]), Q.inv(TR[i])), A[i])))); fr0.push({ R, hip: sub(P(w, 'Hips'), mid0), L: sub(P(w, 'LeftHand'), mid0), Rh: sub(P(w, 'RightHand'), mid0), HL: Q.norm(Q.mul(ty, convQ(w.R[id.LeftHand]))), HR: Q.norm(Q.mul(ty, convQ(w.R[id.RightHand]))) }); }
  if (fr0[0].R[0] && Q.rot(fr0[0].R[0], [1, 0, 0])[0] < 0) throw new Error('faces the wrong way');
  // the club at address: shaft from the hands down to the ball, face square to the target
  let s0 = opt.start ? opt.start - f0 : 0; if (!opt.start) { const g = fr0.map(o => add(o.L, o.Rh).map(v => v / 2)), n = opt.before - f0; let m = 0; for (let k = 0; k < n; k++) if (g[k][1] > g[m][1]) m = k; for (s0 = m; s0 > 0 && !(Math.hypot(...sub(g[s0], g[Math.max(0, s0 - 6)])) < .003); ) s0--; }   // the last still moment before the club goes back
  const h0 = add(fr0[s0].L, fr0[s0].Rh).map(x => x / 2), ball = [h0[0] + out0, 0, h0[2] + (opt.ballZ || 0)], up = unit(sub(h0, ball)), z = unit(sub([0, 0, 1], up.map(x => x * up[2]))), x = cross(up, z), C0 = fromAxes(x, up, z);
  const oL = Q.mul(Q.inv(fr0[s0].HL), C0), oR = Q.mul(Q.inv(fr0[s0].HR), C0);
  for (const o of fr0) { o.club = Q.slerp(Q.mul(o.HL, oL), Q.mul(o.HR, oR), .5); o.grip = add(o.L, o.Rh).map(v => v / 2); }
  // smooth away marker noise, feet most of all
  const sig = (j) => /^(foot|toe)/.test(JT[j][0]) ? 3.5 : 1.3, loc = fr0.map(o => JT.map((j, i) => j[1] < 0 ? o.R[i] : Q.norm(Q.mul(Q.inv(o.R[j[1]]), o.R[i]))));
  const avg = (get, k, s) => { const q0 = get(k), S = q0.map(() => 0), r = Math.ceil(s * 2.5); let W = 0; for (let e = -r; e <= r; e++) { const q = get(Math.max(0, Math.min(fr0.length - 1, k + e))), g = Math.exp(-e * e / (2 * s * s)), sg = q.length === 4 && dot4(q, q0) < 0 ? -1 : 1; W += g; q.forEach((v, a) => { S[a] += v * g * sg; }); } return q0.length === 4 ? Q.norm(S) : S.map(v => v / W); };
  const all = fr0.map((o, k) => ({ q: JT.map((j, i) => avg(m => { const q = loc[m][i]; if (!/^(foot|toe)/.test(j[0])) return q; const a = 2 * Math.acos(Math.min(1, Math.abs(q[3]))); return a > 1.05 ? Q.slerp([0, 0, 0, 1], q, 1.05 / a) : q; }, k, sig(i))), p: avg(m => fr0[m].hip, k, 1.3), club: avg(m => fr0[m].club, k, 1.6), grip: avg(m => fr0[m].grip, k, 1.3) }));
  // key moments: the club head's path across the ball
  const headZ = all.map(o => add(o.grip, Q.rot(o.club, [0, -1, 0]), 1)[2]), z0 = headZ[s0]; let top, impact;
  if (opt.putt) { { top = s0; for (let k = s0; k < opt.quiet - f0; k++) if (headZ[k] > headZ[top]) top = k; } } else { const hy = all.map(o => o.grip[1]); let m = 0; for (let k = 0; k < opt.before - f0; k++) if (hy[k] > hy[m]) m = k; top = m; }
  for (impact = top + 1; impact < all.length - 1 && headZ[impact] > z0; impact++);
  const start = s0;
  let fin = all.length - 1; if (opt.putt) { fin = impact; for (let k = impact; k < all.length; k++) if (headZ[k] < headZ[fin] - .002) fin = k; }
  // address to top and the follow-through at 60 frames a second, the downswing at 120
  const pick = [], keys = []; for (let k = start; k < top; k += 2) pick.push(k); keys.push(0, pick.length); for (let k = top; k < impact; k++) pick.push(k); keys.push(pick.length); for (let k = impact; k < fin; k += 2) pick.push(k); pick.push(fin); keys.push(pick.length - 1);
  let prev = null; const out = pick.map(k => all[k]).map(o => { if (prev) { o.q = o.q.map((q, i) => dot4(q, prev.q[i]) < 0 ? q.map(v => -v) : q); if (dot4(o.club, prev.club) < 0) o.club = o.club.map(v => -v); } return prev = o; });
  clips[name] = { keys, n: out.length, fr: out, dur: [(top - start) / 120, (impact - top) / 120, (fin - impact) / 120], ball: ball.map(v => +v.toFixed(4)) };
  const dirs = [0, keys[1] >> 1, keys[1], keys[2], keys[3]].map(k => Q.rot(out[k].club, [0, -1, 0]).map(v => v.toFixed(2)).join(' '));
  console.log(name, 'keys', keys, 'dur', clips[name].dur.map(v => v.toFixed(2)) + '', 'grip', out[0].grip.map(v => v.toFixed(2)) + '', '\n  shaft at address, half back, top, impact, finish:', dirs.join(' | '));
}
const dot4 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
clip('swing', '064/64_07.bvh', 40, 372, .5, { before: 235, ballZ: -.04 });
clip('swing2', '064/64_01.bvh', 100, 445, .5, { before: 310, ballZ: -.04 });
clip('putt', '064/64_13.bvh', 30, 436, .3, { putt: true, start: 84, quiet: 230, ballZ: -.02 });

const NJ = JT.length, STR = NJ * 4 + 3 + 4 + 3; let off = 0; const meta = {}, bufs = [];
for (const [n, c] of Object.entries(clips)) { const a = new Int16Array(c.n * STR); let k = 0; for (const f of c.fr) { for (const q of f.q) for (const x of q) a[k++] = Math.round(x * 32767); for (const x of f.p) a[k++] = Math.round(x * 10000); for (const x of f.club) a[k++] = Math.round(x * 32767); for (const x of f.grip) a[k++] = Math.round(x * 10000); } const { fr, ...m } = c; meta[n] = Object.assign({ off: off / 2 }, m); bufs.push(Buffer.from(a.buffer)); off += a.byteLength; }
fs.writeFileSync(path.join(OUT, 'motion.bin'), Buffer.concat(bufs));
fs.writeFileSync(path.join(OUT, 'motion.json'), JSON.stringify({ note: 'Made by tools/build-golf-motion.js. Motion data: CMU Graphics Lab Motion Capture Database, mocap.cs.cmu.edu (NSF EIA-0196217).', joints: JT.map(j => [j[0], j[1]]), stride: STR, clips: meta }));
console.log('bytes', off);
