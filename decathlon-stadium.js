/* The Decathlon stadium: track, field, stands, crowd, equipment, sky and light.
   decathlon3d.js puts the athletes in it. Metres; x runs down the home straight to the finish at x = 110,
   y is up, +z is toward the main stand. */
import * as THREE from './three.module.min.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
/* 110 m straights; lane 1, measured 30 cm out from the kerb, is exactly 400 m round. */
export const STR = 110, RM = 400 / TAU - STR / Math.PI, KERB = RM - .3, LANE = 1.22, NL = 8, CX = STR / 2, CZ = -KERB;
/* Where somebody is with `rem` metres to run. own: the lane is measured along its own curve (a staggered start). */
export function lanePos(rem, lane, out, own) {
  const r = KERB + (lane + .5) * LANE, m = own ? KERB + Math.round(lane) * LANE + .3 : RM, c = Math.PI * m, per = 2 * STR + 2 * c; let u = ((-rem % per) + per) % per;
  if (u < c) { const f = u / m; out.x = STR + r * Math.sin(f); out.z = -KERB + r * Math.cos(f); out.hx = Math.cos(f); out.hz = -Math.sin(f); }
  else if ((u -= c) < STR) { out.x = STR - u; out.z = -KERB - r; out.hx = -1; out.hz = 0; }
  else if ((u -= STR) < c) { const f = u / m; out.x = -r * Math.sin(f); out.z = -KERB - r * Math.cos(f); out.hx = -Math.cos(f); out.hz = Math.sin(f); }
  else { out.x = u - c; out.z = -KERB + r; out.hx = 1; out.hz = 0; }
  return out;
}
/* Field events start their run-up here and head for +x. */
export const SITE = { lj: { x: 6, z: -7 }, pv: { x: 8, z: -17 }, hj: { x: 46, z: -27 }, sp: { x: 22, z: -42 }, dt: { x: 22, z: -42 }, jt: { x: 4, z: -48 } };
/* A point on an oval r metres out from the middle line; f goes 0..1 all the way round and a faces outward. */
export function oval(f, r) {
  const per = 2 * STR + TAU * r; let s = (((f % 1) + 1) % 1) * per;
  if (s < STR) return { x: s, z: CZ + r, a: 0 }; s -= STR; if (s < Math.PI * r) { const q = s / r; return { x: STR + r * Math.sin(q), z: CZ + r * Math.cos(q), a: q }; }
  s -= Math.PI * r; if (s < STR) return { x: STR - s, z: CZ - r, a: Math.PI }; const q = (s - STR) / r; return { x: -r * Math.sin(q), z: CZ - r * Math.cos(q), a: Math.PI + q };
}

/* The light through two days: morning, midday, golden evening, floodlit night. */
const LIGHT = {
  morning: { sun: [-.55, .62, .5], col: 0xffecd2, k: 1.75, sky: 0xe6f1ff, gnd: 0x6f6a4a, h: 1.25, top: 0x2a6fcf, mid: 0x8fc4f2, bot: 0xe4f1fb, lit: 1, flood: 0 },
  noon: { sun: [-.3, .86, .42], col: 0xfff6e6, k: 1.85, sky: 0xeef6ff, gnd: 0x6a6f4a, h: 1.3, top: 0x1f66cc, mid: 0x7fbcf4, bot: 0xdcecfa, lit: 1.04, flood: 0 },
  golden: { sun: [-.74, .36, .56], col: 0xffc98a, k: 2.0, sky: 0xe8dcea, gnd: 0x7a5c40, h: 1.05, top: 0x3f62ad, mid: 0xe2b48f, bot: 0xffd9a0, lit: .96, flood: .25 },
  night: { sun: [-.3, .82, .48], col: 0xf4f8ff, k: 1.95, sky: 0xc2d2f4, gnd: 0x5a4e44, h: .85, top: 0x060d22, mid: 0x14264f, bot: 0x3a3f66, lit: .74, flood: 1 }
};
const HOUR = { '100': 'morning', lj: 'morning', sp: 'noon', hj: 'golden', '400': 'night', '110h': 'morning', dt: 'noon', pv: 'golden', jt: 'golden', '1500': 'night' };

