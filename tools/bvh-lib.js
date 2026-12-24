/* Small BVH reader for the CMU motion capture library (mocap.cs.cmu.edu), as converted to BVH by
   Bruce Hahne (cgspeed). Frame 0 of every file is a T-pose. */
const fs = require('fs');
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const inv = (q) => [-q[0], -q[1], -q[2], q[3]];
const rot = (q, v) => { const t = [2 * (q[1] * v[2] - q[2] * v[1]), 2 * (q[2] * v[0] - q[0] * v[2]), 2 * (q[0] * v[1] - q[1] * v[0])]; return [v[0] + q[3] * t[0] + q[1] * t[2] - q[2] * t[1], v[1] + q[3] * t[1] + q[2] * t[0] - q[0] * t[2], v[2] + q[3] * t[2] + q[0] * t[1] - q[1] * t[0]]; };
const axis = (k, deg) => { const h = deg * Math.PI / 360, q = [0, 0, 0, Math.cos(h)]; q[k] = Math.sin(h); return q; };
const norm = (q) => { const L = Math.hypot(...q) || 1; return q.map(x => x / L); };
const between = (a, b) => { const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2], L = Math.hypot(...a) * Math.hypot(...b); return norm([...c, L + d]); };
const slerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; if (d < 0) { b = b.map(x => -x); d = -d; } if (d > .9995) return norm(a.map((x, i) => x + (b[i] - x) * t)); const h = Math.acos(d), s = Math.sin(h), p = Math.sin((1 - t) * h) / s, q = Math.sin(t * h) / s; return a.map((x, i) => x * p + b[i] * q); };
exports.q = { mul, inv, rot, axis, norm, between, slerp };
exports.read = (file) => {
  const L = fs.readFileSync(file, 'utf8').split(/\r?\n/), J = [], stack = []; let cur = null, i = 0, chan = 0;
  for (; i < L.length; i++) {
    const p = L[i].trim().split(/\s+/);
    if (p[0] === 'ROOT' || p[0] === 'JOINT') { cur = { name: p[1], parent: stack.length ? stack[stack.length - 1] : -1, off: [0, 0, 0], ch: [], c0: 0 }; J.push(cur); stack.push(J.length - 1); }
    else if (p[0] === 'End') { J.push({ name: J[stack[stack.length - 1]].name + '_end', parent: stack[stack.length - 1], off: [0, 0, 0], ch: [], c0: 0 }); cur = J[J.length - 1]; stack.push(J.length - 1); }
    else if (p[0] === '}') stack.pop();
    else if (p[0] === 'OFFSET') cur.off = p.slice(1).map(Number);
    else if (p[0] === 'CHANNELS') { cur.ch = p.slice(2); cur.c0 = chan; chan += cur.ch.length; }
    else if (p[0] === 'MOTION') break;
  }
  const dt = +L[i + 2].split(':')[1], F = L.slice(i + 3).filter(l => l.trim()).map(l => l.trim().split(/\s+/).map(Number)), id = Object.fromEntries(J.map((j, k) => [j.name, k]));
  // world position (metres: 1 unit = 0.0564 m) and rotation of every joint
  const U = .0564, world = (f) => { const P = [], R = []; J.forEach((j, k) => { const c = F[f]; let q = [0, 0, 0, 1], t = j.off.slice(); j.ch.forEach((n, m) => { const v = c[j.c0 + m], a = 'XYZ'.indexOf(n[0]); if (n.endsWith('position')) t[a] = v; else q = mul(q, axis(a, v)); }); t = t.map(x => x * U); if (j.parent < 0) { P[k] = t; R[k] = q; } else { const o = rot(R[j.parent], t); P[k] = P[j.parent].map((x, a) => x + o[a]); R[k] = norm(mul(R[j.parent], q)); } }); return { P, R }; };
  return { J, id, dt, n: F.length, world };
};
