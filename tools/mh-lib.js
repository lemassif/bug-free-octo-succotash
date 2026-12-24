/* Reads MakeHuman's CC0 data (base mesh, targets, skeleton, weights) and the CC0
   MakeHuman clothes, hair, eyes and shoes as packed by the ara3d-data npm package. */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
exports.open = function (DATA, ASSETS) {
  const V0 = [], VT = [], groups = {}; let group = '';
  for (const line of fs.readFileSync(path.join(DATA, '3dobjs/base.obj'), 'utf8').split('\n')) {
    if (line.startsWith('v ')) { const p = line.split(/\s+/); V0.push(+p[1], +p[2], +p[3]); }
    else if (line.startsWith('vt ')) { const p = line.split(/\s+/); VT.push(+p[1], +p[2]); }
    else if (line.startsWith('g ')) group = line.slice(2).trim();
    else if (line.startsWith('f ')) (groups[group] = groups[group] || []).push(line.trim().split(/\s+/).slice(1).map(t => t.split('/').map(x => parseInt(x, 10) - 1)));
  }
  const NV = V0.length / 3, base = Float64Array.from(V0);
  const cache = {};
  const target = (rel) => {
    if (cache[rel]) return cache[rel];
    const d = []; for (const l of fs.readFileSync(path.join(DATA, 'targets', rel + '.target'), 'utf8').split('\n')) { if (!l || l[0] === '#') continue; const p = l.trim().split(/\s+/); if (p.length > 3) d.push([+p[0], +p[1], +p[2], +p[3]]); }
    return cache[rel] = d;
  };
  const add = (out, rel, w) => { if (w) for (const [i, x, y, z] of target(rel)) { out[i * 3] += w * x; out[i * 3 + 1] += w * y; out[i * 3 + 2] += w * z; } return out; };
  // mix: { 'path/to/target': weight }
  const delta = (mix) => { const d = new Float64Array(NV * 3); for (const [k, w] of Object.entries(mix)) add(d, k, w); return d; };
  const proxy = (name) => {
    const d = zlib.gunzipSync(fs.readFileSync(path.join(ASSETS, 'proxies', name + '.pack'))), n = d.readUInt32LE(4), j = JSON.parse(d.slice(8, 8 + n)), o = {};
    const T = { Uint32Array, Float32Array, Uint8Array, Uint16Array };
    for (const a of j.arrays) { const C = T[a.type], s = 8 + n + a.offset, b = d.slice(s, s + a.length * C.BYTES_PER_ELEMENT); o[a.name] = new C(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }
    const faces = []; let k = 0; for (const fs of o.faceSizes) { const f = []; for (let i = 0; i < fs; i++, k++) f.push([o.faceVerts[k], o.faceUVs[k]]); faces.push(f); }
    return { name, meta: j.meta, n: j.meta.vertexCount, refs: o.refs, weights: o.weights, offsets: o.offsets, faces, uvs: o.uvs, del: o.deleteVerts };
  };
  // where a proxy's vertices sit on a body shaped as P (MakeHuman's own fitting rule)
  const fit = (px, P) => {
    const sc = px.meta.scale ? px.meta.scale.map(([a, b, d], k) => Math.abs(P[a * 3 + k] - P[b * 3 + k]) / d) : [1, 1, 1], out = new Float64Array(px.n * 3);
    for (let i = 0; i < px.n; i++) for (let k = 0; k < 3; k++) { let s = 0; for (let r = 0; r < 3; r++) s += P[px.refs[i * 3 + r] * 3 + k] * px.weights[i * 3 + r]; out[i * 3 + k] = s + px.offsets[i * 3 + k] * sc[k]; }
    return out;
  };
  const skel = JSON.parse(fs.readFileSync(path.join(DATA, 'rigs/default.mhskel'), 'utf8'));
  const joint = (name, P) => { const c = [0, 0, 0], ids = skel.joints[name]; for (const i of ids) for (let k = 0; k < 3; k++) c[k] += P[i * 3 + k]; return c.map(x => x / ids.length); };
  const weights = JSON.parse(fs.readFileSync(path.join(DATA, 'rigs/default_weights.mhw'), 'utf8')).weights;
  return { NV, base, VT, groups, delta, proxy, fit, skel, joint, weights };
};
