/* The stands and the crowd in Super Strikers.
   The fans were photographed from the same 3D people as the players (tools/build-soccer-crowd.js): soccer/crowd.webp holds
   24 of them, each sitting, doing something else in the seat, and on their feet cheering. Every seat shows one of them,
   dressed in the colours of the team they follow, and each side only jumps up for its own goals. */
import * as THREE from './three.module.min.js';

const COLS = 12, ROWS = 6, CELL_W = 2.2 * 170 / 256, CELL_H = 2.2, RISE = .62, DEEP = 1.3, FIRST = 1.1, SEAT = .62;

export async function loadCrowd(renderer, { PL, PW }, base = './soccer/') {
  const load = (n, srgb) => new THREE.TextureLoader().loadAsync(base + n).then(t => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; return t; });
  const [people, mask] = await Promise.all([load('crowd.webp', 1), load('crowd-m.webp')]);
  const root = new THREE.Group(); let seed = 9; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  const lam = (o) => new THREE.MeshLambertMaterial(o);

  const concrete = lam({ map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#8d929a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '40,44,52' : '215,220,228'},${rnd() * .16})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3); } }) });
  const seats = lam({ alphaTest: .5, side: THREE.DoubleSide, map: canvasTex(128, 128, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#3c6fd0'); s.addColorStop(.6, '#2450a4'); s.addColorStop(1, '#16316a'); g.fillStyle = s; g.beginPath(); g.roundRect ? g.roundRect(9, 6, w - 18, h - 16, 18) : g.rect(9, 6, w - 18, h - 16); g.fill();
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(w * .3, h * .2, w * .4, h * .07); g.fillStyle = '#20242c'; g.fillRect(w * .16, h - 14, 8, 14); g.fillRect(w * .78, h - 14, 8, 14); }) });
  const under = new THREE.MeshBasicMaterial({ map: canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#6d7684'; g.fillRect(0, 0, w, h); g.fillStyle = '#596270'; for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 6, h); g.fillStyle = '#4a525f'; g.fillRect(0, 0, w, 10); g.fillRect(0, 64, w, 10); g.fillStyle = '#eef3ff'; g.fillRect(100, 34, 56, 7); g.fillRect(100, 98, 56, 7); }) });
  const top = lam({ color: 0xe6ebf2 }), steel = lam({ color: 0xc3cad4 }), wall = lam({ color: 0x3a4456 }), step = lam({ color: 0xd9b84a });

  const spots = [], flagsAt = [], M = new THREE.Matrix4(), v = new THREE.Vector3();
  /* One stand, built facing +z with its front at z = 0. */
  function stand(len, cx, cz, ry, rows, open) {
    const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = ry; root.add(g); g.updateMatrixWorld(true);
    const box = (w, h, d, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; };
    const pos = [], nor = [], uv = [], quad = (list, x0, x1, y0, z0, y1, z1, n, u, w) => { const o = [[x0, y0, z0, 0, 0], [x1, y0, z0, u, 0], [x1, y1, z1, u, w], [x0, y0, z0, 0, 0], [x1, y1, z1, u, w], [x0, y1, z1, 0, w]]; for (const q of o) { list.p.push(q[0], q[1], q[2]); list.n.push(...n); list.u.push(q[3], q[4]); } };
    const steps = { p: pos, n: nor, u: uv }, backs = { p: [], n: [], u: [] }, aisles = { p: [], n: [], u: [] }, h = len / 2, per = Math.floor(len / SEAT), gap = 18;
    for (let r = 0; r < rows; r++) {
      const y = FIRST + r * RISE, z = -.5 - r * DEEP; quad(steps, -h, h, y, z, y, z - DEEP, [0, 1, 0], len / 3, .5); quad(steps, -h, h, r ? y - RISE : 0, z, y, z, [0, 0, 1], len / 3, r ? .22 : .4);
      let run = null; for (let k = 0; k <= per; k++) {
        const aisle = k === per || k % gap === gap - 1, x = -h + (k + .5) * SEAT;
        if (!aisle) { if (run == null) run = k; if (rnd() > .055) { v.set(x + (rnd() - .5) * .1, y, z - .62).applyMatrix4(g.matrixWorld); spots.push({ x: v.x, y: v.y, z: v.z, c: Math.cos(ry), s: -Math.sin(ry), dim: open ? 1 : 1 - .32 * r / rows, r: rnd() }); if (rnd() < .012 && r > 1) flagsAt.push({ x: v.x, y: v.y + 1.5, z: v.z, c: Math.cos(ry), s: -Math.sin(ry) }); } }
        else { if (run != null) { const a = -h + run * SEAT, b = -h + k * SEAT; quad(backs, a, b, y + .38, z - .92, y + .86, z - 1.02, [0, .3, .95], k - run, 1); quad(backs, a, b, y + .4, z - .5, y + .42, z - .92, [0, 1, 0], k - run, .5); run = null; } if (k < per) quad(aisles, x - SEAT * .5, x + SEAT * .5, y + .012, z - .01, y + .012, z - .1, [0, 1, 0], 1, 1); }
      }
    }
    for (const [l, m] of [[steps, concrete], [backs, seats], [aisles, step]]) { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(l.p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(l.n, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(l.u, 2)); const o = new THREE.Mesh(b, m); o.receiveShadow = true; g.add(o); }
    const back = -.5 - rows * DEEP, high = FIRST + rows * RISE; box(len, high + 2.6, .4, 0, (high + 2.6) / 2, back - .2, wall);
    for (const s of [-1, 1]) { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(-back, 0); sh.lineTo(-back, high + 1.1); sh.lineTo(0, FIRST + .9); sh.closePath(); const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshLambertMaterial({ color: 0x4a566b, side: THREE.DoubleSide })); m.rotation.y = Math.PI / 2; m.position.set(s * h, 0, 0); g.add(m); }
    box(len, .06, .06, 0, FIRST + .95, -.42, steel); box(len, .04, .04, 0, FIRST + .55, -.42, steel); for (let x = -h; x <= h + .01; x += len / Math.round(len / 3)) box(.05, .95, .05, x, FIRST + .47, -.42, steel);
    if (!open) {
      const w = rows * DEEP * .86, zc = back + w / 2 - .4, y = high + 4.6; box(len + 1, .35, w, 0, y + .2, zc, top).rotation.x = -.07;
      const u = new THREE.Mesh(new THREE.PlaneGeometry(len + 1, w).rotateX(Math.PI / 2), under.clone()); u.material.map = under.map.clone(); u.material.map.repeat.set(len / 9, 2); u.material.map.needsUpdate = true; u.position.set(0, y - .02, zc); u.rotation.x = -.07; g.add(u);
      box(len + 1, .7, .16, 0, y + .12 - .035 * w, zc + w / 2 + .05, wall); for (let x = -h + 3; x < h; x += 9) { box(.22, y, .22, x, y / 2, back + 1.2, steel); }
    }
  }
  stand(2 * PL + 10, 0, -PW - 6, 0, 13); stand(2 * PL + 10, 0, PW + 6, Math.PI, 13, true); stand(2 * PW + 10, -PL - 7, 0, Math.PI / 2, 12); stand(2 * PW + 10, PL + 7, 0, -Math.PI / 2, 12);

  /* ----- fans ----- */
  const n = spots.length, inst = (geo, name, size) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size); geo.setAttribute(name, a); return a; };
  const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.instanceCount = n;
  const iPos = inst(geo, 'iPos', 4), iDir = inst(geo, 'iDir', 4), iTint = inst(geo, 'iTint', 4);
  spots.forEach((s, i) => { iPos.setXYZW(i, s.x, s.y, s.z, Math.floor(rnd() * 24)); iDir.setXYZW(i, s.c, s.s, s.r, s.dim * (.9 + rnd() * .16)); });
  const U = { tC: { value: people }, tM: { value: mask }, uT: { value: 0 }, uMood: { value: new THREE.Vector3() } };
  const fans = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U, alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 iPos, iDir, iTint; uniform float uT; uniform vec3 uMood; varying vec2 vUv; varying vec3 vTint; varying float vDim;
      float h1( float x ) { return fract( sin( x * 91.7 ) * 4375.85 ); }
      void main() {
        float r = iDir.z, mood = iTint.w < .5 ? uMood.x : iTint.w < 1.5 ? uMood.y : uMood.z, up = step( r * .95 + .04, mood );
        float beat = floor( uT / ( 3. + 5. * h1( r ) ) + r * 9. ), other = step( .68, h1( beat + r * 50. ) ), pose = up > .5 ? 2. : other;
        float jump = up * mood * abs( sin( uT * ( 6.5 + 2. * h1( r + 2. ) ) + r * 40. ) ) * .24, sway = ( 1. - up ) * sin( uT * ( .7 + r ) + r * 60. ) * .03 + up * sin( uT * 3.4 + r * 30. ) * .07;
        float flip = h1( r + 7. ) > .5 ? 1. : -1., cell = iPos.w * 3. + pose;
        vec2 q = vec2( position.x * ${CELL_W.toFixed(4)} * flip + sway * position.y, position.y * ${CELL_H.toFixed(2)} + jump - .03 );
        vec3 P = vec3( iPos.x + iDir.x * q.x, iPos.y + q.y, iPos.z + iDir.y * q.x );
        vUv = ( vec2( mod( cell, ${COLS}. ), ${ROWS - 1}. - floor( cell / ${COLS}. ) ) + vec2( position.x + .5, position.y ) * .985 + .0075 ) / vec2( ${COLS}., ${ROWS}. );
        vTint = iTint.rgb; vDim = iDir.w; gl_Position = projectionMatrix * viewMatrix * vec4( P, 1. );
      }`,
    fragmentShader: `uniform sampler2D tC, tM; varying vec2 vUv; varying vec3 vTint; varying float vDim;
      void main() {
        vec2 m = texture2D( tM, vUv ).rg; float a = clamp( ( m.g - .42 ) / max( fwidth( m.g ), .001 ) + .5, 0., 1. ); if ( a < .06 ) discard;
        vec3 c = texture2D( tC, vUv ).rgb; c = mix( c, c * vTint * 1.12, m.r ); gl_FragColor = vec4( c * vDim, a );
        #include <colorspace_fragment>
      }` }));
  fans.frustumCulled = false; root.add(fans);

  /* ----- flags ----- */
  const F = flagsAt.length, fg = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1.5, .95, 12, 5).translate(.75, 0, 0); fg.index = pl.index; fg.setAttribute('position', pl.attributes.position); fg.setAttribute('uv', pl.attributes.uv); fg.instanceCount = F;
  const fa = (name, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(F * s), s); fg.setAttribute(name, a); return a; }, fPos = fa('iPos', 4), fDir = fa('iDir', 4), fA = fa('iA', 3), fB = fa('iB', 3);
  flagsAt.forEach((f, i) => { fPos.setXYZW(i, f.x, f.y + .5, f.z, rnd()); fDir.setXYZW(i, f.c, f.s, 0, 0); });
  const FU = { uT: U.uT, uMood: U.uMood };
  const flags = new THREE.Mesh(fg, new THREE.ShaderMaterial({ uniforms: FU, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 iPos, iDir; attribute vec3 iA, iB; uniform float uT; uniform vec3 uMood; varying vec2 vU; varying vec3 vA, vB; varying float vL;
      void main() {
        float r = iPos.w, m = iDir.z < .5 ? uMood.x : uMood.y, s = uT * ( 1.6 + 1.6 * m ) + r * 40., tilt = sin( s ) * ( .25 + .45 * m ), x = position.x, w = uT * 9. + r * 20. - x * 5.;
        vec3 q = vec3( x, position.y + .4 + sin( w * .7 ) * .05 * x, sin( w ) * .13 * x ); vL = .86 + .22 * cos( w ) * min( 1., x );
        q.xy = mat2( cos( tilt ), sin( tilt ), -sin( tilt ), cos( tilt ) ) * q.xy;
        vU = uv; vA = iA; vB = iB; gl_Position = projectionMatrix * viewMatrix * vec4( iPos.x + iDir.x * q.x - iDir.y * q.z, iPos.y + q.y, iPos.z + iDir.y * q.x + iDir.x * q.z, 1. );
      }`,
    fragmentShader: `varying vec2 vU; varying vec3 vA, vB; varying float vL; void main() { float k = step( .34, vU.y ) * step( vU.y, .66 ); gl_FragColor = vec4( mix( vA, vB, k ) * vL, 1. );
      #include <colorspace_fragment>
      }` }));
  flags.frustumCulled = false; root.add(flags);

  const PLAIN = ['#e9e9e6', '#23262d', '#5d6673', '#8a2f2f', '#2d4a75', '#c9b48a', '#6f8c62', '#d98e4a', '#a9b7c9', '#4b3b5c'].map(c => new THREE.Color(c));
  /* Your fans sit where your goals go in: the far end and that half of the sides. The visitors have the rest. */
  function colours(teams) {
    const T = teams.map(t => [new THREE.Color(t.kit.shirt), new THREE.Color(t.kit.trim)]); seed = 77;
    spots.forEach((s, i) => { const side = s.x + (rnd() - .5) * 5 > 0 ? 0 : 1, k = rnd(), team = k < .1 ? 2 : side, c = k < .1 || k > .72 ? PLAIN[Math.floor(rnd() * PLAIN.length)] : k > .64 ? T[side][1] : T[side][0]; iTint.setXYZW(i, c.r, c.g, c.b, team); }); iTint.needsUpdate = true;
    flagsAt.forEach((f, i) => { const q = f.x > 0 ? 0 : 1; fDir.setZ(i, q); fA.setXYZ(i, ...T[q][0].toArray()); fB.setXYZ(i, ...T[q][1].toArray()); }); fDir.needsUpdate = fA.needsUpdate = fB.needsUpdate = true;
  }
  const mood = [0, 0, 0];
  function update(G, dt, t) {
    const scored = (G.mode === 'goal' && G.celeb) ? G.celeb.team : -1, loud = Math.min(1, (G.cheer || 0) / 2.5), near = Math.min(1, Math.max(0, (Math.abs(G.ball.x) - PL * .55) / (PL * .45))), end = G.mode === 'over' || G.mode === 'end' ? 1 : 0;
    for (let k = 0; k < 3; k++) { let w = k === 2 ? loud * .55 : scored === k ? 1 : scored >= 0 ? 0 : Math.max(loud * .8, G.mode === 'play' && (G.ball.x > 0) === (k === 0) ? near * .22 : 0); w = Math.max(w, end * .5); mood[k] += (w - mood[k]) * (1 - Math.exp(-dt * (w > mood[k] ? 5 : 1.1))); }
    U.uT.value = t % 3600; U.uMood.value.set(...mood);
  }
  return { root, update, colours, seats: n };
}