export async function buildStadium(renderer, scene) {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()), load = (n, srgb) => new THREE.TextureLoader().loadAsync('./soccer/' + n).then(t => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; return t; });
  const [people, mask, grass] = await Promise.all([load('crowd.webp', 1), load('crowd-m.webp'), load('grass.webp', 1)]); grass.wrapS = grass.wrapT = THREE.RepeatWrapping; grass.anisotropy = aniso;
  let seed = 9; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, lam = (c, o) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, o)), U = { uT: { value: 0 }, uLit: { value: new THREE.Color(1, 1, 1) }, uMood: { value: 0 } };
  const canvasTex = (w, h, draw, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (rep !== 0) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t; };
  /* Many boxes and tubes in one mesh, each with its own colour. */
  const col3 = new THREE.Color();
  function merged(parts, mat) {
    const p = [], n = [], c = []; for (const [g0, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0] of parts) { const g = g0.index ? g0.toNonIndexed() : g0.clone(); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1))); col3.set(color); const a = g.attributes.position.array, b = g.attributes.normal.array; for (let i = 0; i < a.length; i++) { p.push(a[i]); n.push(b[i]); } for (let i = 0; i < a.length / 3; i++) c.push(col3.r, col3.g, col3.b); g.dispose(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return mat ? new THREE.Mesh(g, mat) : g;
  }
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), tube = (r, h, n = 10) => new THREE.CylinderGeometry(r, r, h, n), painted = new THREE.MeshLambertMaterial({ vertexColors: true });

  /* ---------------- sky and light ---------------- */
  const S = { uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uBot: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3() }, uNight: { value: 0 }, uT: U.uT };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({ uniforms: S, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main() { vD = normalize( position ); gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
    fragmentShader: `varying vec3 vD; uniform vec3 uTop, uMid, uBot, uSun; uniform float uNight, uT;
      float h2( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
      float ns( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( h2( i ), h2( i + vec2( 1., 0. ) ), f.x ), mix( h2( i + vec2( 0., 1. ) ), h2( i + 1. ), f.x ), f.y ); }
      float fbm( vec2 p ) { float a = .5, s = 0.; for ( int i = 0; i < 5; i ++ ) { s += a * ns( p ); p = p * 2.03 + 17.; a *= .5; } return s; }
      void main() {
        vec3 d = normalize( vD ); float y = max( d.y, 0. ); vec3 c = mix( uBot, uMid, smoothstep( 0., .22, y ) ); c = mix( c, uTop, smoothstep( .15, .85, y ) );
        float s = max( 0., dot( d, uSun ) ); c += ( 1. - uNight ) * ( vec3( 1., .82, .55 ) * pow( s, 24. ) * .3 + vec3( 1., .95, .85 ) * pow( s, 900. ) * 3. );
        vec2 p = d.xz / ( y + .16 ) * 1.35 + uT * .0035; float f = fbm( p ), k = smoothstep( .5, .78, f ) * smoothstep( .02, .2, y ) * mix( .9, .3, uNight ); vec3 cl = mix( uBot * 1.02, vec3( 1. ), .55 * ( 1. - uNight ) ) * ( .82 + .3 * smoothstep( .5, .9, fbm( p + uSun.xz * .18 ) ) );
        c = mix( c, cl, k ); if ( uNight > .5 ) { vec2 q = floor( d.xz / ( y + .3 ) * 170. ); c += step( .9975, h2( q ) ) * h2( q + 3. ) * smoothstep( .1, .4, y ) * .8; }
        gl_FragColor = vec4( c, 1. );
        #include <colorspace_fragment>
      }` })); sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x5f7a4a, 1.3), sun = new THREE.DirectionalLight(0xffffff, 1.75); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { near: 1, far: 160 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02; scene.add(hemi, sun, sun.target);
  scene.fog = new THREE.Fog(0xffffff, 170, 620); const sunDir = new THREE.Vector3(); let hour = null;

  /* ---------------- the ground: drawn by formula, so every line is sharp from any distance ---------------- */
  const GU = { tGrass: { value: grass }, uArc: { value: new THREE.Vector4(22, -42, 10, 70) } };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(STR + 180, 200).rotateX(-Math.PI / 2), lam(0xffffff)); ground.position.set(CX, 0, CZ); ground.receiveShadow = true; scene.add(ground);
  ground.material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, GU); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = ( modelMatrix * vec4( position, 1. ) ).xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vW; uniform sampler2D tGrass; uniform vec4 uArc;
      float gh( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
      float gn( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( gh( i ), gh( i + vec2( 1., 0. ) ), f.x ), mix( gh( i + vec2( 0., 1. ) ), gh( i + 1. ), f.x ), f.y ); }
      float ln( float d, float w ) { float f = length( vec2( dFdx( d ), dFdy( d ) ) ) + 1e-5; return clamp( ( w - abs( d ) ) / f + .5, 0., 1. ) * min( 1., 2.2 * w / f ); }
      float ed( float d ) { float f = length( vec2( dFdx( d ), dFdy( d ) ) ) + 1e-5; return clamp( .5 - d / f, 0., 1. ); }
      float bx( vec2 p, vec4 b ) { vec2 q = abs( p - b.xy ) - b.zw; return max( q.x, q.y ); }`)
      .replace('#include <map_fragment>', `
      { vec2 p = vW, o = vec2( max( abs( p.x - ${CX.toFixed(1)} ) - ${CX.toFixed(1)}, 0. ), p.y + ${KERB.toFixed(4)} ); float r = length( o ) - ${KERB.toFixed(4)}, W = ${(NL * LANE).toFixed(3)}, home = step( ${(-KERB).toFixed(3)}, p.y );
        vec2 e = vec2( length( vec2( dFdx( p.x ), dFdy( p.x ) ) ), length( vec2( dFdx( p.y ), dFdy( p.y ) ) ) ); float px = max( e.x, e.y );
        // grass
        vec3 gs = texture2D( tGrass, p / 2.3 ).rgb * mix( vec3( 1. ), texture2D( tGrass, p.yx / 9.7 ).rgb * 2.4, .35 ), flatG = vec3( .062, .165, .035 ); float gl = dot( gs, vec3( .35, .6, .05 ) ); vec3 g = flatG * clamp( .35 + gl * 5.2, .3, 2.2 ) * mix( vec3( 1. ), gs / max( gl, .01 ) * vec3( 1., 1., 1.2 ), .22 ); g = mix( g, flatG, smoothstep( .012, .09, px ) );
        float stripe = smoothstep( -.12, .12, sin( p.x * 3.14159 / 5.5 ) ); g *= mix( .82, 1.14, stripe ) * ( .9 + .2 * gn( p * .21 ) );
        // track: a red rubber crumb, a little worn and scuffed where people run
        float near = 1. - smoothstep( .003, .02, px ), crumb = gh( floor( p * 190. ) ) * near + .5 * ( 1. - near ), lane = r / ${LANE.toFixed(3)}, mid = 1. - abs( fract( lane ) - .5 ) * 2.;
        vec3 t = vec3( .47, .098, .05 ) * ( .84 + .32 * crumb ) * ( .93 + .14 * gn( p * .7 ) ); t = mix( t, t * vec3( 1.12, 1.2, 1.25 ), .5 * mid * gn( p * vec2( .35, 2.1 ) ) );
        float onT = ed( -r ) * ed( r - W - 2.6 ), rub = onT, wl = 0.;
        // runways, the high jump fan, and the concrete throwing circle
        float lj = bx( p, vec4( 21.5, -7., 17.5, .62 ) ), pv = bx( p, vec4( 20., -17., 16., .62 ) ), jt = bx( p, vec4( 14.5, -48., 13.5, 2. ) ), hj = max( length( ( p - vec2( 60.6, -26.4 ) ) / vec2( 19., 8.6 ) ) - 1., p.x - 60.6 );
        rub = max( rub, max( max( ed( lj ), ed( pv ) ), max( ed( jt ), ed( hj * 8. ) ) ) ); wl = max( max( ln( lj + .03, .025 ), ln( pv + .03, .025 ) ), ln( jt + .03, .03 ) );
        vec3 c = mix( g, t, rub ); float ring = length( p - vec2( 22., -42. ) ); c = mix( c, vec3( .36, .37, .38 ) * ( .85 + .3 * gn( p * 9. ) ), ed( ring - 1.25 ) ); wl = max( wl, ln( ring - 1.28, .035 ) );
        // sector lines and distance arcs
        vec2 a = p - vec2( 22., -42. ); float inS = step( 0., a.x ) * ed( r ) * step( ring, 82. ); float sec = abs( a.y ) - a.x * .3; wl = max( wl, ln( sec / 1.044, .035 ) * inS * step( 1.4, ring ) * ( 1. - ed( hj * 8. ) ) );
        vec2 b = p - vec2( 19.9, -48. ); wl = max( wl, ln( ( abs( b.y ) - b.x * .245 ) / 1.03, .035 ) * step( 8.2, b.x ) * ed( r ) );
        vec2 q = p - uArc.xy; float d = length( q ), k = floor( d / uArc.z + .5 ) * uArc.z; wl = max( wl, ln( d - k, .03 ) * step( uArc.z * .5, d ) * step( k, uArc.w ) * ed( r ) * step( abs( q.y ), q.x * ( uArc.y < -45. ? .245 : .3 ) ) * .85 );
        // lanes, start lines and the finish
        float l = floor( lane + .5 ); wl = max( wl, ln( r - l * ${LANE.toFixed(3)}, .025 ) * step( -.5, l ) * step( l, ${NL + .5} ) );
        float str = home * ed( -r ) * ed( r - W ); wl = max( wl, str * max( ln( p.x - ${STR + .025}, .03 ), max( ln( p.x - 10., .025 ), ln( p.x, .025 ) ) ) );
        float li = clamp( floor( lane ), 0., ${NL - 1}. ), ms = ${KERB.toFixed(4)} + li * ${LANE.toFixed(3)} + .3, sx = ( ${(TAU).toFixed(6)} * ( ms - ${RM.toFixed(4)} ) ) / ms; float an = atan( o.x, o.y ); wl = max( wl, ln( ( an - sx ) * ( ${KERB.toFixed(3)} + r ), .025 ) * onT * step( r, W ) * step( ${CX.toFixed(1)}, p.x ) * step( .0001, o.x ) * step( .5, li ) );
        wl *= .82 + .18 * gn( p * 5. ); c = mix( c, vec3( .86, .87, .86 ), wl * .95 );
        c = mix( c, vec3( .72, .74, .76 ), ln( r + .06, .05 ) ); diffuseColor.rgb = c; }`);
  };
  { // lane numbers past the finish and at the sprint start
    const nums = canvasTex(1024, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#f2f3f1'; g.font = '900 118px "Arial Narrow",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 8; i++) g.fillText(String(i + 1), i * 128 + 64, 70); }, 0), p = [], u = [], n = [];
    for (const x of [STR + 1.5, 8.2, -1.8]) for (let l = 0; l < NL; l++) { const z = (l + .5) * LANE, s = .42, q = [[x + s, z - s], [x + s, z + s], [x - s, z + s], [x - s, z - s]], t = [[l / 8, 1], [(l + 1) / 8, 1], [(l + 1) / 8, 0], [l / 8, 0]]; for (const i of [0, 3, 2, 0, 2, 1]) { p.push(q[i][0], .006, q[i][1]); u.push(...t[i]); n.push(0, 1, 0); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); const m = new THREE.Mesh(g, lam(0xffffff, { map: nums, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true; scene.add(m);
  }

  /* ---------------- the bowl ---------------- */
  const R0 = KERB + NL * LANE + 4.6, ROWS1 = 13, ROWS2 = 13, DEEP = .92, RISE = .47, SEAT = .6, lit = [];
  const concrete = lam(0xffffff, { side: THREE.DoubleSide, map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#8d929a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '40,44,52' : '215,220,228'},${rnd() * .16})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3); } }) }), spots = [];
  /* A band swept all the way round: profile = [[radius, height, u], ...], one quad strip per step. */
  const SEG = 132; function sweep(profile, mat, uScale = 1, flip) {
    const p = [], u = [], ix = []; for (let i = 0; i <= SEG; i++) for (const [r, y, v] of profile) { const o = oval(i / SEG, r); if (i === SEG) { o.x = 0; o.z = CZ + r; } p.push(o.x, y, o.z); u.push(i / SEG * uScale, v || 0); }
    const n = profile.length; for (let i = 0; i < SEG; i++) for (let k = 0; k < n - 1; k += 1) { if (profile[k + 1][3]) continue; const a = i * n + k, b = a + n; if (flip) ix.push(a, b, a + 1, b, b + 1, a + 1); else ix.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; scene.add(m); return m;
  }
  const tier = (r0, y0, rows, level) => {
    const seats = Math.floor((2 * STR + TAU * r0) / SEAT), prof = [[r0, level ? y0 - .9 : 0, 0]]; for (let r = 0; r < rows; r++) { const y = y0 + r * RISE, q = r0 + r * DEEP; prof.push([q, y, r], [q, y, r, 1], [q + DEEP, y, r + .7], [q + DEEP, y, r + .7, 1]); }
    sweep(prof, concrete, 150);
    for (let r = 0; r < rows; r++) { const y = y0 + r * RISE, q = r0 + r * DEEP + .5, per = 2 * STR + TAU * q, n = Math.floor(per / SEAT); for (let k = 0; k < n; k++) { const f = (k + .5) / n, ai = Math.floor(f * 46); if (Math.abs(f * 46 - ai - .5) > .47) continue; if (rnd() < .06) continue; const o = oval(f + (rnd() - .5) * .05 / per, q); spots.push({ x: o.x, y, z: o.z, c: Math.cos(o.a + Math.PI), s: -Math.sin(o.a + Math.PI), r: rnd(), dim: level ? 1 - .3 * r / rows : .8 + .2 * (1 - r / rows) }); } } void seats;
    return { r: r0 + rows * DEEP, y: y0 + rows * RISE };
  };
  const t1 = tier(R0, 1.35, ROWS1, 0), G0 = t1.r - 1.2, t2 = tier(G0, t1.y + 2.7, ROWS2, 1);
  sweep([[t1.r, t1.y - RISE, 0], [t1.r + .1, t1.y + 2.4, 1]], lam(0x2b3344, { side: THREE.DoubleSide }));      // the dark gallery between the tiers
  sweep([[t2.r, t2.y - RISE, 0], [t2.r, t2.y + 3.4, 1]], lam(0x4a566b, { side: THREE.DoubleSide }));
  // roof: a white ring with ribs underneath and lamps along its edge
  const RY = t2.y + 5.2, RI = G0 + 1.5, RO = t2.r + 3; sweep([[RI, RY + 1.2, 0], [RI + 6, RY + 1.5, .4], [RO, RY, 1]], lam(0xf0f3f7, { side: THREE.FrontSide }), 1, false);
  const underTex = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#7d8796'; g.fillRect(0, 0, w, h); g.fillStyle = '#5c6675'; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 7, h); g.fillStyle = '#4c5563'; for (const y of [0, 42, 86]) g.fillRect(0, y, w, 7); }), under = new THREE.MeshBasicMaterial({ map: underTex, side: THREE.DoubleSide }); lit.push([under, .85]);
  sweep([[RI, RY + 1.0, 0], [RI + 6, RY + 1.25, .5], [RO, RY - .2, 1]], under, 60); sweep([[RI, RY + .55, 0], [RI, RY + 1.35, 1]], lam(0x2a5fb0, { side: THREE.DoubleSide }));
  const lampM = new THREE.MeshBasicMaterial({ color: 0xffffff }), lamps = new THREE.InstancedMesh(box(1.5, .5, .3), lampM, 90), O3 = new THREE.Object3D(); for (let i = 0; i < 90; i++) { const o = oval((i + .5) / 90, RI - .15); O3.position.set(o.x, RY + .3, o.z); O3.rotation.set(.5, o.a, 0, 'YXZ'); O3.updateMatrix(); lamps.setMatrixAt(i, O3.matrix); } lamps.frustumCulled = false; scene.add(lamps);
  const glowTex = canvasTex(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.25, 'rgba(225,236,255,.45)'); q.addColorStop(1, 'rgba(200,220,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }, 0);
  const glowP = []; for (let i = 0; i < 90; i++) { const o = oval((i + .5) / 90, RI - .5); glowP.push(o.x, RY + .2, o.z); } const glowG = new THREE.BufferGeometry(); glowG.setAttribute('position', new THREE.Float32BufferAttribute(glowP, 3)); const glow = new THREE.Points(glowG, new THREE.PointsMaterial({ map: glowTex, size: 9, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); glow.frustumCulled = false; scene.add(glow);
  // pitch-side boards and the light ribbon between the tiers
  const adTex = canvasTex(2048, 64, (g, w, h) => { const A = [['DECATHLON', '#ffc93c', '#0b1d3a'], ['TEN EVENTS', '#1f5fc4', '#fff'], ['TWO DAYS', '#c4392a', '#fff'], ['GO FOR GOLD', '#0b1d3a', '#ffc93c'], ['FASTER', '#1b8f6a', '#fff'], ['HIGHER', '#6a3fb5', '#fff'], ['STRONGER', '#e2742b', '#fff'], ['TOGETHER', '#f2f4f8', '#0b1d3a']]; A.forEach(([s, b, f], i) => { g.fillStyle = b; g.fillRect(i * w / 8, 0, w / 8, h); g.fillStyle = f; g.font = 'italic 900 40px "Arial Narrow",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, (i + .5) * w / 8, h / 2 + 2, w / 8 - 20); }); });
  const ads = new THREE.MeshBasicMaterial({ map: adTex, side: THREE.DoubleSide }); lit.push([ads, .95]); adTex.wrapS = THREE.RepeatWrapping; sweep([[R0 - .25, .12, 0], [R0 - .25, 1.12, 1]], ads, -15); sweep([[R0 - .25, 1.12, 0], [R0, 1.2, 1]], lam(0xd5dbe4, { side: THREE.DoubleSide }));
  const rc = document.createElement('canvas'); rc.width = 4096; rc.height = 64; const ribTex = new THREE.CanvasTexture(rc); ribTex.colorSpace = THREE.SRGBColorSpace; ribTex.wrapS = THREE.RepeatWrapping; ribTex.anisotropy = aniso; const rib = new THREE.MeshBasicMaterial({ map: ribTex, side: THREE.DoubleSide }); sweep([[G0 - .06, t1.y + 1.75, 0], [G0 - .12, t1.y + 3.05, 1]], rib, -8);
  // two big screens above the bends
  const sc = document.createElement('canvas'); sc.width = 1024; sc.height = 512; const scrTex = new THREE.CanvasTexture(sc); scrTex.colorSpace = THREE.SRGBColorSpace; scrTex.anisotropy = aniso; const scrM = new THREE.MeshBasicMaterial({ map: scrTex });
  for (const s of [-1, 1]) { const x = s > 0 ? STR + RI + 1 : -RI - 1, g = new THREE.Group(); g.position.set(x, RY + 7.5, CZ); g.rotation.y = -s * Math.PI / 2; g.rotation.order = 'YXZ'; g.rotation.x = .12; const m = new THREE.Mesh(new THREE.PlaneGeometry(24, 12), scrM); m.position.z = .45; g.add(m, merged([[box(25, 13, .8), '#141a26'], [box(.7, 9, .7), '#aeb6c2', -8, -9, -.6], [box(.7, 9, .7), '#aeb6c2', 8, -9, -.6]], painted)); scene.add(g); }

  /* ----- the crowd: photographs of the same people the athletes are made from ----- */
  for (let i = spots.length - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)), t = spots[i]; spots[i] = spots[k]; spots[k] = t; }      // shuffled, so a slower device can simply show fewer
  const n = spots.length, inst = (geo, name) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); geo.setAttribute(name, a); return a; }, geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.instanceCount = n;
  const iPos = inst(geo, 'iPos'), iDir = inst(geo, 'iDir'), iTint = inst(geo, 'iTint'), PLAIN = ['#e9e9e6', '#e9e9e6', '#23262d', '#5d6673', '#a83232', '#2d4a75', '#d8b45a', '#4f8f62', '#e08a3e', '#7fa8d8', '#7a4b9c', '#ffd23f', '#4fc3ff', '#ff6b8a', '#7be37b'].map(c => new THREE.Color(c));
  spots.forEach((s, i) => { const c = PLAIN[Math.floor(rnd() * PLAIN.length)]; iPos.setXYZW(i, s.x, s.y, s.z, Math.floor(rnd() * 24)); iDir.setXYZW(i, s.c, s.s, s.r, s.dim * (.9 + rnd() * .16)); iTint.setXYZW(i, c.r, c.g, c.b, 0); });
  const CW = 2.2 * 170 / 256, fans = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { tC: { value: people }, tM: { value: mask }, uT: U.uT, uMood: U.uMood, uLit: U.uLit }, alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 iPos, iDir, iTint; uniform float uT, uMood; varying vec2 vUv; varying vec3 vTint; varying float vDim, vFl; varying vec2 vP;
      float h1( float x ) { return fract( sin( x * 91.7 ) * 4375.85 ); }
      void main() {
        float r = iDir.z, up = step( r * .95 + .04, uMood ), beat = floor( uT / ( 3. + 5. * h1( r ) ) + r * 9. ), other = step( .68, h1( beat + r * 50. ) ), pose = up > .5 ? 2. : other;
        float jump = up * uMood * abs( sin( uT * ( 6.5 + 2. * h1( r + 2. ) ) + r * 40. ) ) * .24, sway = ( 1. - up ) * sin( uT * ( .7 + r ) + r * 60. ) * .03 + up * sin( uT * 3.4 + r * 30. ) * .07;
        float flip = h1( r + 7. ) > .5 ? 1. : -1., cell = iPos.w * 3. + pose; vec2 q = vec2( position.x * ${CW.toFixed(4)} * flip + sway * position.y, position.y * 2.2 + jump - .03 );
        vec3 P = vec3( iPos.x + iDir.x * q.x, iPos.y + q.y, iPos.z + iDir.y * q.x ); vUv = ( vec2( mod( cell, 12. ), 5. - floor( cell / 12. ) ) + vec2( position.x + .5, position.y ) * .985 + .0075 ) / vec2( 12., 6. );
        vP = position.xy; vTint = iTint.rgb; vDim = iDir.w; float fb = floor( uT * 7. + r * 7. ); vFl = step( .9993 - .003 * uMood, h1( fb * .37 + r * 77. ) ); gl_Position = projectionMatrix * viewMatrix * vec4( P, 1. );
      }`,
    fragmentShader: `uniform sampler2D tC, tM; uniform vec3 uLit; varying vec2 vUv; varying vec3 vTint; varying float vDim, vFl; varying vec2 vP;
      void main() {
        vec2 m = texture2D( tM, vUv ).rg; float a = clamp( ( m.g - .42 ) / max( fwidth( m.g ), .001 ) + .5, 0., 1. ); if ( a < .06 ) discard;
        vec3 c = texture2D( tC, vUv ).rgb; c = mix( c, c * vTint * 1.12, m.r ); c = c * vDim * uLit + vFl * 2.4 * exp( -dot( vP - vec2( 0., .6 ), vP - vec2( 0., .6 ) ) * 260. ); gl_FragColor = vec4( c, a );
        #include <colorspace_fragment>
      }` })); fans.frustumCulled = false; scene.add(fans);
  // flags round the roof
  const FN = 46, fg = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(3.4, 2.1, 12, 4).translate(1.7, 0, 0); fg.index = pl.index; fg.setAttribute('position', pl.attributes.position); fg.setAttribute('uv', pl.attributes.uv); fg.instanceCount = FN; const fi = (name) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(FN * 3), 3); fg.setAttribute(name, a); return a; }, fp = fi('iP'), fa = fi('iA'), fb = fi('iB'), poles = [], FC = ['#e23b3b', '#2f6fd6', '#ffc93c', '#1b9e5a', '#ffffff', '#ff8a3d', '#8f5bd6', '#13305e'];
  for (let i = 0; i < FN; i++) { const o = oval((i + .5) / FN, RI + 2); if (Math.abs(o.z - CZ) < 17) { fp.setXYZ(i, 0, -90, 0); continue; } const a = Math.floor(rnd() * 8), b = (a + 1 + Math.floor(rnd() * 7)) % 8; fp.setXYZ(i, o.x, RY + 5.3, o.z); fa.setXYZ(i, ...col3.set(FC[a]).toArray()); fb.setXYZ(i, ...col3.set(FC[b]).toArray()); poles.push([tube(.06, 5.4, 6), '#dfe4ea', o.x, RY + 3.9, o.z]); } scene.add(merged(poles, painted));
  const flags = new THREE.Mesh(fg, new THREE.ShaderMaterial({ uniforms: { uT: U.uT, uLit: U.uLit }, side: THREE.DoubleSide, vertexShader: `attribute vec3 iP, iA, iB; uniform float uT; varying vec2 vU; varying vec3 vA, vB; varying float vL; void main() { float x = position.x, w = uT * 5.5 + iP.x * 3. + iP.z - x * 2.1; vL = .84 + .22 * cos( w ) * min( 1., x ); vU = uv; vA = iA; vB = iB; vec3 q = vec3( x * .96, position.y + sin( w * .6 ) * .07 * x, sin( w ) * .16 * x ); gl_Position = projectionMatrix * viewMatrix * vec4( iP + vec3( q.x * .92 - q.z * .4, q.y, q.x * .4 + q.z * .92 ), 1. ); }`,
    fragmentShader: 'uniform vec3 uLit; varying vec2 vU; varying vec3 vA, vB; varying float vL; void main() { float k = step( .34, vU.y ) * step( vU.y, .66 ); gl_FragColor = vec4( mix( vA, vB, k ) * vL * uLit, 1. );\n#include <colorspace_fragment>\n}' })); flags.frustumCulled = false; scene.add(flags);

  /* ---------------- equipment ---------------- */
  const add = (m, cast = true) => { m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m; };
  const soft = (w, h, d, b) => { const s = new THREE.Shape(), x = w / 2 - b, y = h / 2 - b; s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, steps: 1 }).translate(0, 0, -(d - 2 * b) / 2); };
  // starting blocks: one rail and two pads per lane in use
  const blockG = merged([[box(.72, .03, .06), '#2b3038', -.72, .03, 0], [box(.05, .015, .3), '#2b3038', -.4, .02, 0], [box(.05, .015, .3), '#2b3038', -1.05, .02, 0], [box(.02, .17, .13), '#d23b2e', -.665, .1, -.12, 0, 0, .5], [box(.02, .17, .13), '#d23b2e', -1.125, .1, .12, 0, 0, .5], [box(.16, .02, .03), '#9aa3ad', -.74, .06, -.12, 0, 0, -.7], [box(.16, .02, .03), '#9aa3ad', -1.2, .06, .12, 0, 0, -.7]]);
  const blocks = new THREE.InstancedMesh(blockG, painted, NL); blocks.castShadow = blocks.receiveShadow = true; blocks.frustumCulled = false; blocks.count = 0; scene.add(blocks);
  // hurdles, one mesh for all of them
  const hp = [[box(.022, .95, .03), '#c9ced6', 0, .5, .56], [box(.022, .95, .03), '#c9ced6', 0, .5, -.56], [box(.7, .04, .05), '#3c434e', -.33, .03, .56], [box(.7, .04, .05), '#3c434e', -.33, .03, -.56], [box(.12, .07, .07), '#e2b32b', -.62, .05, .56], [box(.12, .07, .07), '#e2b32b', -.62, .05, -.56], [box(.02, .02, 1.1), '#c9ced6', 0, .62, 0]]; for (let i = 0; i < 7; i++) hp.push([box(.026, .07, 1.2 / 7), i % 2 ? '#1c2333' : '#f6f7f8', 0, 1.0, (i - 3) * 1.2 / 7]);
  const hurdles = new THREE.InstancedMesh(merged(hp), painted, 80); hurdles.castShadow = hurdles.receiveShadow = true; hurdles.frustumCulled = false; hurdles.count = 0; scene.add(hurdles);
  // long jump: board, plasticine, sand
  const sandT = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#d9bf8a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(120,92,48,${.05 + rnd() * .08})`; g.lineWidth = 2 + rnd() * 3; g.beginPath(); const y = rnd() * h; g.moveTo(0, y); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * .02 + i) * 4); g.stroke(); } for (let i = 0; i < 16000; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '110,82,44' : '255,240,205'},${rnd() * .35})`; g.fillRect(rnd() * w, rnd() * h, 1.6, 1.6); } });
  { const x = SITE.lj.x + 32, z = SITE.lj.z; add(merged([[box(.2, .02, 1.22), '#f4f5f4', x - .1, .008, z], [box(.1, .024, 1.22), '#c63a2c', x + .05, .01, z], [box(9.4, .1, .16), '#b9bfc7', x + 5.7, .03, z + 1.6], [box(9.4, .1, .16), '#b9bfc7', x + 5.7, .03, z - 1.6], [box(.16, .1, 3.3), '#b9bfc7', x + 10.4, .03, z], [box(.16, .05, 3.3), '#b9bfc7', x + 1.0, .0, z]], painted), false); const sand = add(new THREE.Mesh(new THREE.PlaneGeometry(9.3, 3.05).rotateX(-Math.PI / 2), lam(0xffffff, { map: sandT })), false); sand.position.set(x + 5.7, .035, z); }
  const dentT = canvasTex(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 6, 64, 64, 60); q.addColorStop(0, 'rgba(92,66,32,.75)'); q.addColorStop(.55, 'rgba(110,82,44,.4)'); q.addColorStop(.75, 'rgba(255,240,205,.45)'); q.addColorStop(1, 'rgba(255,240,205,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }, 0), dent = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), lam(0xffffff, { map: dentT, transparent: true, depthWrite: false })); dent.scale.set(1.1, 1, .8); dent.visible = false; scene.add(dent);
  // high jump and pole vault
  function rig(pv) {
    const g = new THREE.Group(), s = pv ? 2.25 : 2.02, p = [], H = pv ? 6.4 : 2.7; for (const k of [-1, 1]) { p.push([box(pv ? .1 : .06, H, pv ? .12 : .06), pv ? '#d9dee5' : '#e3e7ec', pv ? .35 : 0, H / 2, k * s], [box(pv ? 1.5 : .7, .07, pv ? .5 : .5), '#2b3038', pv ? .5 : .05, .05, k * s]); if (pv) p.push([box(.05, 1.6, .05), '#8f98a5', .72, .75, k * s, 0, 0, .55]); }
    const W = pv ? 6.4 : 5.4, D = pv ? 5.4 : 3.2, h = pv ? .82 : .68, x0 = pv ? .55 : .2, blue = pv ? '#1f5fc4' : '#1c56b8'; p.push([soft(D, h, W, .09), blue, x0 + D / 2, h / 2, 0], [soft(D + .02, .16, W + .02, .06), '#ffc93c', x0 + D / 2, h - .03, 0]); if (pv) for (const k of [-1, 1]) p.push([soft(1.7, .62, 1.9, .09), blue, -.45, .31, k * 2.0, 0, k * .42, 0]);
    g.add(merged(p, painted)); g.children[0].castShadow = g.children[0].receiveShadow = true;
    const slide = []; for (const k of [-1, 1]) { const q = merged([[box(.16, .1, .12), '#d23b2e', pv ? .27 : 0, 0, k * (s - .06)], [box(.06, .03, .12), '#2b3038', 0, .035, k * (s - .12)]], painted); g.add(q); slide.push(q); }
    const bp = []; for (let i = 0; i < 9; i++) bp.push([tube(.015, (pv ? 4.5 : 4) / 9), i % 2 ? '#14171c' : '#f5d547', 0, (i - 4) * (pv ? 4.5 : 4) / 9, 0]); const bar = merged(bp, painted); bar.rotation.x = Math.PI / 2; bar.castShadow = true; g.add(bar);
    if (pv) g.add(merged([[box(1.05, .02, .62), '#6a7380', -.62, .006, 0], [box(.04, .2, .62), '#9aa3ad', -.12, .06, 0, 0, 0, -.3]], painted)); scene.add(g);
    return { g, bar, top: h, x0, deep: D, set(y) { slide.forEach(q => q.position.y = y - .05); } };
  }
  const HJ = rig(false), PV = rig(true); HJ.g.position.set(SITE.hj.x + 15, 0, SITE.hj.z); PV.g.position.set(SITE.pv.x + 29.2, 0, SITE.pv.z); HJ.bar.position.y = 1.9; HJ.set(1.9); PV.bar.position.y = 4.2; PV.set(4.2);
  // throwing cage and toe board
  const netT = canvasTex(64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.strokeStyle = 'rgba(28,34,44,.95)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 64); g.moveTo(64, 0); g.lineTo(0, 64); g.stroke(); }), cage = new THREE.Group(); netT.repeat.set(70, 28);
  { const N = 8, a0 = Math.PI * .3, pt = []; for (let i = 0; i < N; i++) { const a = a0 + (TAU - 2 * a0) * i / (N - 1); pt.push([Math.cos(a) * 4.1, Math.sin(a) * 4.1]); } const pp = pt.map(([x, z]) => [tube(.06, 5.6), '#c9ced6', x, 2.8, z]), v = [], u = []; for (let i = 0; i < N - 1; i++) { const [a, b] = [pt[i], pt[i + 1]], U0 = i / (N - 1), U1 = (i + 1) / (N - 1); for (const [q, y, uu] of [[a, 0, U0], [b, 0, U1], [b, 5.5, U1], [a, 0, U0], [b, 5.5, U1], [a, 5.5, U0]]) { v.push(q[0], y, q[1]); u.push(uu, y / 5.5); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.computeVertexNormals(); cage.add(merged(pp, painted), new THREE.Mesh(g, lam(0xffffff, { map: netT, transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false }))); cage.position.set(SITE.sp.x, 0, SITE.sp.z); scene.add(cage); }
  const toe = add(new THREE.Mesh(new THREE.TorusGeometry(1.17, .055, 6, 16, 1.0).rotateX(Math.PI / 2).rotateY(.5), lam(0xf6f7f8))); toe.position.set(SITE.sp.x, .05, SITE.sp.z);
  const arc = add(new THREE.Mesh(new THREE.RingGeometry(7.96, 8.04, 24, 1, -.25, .5).rotateX(-Math.PI / 2), lam(0xf6f7f8)), false); arc.position.set(SITE.jt.x + 15.92, .008, SITE.jt.z);
  add(merged([-1, 1].map(k => [box(.09, .02, .5), '#ffd23f', SITE.jt.x + 22, .006, SITE.jt.z + k * 1.7]), painted), false);      // the throwing mark
  // distance boards beside the sector
  const signs = []; for (let i = 0; i < 9; i++) { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 80; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const g = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(1, .62), new THREE.MeshLambertMaterial({ map: t })); m.position.set(0, .36, .04); g.add(m, merged([[box(1.06, .68, .05), '#141a26', 0, .36, 0]], painted)); g.children[1].castShadow = true; g.visible = false; scene.add(g); signs.push({ g, cv, t }); }
  let arcEv = ''; function arcs(id) {
    if (id === arcEv) return; arcEv = id; const j = id === 'jt', step = id === 'sp' ? 2 : 10, x0 = j ? SITE.jt.x + 23.9 : SITE.sp.x, z0 = j ? SITE.jt.z : SITE.sp.z, max = id === 'sp' ? 22 : j ? 90 : 70; GU.uArc.value.set(x0, z0, step, max);
    if (!id) { signs.forEach(s => { s.g.visible = false; }); GU.uArc.value.set(0, 0, 10, -1); return; }
    signs.forEach((s, i) => { const d = id === 'sp' ? 6 + i * 2 : 10 + i * 10; s.g.visible = d <= max; const k = j ? .245 : .3, a = -Math.atan(k) - (id === 'sp' ? .1 : .028); s.g.position.set(x0 + Math.cos(a) * d, 0, z0 + Math.sin(a) * d); s.g.scale.setScalar(id === 'sp' ? .55 : 1.3); s.g.rotation.y = id === 'sp' ? 0 : -.35; const g = s.cv.getContext('2d'); g.fillStyle = '#ffc93c'; g.fillRect(0, 0, 128, 80); g.fillStyle = '#0b1d3a'; g.font = '900 62px "Arial Narrow",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(d), 64, 44); s.t.needsUpdate = true; });
  } arcs('dt');
  // podium
  const podium = new THREE.Group(); { const T = canvasTex(1024, 256, (g, w, h) => { [['2', '#c3ccd8'], ['1', '#f2c230'], ['3', '#c98750']].forEach(([s, c], i) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#16315f'); q.addColorStop(1, '#0b1d3a'); g.fillStyle = q; g.fillRect(i * w / 3, 0, w / 3, h); g.fillStyle = c; g.font = 'italic 900 200px "Arial Narrow",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, (i + .5) * w / 3, h / 2 + 10); }); }, 0);
    [[-1.35, .5, 0], [0, .8, 1], [1.35, .35, 2]].forEach(([x, h, i]) => { const g = new THREE.BoxGeometry(1.3, h, 1.1), u = g.attributes.uv; for (let k = 16; k < 20; k++) u.setXY(k, (u.getX(k) + i) / 3, .5 + (u.getY(k) - .5) * h / .8); const m = new THREE.Mesh(g, [0, 1, 2, 3, 4, 5].map(k => k === 4 ? lam(0xffffff, { map: T }) : lam(k === 2 ? 0xdfe5ee : 0x122950))); m.position.set(x, h / 2, 0); m.castShadow = m.receiveShadow = true; podium.add(m); }); podium.position.set(80, 0, -12); podium.visible = false; scene.add(podium); }

  /* ---------------- sand, turf, dust and confetti ---------------- */
  const PN = 420, pt = [], pPos = new Float32Array(PN * 3), pCol = new Float32Array(PN * 4), pSz = new Float32Array(PN); for (let i = 0; i < PN; i++) pt.push({ life: 0 });
  const pg = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(pPos, 3), pc = new THREE.BufferAttribute(pCol, 4), ps = new THREE.BufferAttribute(pSz, 1); pg.setAttribute('position', pa); pg.setAttribute('aC', pc); pg.setAttribute('aS', ps); const PU = { uH: { value: 800 }, uLit: U.uLit };
  const bits = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: PU, transparent: true, depthWrite: false, vertexShader: 'attribute vec4 aC; attribute float aS; uniform float uH; varying vec4 vC; void main() { vC = aC; vec4 m = modelViewMatrix * vec4( position, 1. ); gl_Position = projectionMatrix * m; gl_PointSize = min( aC.a > 1. ? uH * .035 : 64., aS * uH * projectionMatrix[1][1] / -m.z ); }', fragmentShader: 'uniform vec3 uLit; varying vec4 vC; void main() { float d = length( gl_PointCoord - .5 ); float a = vC.a > 1. ? 1. : smoothstep( .5, .2, d ) * vC.a; if ( a < .02 ) discard; gl_FragColor = vec4( vC.rgb * uLit, a );\n#include <colorspace_fragment>\n}' })); bits.frustumCulled = false; scene.add(bits); let next = 0;
  function burst(kind, x, y, z, n, vx = 0) { for (let i = 0; i < n; i++) { const p = pt[next = (next + 1) % PN], a = Math.random() * TAU, r = Math.random(); if (kind === 'confetti') Object.assign(p, { x: x + (Math.random() - .5) * 9, y: y + Math.random() * 3, z: z + (Math.random() - .5) * 5, vx: (Math.random() - .5) * .8, vy: -.7 - Math.random() * .6, vz: (Math.random() - .5) * .8, g: 0, s: .045 + r * .03, life: 6, c: col3.set(FC[Math.floor(Math.random() * 7)]).toArray(), a: 2, k: 0 }); else { const sand = kind === 'sand', dust = kind === 'dust'; Object.assign(p, { x, y: y + .03, z, vx: vx + Math.cos(a) * r * (sand ? 1.5 : .8), vy: (sand ? 2.6 : dust ? .5 : 2) * Math.random() + .2, vz: Math.sin(a) * r * (sand ? 1.5 : .8), g: dust ? .3 : 8, s: dust ? .35 + r * .4 : sand ? .022 + r * .05 : .025 + r * .03, life: dust ? .9 : .7 + r * .4, c: sand ? [.62, .46, .24] : dust ? [.6, .5, .4] : r < .4 ? [.2, .13, .07] : [.08, .2, .04], a: dust ? .22 : .95, k: dust ? 1 : 0 }); } p.t = p.life; } }
  function moveBits(dt) { for (let i = 0; i < PN; i++) { const p = pt[i]; if (p.life > 0) { p.life -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.a > 1) p.x += Math.sin(p.life * 5 + i) * dt * .5; if (p.y < .02) { p.y = .02; p.vx = p.vz = p.vy = 0; } } pPos[i * 3] = p.x || 0; pPos[i * 3 + 1] = p.life > 0 ? p.y : -50; pPos[i * 3 + 2] = p.z || 0; if (p.c) { pCol[i * 4] = p.c[0]; pCol[i * 4 + 1] = p.c[1]; pCol[i * 4 + 2] = p.c[2]; pCol[i * 4 + 3] = p.a > 1 ? 2 : p.a * clamp(p.life / p.t * 2, 0, 1); } pSz[i] = p.life > 0 ? p.s * (p.k ? 1 + (1 - p.life / p.t) * 2 : 1) : 0; } pa.needsUpdate = pc.needsUpdate = ps.needsUpdate = true; }

  /* ---------------- live text ---------------- */
  let ribKey = '', scrKey = ''; const F = (g, s) => { g.font = 'italic 900 ' + s + 'px "Arial Narrow","Avenir Next Condensed",Arial,sans-serif'; };
  function board(title, list, head) {      // list: [{ name, color, total, mark }] in order
    const key = JSON.stringify([title, list, head]); if (key === ribKey) return; ribKey = key; let g = rc.getContext('2d'); g.fillStyle = '#060c1a'; g.fillRect(0, 0, 4096, 64); g.textBaseline = 'middle'; g.textAlign = 'left'; F(g, 46); let x = 40; const put = (s, c) => { g.fillStyle = c; g.fillText(s, x, 34); x += g.measureText(s).width + 22; }; const once = () => { put('DECATHLON', '#ffc93c'); put(title.toUpperCase(), '#ffffff'); x += 30; list.forEach((a, i) => { put((i + 1) + ' ' + a.name.toUpperCase(), a.color); put(a.total.toLocaleString(), '#dbe6ff'); x += 26; }); x += 60; }; const st = x; once(); const w = x - st; if (w > 0) while (x + w < 4096) once(); ribTex.needsUpdate = true;
    g = sc.getContext('2d'); const q = g.createLinearGradient(0, 0, 0, 512); q.addColorStop(0, '#0d2348'); q.addColorStop(1, '#060f22'); g.fillStyle = q; g.fillRect(0, 0, 1024, 512); g.fillStyle = '#ffc93c'; g.fillRect(0, 84, 1024, 5); F(g, 58); g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(title.toUpperCase(), 34, 46, 640); g.textAlign = 'right'; g.fillStyle = '#dbe6ff'; F(g, 40); g.fillText(head || 'STANDINGS', 990, 48, 320); if (!list.length) { g.textAlign = 'center'; F(g, 150); g.fillStyle = '#ffc93c'; g.fillText('DECATHLON', 512, 300); } list.slice(0, 5).forEach((a, i) => { const y = 136 + i * 80; g.fillStyle = 'rgba(255,255,255,' + (i % 2 ? .04 : .09) + ')'; g.fillRect(20, y - 36, 984, 72); g.fillStyle = a.color; g.fillRect(20, y - 36, 12, 72); g.textAlign = 'left'; g.fillStyle = '#fff'; F(g, 50); g.fillText((i + 1) + '  ' + a.name, 52, y, 470); g.textAlign = 'right'; g.fillStyle = '#9fb3d6'; if (a.mark) g.fillText(a.mark, 760, y, 220); g.fillStyle = '#ffe39a'; g.fillText(a.total.toLocaleString(), 984, y, 200); }); scrTex.needsUpdate = true;
  } board('Ten events', []);

  let mood = 0, scroll = 0;
  const api = { sun, sunDir, hemi, sky, blocks, hurdles, HJ, PV, cage, toe, arc, dent, podium, burst, board, arcs, seats: n, get hour() { return hour; },
    /* place the light and shadows round what the camera is looking at */
    aim(p, span) { sun.target.position.copy(p); sun.position.copy(p).addScaledVector(sunDir, 70); sun.target.updateMatrixWorld(); const c = sun.shadow.camera; if (c.right !== span) { c.left = c.bottom = -span; c.right = c.top = span; c.updateProjectionMatrix(); } },
    light(id) { const h = HOUR[id] || 'morning'; if (h === hour) return false; hour = h; const L = LIGHT[h]; sunDir.set(...L.sun).normalize(); sun.color.set(L.col); sun.intensity = L.k * 1.14; hemi.color.set(L.sky); hemi.groundColor.set(L.gnd); hemi.intensity = L.h * 1.28; S.uTop.value.set(L.top); S.uMid.value.set(L.mid); S.uBot.value.set(L.bot); S.uSun.value.copy(sunDir); S.uNight.value = h === 'night' ? 1 : 0; scene.fog.color.set(L.bot).lerp(col3.set(L.mid), .4); U.uLit.value.set(L.lit, L.lit, L.lit); if (h === 'golden') U.uLit.value.setRGB(1.06, .92, .78); if (h === 'night') U.uLit.value.setRGB(.7, .75, .88); lit.forEach(([m, k]) => m.color.setScalar(k * (h === 'night' ? .8 : 1))); lampM.color.setScalar(h === 'night' ? 1 : .8); glow.material.opacity = L.flood; glow.visible = L.flood > .1; return true; },
    quality(q) { geo.instanceCount = Math.round(n * (q >= 2 ? 1 : q === 1 ? .8 : .55)); const s = q >= 2 ? 2048 : 1024; if (sun.shadow.mapSize.x !== s) { sun.shadow.mapSize.set(s, s); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } },
    update(dt, t, want, camera, h) { mood += (want - mood) * (1 - Math.exp(-dt * (want > mood ? 5 : 1.0))); U.uMood.value = mood; U.uT.value = t % 3600; sky.position.copy(camera.position); scroll = (scroll + dt * .006) % 1; ribTex.offset.x = scroll; PU.uH.value = h / 2; moveBits(dt); } };
  api.light('100'); return api;
}
