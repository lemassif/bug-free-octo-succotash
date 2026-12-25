/* The people inside the Snow Globe. snowglobe.js builds the village and calls this for everyone in it.

   - Bodies, coats, hats and hair come from globe/<name>.bin (tools/build-globe-people.js, CC0 MakeHuman data).
     The children are built from child body shapes, not shrunken grown-ups.
   - Everyone's clothes share one material: colours travel with the points, so a new outfit costs nothing.
   - Poses are worked out live: feet stay where they are put, knees and elbows are solved, hands reach for things.
   Frame of one person: x = the way they face, y = up, z = to their right. Metres, before the globe's scale. */
import * as THREE from './three.module.min.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion, M4 = THREE.Matrix4, X = new V3(1, 0, 0), Y = new V3(0, 1, 0), Z = new V3(0, 0, 1), TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rx = a => new Q4().setFromAxisAngle(X, a), ry = a => new Q4().setFromAxisAngle(Y, a), rz = a => new Q4().setFromAxisAngle(Z, a), v = (x, y, z) => new V3(x, y, z);

const HAIR = { man: 'short02', woman: 'long01', grandpa: 'short02', girl: 'braid01', boy: 'short02', tot: 'bob01' };
const BROW = { man: '001', woman: '003', grandpa: '001', girl: '003', boy: '001', tot: '003' };
const WEAR = ['jacket', 'pants', 'collar', 'gloves', 'boots', 'hat', 'pom', 'scarf', 'teeth'];
// what the cloth shader does with each part: 0 coat, 1 snow pants, 2 knitting, 3 plain, 4 boots, 5 fluff
const KIND = { jacket: 0, pants: 1, collar: 3, gloves: 3, boots: 4, hat: 2, pom: 5, scarf: 2, teeth: 3 };

