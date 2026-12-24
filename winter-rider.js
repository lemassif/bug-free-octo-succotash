/* The rider in Powder Cup: a realistic skier or snowboarder with long, curly red hair under the helmet.
   winter3d.js draws the mountain and calls this for whoever is riding.

   - The body, clothes, helmet and goggles come from winter/rider.bin (tools/build-snow-rider.js).
   - The board, skis, poles and bindings are made here.
   - Poses are worked out live: boots stay locked in the bindings, knees and elbows are solved, hands reach
     for the board when you grab, and the head looks where the rider is going.
   - The hair is about 160 separate curls hanging from 40 simulated strands. They have weight, stream in the
     wind, float in the air and rest on the shoulders and back.
   Frame: x = the way the skis or board point, y = up from the snow, z = to the right. Metres. */
import * as THREE from './three.module.min.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const V3 = THREE.Vector3, Q4 = THREE.Quaternion, X = new V3(1, 0, 0), Y = new V3(0, 1, 0), Z = new V3(0, 0, 1), M4 = THREE.Matrix4;
const rx = a => new Q4().setFromAxisAngle(X, a), ry = a => new Q4().setFromAxisAngle(Y, a), rz = a => new Q4().setFromAxisAngle(Z, a);
const mulberry = (a) => () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const KIT = {   // everything that goes with each jacket colour
  '#ff3d6e': { who: 0, main: '#d81f4f', yoke: '#1d2440', pants: '#20263c', trim: '#ffffff', lens: ['#ffb321', '#ff3d2e'], helmet: '#f3f5f8', accent: '#ff3d6e' },
  '#3da5ff': { who: 1, main: '#1f7fe0', yoke: '#f1f4f8', pants: '#d9d0bb', trim: '#ffd23d', lens: ['#38d6ff', '#4a4dff'], helmet: '#15233c', accent: '#3da5ff' },
  '#ffc23d': { who: 2, main: '#f0a81c', yoke: '#23402f', pants: '#24402f', trim: '#ffffff', lens: ['#ff6ac0', '#7a3dff'], helmet: '#20262b', accent: '#ffc23d' },
  '#4fe08a': { who: 3, main: '#1fae66', yoke: '#2f2748', pants: '#2f2748', trim: '#ffffff', lens: ['#ffd84a', '#ff3d6e'], helmet: '#f3f5f8', accent: '#4fe08a' },
  // only seen in the crowd
  teal: { who: 4, main: '#159a9c', yoke: '#f1f4f8', pants: '#2b3038', trim: '#ff8a3d', lens: ['#ffd84a', '#ff3d6e'], helmet: '#2b3038', accent: '#159a9c' },
  plum: { who: 5, main: '#6d3fb0', yoke: '#2a2140', pants: '#8b8f98', trim: '#ffffff', lens: ['#38d6ff', '#4a4dff'], helmet: '#f3f5f8', accent: '#9a6bff' },
  rust: { who: 6, main: '#e06a22', yoke: '#2b3038', pants: '#3a3128', trim: '#ffffff', lens: ['#ff6ac0', '#7a3dff'], helmet: '#7fb8d8', accent: '#e06a22' },
  coal: { who: 7, main: '#3a4048', yoke: '#e9e2d0', pants: '#7a2f38', trim: '#ffd23d', lens: ['#ffb321', '#ff3d2e'], helmet: '#7a2f38', accent: '#ffd23d' }
};
/* Who is under the helmet. Only person 0, the first rider, has the long curly red hair.
   hair: root, middle and tip colours. len: 1 is just past the shoulders. curl: how wide the curls are, tight: how close together. skin: which picture */
const PEOPLE = [
  { hair: ['#2e1009', '#6e2611', '#a9512a'], len: 1, curl: 1, tight: 1, skin: 0 },
  { hair: ['#070505', '#120c0a', '#23170f'], len: .36, curl: .62, tight: 2.6, skin: 1 },      // short, dark, tight curls
  { hair: ['#66523a', '#b39c76', '#e6d8b4'], len: .92, curl: .22, tight: .6, skin: 2 },       // blond, nearly straight
  { hair: ['#060608', '#0e0d10', '#1c1a1f'], len: .5, curl: .08, tight: .5, skin: 3 },        // black, straight, to the chin
  { hair: ['#130f0c', '#261e18', '#41352b'], len: .75, curl: .6, tight: .8, skin: 3 },        // brown waves
  { hair: ['#3d3d40', '#77777a', '#b4b4b6'], len: .36, curl: .3, tight: .8, skin: 2 },        // short and grey
  { hair: ['#070505', '#140d0a', '#2a1c12'], len: .8, curl: .9, tight: 2, skin: 1 },          // long dark curls
  { hair: ['#1d1814', '#3a322a', '#5a4e42'], len: .3, curl: .3, tight: .8, skin: 2 }          // short, light brown
];

export async function loadRider(renderer, base = './winter/', shared = './soccer/') {
  const get = u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r; });
  const loader = new THREE.TextureLoader(), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const tex = (u, srgb) => loader.loadAsync(u).then(t => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; return t; });
  const [B, buf, sbody, skinT, skinN, folds] = await Promise.all([get(base + 'rider.json').then(r => r.json()), get(base + 'rider.bin').then(r => r.arrayBuffer()), get(shared + 'body.json').then(r => r.json()), tex(base + 'skin.jpg', 1), tex(shared + 'skin-n.webp'), tex(base + 'folds.webp')]);
  const small = t => { const c = document.createElement('canvas'); c.width = c.height = 1024; c.getContext('2d').drawImage(t.image, 0, 0, 1024, 1024); const o = new THREE.CanvasTexture(c); o.colorSpace = THREE.SRGBColorSpace; o.flipY = t.flipY; o.anisotropy = aniso; t.dispose(); return o; };
  const skins = [skinT, ...(await Promise.all(['d', 'a', 'c'].map(k => tex(shared + 'skin-' + k + '.jpg', 1)))).map(small)];
  const AT = { Float32Array, Int8Array, Uint8Array, Uint16Array, Uint32Array }, A = {}; for (const [k, l] of Object.entries(B.layout)) A[k] = new AT[l.type](buf, l.off, l.len);
  const FACE = Object.fromEntries(Object.entries(sbody.face).map(([k, o]) => [k, Object.fromEntries(Object.entries(o).map(([n, q]) => [n, new Q4(...q)]))])), faceBones = [...new Set(Object.values(FACE).flatMap(o => Object.keys(o)))];

  /* ================= materials ================= */
  const std = (o) => new THREE.MeshStandardMaterial(o), ns = k => new THREE.Vector2(k, k), clock = { value: 0 };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const cTex = (cv, srgb = true) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; return t; };
  const dark = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
  // soft shading baked per vertex, plus what each kind of surface needs
  function surface(m, kind, u = {}) {
    const cloth = kind === 'jacket' || kind === 'pants' || kind === 'collar' || kind === 'gloves';
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao, aArm; varying float vAo, vArm; varying vec3 vP; varying vec2 vU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAo = ao; vArm = aArm; vP = position; vU = uv;');
      let f = s.fragmentShader.replace('#include <common>', `#include <common>
        varying float vAo, vArm; varying vec3 vP; varying vec2 vU; ${kind === 'jacket' ? 'uniform vec3 uYoke, uTrim, uS, uE, uW; ' : ''}${kind === 'pants' ? 'uniform vec3 uTrim;' : ''}
        float line( float x, float w ) { float a = fwidth( x ); return smoothstep( w + a, w, abs( x ) ); }
        float rough_ = 0., shiny_ = 0.;`);
      if (kind === 'skin') f = f.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
        void RE_Direct_Skin( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
          RE_Direct_Physical( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
          float nl = dot( geometryNormal, directLight.direction ); vec3 wrap = vec3( .42, .2, .13 ), soft = max( vec3( 0. ), ( nl + wrap ) / ( 1. + wrap ) ) - max( nl, 0. );
          reflectedLight.directDiffuse += max( vec3( 0. ), soft ) * directLight.color * BRDF_Lambert( material.diffuseColor ) * .8; }
        #undef RE_Direct
        #define RE_Direct RE_Direct_Skin`);
      if (kind === 'jacket') f = f.replace('#include <map_fragment>', `
        { vec3 q = vec3( vP.x, vP.y, abs( vP.z ) ); vec3 ax = normalize( uE - uS ), fx = normalize( uW - uE ); float up = dot( q - uS, ax ) / distance( uE, uS ), lo = dot( q - uE, fx ) / distance( uW, uE ), arm = smoothstep( .45, .55, vArm );
          float front = step( .06, vP.x ), slant = q.y - ( uS.y - .125 ) + q.z * .32;                                     // the yoke comes down to a shallow point
          vec3 c = diffuseColor.rgb; float yk = mix( smoothstep( -.001, .001, slant ), 1., 0. ); float top = mix( yk, smoothstep( .34, .336, up ), arm );
          c = mix( c, uYoke, top ); float pipe = mix( line( slant + .006, .0045 ), line( up - .355, .012 ), arm ); c = mix( c, uTrim, pipe );
          // seams, zips and the pocket flaps are lines a few millimetres wide
          float zip = front * ( 1. - arm ) * line( vP.z, .0075 ), teeth = zip * line( vP.z, .0028 ); c = mix( c, uYoke * .35 + .02, zip ); shiny_ = teeth * step( .5, fract( vP.y * 160. ) );
          float zf = front * ( 1. - arm ) * line( ( q.z - .098 ) + ( vP.y - 1.02 ) * .28, .004 ) * smoothstep( .94, .943, vP.y ) * smoothstep( 1.1, 1.097, vP.y ); c = mix( c, uTrim, zf );
          float chest = front * step( vP.z, -.035 ) * ( 1. - arm ) * line( vP.y - 1.235, .0032 ) * smoothstep( -.125, -.122, vP.z ); c = mix( c, uTrim * .9, chest );
          float seam = max( ( 1. - arm ) * line( q.y - .985 , .0016 ), arm * line( lo - .93, .008 ) ); c *= 1. - .4 * seam;
          float cuff = arm * smoothstep( .935, .94, lo ); c = mix( c, uYoke, cuff ); rough_ = cuff * .15;
          diffuseColor.rgb = c; vec2 k = vU * 1700.; float fd = 1. - smoothstep( .2, .7, max( fwidth( k.x ), fwidth( k.y ) ) ); diffuseColor.rgb *= 1. - fd * .1 * max( step( .86, fract( k.x * .12 ) ), step( .86, fract( k.y * .12 ) ) ); }`);
      if (kind === 'pants') f = f.replace('#include <map_fragment>', `
        if ( vP.y > .885 ) discard;      // hidden under the jacket
        { float o = abs( vP.z ); vec3 c = diffuseColor.rgb; float side = step( .1, o ), knee = step( .115, vP.x ) * smoothstep( .39, .392, vP.y ) * smoothstep( .645, .643, vP.y ); c = mix( c, c * .72, knee );
          float s1 = max( step( .115, vP.x ) * max( line( vP.y - .39, .002 ), line( vP.y - .645, .002 ) ), line( vP.x - .1, .0016 ) * side * step( vP.y, .86 ) * step( .15, o ) ); c *= 1. - .45 * s1;
          float cargo = step( .15, o ) * line( vP.y - .72 - ( vP.x - .1 ) * .5, .0036 ) * smoothstep( .035, .038, vP.x ) * smoothstep( .175, .172, vP.x ); c = mix( c, uTrim, cargo );
          float gaiter = smoothstep( .175, .172, vP.y ); c = mix( c, c * .55, gaiter ); diffuseColor.rgb = c; }`);
      if (kind === 'collar') f = f.replace('#include <map_fragment>', 'diffuseColor.rgb *= .94 + .06 * step( .5, fract( vU.x * 90. ) );');
      if (kind === 'gloves') f = f.replace('#include <map_fragment>', 'diffuseColor.rgb *= .9 + .16 * fract( sin( dot( floor( vU * 700. ), vec2( 12.99, 78.23 ) ) ) * 43758.5 );');
      f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( roughnessFactor + rough_, .3, shiny_ );').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix( metalnessFactor, 1., shiny_ );')
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        { float a = mix( 1., vAo, ${kind === 'hard' ? '.6' : '.9'} ); vec3 bounce = pow( vec3( a ), ${kind === 'skin' ? 'vec3( .8, 1.1, 1.2 )' : 'vec3( 1.05 )'} ); reflectedLight.indirectDiffuse *= bounce; reflectedLight.indirectSpecular *= a * a; reflectedLight.directDiffuse *= mix( vec3( 1. ), bounce, .35 );
          ${cloth ? 'reflectedLight.indirectDiffuse += diffuseColor.rgb * pow( 1. - saturate( dot( normal, geometryViewDir ) ), 3. ) * .22 * a;' : ''} }`);
      s.fragmentShader = f;
    };
    m.customProgramCacheKey = () => 'snow-' + kind; return m;
  }
  const v3 = (n) => { const h = B.bones.find(b => b.name === n).head; return new V3(h[0], h[1], Math.abs(h[2])); };

  /* ----- painted pictures ----- */
  function helmetTex(K) {
    const w = 2048, h = 1024, cv = canvas(w, h), g = cv.getContext('2d'), rgh = canvas(w, h), r = rgh.getContext('2d'); g.fillStyle = K.helmet; g.fillRect(0, 0, w, h); r.fillStyle = 'rgb(0,72,0)'; r.fillRect(0, 0, w, h);
    const y = v => h - v * h, x = az => ((az / 360) % 1 + 1) % 1 * w, both = (f) => { for (const o of [-w, 0, w]) { for (const c of [g, r]) { c.save(); c.translate(o, 0); f(c, c === r); c.restore(); } } };
    // a coloured band sweeping up from the front to the crown
    both((c, q) => { if (q) return; for (const s of [-1, 1]) { c.fillStyle = K.accent; c.beginPath(); const X0 = s < 0 ? w : 0; c.moveTo(X0 + s * x(24), y(.2)); c.bezierCurveTo(X0 + s * x(70), y(.5), X0 + s * x(105), y(.62), X0 + s * x(178), y(.52)); c.lineTo(X0 + s * x(178), y(.44)); c.bezierCurveTo(X0 + s * x(112), y(.5), X0 + s * x(82), y(.36), X0 + s * x(48), y(.2)); c.closePath(); c.fill(); } });
    // vents: dark slots with a lighter lip
    both((c, q) => { for (const [az, v, len, wd] of [[14, .62, .16, 26], [-14, .62, .16, 26], [38, .58, .15, 24], [-38, .58, .15, 24], [142, .66, .14, 26], [-142, .66, .14, 26], [168, .7, .12, 22], [-168, .7, .12, 22]]) { c.save(); c.translate(x(az), y(v)); c.fillStyle = q ? 'rgb(0,150,0)' : dark(K.helmet, .35); c.beginPath(); c.roundRect(-wd / 2 - 4, -len * h / 2 - 4, wd + 8, len * h + 8, wd / 2); c.fill(); c.fillStyle = q ? 'rgb(0,240,0)' : '#07090c'; c.beginPath(); c.roundRect(-wd / 2, -len * h / 2, wd, len * h, wd / 2); c.fill(); c.restore(); } });
    // rim, lining, and soft pads over the ears
    both((c, q) => { c.fillStyle = q ? 'rgb(0,235,0)' : '#14161b'; c.fillRect(0, y(.175), w, h); for (const s of [92, 268]) { c.beginPath(); c.ellipse(x(s), y(.19), w * .066, h * .135, 0, 0, TAU); c.fill(); } });
    g.font = '900 54px system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = new THREE.Color(K.helmet).getHSL({}).l > .5 ? '#1d2440' : '#ffffff'; for (const s of [118, 242]) g.fillText('POWDER', x(s), y(.42));
    return [cTex(cv), cTex(rgh, false)];
  }
  const lensTex = (K) => { const cv = canvas(256, 256), g = cv.getContext('2d'), a = g.createLinearGradient(0, 0, 256, 60); a.addColorStop(0, K.lens[1]); a.addColorStop(.35, K.lens[0]); a.addColorStop(.7, K.lens[0]); a.addColorStop(1, K.lens[1]); g.fillStyle = a; g.fillRect(0, 0, 256, 256); return cTex(cv); };
  const strapTex = (K) => { const cv = canvas(2048, 128), g = cv.getContext('2d'); g.fillStyle = '#15181f'; g.fillRect(0, 0, 2048, 128); g.fillStyle = K.accent; g.fillRect(0, 18, 2048, 9); g.fillRect(0, 101, 2048, 9); g.fillStyle = '#ffffff'; g.font = '900 58px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const x of [330, 1024, 1718]) { g.save(); g.translate(x, 66); g.fillText('POWDER CUP', 0, 0); g.restore(); } const t = cTex(cv); return t; };
  const bootTex = (K, ski) => {   // seen from the side: heel at the left, toe at the right, sole at the bottom
    const w = 1024, h = 1024, cv = canvas(w, h), g = cv.getContext('2d'), X0 = a => (a + 1.1) / 3.7 * w, Y0 = b => h - b / 3.5 * h; g.fillStyle = ski ? '#eef1f5' : '#3b414c'; g.fillRect(0, 0, w, h);
    if (ski) { g.fillStyle = K.accent; g.beginPath(); g.moveTo(X0(-1.1), Y0(1.7)); g.lineTo(X0(.7), Y0(1.95)); g.lineTo(X0(.9), Y0(3.4)); g.lineTo(X0(-1.1), Y0(3.4)); g.fill(); g.fillStyle = '#1a1d23'; for (const [b, a] of [[.95, 1.15], [1.35, .75], [2.1, .55], [2.6, .6]]) { g.save(); g.translate(X0(a), Y0(b)); g.rotate(-.25); g.fillRect(-150, -17, 260, 34); g.fillStyle = '#c9ced6'; g.fillRect(-30, -12, 90, 24); g.fillStyle = '#1a1d23'; g.restore(); } }
    else { g.fillStyle = '#565e6c'; g.fillRect(X0(-1.1), Y0(1.35), X0(.1) - X0(-1.1), Y0(.3) - Y0(1.35)); g.fillStyle = '#4a515e'; g.beginPath(); g.moveTo(X0(1.2), Y0(.3)); g.lineTo(X0(1.35), Y0(1.2)); g.lineTo(X0(2.6), Y0(1.2)); g.lineTo(X0(2.6), Y0(.3)); g.fill(); g.strokeStyle = '#d7dbe2'; g.lineWidth = 7; for (let i = 0; i < 9; i++) { const b = 1.0 + i * .24, a = 1.05 - i * .065; g.beginPath(); g.moveTo(X0(a), Y0(b)); g.lineTo(X0(a + .3), Y0(b + .16)); g.stroke(); } g.fillStyle = K.accent; g.fillRect(X0(-1.1), Y0(2.95), w, 22); }
    g.fillStyle = '#0f1114'; g.fillRect(0, Y0(.36), w, h); g.fillStyle = ski ? '#2b2f36' : '#dfe3e8'; g.fillRect(0, Y0(.34), w, 9); return cTex(cv);
  };
  function mountainArt(g, w, h, K, rnd) {   // the picture on the board: a peak, a sun and wind lines
    const a = g.createLinearGradient(0, 0, w, 0); a.addColorStop(0, dark(K.main, .35)); a.addColorStop(.5, K.main); a.addColorStop(1, dark(K.main, .35)); g.fillStyle = a; g.fillRect(0, 0, w, h);
    g.fillStyle = K.trim; g.beginPath(); g.arc(w * .5, h * .5, h * .3, 0, TAU); g.fill(); for (const [x, s, c] of [[.36, .62, K.yoke], [.62, .7, K.yoke], [.5, .95, '#0d1322']]) { g.fillStyle = c; g.beginPath(); g.moveTo(w * x - h * s * .9, h); g.lineTo(w * x, h * (1 - s)); g.lineTo(w * x + h * s * .9, h); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(w * x, h * (1 - s)); g.lineTo(w * x - h * s * .28, h * (1 - s * .68)); g.lineTo(w * x - h * s * .1, h * (1 - s * .76)); g.lineTo(w * x, h * (1 - s * .62)); g.lineTo(w * x + h * s * .12, h * (1 - s * .77)); g.lineTo(w * x + h * s * .28, h * (1 - s * .68)); g.fill(); }
    g.strokeStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 26; i++) { g.lineWidth = 2 + rnd() * 7; const x = w * (i % 2 ? .02 + rnd() * .16 : .8 + rnd() * .16), y = rnd() * h, l = w * (.05 + rnd() * .09); g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y - h * .12); g.stroke(); }
    g.fillStyle = '#ffffff'; g.font = '900 ' + Math.round(h * .42) + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(w * .2, h * .52); g.fillText('POWDER', 0, 0); g.restore(); g.save(); g.translate(w * .8, h * .52); g.fillText('CUP', 0, 0); g.restore();
  }

  /* ================= board, skis, poles ================= */
  const metal = std({ color: 0xaeb5bf, metalness: 1, roughness: .32 }), rubber = std({ color: 0x15171b, roughness: .85 }), plastic = std({ color: 0x1d2027, roughness: .45 }), edgeM = std({ color: 0xc4cad3, metalness: 1, roughness: .25 });
  const add = (g, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  /* a plank: half width w(t) and height y(t) along its length, t from 0 (tail) to 1 (tip); top, base and steel edge */
  function plank(len, wAt, yAt, th, top, bottom) {
    const g = new THREE.Group(), N = 120, K = 10, pos = [], uv = [], ix = [], pb = [], ub = [], pe = [], ie = [];
    for (let i = 0; i <= N; i++) { const t = i / N, x = (t - .5) * len, w = wAt(t), y = yAt(t); for (let k = 0; k <= K; k++) { const s = k / K * 2 - 1, z = s * w, crown = .0022 * (1 - s ** 4) * Math.min(1, w / .03); pos.push(x, y + th + crown, z); uv.push(t, .5 - z / (2 * .16)); pb.push(x, y, z); ub.push(t, .5 + s / 2); } for (const s of [-1, 1]) { pe.push(x, y - .0006, s * (w + .0008), x, y + th, s * w); } }
    for (let i = 0; i < N; i++) { for (let k = 0; k < K; k++) { const a = i * (K + 1) + k, b = a + K + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } for (const s of [0, 1]) { const a = i * 4 + s * 2, b = a + 4; if (s) ie.push(a, b, a + 1, b, b + 1, a + 1); else ie.push(a, a + 1, b, b, a + 1, b + 1); } }
    const mk = (p, u, i, m) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); if (u) q.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); q.setIndex(i); q.computeVertexNormals(); return add(g, q, m); };
    mk(pos, uv, ix, top); const rev = []; for (let i = 0; i < ix.length; i += 3) rev.push(ix[i], ix[i + 2], ix[i + 1]); mk(pb, ub, rev, bottom); mk(pe, null, ie, edgeM); return g;
  }
  function makeBoard(K) {
    const cv = canvas(2048, 512), g = cv.getContext('2d'), rnd = mulberry(5); mountainArt(g, 2048, 512, K, rnd); const b = canvas(1024, 256), h = b.getContext('2d'); h.fillStyle = dark(K.accent, .9); h.fillRect(0, 0, 1024, 256); h.fillStyle = '#fff'; h.font = '900 190px system-ui, sans-serif'; h.textAlign = 'center'; h.textBaseline = 'middle'; h.fillText('POWDER CUP', 512, 136, 900);
    const len = 1.54, o = plank(len, t => { const u = Math.abs(t * 2 - 1), tip = u > .78 ? Math.sqrt(Math.max(0, 1 - ((u - .78) / .22) ** 2.2)) : 1; return (.124 + .025 * sm(0, .8, u) ** 1.4) * tip + .0005; }, t => { const u = Math.abs(t * 2 - 1); return .004 * (1 - sm(0, .7, u)) + .075 * Math.max(0, (u - .74) / .26) ** 1.9; }, .011, std({ map: cTex(cv), roughness: .28 }), std({ map: cTex(b), roughness: .3, side: THREE.DoubleSide }));
    o.userData.bind = []; for (const s of [-1, 1]) { const q = new THREE.Group(); q.position.set(s * .255, .017, 0); q.rotation.y = -(s > 0 ? 1.309 : 1.833); o.add(q);                    // front foot +15 degrees, back foot -15
      // binding, built with the toe on +x
      add(q, new THREE.CylinderGeometry(.052, .052, .008, 32), metal, .02, .004, 0); const pl = new THREE.Shape(); pl.moveTo(-.13, -.045); pl.quadraticCurveTo(-.15, 0, -.13, .045); pl.lineTo(.12, .058); pl.quadraticCurveTo(.15, 0, .12, -.058); pl.closePath(); const bp = add(q, new THREE.ExtrudeGeometry(pl, { depth: .014, bevelEnabled: true, bevelSize: .004, bevelThickness: .003, bevelSegments: 3 }), plastic, 0, .017, 0); bp.rotation.x = Math.PI / 2;
      for (const z of [-1, 1]) { const side = new THREE.Shape(); side.moveTo(-.15, 0); side.lineTo(.1, 0); side.quadraticCurveTo(.08, .03, .0, .04); side.quadraticCurveTo(-.09, .05, -.14, .1); side.quadraticCurveTo(-.17, .06, -.15, 0); add(q, new THREE.ExtrudeGeometry(side, { depth: .006, bevelEnabled: true, bevelSize: .002, bevelThickness: .002, bevelSegments: 2 }), plastic, 0, .018, z * .063 - .003); }
      const hb = new THREE.CylinderGeometry(.078, .066, .235, 28, 1, true, Math.PI * 1.5 - 1.05, 2.1); const back = add(q, hb, std({ color: new THREE.Color(K.accent), roughness: .4, side: THREE.DoubleSide }), -.02, .165, 0); back.rotation.z = -.3; back.scale.set(1.05, 1, .95);
      for (const [x, y, r, t] of [[.028, .078, .068, .55], [.108, .042, .058, .2]]) { const st = add(q, new THREE.TorusGeometry(r, .0045, 8, 32, Math.PI), std({ color: 0x23272f, roughness: .6 }), x, y - .01, 0); st.rotation.set(0, Math.PI / 2, 0); st.scale.set(1.0, x > .1 ? .75 : .85, 6.2); st.rotation.order = 'YXZ'; st.rotation.x = -t; add(q, new THREE.BoxGeometry(.035, .012, .02), metal, x, y + .005, .068); }
      const holes = 5; for (let i = 0; i < holes; i++) add(o, new THREE.CylinderGeometry(.004, .004, .002, 10), metal, s * (.34 + i * .02 * (i % 2 ? 1 : 1)), .0175, (i % 2 ? .02 : -.02)); }
    return o;
  }
  function makeSki(K, side) {
    const cv = canvas(2048, 128), g = cv.getContext('2d'), a = g.createLinearGradient(0, 0, 2048, 0); a.addColorStop(0, K.main); a.addColorStop(.5, dark(K.main, .25)); a.addColorStop(1, K.main); g.fillStyle = a; g.fillRect(0, 0, 2048, 128); g.fillStyle = K.trim; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(1480 + i * 40, 0); g.lineTo(1500 + i * 40, 0); g.lineTo(1420 + i * 40, 128); g.lineTo(1400 + i * 40, 128); g.fill(); } g.font = '900 52px system-ui, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText('POWDER CUP', 420, 66); g.fillText('GS 176', 1740, 66); const t = cTex(cv); t.repeat.set(1, 2.4); t.offset.set(0, -.7);
    const o = plank(1.76, t => { const x = (t - .5) * 2, tip = x > .86 ? Math.sqrt(Math.max(0, 1 - ((x - .86) / .14) ** 2)) : x < -.95 ? Math.sqrt(Math.max(0, 1 - ((-x - .95) / .05) ** 2)) : 1; return (.034 + .019 * Math.max(0, x) ** 1.6 + .013 * Math.max(0, -x) ** 1.6) * tip + .0005; }, t => { const x = (t - .5) * 2; return .005 * (1 - sm(0, .7, Math.abs(x))) + .1 * Math.max(0, (x - .74) / .26) ** 1.8 + .014 * Math.max(0, (-x - .88) / .12) ** 1.6; }, .013, std({ map: t, roughness: .25 }), std({ color: 0x14161a, roughness: .35, side: THREE.DoubleSide })); void side;
    const bx = (w, h, d, m, x, y, z = 0) => add(o, new THREE.BoxGeometry(w, h, d, 1, 1, 1), m, x, y, z); const acc = std({ color: new THREE.Color(K.accent), roughness: .4 });
    bx(.42, .012, .05, plastic, 0, .024); bx(.07, .045, .062, plastic, .185, .05); bx(.05, .02, .05, acc, .19, .078); bx(.075, .055, .058, plastic, -.17, .055); bx(.03, .06, .045, acc, -.195, .08); for (const s of [-1, 1]) bx(.12, .006, .02, metal, -.08, .028, s * .044); return o;
  }
  function makePole(K) {
    const g = new THREE.Group(), L = 1.12; const shaft = std({ color: 0xe9edf2, metalness: .6, roughness: .3 }), a = add(g, new THREE.CylinderGeometry(.0075, .0048, L - .16, 14), shaft, 0, -(L - .16) / 2 - .08, 0); void a; add(g, new THREE.CylinderGeometry(.0082, .0078, .2, 14), std({ color: new THREE.Color(K.accent), roughness: .35 }), 0, -.3, 0);
    const pr = [[.0, .075], [.014, .072], [.019, .06], [.0135, .05], [.0145, .02], [.0135, -.01], [.0145, -.04], [.0165, -.06], [.012, -.075], [0, -.076]].map(p => new THREE.Vector2(...p)); add(g, new THREE.LatheGeometry(pr.reverse(), 20), rubber);
    const bk = add(g, new THREE.ConeGeometry(.034, .014, 24, 1, true), std({ color: 0x20242b, roughness: .5, side: THREE.DoubleSide }), 0, -L + .07, 0); void bk; add(g, new THREE.ConeGeometry(.005, .03, 10), metal, 0, -L + .015, 0).rotation.x = Math.PI; g.userData.L = L; return g;
  }

  /* ================= hair ================= */
  const HAIR = { guides: 40, nodes: 12, locks: 230, stray: 150, length: .35 };   // length in metres: just past the shoulders
  const strandTex = (() => {   // a ribbon of fine strands: colour in red, clumping in green, cover in alpha
    const w = 32, h = 1024, cv = canvas(w, h), g = cv.getContext('2d'), rnd = mulberry(11), d = g.createImageData(w, h), col = Array.from({ length: w }, (_, x) => { const e = Math.min(x, w - 1 - x) / (w / 2); return { l: .45 + rnd() * .55, a: e > .2 ? 1 : .7, s: rnd() * 1000, e }; });
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const xx = clamp(Math.round(x + Math.sin(y / h * TAU * 2 + x * .05) * 1.2), 0, w - 1), c = col[xx], n = Math.sin(y * .02 + c.s) * .5 + .5, i = (y * w + x) * 4, gap = c.e < .2 && n > .6 ? .3 : 1; d.data[i] = 255 * c.l; d.data[i + 1] = 255 * (.6 + .4 * n); d.data[i + 2] = 255 * c.e; d.data[i + 3] = 255 * c.a * gap; }
    g.putImageData(d, 0, 0); const t = cTex(cv, false); t.wrapT = THREE.RepeatWrapping; return t;
  })();
  function makeHair() {
    const { guides: NG, nodes: NN, locks: NL, stray: NS } = HAIR, rnd = mulberry(23), seg = 34, sseg = 30, data = new Float32Array(NG * NN * 2 * 4), dt = new THREE.DataTexture(data, NN, NG * 2, THREE.RGBAFormat, THREE.FloatType); dt.needsUpdate = true;
    const aT = [], aL = [], aH = [], aO = [], ix = []; let n = 0;
    const ribbon = (g0, w, len, seed, phase, rad, pitch, width, off, ell, S) => { for (let i = 0; i <= S; i++) for (const s of [-1, 1]) { aT.push(i / S, s, seed, width); aL.push(g0, w, len, ell); aH.push(phase, rad, pitch); aO.push(off[0], off[1]); } for (let i = 0; i < S; i++) { const a = n + i * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } n += (S + 1) * 2; };
    // each lock is seven fine ribbons that share one loose curl, fan out a little and come back together at the tip
    for (let k = 0; k < NL; k++) {
      const q = (k + rnd()) / NL * (NG - 1.001), g0 = Math.floor(q), w = q - g0, a = rnd() * TAU, r = Math.sqrt(rnd()), len = lerp(1, .6, Math.pow(rnd(), 1.4)) * (1 - .12 * r), rad = .0085 + rnd() * .0085, pitch = (.068 + rnd() * .045) * (rnd() < .5 ? -1 : 1), off = [Math.cos(a) * r * .025, Math.sin(a) * r * .025], ell = .65 + rnd() * .35, ph = rnd() * TAU, seed = rnd();
      for (let j = 0; j < 7; j++) ribbon(g0, w, len * (1 - .08 * rnd()), clamp(seed + (rnd() - .5) * .22, 0, 1), ph + (rnd() - .5) * 1.1, rad * (.75 + rnd() * .5), pitch * (1 + (rnd() - .5) * .04), .0013 + rnd() * .0014, [off[0] + (rnd() - .5) * .009, off[1] + (rnd() - .5) * .009], ell, seg);
    }
    for (let k = 0; k < NS; k++) { const q = rnd() * (NG - 1.001), g0 = Math.floor(q), a = rnd() * TAU, r = .01 + rnd() * .024; ribbon(g0, q - g0, .5 + rnd() * .5, rnd(), rnd() * TAU, .006 + rnd() * .011, (.08 + rnd() * .08) * (rnd() < .5 ? -1 : 1), .0004 + rnd() * .0003, [Math.cos(a) * r, Math.sin(a) * r], .5 + rnd() * .5, sseg); }
    const geo = new THREE.BufferGeometry(), at = (nm, a, k) => geo.setAttribute(nm, new THREE.Float32BufferAttribute(a, k)); at('position', new Float32Array(n * 3), 3); at('normal', new Float32Array(n * 3), 3); at('uv', new Float32Array(n * 2), 2); at('aT', aT, 4); at('aL', aL, 4); at('aH', aH, 3); at('aO', aO, 2); geo.setIndex(ix);
    const U = { tG: { value: dt }, uSize: { value: new THREE.Vector2(NN, NG) }, tHair: { value: strandTex }, uRoot: { value: new THREE.Color('#2e1009') }, uMid: { value: new THREE.Color('#6e2611') }, uTip: { value: new THREE.Color('#a9512a') }, uPix: { value: .001 }, uLen: { value: 1 }, uCurl: { value: 1 }, uTight: { value: 1 } };     // uPix: how wide one screen dot is, a metre away, so far strands never get thinner than that and flicker
    const VERT = `attribute vec4 aT; attribute vec4 aL; attribute vec3 aH; attribute vec2 aO; uniform sampler2D tG; uniform vec2 uSize; uniform float uPix, uLen, uCurl, uTight; varying vec3 vTan; varying vec4 vInfo; varying vec3 vOut;
      vec4 gp( float i, float g, float row ) { return texelFetch( tG, ivec2( int( clamp( i, 0., uSize.x - 1. ) ), int( g + row * uSize.y ) ), 0 ); }
      void curve( float s, float g, out vec3 p, out vec3 d, out vec3 nn ) { float x = s * ( uSize.x - 1. ), i = min( floor( x ), uSize.x - 2. ), f = x - i; vec3 a = gp( i - 1., g, 0. ).xyz, b = gp( i, g, 0. ).xyz, c = gp( i + 1., g, 0. ).xyz, e = gp( i + 2., g, 0. ).xyz; if ( i < .5 ) a = b + b - c; if ( i > uSize.x - 2.5 ) e = c + c - b;
        vec3 m1 = ( c - a ) * .5, m2 = ( e - b ) * .5; float f2 = f * f, f3 = f2 * f; p = ( 2. * f3 - 3. * f2 + 1. ) * b + ( f3 - 2. * f2 + f ) * m1 + ( 3. * f2 - 2. * f3 ) * c + ( f3 - f2 ) * m2; d = ( 6. * f2 - 6. * f ) * ( b - c ) + ( 3. * f2 - 4. * f + 1. ) * m1 + ( 3. * f2 - 2. * f ) * m2; nn = mix( gp( i, g, 1. ).xyz, gp( i + 1., g, 1. ).xyz, f ); }
      vec3 hairPos( out vec3 nrm, out vec3 tan_ ) { float s = aT.x * aL.z * uLen; vec3 p0, d0, n0, p1, d1, n1; curve( s, aL.x, p0, d0, n0 ); curve( s, aL.x + 1., p1, d1, n1 ); vec3 P = mix( p0, p1, aL.y ), T = normalize( mix( d0, d1, aL.y ) ), N = mix( n0, n1, aL.y ); N = normalize( N - T * dot( N, T ) ); vec3 Bn = cross( T, N );
        float L = float( ${HAIR.length.toFixed(3)} ) * s, open = smoothstep( .02, .5, s / uLen ), k = 6.2831853 * uTight / aH.z; float jig = sin( s * 6. + aL.x * 4. + aL.y * 31. ) * .5, ang = aH.x + k * L + jig * .9;
        float R = aH.y * uCurl * open * ( 1. + .2 * sin( s * 7. + aL.y * 90. ) ); vec3 e = N * cos( ang ) + Bn * sin( ang ) * aL.w, de = - N * sin( ang ) + Bn * cos( ang ) * aL.w;
        vec2 o = aO * ( .4 + .9 * smoothstep( 0., .6, s ) ) * mix( 1., .72, smoothstep( .6, 1., aT.x ) ); vec3 H = normalize( T + de * ( k * R ) ); vec3 E = normalize( e ), S = normalize( cross( H, E ) ); float w = aT.w * smoothstep( 0., .04, aT.x ) * mix( 1., .1, smoothstep( .6, 1., aT.x ) ); w = max( w, uPix * - ( modelViewMatrix * vec4( P, 1. ) ).z * mix( .75, .3, smoothstep( .85, 1., aT.x ) ) );
        nrm = normalize( E * .55 + N ); tan_ = H; return P + N * o.x + Bn * o.y + e * R + S * aT.y * w; }`;
    const patchV = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT); };
    const mat = std({ color: 0xffffff, roughness: .5, side: THREE.DoubleSide, alphaTest: .4, alphaToCoverage: true });
    mat.onBeforeCompile = (s) => {
      patchV(s); s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 hN, hT; vec3 hP = hairPos( hN, hT ); vec3 objectNormal = hN;').replace('#include <begin_vertex>', 'vec3 transformed = hP; vTan = ( modelViewMatrix * vec4( hT, 0. ) ).xyz; vInfo = vec4( aT.y * .5 + .5, aT.x, aT.z, aT.w ); vOut = ( modelViewMatrix * vec4( hN, 0. ) ).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTan; varying vec4 vInfo; varying vec3 vOut; uniform sampler2D tHair; uniform vec3 uRoot, uMid, uTip; float hTex = .5; vec3 hairT_;')
        .replace('#include <map_fragment>', `vec4 h4 = texture2D( tHair, vec2( vInfo.w < .0009 ? .5 : vInfo.x, vInfo.y * 2.2 + vInfo.z * 7. ) ); hTex = h4.r; float s_ = vInfo.y; vec3 hc = mix( uRoot, uMid, smoothstep( .0, .3, s_ ) ); hc = mix( hc, uTip, smoothstep( .3, 1., s_ ) * .75 * ( .35 + .65 * vInfo.z ) ); hc *= .72 + .42 * hTex; hc = mix( hc, hc * vec3( .72, .55, .5 ), step( .75, fract( vInfo.z * 7.3 ) ) * .5 ); diffuseColor = vec4( hc, vInfo.w < .0009 ? 1. : h4.a ); hairT_ = normalize( vTan );`)
        .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
        float lobe( float th, float sh, float e ) { float s = th + sh; return pow( max( 0., 1. - s * s ), e * .5 ); }
        void RE_Direct_Hair( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
          vec3 L = directLight.direction, V = geometryViewDir, T = hairT_, Hh = normalize( L + V ); float tl = dot( T, L ), sinL = sqrt( max( 0., 1. - tl * tl ) ), nl = dot( normalize( vOut ) , L );
          float side = smoothstep( -.75, .9, nl ); vec3 base = material.diffuseColor; float shift = ( hTex - .5 ) * .12, th = dot( T, Hh );
          reflectedLight.directDiffuse += directLight.color * base * RECIPROCAL_PI * sinL * side * 1.25;
          reflectedLight.directSpecular += directLight.color * ( vec3( .035, .031, .027 ) * lobe( th, .07 + shift, 60. ) + base * .3 * lobe( th, -.09 + shift, 14. ) ) * smoothstep( -.3, .5, nl ) * ( .5 + .8 * hTex );
          float back = pow( saturate( dot( - V, L ) ), 3. ); reflectedLight.directDiffuse += directLight.color * pow( base, vec3( .8 ) ) * vec3( 1., .62, .4 ) * back * .4 * sinL; }
        #undef RE_Direct
        #define RE_Direct RE_Direct_Hair`)
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n{ float inner = mix( .45, 1., smoothstep( .0, .28, vInfo.y ) ); reflectedLight.indirectDiffuse *= inner * 1.1; reflectedLight.indirectSpecular *= .25 * inner; }');
    };
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); depth.onBeforeCompile = (s) => { patchV(s); s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 hN, hT; vec3 transformed = hairPos( hN, hT ); vTan = hT; vInfo = vec4( 0. ); vOut = hN;'); };
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true; mesh.customDepthMaterial = depth;

    /* the strands: a chain of points each, held at the helmet's edge */
    const total = NG * NN, p = new Float32Array(total * 3), o = new Float32Array(total * 3), inv = new Float32Array(NG), L0 = HAIR.length, rl = L0 / (NN - 1), rootsIn = [], rootsOut = [];
    for (let g = 0; g < NG; g++) { const u = g / (NG - 1), az = lerp(76, 284, u) + (g % 2 ? 0 : 0), k = az / 360 * B.rim.length, i = Math.floor(k) % B.rim.length, j = (i + 1) % B.rim.length, f = k - Math.floor(k), P = (a) => lerp(B.rim[i][a], B.rim[j][a], f); rootsIn.push(new V3(P(0), P(1), P(2))); rootsOut.push(new V3(P(3), P(4), P(5))); inv[g] = 1; }
    const W1 = new V3(), W2 = new V3(), D = new V3(), Nn = new V3(), Tn = new V3(), PT = new V3(), Hd = new V3(); let ready = false, time = 0, hWas = 0;
    /* head: matrix of the head bone (rest pose to hair space). caps: [{a, b, r}] capsules to stay out of. vel: speed of the hair's frame. acc: its acceleration */
    function step(headM, caps, vel, acc, dt2, up) {
      const sub = ready ? Math.max(1, Math.min(4, Math.ceil(dt2 / .0085))) : 90, h = ready ? dt2 / sub : 1 / 100; if (!ready) hWas = h; const sp = vel.length(), eff = sp > .01 ? 8.2 * (1 - Math.exp(-sp / 9)) / sp : 0, wx = -vel.x * eff, wy = -vel.y * eff, wz = -vel.z * eff, windy = Math.min(1, sp / 9), lift = 2.6 * windy;      // air that meets the body rises over it
      if (!ready) { for (let g = 0; g < NG; g++) { W1.copy(rootsIn[g]).applyMatrix4(headM); W2.copy(rootsOut[g]).applyMatrix4(headM); for (let i = 0; i < NN; i++) { const q = (g * NN + i) * 3; D.copy(W1).addScaledVector(W2.clone().sub(W1).normalize(), Math.min(i, 1) * rl).addScaledVector(up, Math.max(0, i - 1) * rl); p[q] = o[q] = D.x; p[q + 1] = o[q + 1] = D.y; p[q + 2] = o[q + 2] = D.z; } } }
      for (let s = 0; s < sub; s++) {
        time += h; const damp = Math.pow(.965, h * 100), hv = hWas; hWas = h;      // steps are not all the same length: speed is measured with the step that made it
        for (let g = 0; g < NG; g++) {
          W1.copy(rootsIn[g]).applyMatrix4(headM); W2.copy(rootsOut[g]).applyMatrix4(headM); D.copy(W2).sub(W1).normalize(); const b = g * NN * 3;
          p[b] = o[b] = W1.x; p[b + 1] = o[b + 1] = W1.y; p[b + 2] = o[b + 2] = W1.z; p[b + 3] = o[b + 3] = W1.x + D.x * rl; p[b + 4] = o[b + 4] = W1.y + D.y * rl; p[b + 5] = o[b + 5] = W1.z + D.z * rl;
          const gu = Math.sin(time * 5.1 + g * .9) * .5 + Math.sin(time * 11.7 + g * 2.3) * .35 + Math.sin(time * 2.3 + g * .31) * .6, gv = Math.sin(time * 6.3 + g * 1.7) * .55 + Math.sin(time * 13.1 + g * .7) * .3;
          for (let i = 2; i < NN; i++) { const q = b + i * 3, t = i / (NN - 1), vx = clamp((p[q] - o[q]) / hv, -14, 14), vy = clamp((p[q + 1] - o[q + 1]) / hv, -14, 14), vz = clamp((p[q + 2] - o[q + 2]) / hv, -14, 14), kd = 1.75, fl = (1.2 + 9 * windy) * t, ph = Math.sin(time * 9 - i * .8 + g * .5);
            const ax = kd * (wx - vx) - acc.x + (gu * .5 + ph * .5) * fl * (wz ? .5 : .3), ay = -9.2 + lift * t + kd * (wy - vy) - acc.y + gv * fl * .55 + ph * fl * .25, az = kd * (wz - vz) - acc.z + (gv * .6 - ph * .4) * fl * .8;
            o[q] = p[q]; o[q + 1] = p[q + 1]; o[q + 2] = p[q + 2]; p[q] += vx * h * damp + ax * h * h; p[q + 1] += vy * h * damp + ay * h * h; p[q + 2] += vz * h * damp + az * h * h; }
        }
        for (let it = 0; it < 5; it++) {
          for (let g = 0; g < NG; g++) { const b = g * NN * 3; for (let i = 2; i < NN; i++) { const q = b + i * 3, r = q - 3, dx = p[q] - p[r], dy = p[q + 1] - p[r + 1], dz = p[q + 2] - p[r + 2], d = Math.hypot(dx, dy, dz) || 1e-6, m = (d - rl) / d, a = i === 2 ? 0 : .5, c = i === 2 ? 1 : .5; p[r] += dx * m * a; p[r + 1] += dy * m * a; p[r + 2] += dz * m * a; p[q] -= dx * m * c; p[q + 1] -= dy * m * c; p[q + 2] -= dz * m * c; } }
          // neighbours keep each other company: near enough to look like one head of hair, never through each other
          for (let g = 0; g < NG - 1; g++) for (let i = 3; i < NN; i++) { const q = (g * NN + i) * 3, r = q + NN * 3, dx = p[r] - p[q], dy = p[r + 1] - p[q + 1], dz = p[r + 2] - p[q + 2], d = Math.hypot(dx, dy, dz) || 1e-6, lo = .009 + .005 * i / NN, hi = .022 + .012 * i / NN, w = d < lo ? lo : d > hi ? hi : d; if (w === d) continue; const m = (d - w) / d * (d < lo ? .3 : .12); p[q] += dx * m; p[q + 1] += dy * m; p[q + 2] += dz * m; p[r] -= dx * m; p[r + 1] -= dy * m; p[r + 2] -= dz * m; }
          for (let k = 2 * 3; k < total * 3; k += 3) { const i = (k / 3) % NN; if (i < 2) continue; for (const c of caps) { const dx = p[k] - c.a.x, dy = p[k + 1] - c.a.y, dz = p[k + 2] - c.a.z, u = clamp((dx * c.d.x + dy * c.d.y + dz * c.d.z) * c.q, 0, 1), ex = dx - c.d.x * u, ey = dy - c.d.y * u, ez = dz - c.d.z * u, e2 = ex * ex + ey * ey + ez * ez, R = c.r + .012 + .007 * Math.sin(i * 1.3 + k); if (e2 < R * R) { const e = Math.sqrt(e2) || 1e-6, m = (R - e) / e; p[k] += ex * m; p[k + 1] += ey * m; p[k + 2] += ez * m; o[k] = lerp(o[k], p[k], .12); o[k + 1] = lerp(o[k + 1], p[k + 1], .12); o[k + 2] = lerp(o[k + 2], p[k + 2], .12); } } }
        }
        // hair does not stretch, however fast the head whips round: whatever is left over is taken out from the root to the tip
        for (let g = 0; g < NG; g++) { const b = g * NN * 3; for (let i = 2; i < NN; i++) { const q = b + i * 3, r = q - 3, dx = p[q] - p[r], dy = p[q + 1] - p[r + 1], dz = p[q + 2] - p[r + 2], d = Math.hypot(dx, dy, dz) || 1e-6; if (d > rl * 1.04) { const m = 1 - rl * 1.04 / d; p[q] -= dx * m; p[q + 1] -= dy * m; p[q + 2] -= dz * m; } } }
      }
      ready = true; if (!isFinite(p[total * 3 - 1] + p[total * 3 >> 1])) ready = false;
      // into the picture the graphics card reads: points, then a sideways direction carried along each strand without twisting
      Hd.setFromMatrixPosition(headM); for (let g = 0; g < NG; g++) { W1.copy(rootsIn[g]).applyMatrix4(headM); W2.copy(rootsOut[g]).applyMatrix4(headM); Nn.copy(W2).sub(PT.set(.11, 1.62, 0).applyMatrix4(headM)).normalize(); for (let i = 0; i < NN; i++) { const k = (g * NN + i) * 3, a = Math.max(0, i - 1), c = Math.min(NN - 1, i + 1), ka = (g * NN + a) * 3, kc = (g * NN + c) * 3; Tn.set(p[kc] - p[ka], p[kc + 1] - p[ka + 1], p[kc + 2] - p[ka + 2]).normalize(); Nn.addScaledVector(Tn, -Nn.dot(Tn)); if (Nn.lengthSq() < 1e-6) Nn.set(Tn.y, Tn.z, Tn.x).addScaledVector(Tn, -(Tn.y * Tn.x + Tn.z * Tn.y + Tn.x * Tn.z)); Nn.normalize(); const e = (g * NN + i) * 4, f = ((g + NG) * NN + i) * 4; data[e] = p[k]; data[e + 1] = p[k + 1]; data[e + 2] = p[k + 2]; data[f] = Nn.x; data[f + 1] = Nn.y; data[f + 2] = Nn.z; } } dt.needsUpdate = true;
    }
    mesh.onBeforeRender = (rn, sc, cm) => { U.uPix.value = 1 / (rn.domElement.height * .5 * cm.projectionMatrix.elements[5]); };
    return { mesh, step, reset() { ready = false; }, points: p, U, NG, NN };
  }

  /* ================= the rider ================= */
  function create() {
    const bones = B.bones, BI = Object.fromEntries(bones.map((b, i) => [b.name, i])), hv = n => new V3(...bones[BI[n]].head), N = B.vertices, um = B.uvMax / 65535;
    const joints = bones.map(b => { const o = new THREE.Bone(); o.name = b.name; return o; }); bones.forEach((b, i) => { if (b.parent < 0) joints[i].position.set(...b.head); else { const q = bones[b.parent].head; joints[i].position.set(b.head[0] - q[0], b.head[1] - q[1], b.head[2] - q[2]); joints[b.parent].add(joints[i]); } });
    const root = new THREE.Group(), rig = new THREE.Group(), man = new THREE.Group(); root.add(rig); rig.add(man); man.add(joints[0]); root.updateMatrixWorld(true); const skel = new THREE.Skeleton(joints);
    const geometry = (names) => {
      const map = new Int32Array(N).fill(-1), list = [], index = [], geo = new THREE.BufferGeometry(); let g0 = 0; names.forEach((n, m) => { for (const v of A['t_' + n]) { if (map[v] < 0) { map[v] = list.length; list.push(v); } index.push(map[v]); } geo.addGroup(g0, index.length - g0, m); g0 = index.length; });
      const n = list.length, at = (C, k, fn, norm) => { const a = new C(n * k); list.forEach((v, i) => fn(a, i, v)); return new THREE.BufferAttribute(a, k, norm); };
      geo.setAttribute('position', at(Float32Array, 3, (a, i, v) => { for (let k = 0; k < 3; k++) a[i * 3 + k] = A.pos[v * 3 + k] * B.step + B.lo[k]; })); geo.setAttribute('normal', at(Int8Array, 4, (a, i, v) => { for (let k = 0; k < 3; k++) a[i * 4 + k] = A.nor[v * 4 + k]; }, true)); geo.setAttribute('uv', at(Float32Array, 2, (a, i, v) => { a[i * 2] = A.uv[v * 2] * um; a[i * 2 + 1] = A.uv[v * 2 + 1] * um; }));
      geo.setAttribute('ao', at(Uint8Array, 1, (a, i, v) => { a[i] = A.ao[v]; }, true)); for (const [n2, s] of [['skinIndex', 'si'], ['skinWeight', 'sw']]) geo.setAttribute(n2, at(Uint8Array, 4, (a, i, v) => { for (let k = 0; k < 4; k++) a[i * 4 + k] = A[s][v * 4 + k]; }, s === 'sw')); const armB = bones.map(b => /^(upperarm|lowerarm|wrist|finger|metacarpal)/.test(b.name)); geo.setAttribute('aArm', at(Float32Array, 1, (a, i, v) => { let k = 0; for (let q = 0; q < 4; q++) if (armB[A.si[v * 4 + q]]) k += A.sw[v * 4 + q]; a[i] = k / 255; })); geo.setIndex(index); return geo;
    };
    const S0 = v3('upperarm01.L'), E0 = v3('lowerarm01.L'), W0 = v3('wrist.L'), col = () => ({ value: new THREE.Color() }), uj = { uYoke: col(), uTrim: col(), uS: { value: S0 }, uE: { value: E0 }, uW: { value: W0 } }, up = { uTrim: col() };
    const mats = {
      skin: surface(std({ map: skinT, normalMap: skinN, normalScale: ns(.45), roughness: .5 }), 'skin'), teeth: std({ color: 0xe9e2d6, roughness: .3 }),
      helmet: surface(std({ roughness: 1, metalness: 0 }), 'hard'), lens: std({ metalness: 1, roughness: .07, envMapIntensity: 1.5 }), frame: surface(std({ color: 0x14161b, roughness: .5 }), 'hard'), strap: surface(std({ roughness: .8 }), 'hard'),
      pants: surface(std({ normalMap: folds, normalScale: ns(1.0), roughness: .74, side: THREE.DoubleSide }), 'pants', up), jacket: surface(std({ normalMap: folds, normalScale: ns(1.15), roughness: .62, side: THREE.DoubleSide }), 'jacket', uj), collar: surface(std({ roughness: .9, side: THREE.DoubleSide }), 'collar'),
      gloves: surface(std({ color: 0x1b1f27, roughness: .7, normalMap: skinN, normalScale: ns(.8) }), 'gloves'), boots: surface(std({ roughness: .5 }), 'hard')
    };
    const names = Object.keys(mats), mesh = new THREE.SkinnedMesh(geometry(names), names.map(n => mats[n])); mesh.bind(skel, new M4()); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; man.add(mesh);
    const hair = makeHair(); root.add(hair.mesh);
    const b = n => joints[BI[n]], len = (p, q) => hv(p).distanceTo(hv(q)), dir = (p, q) => hv(q).sub(hv(p)).normalize();
    const R = { hip: hv('root'), LEG: {}, ARM: {}, curl: [] };
    for (const s of ['L', 'R']) {
      const toe = hv('toe2-1.' + s).sub(hv('foot.' + s)); toe.y = 0; toe.normalize();
      R.LEG[s] = { a: len('upperleg01.' + s, 'lowerleg01.' + s), b: len('lowerleg01.' + s, 'foot.' + s), d1: dir('upperleg01.' + s, 'lowerleg01.' + s), d2: dir('lowerleg01.' + s, 'foot.' + s), toe, an: hv('foot.' + s).y };
      const f = hv('finger3-1.' + s).sub(hv('wrist.' + s)).normalize(), a = hv('finger5-1.' + s).sub(hv('finger2-1.' + s)); a.addScaledVector(f, -a.dot(f)).normalize(); const n = f.clone().cross(a).normalize(); if (n.y > 0) n.negate();
      R.ARM[s] = { a: len('upperarm01.' + s, 'lowerarm01.' + s), b: len('lowerarm01.' + s, 'wrist.' + s), d1: dir('upperarm01.' + s, 'lowerarm01.' + s), d2: dir('lowerarm01.' + s, 'wrist.' + s), f, ax: a, n, grip: hv('finger3-1.' + s).sub(hv('wrist.' + s)).addScaledVector(n, .034).addScaledVector(f, -.012), pole: new V3(-1, 0, 0) };
      const across = hv('finger5-1.' + s).sub(hv('finger2-1.' + s)).normalize(), mid = hv('finger3-2.' + s).sub(hv('finger3-1.' + s)), sg = across.clone().cross(mid).dot(n) > 0 ? 1 : -1; for (let q = 1; q <= 5; q++) for (let k = 1; k <= 3; k++) { let ax = across.clone(); if (q === 1) { const d = hv('finger1-3.' + s).sub(hv('finger1-1.' + s)).normalize(); ax = d.cross(across).cross(d).normalize().lerp(across, .4).normalize(); } R.curl.push({ j: b(`finger${q}-${k}.${s}`), ax, q, k, s, sg }); }
    }
    const st = { root, rig, man, joints, BI, b, hv, R, mats, uj, up, mesh, hair, gear: {}, looks: {}, face: { blink: 0, shout: 0, smile: .7, effort: 0, sad: 0, breathe: 0 }, P: {}, V: new V3(), color: '', equip: '', smooth: {} };
    return st;
  }
  function dress(st, color, who) {   // jacket, helmet and goggles, then the person inside
    const K = KIT[color] || KIT['#ff3d6e'], w = who == null ? K.who : who, H = PEOPLE[w], U = st.hair.U; st.color = color;
    const c = st.looks[color] || (st.looks[color] = { hel: helmetTex(K), lens: lensTex(K), strap: strapTex(K), boots: {} }); const m = st.mats; m.helmet.map = c.hel[0]; m.helmet.roughnessMap = c.hel[1]; m.lens.map = c.lens; m.strap.map = c.strap; m.jacket.color.set(K.main); st.uj.uYoke.value.set(K.yoke); st.uj.uTrim.value.set(K.trim); m.pants.color.set(K.pants); st.up.uTrim.value.set(K.accent); m.collar.color.set(K.yoke); for (const n of ['helmet', 'lens', 'strap']) m[n].needsUpdate = true;
    st.who = w; U.uRoot.value.set(H.hair[0]); U.uMid.value.set(H.hair[1]); U.uTip.value.set(H.hair[2]); U.uLen.value = H.len; U.uCurl.value = H.curl; U.uTight.value = H.tight; m.skin.map = skins[H.skin];
  }
  function look(st, color, equip) {
    const K = KIT[color] || KIT['#ff3d6e'];
    if (st.color !== color) { dress(st, color); st.equip = ''; }
    if (st.equip !== equip) {
      st.equip = equip; const c = st.looks[color], bt = c.boots[equip] || (c.boots[equip] = bootTex(K, equip !== 'board')); st.mats.boots.map = bt; st.mats.boots.roughness = equip === 'board' ? .7 : .3; st.mats.boots.needsUpdate = true;
      for (const g of Object.values(st.gear)) g.visible = false; const id = color + equip; let g = st.gear[id]; if (!g) { g = st.gear[id] = new THREE.Group(); st.rig.add(g); if (equip === 'board') { g.add(g.userData.board = makeBoard(K)); } else { g.userData.ski = { L: makeSki(K, -1), R: makeSki(K, 1) }; g.userData.pole = { L: makePole(K), R: makePole(K) }; g.add(g.userData.ski.L, g.userData.ski.R, g.userData.pole.L, g.userData.pole.R); } } g.visible = true; st.g = g.userData; st.fresh = true;
    }
  }

  /* ================= posing ================= */
  const m4 = new M4(), va = new V3(), vb = new V3(), vc = new V3(), qa = new Q4(), qb = new Q4(), qc = new Q4(), id = new Q4();
  const frameQ = (d, p, out) => { va.copy(d).normalize(); vb.copy(p).addScaledVector(va, -p.dot(va)); if (vb.lengthSq() < 1e-8) vb.set(va.y, va.z, va.x).addScaledVector(va, -(va.y * va.x + va.z * va.y + va.x * va.z)); vb.normalize(); vc.crossVectors(va, vb); return out.setFromRotationMatrix(m4.makeBasis(va, vb, vc)); };
  const aim = (d0, p0, d1, p1, out) => { frameQ(d0, p0, qb); frameQ(d1, p1, out); return out.multiply(qb.invert()); };      // the turn that carries direction d0 with side p0 onto d1 with side p1
  const twistOf = (q, ax, out) => { const d = q.x * ax.x + q.y * ax.y + q.z * ax.z; out.set(ax.x * d, ax.y * d, ax.z * d, q.w); return out.length() < 1e-5 ? out.identity() : out.normalize(); };
  const chainQ = (st, n, out) => { let o = st.b(n); out.identity(); while (o && o !== st.man) { out.premultiply(o.quaternion); o = o.parent; } return out; };
  const chainP = (st, n, out) => { let o = st.b(n); out.set(0, 0, 0); while (o && o !== st.man) { out.applyQuaternion(o.quaternion).add(o.position); o = o.parent; } return out; };
  const T1 = new V3(), T2 = new V3(), T3 = new V3(), T4 = new V3(), Q1 = new Q4(), Q2 = new Q4(), Q3 = new Q4(), Q5 = new Q4();
  function twoBone(S, target, a, bb, pole, elbow) { T1.copy(target).sub(S); const d0 = T1.length(), d = clamp(d0, .1, a + bb - .002); T1.multiplyScalar(1 / d0); const x = (a * a - bb * bb + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x)); T2.copy(pole).addScaledVector(T1, -pole.dot(T1)).normalize(); elbow.copy(S).addScaledVector(T1, x).addScaledVector(T2, h); return d0 - d; }
  function legTo(st, s, sole, heading, normal, pole) {
    const L = st.R.LEG[s]; aim(L.toe, Y, heading, normal, Q3); const ank = T3.copy(sole).addScaledVector(normal, L.an).clone(), S = chainP(st, 'upperleg01.' + s, new V3()), kn = new V3(), miss = twoBone(S, ank, L.a, L.b, pole, kn); chainQ(st, 'pelvis.' + s, Q5);
    const back = T4.copy(pole); aim(L.d1, X, T1.copy(kn).sub(S).normalize(), back, Q1); T2.copy(ank).sub(kn).normalize(); if (miss > 0) ank.copy(kn).addScaledVector(T2, L.b); aim(L.d2, X, T2, back, Q2);
    // the shin turns part of the way with the boot
    st.b('upperleg01.' + s).quaternion.copy(Q5.invert()).multiply(Q1); st.b('upperleg02.' + s).quaternion.identity(); st.b('lowerleg01.' + s).quaternion.copy(qc.copy(Q1).invert()).multiply(Q2); const rel = qa.copy(Q2).invert().multiply(Q3), tw = twistOf(rel, L.d2, new Q4()); if (tw.w < 0) tw.set(-tw.x, -tw.y, -tw.z, -tw.w); const h = new Q4().slerp(tw, .6); st.b('lowerleg02.' + s).quaternion.copy(h); st.b('foot.' + s).quaternion.copy(h.invert()).multiply(rel); return miss;
  }
  function armTo(st, s, target, pole, handQ) {
    const A2 = st.R.ARM[s], S = chainP(st, 'upperarm01.' + s, new V3()), el = new V3(), miss = twoBone(S, target, A2.a, A2.b, pole, el); chainQ(st, 'clavicle.' + s, Q5); aim(A2.d1, A2.pole, T1.copy(el).sub(S).normalize(), pole, Q1); T2.copy(target).sub(el).normalize(); aim(A2.d2, A2.pole, T2, pole, Q2);
    const loc = Q5.invert().multiply(Q1), sh = new Q4().slerp(loc, .3); st.b('shoulder01.' + s).quaternion.copy(sh); const rest = sh.invert().multiply(loc), tw = twistOf(rest, A2.d1, new Q4()); if (tw.w < 0) tw.set(-tw.x, -tw.y, -tw.z, -tw.w); const h = new Q4().slerp(tw, .5); st.b('upperarm01.' + s).quaternion.copy(rest).multiply(qa.copy(h).invert()); st.b('upperarm02.' + s).quaternion.copy(h);
    // moving the shoulder bone moves the arm's root a little: solve once more from where it is now
    chainP(st, 'lowerarm01.' + s, el); T2.copy(target).sub(el).normalize(); aim(A2.d2, A2.pole, T2, pole, Q2); chainQ(st, 'upperarm02.' + s, Q3); const fl = Q3.invert().multiply(Q2); let wr = new Q4(); if (handQ) { wr = qa.copy(Q2).invert().multiply(handQ).clone(); const t2 = twistOf(wr, A2.d2, new Q4()); if (t2.w < 0) t2.set(-t2.x, -t2.y, -t2.z, -t2.w); const h2 = new Q4().slerp(t2, .75); st.b('lowerarm01.' + s).quaternion.copy(fl).multiply(new Q4().slerp(h2, .3)); st.b('lowerarm02.' + s).quaternion.copy(new Q4().slerp(h2, .3).invert().multiply(h2)); wr = h2.invert().multiply(wr); } else { st.b('lowerarm01.' + s).quaternion.copy(fl); st.b('lowerarm02.' + s).quaternion.identity(); } st.b('wrist.' + s).quaternion.copy(wr); return miss;
  }
  const CURL = { 1: [.3, .35, .4], 2: [.95, 1.05, .7], 3: [1.05, 1.15, .75], 4: [1.1, 1.2, .8], 5: [1.1, 1.15, .8] };
  const fingers = (st, l, r) => { for (const h of st.R.curl) { const k = h.s === 'L' ? l : r; h.j.quaternion.setFromAxisAngle(h.ax, h.sg * CURL[h.q][h.k - 1] * k); } };

  /* s: { mode: 'ride' | 'air' | 'crash' | 'stand', equip, color, tuck, crouch, lean (+ = to the right), turn (-1..1), skid, grab (name or null), speed, vel (V3 in the world), up, look (V3 in rig space), smile, shout }
     Everything eases, so the caller can switch values at any time. */
  const GRAB = {   // which hand, where on the board or ski (x forward, z right), what the back does
    Indy: ['R', .02, .13, 0], Mute: ['L', .13, .13, 0], Melon: ['L', .04, -.13, -.25], Method: ['L', .06, -.13, -.9],
    Japan: ['L', .16, 0, .1], Safety: ['R', .02, .05, 0], 'Tail Grab': ['R', -.62, .02, -.2]
  };
  const SP = ['tuck', 'crouch', 'lean', 'turn', 'skid', 'air', 'crash', 'stand', 'cheer', 'gr'];
  const tmpD = new V3(), tmpN = new V3(), lastV = new V3(), acc = new V3(), HM = new M4(), IM = new M4(), WP = new V3(), WQ = new Q4();
  function update(st, s, dt, t) {
    look(st, s.color, s.equip); const P = st.P, k = (r) => st.fresh ? 1 : 1 - Math.exp(-dt * r), want = { tuck: s.tuck || 0, crouch: s.crouch || 0, lean: s.lean || 0, turn: s.turn || 0, skid: s.skid || 0, air: s.mode === 'air' ? 1 : 0, crash: s.mode === 'crash' ? 1 : 0, stand: s.mode === 'stand' ? 1 : 0, cheer: s.cheer ? 1 : 0, gr: s.grab ? 1 : 0 }; if (s.grab) st.grab = s.grab;
    for (const n of SP) P[n] = P[n] == null || st.fresh ? want[n] : lerp(P[n], want[n], k(n === 'air' ? 9 : n === 'gr' ? 11 : n === 'lean' || n === 'turn' ? 7 : 8)); const board = s.equip === 'board', G = GRAB[st.grab] || GRAB.Indy, sw = Math.sin(t * 1.9), sw2 = Math.sin(t * 2.7 + 1), flail = P.crash;
    if (board) poseBoard(st, P, G, sw, sw2, flail, t); else poseSki(st, P, G, sw, sw2, flail, t);
    aimHead(st, s, board, P, dt); faceOf(st, s, dt, t); hairOf(st, s, dt); st.fresh = false;
  }
  const spine = ['spine05', 'spine04', 'spine03', 'spine02', 'spine01'];
  function trunk(st, pos, yaw, bend, roll, bend2, twist, roll2) {   // hips, then the back: bend forward, twist, lean to the side
    st.b('root').position.copy(pos); st.b('root').quaternion.copy(roll).multiply(ry(yaw)).multiply(rz(-bend)); const share = [.12, .18, .24, .26, .2]; spine.forEach((n, i) => st.b(n).quaternion.copy(ry(twist * share[i])).multiply(rx(roll2 * share[i])).multiply(rz(-bend2 * share[i])));
  }
  function poseBoard(st, P, G, sw, sw2, flail, t) {
    const o = st.g.board, cr = clamp(Math.max(P.crouch, P.tuck * .75), 0, 1), gr = P.gr, tilt = P.lean * 1.15 - Math.sign(G[2]) * (G[3] < -.5 ? .75 : .42) * gr, heel = sm(.02, -.35, P.lean), toe = sm(-.02, .35, P.lean); o.quaternion.copy(rx(tilt)); o.position.set(0, .149 * Math.abs(Math.sin(tilt)) * .9, 0); const N = tmpN.set(0, 1, 0).applyQuaternion(o.quaternion).clone();
    // the body balances over the edge: the hips move into the turn, knees over the toes or weight back on the heels
    const h = lerp(lerp(.86, .885, P.stand), .5, cr) - .02 * P.air - .2 * gr - .06 * flail, bodyL = P.lean * .82, bend = lerp(lerp(.2, .06, P.stand), .55, cr) + .25 * heel + .3 * gr + .15 * P.tuck, pos = new V3(-.015 + .05 * P.tuck, h * Math.cos(bodyL) + o.position.y, Math.sin(bodyL) * h - .06 - .1 * cr - .1 * heel + .1 * toe - .06 * gr); pos.x += .02 * sw * (1 - P.air); pos.y += .006 * sw2;
    const arch = G[3] * gr, yaw = -Math.PI / 2 + .42 + .2 * P.tuck; let bb = bend; const low = Math.max(.34, pos.y - .4);
    for (let n = 0; n < 7; n++) {
      trunk(st, pos, yaw, bb * .5 + .05 + arch * -.1, rx(bodyL * .45), bb * .75 + arch * .8, .5 - .35 * gr + .12 * P.turn + .06 * sw, P.tuck * .1 + (G[0] === 'R' ? -.25 : .3) * gr);
      for (const s of ['L', 'R']) { const f = s === 'L' ? 1 : -1, sole = T3.set(f * .255, .04, 0).applyQuaternion(o.quaternion).add(o.position).clone(), an = (f > 0 ? .262 : -.262), hd = new V3(Math.sin(an), 0, Math.cos(an)).applyQuaternion(o.quaternion), pole = new V3(f * lerp(.3, .62, cr), .15, 1).applyQuaternion(rx(bodyL * .5)); legTo(st, s, sole, hd, N, pole); }
      if (gr < .5) break; const tg = T3.set(G[1], .015, G[2]).applyQuaternion(o.quaternion).add(o.position), S = chainP(st, 'upperarm01.' + G[0], new V3()), A2 = st.R.ARM[G[0]], over = S.distanceTo(tg) - (A2.a + A2.b + .06); if (over < 0) break; bb = Math.min(bend + .9, bb + over * 1.35); pos.y = Math.max(low, pos.y - over * .75);
    }
    const chest = chainP(st, 'spine01', new V3()), fl = (a, b2) => Math.sin(t * a + b2) * .3 * flail;
    const hands = { L: [new V3(.44 - .1 * P.tuck, -.16 + .06 * sw + .22 * P.air + .1 * heel, .2 - .12 * P.turn), new V3(.2, -.7, -.7)], R: [new V3(-.46 + .16 * P.tuck, -.1 - .05 * sw + .26 * P.air + .08 * toe, .1 + .15 * P.turn), new V3(-.3, -.7, -.7)] };
    if (P.stand > .01) { hands.L[0].lerp(vaTmp.set(.2, -.42 + .01 * sw, .2), P.stand); hands.R[0].lerp(vaTmp.set(-.24, -.41 + .01 * sw2, .12), P.stand); hands.L[1].lerp(vaTmp.set(.5, -.2, -.9), P.stand); hands.R[1].lerp(vaTmp.set(-.5, -.2, -.9), P.stand); }
    if (P.cheer > .01) { const up = .5 + .07 * Math.sin(t * 9); hands.L[0].lerp(vaTmp.set(.3, up, .12), P.cheer); hands.R[0].lerp(vaTmp.set(-.28, up - .03, .1), P.cheer); }
    if (gr > .02 && G[0] === 'L') hands.R[0].add(vaTmp.set(-.02, .3 * gr, -.05)); else if (gr > .02) hands.L[0].add(vaTmp.set(.02, .28 * gr, 0));
    for (const s of ['L', 'R']) { const q = hands[s]; q[0].add(vaTmp.set(fl(9, s === 'L' ? 0 : 2), fl(11, 1) + .2 * flail, fl(8, 3))).add(chest); let hq = null; if (gr > .01 && G[0] === s) { const tg = T3.set(G[1], .02, G[2] * 1.08).applyQuaternion(o.quaternion).add(o.position).clone(), z = Math.sign(G[2]) || 1, f = new V3(0, -.75, -z * .55).applyQuaternion(o.quaternion).normalize(), n = new V3(0, -.55, -z).applyQuaternion(o.quaternion); hq = aim(st.R.ARM[s].f, st.R.ARM[s].n, f, n, new Q4()); tg.sub(T4.copy(st.R.ARM[s].grip).applyQuaternion(hq)); q[0].lerp(tg, gr); q[1].lerp(T4.set(G[1], .2, z), gr * .6); if (gr < .6) hq = null; } armTo(st, s, q[0], q[1], hq); }
    fingers(st, .35 + (G[0] === 'L' ? .5 * gr : 0), .35 + (G[0] === 'R' ? .5 * gr : 0));
  }
  const vaTmp = new V3();
  function poseSki(st, P, G, sw, sw2, flail, t) {
    const tk = P.tuck, cr = clamp(P.crouch, 0, 1), gr = P.gr, tilt = P.lean * 1.1, w = lerp(.135, .115, tk) + .02 * Math.abs(P.lean) + .02 * P.air, ski = st.g.ski, lead = P.lean * .16, tail = st.grab === 'Tail Grab' ? gr : 0, N = {}, F = {}, sole = {};
    const h = lerp(lerp(lerp(.79, .885, P.stand), .5, cr), .55, tk) - .08 * gr - .02 * P.air, bodyL = P.lean * .86, bend = lerp(lerp(lerp(.5, .08, P.stand), .8, cr), 1.14, tk) + .35 * gr, up = rx(bodyL);
    for (const s of ['L', 'R']) { const f = s === 'L' ? -1 : 1, g = ski[s], inside = f * P.lean > 0 ? 1 : 0, ln = f * lead * (inside ? 1 : .6);
      const cross = gr * (st.grab === 'Mute' || st.grab === 'Japan' ? f * .12 : 0); g.quaternion.copy(rx(tilt)).multiply(rz(.05 * P.air * (1 - gr) - .95 * tail)).multiply(ry(cross + flail * f * .35 * Math.sin(t * 6 + f))); const lift = inside * Math.abs(Math.sin(P.lean)) * w * 1.6; g.position.set(ln + .02 - .2 * tail, Math.abs(Math.sin(tilt)) * .034 + lift * (1 - P.air) + .16 * tail, f * w + (inside ? .0 : 0)); if (flail) g.position.y += flail * .08 * (1 + Math.sin(t * 7 + f));
      N[s] = new V3(0, 1, 0).applyQuaternion(g.quaternion); F[s] = new V3(1, 0, 0).applyQuaternion(g.quaternion); sole[s] = new V3(0, .034, 0).applyQuaternion(g.quaternion).add(g.position); }
    const pos = new V3(lerp(lerp(-.13, -.045, P.stand), -.28, Math.max(tk, cr * .8)), h * Math.cos(bodyL) + .03, Math.sin(bodyL) * h); pos.y += .006 * sw2 * (1 - P.air); let bb = bend; const arch = G[3] * gr, low = Math.max(.42, pos.y - .22);
    for (let n = 0; n < 7; n++) {
      trunk(st, pos, -P.turn * .12, bb * .55 + arch * .15, rx(bodyL * .62), bb * .62 + arch * .5, -P.turn * .3 + (G[0] === 'R' ? -.25 : .25) * gr, -P.lean * .35 + (G[0] === 'R' ? .3 : -.3) * gr); for (const s of ['L', 'R']) legTo(st, s, sole[s], F[s], N[s], new V3(1, .1, (s === 'L' ? -.08 : .08) + P.lean * .5).applyQuaternion(rx(bodyL * .3)));
      if (gr < .5) break; const g = ski[G[0]], tg = T3.set(G[1], .02, G[2] * (G[0] === 'L' ? -1 : 1)).applyQuaternion(g.quaternion).add(g.position), S = chainP(st, 'upperarm01.' + G[0], new V3()), A2 = st.R.ARM[G[0]], over = S.distanceTo(tg) - (A2.a + A2.b + .06); if (over < 0) break; bb = Math.min(bend + .5, bb + over * 1.2); pos.y = Math.max(low, pos.y - over * .8);      // a stretch, never a dive
    }
    const chest = chainP(st, 'spine01', new V3()), fl = (a, b2) => Math.sin(t * a + b2) * .3 * flail; void up;
    for (const s of ['L', 'R']) {
      const f = s === 'L' ? -1 : 1, out = f * P.turn; // neutral: hands ahead and apart. tuck: fists together in front of the chin
      const q = new V3(.36 + .04 * out, -.2 + .05 * sw * f - .05 * out + .16 * P.air, f * (.33 + .05 * P.air)); q.lerp(vaTmp.set(.43, -.14, f * .075), tk).lerp(vaTmp.set(.2, -.36, f * .27), P.stand); if (P.cheer > .01) q.lerp(vaTmp.set(.06, .5 + .07 * Math.sin(t * 9 + f), f * .32), P.cheer); q.add(vaTmp.set(fl(9, f), fl(11, 1) + .2 * flail, fl(8, 3) + f * .1 * flail)).add(chest); const pole = new V3(-.35, -.8, f * lerp(.75, .25, tk)); let hq = null;
      const pd = new V3(-.95, -.72, f * .16).lerp(vaTmp.set(.12, -1, f * .1), P.stand).lerp(vaTmp.set(.35, .9, f * .3), P.cheer).lerp(vaTmp.set(-1, -.06, f * .17), Math.max(tk, P.air * .3)).lerp(vaTmp.set(-.85, -.35, f * .5), P.air * .6).applyQuaternion(rx(bodyL * .4)).normalize();      // which way the pole points
      const A2 = st.R.ARM[s], fw = new V3(.75, -.12, -f * .35); hq = aim(A2.ax, A2.f, pd, fw, new Q4());
      let holding = true; if (gr > .01 && G[0] === s) { const g = ski[s], tg = new V3(G[1], .02, f * Math.max(.04, G[2])).applyQuaternion(g.quaternion).add(g.position), hd = new V3(-.1, -.85, -f * .3).normalize(); const gq = aim(A2.f, A2.n, hd, new V3(0, -.3, -f), new Q4()); tg.sub(T4.copy(A2.grip).applyQuaternion(gq)); q.lerp(tg, gr); hq.slerp(gq, gr); holding = gr < .4; }
      armTo(st, s, q, pole, hq); const pl = st.g.pole[s], W2 = chainP(st, 'wrist.' + s, new V3()), Qw = chainQ(st, 'wrist.' + s, new Q4()); pl.position.copy(A2.grip).applyQuaternion(Qw).add(W2); T1.copy(A2.ax).applyQuaternion(Qw); if (!holding) T1.lerp(vaTmp.set(-1, .1, f * .5).normalize(), .7).normalize(); pl.quaternion.setFromUnitVectors(vaTmp.set(0, -1, 0), T1); }
    fingers(st, 1.05, 1.05);
  }
  const hq0 = new Q4(), fwd = new V3();
  function aimHead(st, s, board, P, dt) {   // eyes on the line: neck and head turn towards it, within what a neck can do
    fwd.copy(s.look || X).normalize(); if (P.tuck > .1) fwd.y -= .12 * P.tuck; const c = chainQ(st, 'spine01', new Q4()).invert(); fwd.applyQuaternion(c); const yaw = clamp(Math.atan2(-fwd.z, fwd.x), -1.25, 1.25), pit = clamp(Math.atan2(fwd.y, Math.hypot(fwd.x, fwd.z)), -.7, 1.05); const e = st.fresh ? 1 : 1 - Math.exp(-dt * 9); st.hy = lerp(st.hy || 0, yaw, e); st.hp = lerp(st.hp || 0, pit, e);
    hq0.copy(ry(st.hy * .25)).multiply(rz(st.hp * .25)); for (const n of ['neck01', 'neck02', 'neck03', 'head']) st.b(n).quaternion.copy(hq0); void board;
  }
  function faceOf(st, s, dt, t) { const F = st.face, e = 1 - Math.exp(-dt * 8), w = { smile: s.smile == null ? .55 : s.smile, shout: s.shout || 0, effort: s.effort || 0, sad: s.sad || 0 }; void t; for (const n in w) F[n] += (w[n] - F[n]) * e; for (const n of faceBones) { if (st.BI[n] == null) continue; const q = st.b(n).quaternion.identity(); for (const k in F) { const u = FACE[k] && FACE[k][n]; if (u && F[k] > .01) q.multiply(qa.copy(id).slerp(u, F[k])); } } }
  const capsules = ['head', 'neck', 'chest', 'mid', 'belly', 'shL', 'shR', 'armL', 'armR'].map(() => ({ a: new V3(), b: new V3(), d: new V3(), q: 1, r: .1 }));
  function hairOf(st, s, dt) {
    // the hair lives in a frame that moves with the rider but does not turn with it
    st.root.updateMatrixWorld(true); WP.setFromMatrixPosition(st.root.matrixWorld); IM.makeTranslation(-WP.x, -WP.y, -WP.z); st.root.matrixWorld.decompose(T1, WQ, T2); st.hair.mesh.quaternion.copy(WQ).invert(); st.hair.mesh.position.set(0, 0, 0);
    const local = (n, o, out) => out.copy(o).applyMatrix4(st.b(n).matrixWorld).applyMatrix4(IM), hr = st.hv('head'); HM.copy(IM).multiply(st.b('head').matrixWorld).multiply(new M4().makeTranslation(-hr.x, -hr.y, -hr.z));
    const set = (i, n1, o1, n2, o2, r) => { const c = capsules[i]; local(n1, o1, c.a); local(n2, o2, c.b); c.d.copy(c.b).sub(c.a); c.q = 1 / Math.max(1e-6, c.d.lengthSq()); c.r = r; }, O = new V3();
    set(0, 'head', new V3(.012, .07, 0), 'head', new V3(.0, .1, 0), .118); set(1, 'neck01', O, 'neck03', O, .078); set(2, 'spine01', new V3(.03, .02, -.055), 'spine01', new V3(.03, .02, .055), .128); set(3, 'spine02', new V3(.03, .03, -.045), 'spine02', new V3(.03, .03, .045), .137); set(4, 'spine05', new V3(.0, .03, -.04), 'spine03', new V3(.02, .02, .04), .142);
    for (const [i, q] of [[5, 'L'], [6, 'R']]) { set(i, 'spine01', new V3(.01, .06, 0), 'upperarm01.' + q, new V3(0, .0, 0), .082); set(i + 2, 'upperarm01.' + q, O, 'lowerarm01.' + q, O, .077); }
    if (st.fresh) { st.hair.reset(); st.V.copy(s.vel || O); st.A = new V3(); } const v = s.vel || O; if (dt > 0) { acc.copy(v).sub(st.V).multiplyScalar(1 / dt); if (acc.length() > 45) acc.setLength(45); st.A.lerp(acc, 1 - Math.exp(-dt * 25)); st.V.copy(v); }
    if (dt > 0 || st.fresh) { const lay = T1.setFromMatrixPosition(st.b('spine04').matrixWorld).sub(T2.setFromMatrixPosition(st.b('spine01').matrixWorld)).normalize().addScaledVector(T3.set(-1, 0, 0).transformDirection(st.b('spine02').matrixWorld), .45).normalize(); st.hair.step(HM, capsules, v, st.A, Math.min(dt, .034), lay); } void lastV; void tmpD;
  }
  clock.value = 0; return { create, update, look, dress, KIT, PEOPLE, GRAB };
}