export async function loadPeople(renderer, base = './globe/', onPart = () => {}) {
  const get = u => fetch(u).then(r => { if (!r.ok) throw new Error(u + ' ' + r.status); return r; }), done = p => p.then(x => { onPart(); return x; });
  const loader = new THREE.TextureLoader(), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const tex = (u, srgb = true) => done(loader.loadAsync(base + u).then(t => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; return t; }));
  const names = Object.keys(HAIR), skins = ['woman', 'man', 'old', 'asian', 'african'], eyes = ['brown', 'blue', 'green', 'darkbrown'], hairs = [...new Set(Object.values(HAIR))];
  const all = (l, f) => Promise.all(l.map(f)).then(r => Object.fromEntries(l.map((n, i) => [n, r[i]])));
  const [BODY, SKIN, EYE, HT, BT, folds, FACE] = await Promise.all([
    all(names, n => done(Promise.all([get(base + n + '.json').then(r => r.json()), get(base + n + '.bin').then(r => r.arrayBuffer())]))),
    all(skins, n => tex(`skin-${n}.jpg`)), all(eyes, n => tex(`eye-${n}.webp`)), all(hairs, n => tex(`hair-${n}.webp`)), all(['001', '003'], n => tex(`eyebrow${n}.webp`)), tex('folds.webp', false), get(base + 'face.json').then(r => r.json())]);
  for (const t of Object.values(SKIN)) { t.repeat.x = 1 / .36; t.offset.x = -.64 / .36; }      // these pictures hold only the head's part of the sheet
  for (const k in FACE) for (const n in FACE[k]) FACE[k][n] = new Q4(...FACE[k][n]);

  /* ================= materials ================= */
  const AO = `#include <aomap_fragment>
    { float a = mix( 1., vAo, .9 ); reflectedLight.indirectDiffuse *= a; reflectedLight.indirectSpecular *= a * a; reflectedLight.directDiffuse *= mix( 1., a, .35 ); }`;
  const patch = (m, key, vert, vmain, frag, map, extra = f => f) => {
    m.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao; varying float vAo; ' + vert).replace('#include <begin_vertex>', '#include <begin_vertex>\nvAo = ao; ' + vmain);
      s.fragmentShader = extra(s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAo; ' + frag).replace('#include <map_fragment>', map).replace('#include <aomap_fragment>', AO));
    }; m.customProgramCacheKey = () => 'globe-' + key; return m;
  };
  const wear = patch(new THREE.MeshStandardMaterial({ roughness: .78, normalMap: folds, normalScale: new THREE.Vector2(1, 1), side: THREE.DoubleSide }), 'wear',
    'attribute vec3 aC, aD; attribute float aK, aH; varying vec3 vC, vD, vP; varying float vK, vH; varying vec2 vU;', 'vC = aC; vD = aD; vK = aK; vH = aH; vP = position; vU = uv;',
    `varying vec3 vC, vD, vP; varying float vK, vH; varying vec2 vU; float rough_ = 0.;
     float line( float x, float w ) { float a = fwidth( x ); return smoothstep( w + a, w, abs( x ) ); }
     float is( float k ) { return step( abs( vK - k ), .4 ); }`,
    `{ vec3 c = vC; float front = step( .05, vP.x );
       if ( vK < .4 ) {                                              // coat: a yoke across the shoulders, a zip and quilted lines
         float yk = smoothstep( -.002, .002, vH + .13 + abs( vP.z ) * .3 ); c = mix( c, vD, yk );
         c = mix( c, vD * .4 + .03, front * line( vP.z, .007 ) ); float q = fract( vH * 8.5 ); c *= 1. - .28 * smoothstep( .1, 0., min( q, 1. - q ) ) * ( 1. - yk ); }
       else if ( vK < 1.4 ) { c *= 1. - .25 * line( vH + .62, .004 ); }
       else if ( vK < 2.4 ) {                                         // knitting: rows of little v shapes, with a band of pattern
         vec2 k = vec2( vU.x * 64., vU.y * 40. ); float far = clamp( max( fwidth( k.x ), fwidth( k.y ) ) * 1.4, 0., 1. ), st = abs( fract( k.x ) - .5 ), vv = fract( k.y + st * 1.2 );
         float band = step( .44, fract( vU.y * 1. ) ) * step( fract( vU.y * 1. ), .7 ), zig = step( abs( fract( vU.x * 12. ) - .5 ) * 2., fract( ( vU.y - .44 ) / .26 * 2. ) );
         c = mix( c, vD, band * zig ); c = mix( c, vD, step( vU.y, .29 ) * .9 * step( vU.y, .3 ) );
         c *= mix( .72 + .4 * smoothstep( .0, .5, vv ) * smoothstep( .5, .1, st ) + .12, 1., far ); rough_ = .2; }
       else if ( vK > 3.6 && vK < 4.4 ) { c = mix( c, vD, step( vU.y, .11 ) ); c = mix( c, vD, step( .8, vU.y ) ); c = mix( c, c * 1.9 + .05, step( .3, vU.y ) * step( vU.y, .74 ) * step( abs( fract( vU.y * 14. ) - .5 ), .13 ) * step( .5, vU.x ) ); }
       else if ( vK > 4.6 ) { c *= .82 + .3 * fract( sin( dot( floor( vU * 90. ), vec2( 12.99, 78.23 ) ) ) * 43758.5 ); rough_ = .2; }
       diffuseColor.rgb = c; }`,
    f => f.replace('#include <normal_fragment_maps>', '{ vec3 n0 = normal;\n#include <normal_fragment_maps>\nnormal = normalize( mix( n0, normal, step( vK, 1.5 ) ) ); }')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp( roughnessFactor + rough_ - .25 * is( 4. ), .05, 1. );')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse += diffuseColor.rgb * pow( 1. - saturate( dot( normal, geometryViewDir ) ), 3. ) * .2 * vAo;'));
  const skinF = f => f.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
     void RE_Direct_Skin( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
       RE_Direct_Physical( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );      // light goes a little way into skin and comes out red
       float nl = dot( geometryNormal, directLight.direction ); vec3 wrap = vec3( .42, .2, .13 ), soft = max( vec3( 0. ), ( nl + wrap ) / ( 1. + wrap ) ) - max( nl, 0. );
       reflectedLight.directDiffuse += max( vec3( 0. ), soft ) * directLight.color * BRDF_Lambert( material.diffuseColor ) * .8; }
     #undef RE_Direct
     #define RE_Direct RE_Direct_Skin`);
  // cold cheeks and noses: a flush worked out from where the point sits on the face
  const mSkin = {}, skinM = (n, tint) => mSkin[n + tint] || (mSkin[n + tint] = patch(new THREE.MeshStandardMaterial({ map: SKIN[n], color: tint, roughness: .56 }), 'skin', 'attribute float aH; varying float vFl;', 'vFl = aH;', 'varying float vFl;', '#include <map_fragment>\ndiffuseColor.rgb *= mix( vec3( 1. ), vec3( 1.12, .74, .72 ), vFl * .55 );', skinF));
  const mEye = {}, eyeM = n => mEye[n] || (mEye[n] = patch(new THREE.MeshStandardMaterial({ map: EYE[n], roughness: .08, alphaTest: .3 }), 'eye', '', '', '', '#include <map_fragment>'));
  const mHair = {}, hairM = (n, c) => mHair[n + c] || (mHair[n + c] = patch(new THREE.MeshStandardMaterial({ map: HT[n], color: new THREE.Color(c).multiplyScalar(1.6), roughness: .55, alphaTest: .42, side: THREE.DoubleSide }), 'hair', '', '', '', '#include <map_fragment>'));
  const mBrow = {}, browM = (n, c) => mBrow[n + c] || (mBrow[n + c] = new THREE.MeshStandardMaterial({ map: BT[n], color: new THREE.Color(c).multiplyScalar(.8), transparent: true, depthWrite: false, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));

  /* ================= one geometry for each body, shared by everyone who has it ================= */
  const TYPES = { Float32Array, Int8Array, Uint8Array, Uint16Array, Uint32Array };
  const bodies = {}; for (const n of names) {
    const [B, buf] = BODY[n], A = {}; for (const [k, l] of Object.entries(B.layout)) A[k] = new TYPES[l.type](buf, l.off, l.len);
    const N = B.vertices, BI = Object.fromEntries(B.bones.map((b, i) => [b.name, i])), hv = k => v(...B.bones[BI[k]].head), sh = hv('upperarm01.L').y, k172 = 1.72 / B.height, eye = hv('eye.L'), eR = eye.y - hv('head').y;
    const pos = new Float32Array(N * 3), uv = new Float32Array(N * 2), nor = new Int8Array(N * 4), aH = new Float32Array(N), part = new Uint8Array(N).fill(255);
    for (let i = 0; i < N; i++) { for (let k = 0; k < 3; k++) { pos[i * 3 + k] = A.pos[i * 3 + k] * B.step + B.lo[k]; nor[i * 4 + k] = A.nor[i * 4 + k]; } uv[i * 2] = A.uv[i * 2] * B.uvMax / 65535; uv[i * 2 + 1] = A.uv[i * 2 + 1] * B.uvMax / 65535; }
    WEAR.forEach((p, q) => { const { v0, vn } = B.parts[p]; part.fill(q, v0, v0 + vn); for (let i = v0; i < v0 + vn; i++) aH[i] = (pos[i * 3 + 1] - sh) * k172; if (p === 'jacket') for (let i = v0; i < v0 + vn; i++) { let w = 0; for (let k = 0; k < 4; k++) if (/^(upperarm|lowerarm|wrist|finger)/.test(B.bones[A.si[i * 4 + k]].name)) w += A.sw[i * 4 + k]; if (w > 110) aH[i] = .06; } });
    { const { v0, vn } = B.parts.skin, g = (dx, dy, dz, w) => Math.exp(-(dx * dx + dy * dy + dz * dz) / (w * w)); let nose = 0, tip = eye.clone(); for (let i = v0; i < v0 + vn; i++) if (Math.abs(pos[i * 3 + 2]) < .006 && pos[i * 3 + 1] < eye.y && pos[i * 3 + 1] > eye.y - .06 && pos[i * 3] > nose) { nose = pos[i * 3]; tip = v(pos[i * 3], pos[i * 3 + 1], 0); } void eR;
      for (let i = v0; i < v0 + vn; i++) { const x = pos[i * 3], y = pos[i * 3 + 1], z = Math.abs(pos[i * 3 + 2]); aH[i] = Math.min(1, g(x - tip.x, y - tip.y, z, .016) * .8 + g((x - tip.x + .03) * .5, y - tip.y + .004, z - Math.abs(eye.z) * 1.25, .024)); } }
    const geo = new THREE.BufferGeometry(), idx = []; let g0 = 0; const grp = (list, m) => { for (const p of list) for (const q of A['t_' + p]) idx.push(q); geo.addGroup(g0, idx.length - g0, m); g0 = idx.length; };
    grp(WEAR, 0); grp(['skin'], 1); grp(['eyes'], 2); grp(['hair'], 3); grp(['brows'], 4); geo.setIndex(idx);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('ao', new THREE.BufferAttribute(new Uint8Array(A.ao), 1, true)); geo.setAttribute('aH', new THREE.BufferAttribute(aH, 1));
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(A.si), 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(A.sw), 4, true));
    const aK = new Uint8Array(N); for (let i = 0; i < N; i++) aK[i] = part[i] < 255 ? KIND[WEAR[part[i]]] : 9; geo.setAttribute('aK', new THREE.BufferAttribute(aK, 1));
    bodies[n] = { B, BI, hv, geo, part, N };
  }

  /* o: { body, skin, tint, eyes, hair, coat, yoke, pants, hat, hat2, scarf, scarf2, gloves, boots } */
  function create(o) {
    const { B, BI, hv, geo, part, N } = bodies[o.body], joints = B.bones.map(b => { const j = new THREE.Bone(); j.name = b.name; return j; });
    B.bones.forEach((b, i) => { if (b.parent < 0) joints[i].position.set(...b.head); else { const q = B.bones[b.parent].head; joints[i].position.set(b.head[0] - q[0], b.head[1] - q[1], b.head[2] - q[2]); joints[b.parent].add(joints[i]); } });
    const root = new THREE.Group(), rig = new THREE.Group(); root.add(rig); rig.add(joints[0]); root.updateMatrixWorld(true);
    const cols = { jacket: [o.coat, o.yoke], pants: [o.pants, o.pants], collar: [o.yoke, o.yoke], gloves: [o.gloves || '#23262e', '#000'], boots: [o.boots || '#5a4030', '#1b1713'], hat: [o.hat, o.hat2], pom: [o.hat2, o.hat2], scarf: [o.scarf, o.scarf2 || o.scarf], teeth: ['#eee6da', '#fff'] };
    const c8 = new Uint8Array(N * 4), d8 = new Uint8Array(N * 4), C = WEAR.map(p => cols[p].map(c => { const k = new THREE.Color(c); return [k.r * 255, k.g * 255, k.b * 255].map(Math.round); }));
    for (let i = 0; i < N; i++) if (part[i] < 255) for (let k = 0; k < 3; k++) { c8[i * 4 + k] = C[part[i]][0][k]; d8[i * 4 + k] = C[part[i]][1][k]; }
    const g = new THREE.BufferGeometry(); g.index = geo.index; Object.assign(g.attributes, geo.attributes); g.groups = geo.groups; g.setAttribute('aC', new THREE.BufferAttribute(c8, 4, true)); g.setAttribute('aD', new THREE.BufferAttribute(d8, 4, true));
    const mesh = new THREE.SkinnedMesh(g, [wear, skinM(o.skin, o.tint || '#ffffff'), eyeM(o.eyes || 'brown'), hairM(HAIR[o.body], o.hair), browM(BROW[o.body], o.hair)]); mesh.bind(new THREE.Skeleton(joints), new M4()); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; rig.add(mesh);
    const b = n => joints[BI[n]], len = (p, q) => hv(p).distanceTo(hv(q)), dir = (p, q) => hv(q).sub(hv(p)).normalize(), R = { LEG: {}, ARM: {}, curl: [] };
    for (const s of ['L', 'R']) {
      const toe = hv('toe2-1.' + s).sub(hv('foot.' + s)); toe.y = 0; toe.normalize();
      R.LEG[s] = { a: len('upperleg01.' + s, 'lowerleg01.' + s), b: len('lowerleg01.' + s, 'foot.' + s), d1: dir('upperleg01.' + s, 'lowerleg01.' + s), d2: dir('lowerleg01.' + s, 'foot.' + s), toe, an: hv('foot.' + s).y };
      const f = hv('finger3-1.' + s).sub(hv('wrist.' + s)).normalize(), a = hv('finger5-1.' + s).sub(hv('finger2-1.' + s)); a.addScaledVector(f, -a.dot(f)).normalize(); const n = f.clone().cross(a).normalize(); if (n.y > 0) n.negate();
      R.ARM[s] = { a: len('upperarm01.' + s, 'lowerarm01.' + s), b: len('lowerarm01.' + s, 'wrist.' + s), d1: dir('upperarm01.' + s, 'lowerarm01.' + s), d2: dir('lowerarm01.' + s, 'wrist.' + s), f, n, pole: v(-1, 0, 0) };
      const across = hv('finger5-1.' + s).sub(hv('finger2-1.' + s)).normalize(), mid = hv('finger3-2.' + s).sub(hv('finger3-1.' + s)), sg = across.clone().cross(mid).dot(n) > 0 ? 1 : -1;
      for (let q = 1; q <= 5; q++) for (let k = 1; k <= 3; k++) { let ax = across.clone(); if (q === 1) { const d = hv('finger1-3.' + s).sub(hv('finger1-1.' + s)).normalize(); ax = d.cross(across).cross(d).normalize().lerp(across, .4).normalize(); } R.curl.push({ j: b(`finger${q}-${k}.${s}`), ax, q, k, s, sg }); }
    }
    const st = { o, root, rig, joints, BI, b, hv, R, mesh, height: B.height, hipY: hv('root').y, legZ: Math.abs(hv('upperleg01.R').z), footX: hv('foot.R').x, arm: R.ARM.L.a + R.ARM.L.b, seed: Math.random() * 100, smile: .55, shout: 0, head: [0, 0] };
    fingers(st, .35, .35); return st;
  }

  /* ================= posing ================= */
  const m4 = new M4(), va = v(), vb = v(), vc = v(), qa = new Q4(), qb = new Q4(), qc = new Q4(), T1 = v(), T2 = v(), Q1 = new Q4(), Q2 = new Q4(), Q3 = new Q4(), Q5 = new Q4(), ID = new Q4();
  const frameQ = (d, p, out) => { va.copy(d).normalize(); vb.copy(p).addScaledVector(va, -p.dot(va)); if (vb.lengthSq() < 1e-8) vb.set(va.y, va.z, va.x).addScaledVector(va, -(va.y * va.x + va.z * va.y + va.x * va.z)); vb.normalize(); vc.crossVectors(va, vb); return out.setFromRotationMatrix(m4.makeBasis(va, vb, vc)); };
  const aim = (d0, p0, d1, p1, out) => { frameQ(d0, p0, qb); frameQ(d1, p1, out); return out.multiply(qb.invert()); };      // the turn that carries direction d0 with side p0 onto d1 with side p1
  const twistOf = (q, ax, out) => { const d = q.x * ax.x + q.y * ax.y + q.z * ax.z; out.set(ax.x * d, ax.y * d, ax.z * d, q.w); if (out.length() < 1e-5) return out.identity(); out.normalize(); if (out.w < 0) out.set(-out.x, -out.y, -out.z, -out.w); return out; };
  const chainQ = (st, n, out) => { let o = st.b(n); out.identity(); while (o && o !== st.rig) { out.premultiply(o.quaternion); o = o.parent; } return out; };
  const chainP = (st, n, out) => { let o = st.b(n); out.set(0, 0, 0); while (o && o !== st.rig) { out.applyQuaternion(o.quaternion).add(o.position); o = o.parent; } return out; };
  function twoBone(S, target, a, bb, pole, joint) { T1.copy(target).sub(S); const d0 = T1.length() || 1e-6, d = clamp(d0, Math.abs(a - bb) + .03, a + bb - .003); T1.multiplyScalar(1 / d0); const x = (a * a - bb * bb + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x)); T2.copy(pole).addScaledVector(T1, -pole.dot(T1)).normalize(); joint.copy(S).addScaledVector(T1, x).addScaledVector(T2, h); return d0 - d; }
  const S_ = v(), kn = v(), ank = v();
  function legTo(st, s, sole, heading, normal, pole) {
    const L = st.R.LEG[s]; aim(L.toe, Y, heading, normal, Q3); ank.copy(sole).addScaledVector(normal, L.an); chainP(st, 'upperleg01.' + s, S_); const miss = twoBone(S_, ank, L.a, L.b, pole, kn); chainQ(st, 'pelvis.' + s, Q5);
    aim(L.d1, X, T1.copy(kn).sub(S_).normalize(), pole, Q1); T2.copy(ank).sub(kn).normalize(); void miss; aim(L.d2, X, T2, pole, Q2);
    st.b('upperleg01.' + s).quaternion.copy(Q5.invert()).multiply(Q1); st.b('lowerleg01.' + s).quaternion.copy(qc.copy(Q1).invert()).multiply(Q2); const rel = Q2.clone().invert().multiply(Q3), h = new Q4().slerp(twistOf(rel, L.d2, qa), .6); st.b('lowerleg02.' + s).quaternion.copy(h); st.b('foot.' + s).quaternion.copy(h.invert()).multiply(rel);
  }
  function armTo(st, s, target, pole, handQ) {
    const A = st.R.ARM[s], el = kn; chainP(st, 'upperarm01.' + s, S_); twoBone(S_, target, A.a, A.b, pole, el); chainQ(st, 'clavicle.' + s, Q5); aim(A.d1, A.pole, T1.copy(el).sub(S_).normalize(), pole, Q1);
    const loc = Q5.invert().multiply(Q1), sh = new Q4().slerp(loc, .3); st.b('shoulder01.' + s).quaternion.copy(sh); const rest = sh.clone().invert().multiply(loc), h = new Q4().slerp(twistOf(rest, A.d1, qa), .5); st.b('upperarm01.' + s).quaternion.copy(rest).multiply(qa.copy(h).invert()); st.b('upperarm02.' + s).quaternion.copy(h);
    chainP(st, 'lowerarm01.' + s, el); T2.copy(target).sub(el).normalize(); aim(A.d2, A.pole, T2, pole, Q2); const fl = chainQ(st, 'upperarm02.' + s, Q3).invert().multiply(Q2);
    st.b('lowerarm01.' + s).quaternion.copy(fl); st.b('lowerarm02.' + s).quaternion.identity(); if (handQ) { const w = Q2.clone().invert().multiply(handQ), t = new Q4().slerp(twistOf(w, A.d2, qa), .7); st.b('lowerarm02.' + s).quaternion.copy(t); st.b('wrist.' + s).quaternion.copy(t.invert()).multiply(w); } else st.b('wrist.' + s).quaternion.identity();
  }
  const CURL = { 1: [.3, .35, .4], 2: [.95, 1.05, .7], 3: [1.05, 1.15, .75], 4: [1.1, 1.2, .8], 5: [1.1, 1.15, .8] };
  function fingers(st, l, r) { for (const h of st.R.curl) h.j.quaternion.setFromAxisAngle(h.ax, h.sg * CURL[h.q][h.k - 1] * (h.s === 'L' ? l : r)); }
  const spine = ['spine05', 'spine04', 'spine03', 'spine02', 'spine01'], share = [.12, .18, .24, .26, .2];
  function trunk(st, pos, { yaw = 0, bend = 0, roll = 0, back = 0, twist = 0, side = 0 } = {}) {   // hips, then the back: bend forward, twist, lean
    st.b('root').position.copy(pos); st.b('root').quaternion.copy(rx(roll)).multiply(ry(yaw)).multiply(rz(-bend)); spine.forEach((n, i) => st.b(n).quaternion.copy(ry(twist * share[i])).multiply(rx(side * share[i])).multiply(rz(-back * share[i])));
  }
  // turn neck and head: yaw to the left, pitch up, in the person's own frame
  function headTo(st, yaw, pitch) { const c = chainQ(st, 'spine01', new Q4()).invert(), f = v(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.sin(yaw) * Math.cos(pitch)).applyQuaternion(c), y = clamp(Math.atan2(-f.z, f.x), -1.15, 1.15), p = clamp(Math.atan2(f.y, Math.hypot(f.x, f.z)), -.8, .8); const q = ry(y * .25).multiply(rz(p * .25)); for (const n of ['neck01', 'neck02', 'neck03', 'head']) st.b(n).quaternion.copy(q); }
  function lookAt(st, w) { st.root.updateMatrixWorld(); const p = st.rig.worldToLocal(T1.copy(w)); p.y -= st.height * .93; headTo(st, Math.atan2(-p.z, p.x), Math.atan2(p.y, Math.hypot(p.x, p.z))); }
  function face(st, t) { const bl = (t * .27 + st.seed) % 1, blink = Math.max(0, 1 - Math.abs(bl - .5) * 60), w = { smile: st.smile, shout: st.shout, blink }, seen = new Set(); for (const k in w) for (const n in FACE[k]) { if (st.BI[n] == null) continue; const q = st.b(n).quaternion; if (!seen.has(n)) { q.identity(); seen.add(n); } if (w[k] > .01) q.multiply(qa.copy(ID).slerp(FACE[k][n], w[k])); } }
  const out = s => s === 'L' ? -1 : 1, P = v(), HEAD = v(), POLE = v(), SOLE = v();
  // a hand held at (forward, up, outward) from its shoulder, in arm lengths
  function hand(st, s, f, u, o, pf = -.6, pu = -.7, po = .5, handQ = null) { chainP(st, 'upperarm01.' + s, P); const k = st.arm; armTo(st, s, P.add(T1.set(f * k, u * k, out(s) * o * k)).clone(), POLE.set(pf, pu, out(s) * po).clone(), handQ); }
  function feet(st, wide = 1.15, turn = .18, fx = 0) { for (const s of ['L', 'R']) legTo(st, s, SOLE.set(st.footX + fx, 0, out(s) * st.legZ * wide).clone(), HEAD.set(Math.cos(turn), 0, out(s) * Math.sin(turn)).clone(), Y, v(1, 0, out(s) * .12)); }

  const pose = {
    /* stand and breathe. arms: 'rest', 'wave', 'cheer', 'point' or { L: fn, R: fn } */
    stand(st, t, { wave = 0, cheer = 0, bend = .03, crouch = 0 } = {}) {
      const a = t + st.seed, sway = Math.sin(a * .7), h = st.hipY * (.985 - crouch) + Math.sin(a * 1.7) * .002; trunk(st, v(.0 - bend * .12, h, sway * .012), { bend: bend * .5, back: bend + .02 * Math.sin(a * 1.7), roll: -sway * .012, twist: sway * .05 }); feet(st);
      const hop = Math.sin(t * 9 + st.seed) * .08; for (const s of ['L', 'R']) { const w = s === 'R' ? wave : 0, c = cheer; hand(st, s, lerp(lerp(.16 + .03 * sway, .16, w), .1, c), lerp(lerp(-.9, .62, w), .78 + hop, c), lerp(lerp(.3, .36 + .16 * Math.sin(t * 7) * w, w), .42, c), -.7, -.6, .8); } fingers(st, lerp(.4, .15, cheer), lerp(.4, .12, Math.max(wave, cheer)));
    },
    /* walk: ph goes round once every two steps, A = half a step in metres. pull: the right hand trails behind holding a rope */
    walk(st, ph, A, { pull = 0, climb = 0 } = {}) {
      const bob = Math.abs(Math.cos(ph)); trunk(st, v(.02 + .05 * climb, st.hipY * (.945 + .022 * (1 - bob)), .012 * Math.sin(ph)), { bend: .05 + .12 * climb + .06 * pull, back: .06 + .2 * climb + .1 * pull, yaw: .1 * Math.cos(ph), twist: -.22 * Math.cos(ph) * (1 - pull * .5), roll: .02 * Math.sin(ph) });
      for (const s of ['L', 'R']) { const q = ((ph + (s === 'L' ? 0 : Math.PI)) / TAU % 1 + 1) % 1; let x, y = 0, pt = 0; if (q < .5) { x = A * (1 - q * 4); pt = -.35 * sm(.38, .5, q) + .22 * sm(.08, 0, q); } else { const u = (q - .5) * 2; x = -A + 2 * A * sm(0, 1, u); y = Math.sin(u * Math.PI) * .09 * st.hipY; pt = -.5 * (1 - sm(0, .55, u)) + .22 * sm(.6, 1, u); }
        const n = v(-Math.sin(pt), Math.cos(pt), 0), hd = v(Math.cos(pt), Math.sin(pt), out(s) * .08); legTo(st, s, SOLE.set(st.footX + x, y + Math.max(0, -Math.sin(pt)) * .13 * st.hipY + Math.max(0, Math.sin(pt)) * .05 * st.hipY, out(s) * st.legZ * 1.02).clone(), hd, n, v(1, .1, out(s) * .08));
        const sw = Math.cos(ph + (s === 'L' ? Math.PI : 0)); if (s === 'R' && pull) hand(st, s, -.5, -.72, .28, -.6, -.2, .8); else hand(st, s, .12 + .42 * sw, -.88 + .1 * Math.abs(sw), .22, -.9, -.4, .5); } fingers(st, .5, pull ? 1 : .5);
    },
    /* skate: ph as above; each glide leans over the foot on the ice while the other pushes out and back */
    skate(st, ph, { arms = 0, turn = 0 } = {}) {
      const g = Math.sin(ph), L = clamp(g * 1.5, -1, 1); trunk(st, v(-.05, st.hipY * (.9 - .03 * Math.abs(g)), L * st.legZ * .9), { bend: .22, back: .22, roll: L * .06 + turn, yaw: -L * .12, twist: L * .25 });
      for (const s of ['L', 'R']) { const f = out(s), on = sm(-.5, .5, f * L), off = 1 - on, hd = v(1, 0, f * (.1 + .4 * off)).normalize(); legTo(st, s, v(lerp(-.42, .06, on) * st.hipY, off * .1 * st.hipY, f * lerp(.52, .1, on) * st.hipY), hd, v(-.25 * off, 1, 0).normalize(), v(1, 0, f * .25)); const sw = f * L; hand(st, s, lerp(.05 + .45 * -sw, .1, arms), lerp(-.72, -.12, arms), lerp(.45, .85, arms), -.7, -.5, .6); } fingers(st, .3, .3);
    },
    /* sit on a bench whose seat is y above the floor, hands in the lap, feet down (or dangling, for short legs). wave: right hand up */
    bench(st, t, y, { wave = 0 } = {}) {
      const br = Math.sin(t * 1.6 + st.seed) * .012, h = y + .13 * st.hipY, L = st.R.LEG.L, fy = Math.max(0, h - L.b - L.an * 1.1) * .95; trunk(st, v(-.06, h, 0), { bend: -.04, back: .06 + br, twist: .04 * Math.sin(t * .5 + st.seed) });
      for (const s of ['L', 'R']) { legTo(st, s, v(L.a * .98 - .06, fy, out(s) * st.legZ * 1.15), v(1, 0, out(s) * .12).normalize(), v(0, 1, 0), v(1, .7, out(s) * .1)); const w = s === 'R' ? wave : 0, c = 4 * w * (1 - w); hand(st, s, lerp(.44, .22, w) + .34 * c, lerp(-.62, .5, w), lerp(-.12, .3 + .16 * Math.sin(t * 7) * w, w) + .3 * c, -.6, -.6, .9); }   // the hand swings out and round on its way up fingers(st, .45, lerp(.45, .1, wave));
    },
    /* sit on a sled at height y. up: hands in the air, hold: hands on the rope */
    sit(st, t, y, { up = 0, lean = 0 } = {}) {
      const j = Math.sin(t * 5 + st.seed) * .03; trunk(st, v(-.1, y + .13 * st.hipY, 0), { bend: -.12 + lean, back: .16 + j * .3, twist: j }); for (const s of ['L', 'R']) legTo(st, s, v(st.hipY * .78 - .1, y * .45, out(s) * st.legZ * 1.25), v(.62, .78, out(s) * .1).normalize(), v(-.78, .62, 0).normalize(), v(.3, 1, out(s) * .25));
      for (const s of ['L', 'R']) hand(st, s, lerp(.62, .12, up), lerp(-.42, .82 + j * 2, up), lerp(.0, .36, up), -.4, -.8, .7); fingers(st, lerp(1, .15, up), lerp(1, .15, up));
    },
    /* bend down and pat something: a, b = where the two hands go, in the world */
    reach(st, a, b, { crouch = .12, bend = .35, flat = 0 } = {}) {
      trunk(st, v(-.05 - bend * .16, st.hipY * (.985 - crouch), 0), { bend: bend * .7, back: bend }); feet(st, 1.7, .3); st.root.updateMatrixWorld();
      for (const [s, w] of [['L', a], ['R', b]]) { const q = st.rig.worldToLocal(w.clone()), f = v(lerp(.9, .35, flat), lerp(.1, .85, flat), -out(s) * .15).normalize(); armTo(st, s, q, v(-.3, -.6, out(s) * .9), aim(st.R.ARM[s].f, st.R.ARM[s].n, f, v(lerp(.3, .9, flat), lerp(-.7, -.35, flat), -out(s) * lerp(.6, .1, flat)), new Q4()).clone()); } fingers(st, .2, .2);
    },
    /* throw a snowball: u from 0 to 1. .0-.35 scoop it up, .35-.6 wind back, .66 let go, then follow through */
    throw(st, u, t) {
      const sc = sm(0, .12, u) * sm(.4, .22, u), wd = sm(.34, .56, u) * sm(.68, .6, u), fo = sm(.6, .7, u) * sm(1, .8, u); trunk(st, v(.02 + .05 * fo - .08 * wd - .12 * sc, st.hipY * (.95 - .3 * sc - .05 * fo), 0), { yaw: -.5 * wd + .35 * fo, bend: .05 + .55 * sc + .2 * fo, back: .05 + .75 * sc - .15 * wd + .35 * fo, twist: -.55 * wd + .5 * fo });
      legTo(st, 'L', v(.16 * st.hipY, 0, -st.legZ * 1.3), v(1, 0, -.1), Y, v(1, 0, -.2)); legTo(st, 'R', v(-.2 * st.hipY, 0, st.legZ * 1.5), v(1, 0, .5).normalize(), Y, v(1, 0, .45));
      const R = v(.22, -.72, .22).lerp(v(.55, -.8, .05), sc).lerp(v(-.42, .52, .52), wd).lerp(v(.72, -.12, -.25), fo), L = v(.25, -.7, .25).lerp(v(.55, -.8, .05), sc).lerp(v(.72, .12, .1), wd).lerp(v(-.1, -.7, .5), fo); void t; hand(st, 'R', R.x, R.y, R.z, -.5, -.5 + .3 * wd, .8); hand(st, 'L', L.x, L.y, L.z); fingers(st, .4, u > .64 && u < .95 ? .15 : .85);
    },
    /* lie back in the snow and sweep arms and legs. The rig is tipped over by the caller's root. */
    angel(st, t) {
      const k = .5 - .5 * Math.cos(t * 2.1); st.rig.quaternion.copy(rz(Math.PI / 2)); st.rig.position.set(st.height * .5, .15 * st.height, 0); trunk(st, v(0, st.hipY, 0), {});
      for (const s of ['L', 'R']) { const a = .1 + .42 * k, L = st.R.LEG[s], r = (L.a + L.b) * .985 + L.an, y0 = st.hipY - .01; legTo(st, s, v(-.02, y0 - Math.cos(a) * r, out(s) * (st.legZ + Math.sin(a) * r)), v(1, 0, out(s) * .3).normalize(), v(0, Math.cos(a), -out(s) * Math.sin(a)), v(1, 0, out(s) * .3)); const b = lerp(-.75, .85, k); hand(st, s, -.12, Math.sin(b) * .97, Math.cos(b) * .97, -.2, -.6, .2); } fingers(st, .2, .2); headTo(st, .1 * Math.sin(t * .6), 0);
    }
  };
  const handPos = (st, s, o) => { st.root.updateMatrixWorld(true); return o.setFromMatrixPosition(st.b('finger3-1.' + s).matrixWorld); };
  return { create, pose, headTo, lookAt, face, handPos, hand, fingers, trunk };
}
