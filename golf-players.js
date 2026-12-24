/* The realistic golfers in Mulligan Cup: bodies, clothes, clubs and movement.
   golf3d.js draws the course and calls this for whoever is playing.

   - Bodies come from golf/<name>.bin (tools/build-golf-body.js): three people, each with a build, age
     and face of their own. Skin, hair and eyes share pictures with Super Strikers (soccer/).
   - The swing and the putt come from golf/motion.bin (tools/build-golf-motion.js): motion capture of a
     real golfer. The power meter plays it: back while the power climbs, down when you tap.
   - On top of that both hands stay on the grip, the club meets the ball exactly, feet stay planted,
     eyes follow the ball, and the golfer breathes, blinks and reacts to the shot.
   Frame: x = towards the ball, y = up, target on -z. Metres. A left-hander is the same person mirrored. */
import * as THREE from './three.module.min.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const V3 = THREE.Vector3, Q4 = THREE.Quaternion, X = new V3(1, 0, 0), Y = new V3(0, 1, 0), Z = new V3(0, 0, 1);
const rx = a => new Q4().setFromAxisAngle(X, a), ry = a => new Q4().setFromAxisAngle(Y, a), rz = a => new Q4().setFromAxisAngle(Z, a);
const J = { hips: 0, waist: 1, chest: 2, upper: 3, neck: 4, head: 5, clavL: 6, armL: 7, foreL: 8, handL: 9, clavR: 10, armR: 11, foreR: 12, handR: 13, thighL: 14, shinL: 15, footL: 16, toeL: 17, thighR: 18, shinR: 19, footR: 20, toeR: 21 }, NJ = 22;

const WHO = [
  { file: 'pip', skin: 'a', tint: '#fff0e4', eyes: 'blue', hair: 'hairMessy', hairC: '#5a3a20', brows: 'brows', lashes: 'lashes', beard: 0, rough: .5,
    shirt: '#2b63c4', stripe: '#f4f6fa', stripe2: '#e23b46', collar: '#f4f6fa', trousers: '#1f2c4d', belt: '#f0f0ee', metal: '#c9ced6', shoe: '#f3f3f0', sole: '#d8d8d4', lace: '#ffffff', sock: '#f2f2f2', cap: '#c92a37', capTrim: '#ffffff', logo: 'P' },
  { file: 'boulder', skin: 'b', tint: '#f3cfae', eyes: 'brown', hair: 'hairCrop', hairC: '#3a2415', brows: 'brows', lashes: 'lashes', beard: .97, rough: .55,
    shirt: '#d9691e', stripe: '#5b3a1e', stripe2: '#f2e6d0', collar: '#d9691e', trousers: '#6d5236', belt: '#3a2516', metal: '#c8a040', shoe: '#5a3a24', sole: '#241a14', lace: '#2b1c12', sock: '#3a2a1c', cap: '#3d2a1c', capTrim: '#d9691e', logo: 'B' },
  { file: 'zippy', skin: 'e', tint: '#ffe6da', eyes: 'darkbrown', hair: 'hairTail', hairC: '#2a1a14', brows: 'brows2', lashes: 'lashes2', beard: 0, rough: .48,
    shirt: '#f6c52e', stripe: '#3fb4ea', stripe2: '#ffffff', collar: '#3fb4ea', trousers: '#eeebe3', belt: '#f0812d', metal: '#d4d7dc', shoe: '#f6f5f1', sole: '#f0812d', lace: '#f0812d', sock: '#ffffff', cap: '#38aee6', capTrim: '#ffffff', logo: 'bird' }
];

/* Clubs: length from the top of the grip to the ground, how far forward the ball is (towards the target), loft. */
const CLUB = { DR: [1.13, .115, 10, 'driver'], '3W': [1.08, .09, 15, 'wood'], '5W': [1.05, .08, 19, 'wood'], '4I': [.99, .055, 24, 'iron'], '5I': [.975, .05, 27, 'iron'], '6I': [.96, .04, 31, 'iron'], '7I': [.945, .03, 34, 'iron'], '8I': [.93, .02, 38, 'iron'], '9I': [.915, .015, 42, 'iron'], PW: [.905, .005, 46, 'iron'], GW: [.9, 0, 51, 'iron'], SW: [.895, .02, 56, 'iron'], LW: [.89, .01, 60, 'iron'], PT: [.89, .05, 3, 'putter'] };

export async function loadGolfers(renderer, base = './golf/', shared = './soccer/') {
  const get = u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r; }), j = u => get(u).then(r => r.json()), bin = u => get(u).then(r => r.arrayBuffer());
  const loader = new THREE.TextureLoader(), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()), cache = {};
  const tex = (u, srgb) => cache[u] || (cache[u] = loader.loadAsync(u).then(t => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; return t; }));
  const [mot, mbuf, smot, sbuf, sbody, skinN, wearM, wearN, shoeM, shoeN, beard] = await Promise.all([j(base + 'motion.json'), bin(base + 'motion.bin'), j(shared + 'motion.json'), bin(shared + 'motion.bin'), j(shared + 'body.json'),
    tex(shared + 'skin-n.webp'), tex(base + 'wear-m.webp'), tex(base + 'wear-n.webp'), tex(base + 'shoe-m.webp'), tex(base + 'shoe-n.webp'), tex(shared + 'beard.webp')]);
  const clips = mot.clips, motion = new Int16Array(mbuf), STR = mot.stride, idle = smot.clips.idle, idleM = new Int16Array(sbuf);
  const FACE = Object.fromEntries(Object.entries(sbody.face).map(([k, o]) => [k, Object.fromEntries(Object.entries(o).map(([n, q]) => [n, new Q4(...q)]))])), faceBones = [...new Set(Object.values(FACE).flatMap(o => Object.keys(o)))];

  /* ================= materials ================= */
  const env = (() => {   // what shiny things reflect: sky above, fairway below, trees round the edge, a bright sun
    const s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 32, 24), c = [], p = g.attributes.position, col = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10; if (y > .16) col.setRGB(.62, .8, 1.05).lerp(new THREE.Color(.2, .45, .95), (y - .16) / .84); else if (y > .0) col.setRGB(.16, .3, .13); else col.setRGB(.2, .34, .1); c.push(col.r, col.g, col.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const sun = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(24, 21, 17) })); sun.position.set(-4.5, 8, 3.8); s.add(sun);
    const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(s, .03).texture; pm.dispose(); return t;
  })();
  const gain = { value: 2.1 }, clock = { value: 0 };                             // the course is lit for flat colours; real skin and cloth need more light
  const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ envMap: env, envMapIntensity: .3, metalness: 0 }, o));
  function surface(m, kind, u = {}) {
    const skin = kind === 'skin', cloth = kind === 'shirt' || kind === 'trousers' || kind === 'hat' || kind === 'glove', wear = kind === 'shirt' || kind === 'trousers';
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u, { uGain: gain, uClock: clock });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute float ao; varying float vAo; varying vec2 vU; varying vec3 vP; ${skin ? 'attribute float scalp; varying float vScalp;' : ''}${kind === 'tail' ? 'uniform vec4 uTail; uniform vec3 uTie; vec3 hang( vec3 v, float k ) { vec4 q = normalize( mix( vec4( 0., 0., 0., 1. ), uTail, k ) ); return v + 2. * cross( q.xyz, cross( q.xyz, v ) + q.w * v ); } float tailK( vec3 p ) { return max( step( p.y, uTie.y - .15 ), smoothstep( uTie.x + .045, uTie.x + .02, p.x ) ) * smoothstep( uTie.y + .01, uTie.y - .1, p.y ); }' : ''}`).replace('#include <beginnormal_vertex>', kind === 'tail' ? '#include <beginnormal_vertex>\nobjectNormal = hang( objectNormal, tailK( position ) );' : '#include <beginnormal_vertex>').replace('#include <begin_vertex>', `#include <begin_vertex>
        ${kind === 'tail' ? 'transformed = uTie + hang( position - uTie, tailK( position ) );' : ''}
        vAo = ao; vU = uv; vP = position; ${skin ? 'vScalp = scalp;' : ''}`);
      let f = s.fragmentShader.replace('#include <common>', `#include <common>
        varying float vAo; varying vec2 vU; varying vec3 vP; uniform float uGain;
        ${skin ? 'varying float vScalp; uniform sampler2D tBeard; uniform vec4 uBeard;' : ''}${wear ? 'uniform sampler2D tMask; uniform vec3 uBelt, uMetal;' : ''}${kind === 'shirt' ? 'uniform vec3 uCollar, uStripe, uStripe2; uniform vec4 uNeck; uniform vec4 uBand;' : ''}`);
      if (skin) f = f.replace('#include <map_fragment>', `#include <map_fragment>
        vec2 hc = vU * 1500.; float speck = mix( fract( sin( dot( floor( hc ), vec2( 12.99, 78.23 ) ) ) * 43758.5 ), .5, smoothstep( .3, 1., max( fwidth( hc.x ), fwidth( hc.y ) ) ) ); float bd = texture2D( tBeard, vU, 3. ).r, hairs = max( smoothstep( .08, .75, bd ) * uBeard.a * ( .5 + .5 * speck ), clamp( vScalp * ( .8 + .5 * speck ), 0., .92 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, uBeard.rgb * ( .6 + .6 * diffuseColor.rgb ), hairs );`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix( roughnessFactor, .85, hairs );`)
        .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
        void RE_Direct_Skin( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
          RE_Direct_Physical( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
          float nl = dot( geometryNormal, directLight.direction ); vec3 wrap = vec3( .42, .2, .13 );
          vec3 soft = max( vec3( 0. ), ( nl + wrap ) / ( 1. + wrap ) ) - max( nl, 0. );
          reflectedLight.directDiffuse += max( vec3( 0. ), soft ) * directLight.color * BRDF_Lambert( material.diffuseColor ) * .8;
        }
        #undef RE_Direct
        #define RE_Direct RE_Direct_Skin`);
      if (wear) f = f.replace('#include <map_fragment>', `
        vec3 mk = texture2D( tMask, vU ).rgb; float leather = 0., shiny = 0.;
        ${kind === 'shirt' ? `{ float col = step( .718, vU.x ) * step( vU.x, .79 ) * step( .285, vU.y ) * step( vU.y, .485 );
          float arm = smoothstep( uBand.w, uBand.w + .004, abs( vP.z ) ), b = vP.y;
          vec3 c = diffuseColor.rgb; c = mix( c, uStripe, smoothstep( uBand.x - .002, uBand.x, b ) * smoothstep( uBand.y + .002, uBand.y, b ) * ( 1. - arm ) );
          c = mix( c, uStripe2, smoothstep( uBand.x - .022, uBand.x - .02, b ) * smoothstep( uBand.x - .011, uBand.x - .013, b ) * ( 1. - arm ) );
          diffuseColor.rgb = mix( c, uCollar, col ); }` : `leather = mk.g; shiny = mk.b; diffuseColor.rgb = mix( mix( diffuseColor.rgb, uBelt, leather ), uMetal, shiny );`}
        diffuseColor.rgb *= mk.r * 1.5;
        { vec2 k = vU * vec2( 1500., 1500. ); float fade = 1. - smoothstep( .25, .8, max( fwidth( k.x ), fwidth( k.y ) ) ); ${kind === 'shirt' ? 'vec2 c = fract( vec2( k.x + .5 * step( 1., mod( k.y, 2. ) ), k.y ) ) - .5; diffuseColor.rgb *= 1. - fade * .2 * smoothstep( .3, .5, length( c ) );' : 'diffuseColor.rgb *= 1. - fade * ( 1. - leather ) * .14 * smoothstep( .3, .5, abs( fract( k.x + k.y ) - .5 ) );'} }`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix( mix( roughnessFactor, .42, leather ), .28, shiny );`).replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = shiny;`);
      if (kind === 'glove') f = f.replace('#include <map_fragment>', `diffuseColor.rgb *= .97 + .05 * fract( sin( dot( floor( vU * 900. ), vec2( 12.99, 78.23 ) ) ) * 43758.5 );`);
      f = f.replace('#include <aomap_fragment>', `#include <aomap_fragment>
        { float a = mix( 1., vAo, ${kind === 'eyes' ? '.35' : kind === 'hair' || kind === 'tail' ? '.75' : '.95'} ); vec3 bounce = pow( vec3( a ), ${skin ? 'vec3( .8, 1.1, 1.2 )' : 'vec3( 1.05 )'} );
          reflectedLight.indirectDiffuse *= bounce; reflectedLight.indirectSpecular *= a * a; reflectedLight.directDiffuse *= mix( vec3( 1. ), bounce, .4 ); reflectedLight.directSpecular *= smoothstep( .1, .6, a );
          ${cloth ? 'reflectedLight.indirectDiffuse += diffuseColor.rgb * pow( 1. - saturate( dot( normal, geometryViewDir ) ), 3. ) * .1 * a;' : ''} }`)
        .replace('#include <opaque_fragment>', `outgoingLight *= uGain; outgoingLight = mix( outgoingLight, 1. - exp( - ( outgoingLight - .7 ) / .3 ) * .3, step( .7, outgoingLight ) );
        #include <opaque_fragment>`);
      s.fragmentShader = f;
    };
    m.customProgramCacheKey = () => 'golf-' + kind; return m;
  }
  const lit = (o) => { const m = std(o); m.onBeforeCompile = (s) => { s.uniforms.uGain = gain; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGain;').replace('#include <opaque_fragment>', 'outgoingLight *= uGain;\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'golf-lit'; return m; };

  /* ----- painted pictures: cap, shoes ----- */
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const cTex = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; };
  const dark = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
  function bird(g, x, y, r) { g.beginPath(); g.moveTo(x - r, y + r * .15); g.quadraticCurveTo(x - r * .2, y - r * .1, x - r * .05, y - r * .9); g.quadraticCurveTo(x + r * .35, y - r * .5, x + r * .4, y - r * .05); g.quadraticCurveTo(x + r * .7, y - r * .25, x + r * 1.05, y); g.quadraticCurveTo(x + r * .75, y + r * .05, x + r * .6, y + r * .25); g.quadraticCurveTo(x + r * .1, y + r * .75, x - r * .55, y + r * .45); g.lineTo(x - r * 1.1, y + r * .6); g.closePath(); g.fill(); }
  function hatTex(W, flip) {
    const S = 1024, cv = canvas(S, S), g = cv.getContext('2d'); g.fillStyle = W.cap; g.fillRect(0, 0, S, S); const sd = g.createLinearGradient(0, 0, 0, 512); sd.addColorStop(0, 'rgba(255,255,255,.05)'); sd.addColorStop(1, 'rgba(0,0,0,.08)'); g.fillStyle = sd; g.fillRect(0, 0, S, 512);
    const stitch = (x0, y0, x1, y1) => { g.setLineDash([5, 4]); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.setLineDash([]); };
    if (W.logo !== 'bird') { for (let k = 0; k < 6; k++) { const x = (k / 6 * S + S / 12 * 0) % S; g.strokeStyle = dark(W.cap, .45); g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); g.strokeStyle = dark(W.cap, 1.6); g.lineWidth = 1.6; stitch(x - 7, 0, x - 7, 512); stitch(x + 7, 0, x + 7, 512); g.fillStyle = dark(W.cap, .35); g.strokeStyle = dark(W.cap, 1.5); g.beginPath(); g.ellipse(x + S / 12, 190, 7, 9, 0, 0, TAU); g.fill(); g.stroke(); } }
    g.strokeStyle = dark(W.cap, 1.5); g.lineWidth = 1.6; stitch(0, 498, S, 498);
    g.fillStyle = W.capTrim; const cx = 512; if (flip) { g.save(); g.translate(1024, 0); g.scale(-1, 1); } if (W.logo === 'bird') bird(g, cx, 418, 24); else { g.save(); g.translate(cx, 395); g.scale(.92, 1); g.font = '900 96px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 10; g.strokeStyle = dark(W.cap, .5); g.strokeText(W.logo, 0, 0); g.fillText(W.logo, 0, 0); g.restore(); } if (flip) g.restore();
    g.lineWidth = 1.5; for (let k = 0; k < 6; k++) { const y = 562 + k * 66; g.strokeStyle = dark(W.cap, 1.5); g.setLineDash([5, 4]); g.beginPath(); g.moveTo(20, y); g.lineTo(492, y); g.stroke(); g.setLineDash([]); } g.fillStyle = dark(W.cap, .8); g.fillRect(516, 530, 508, 494);
    if (W.file === 'boulder') { for (const x of [0, S]) { g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.ellipse(x, 455, 74, 175, 0, Math.PI, TAU); g.fill(); g.globalCompositeOperation = 'source-over'; } g.strokeStyle = dark(W.cap, 1.7); for (const x of [0, S]) { g.setLineDash([5, 4]); g.beginPath(); g.ellipse(x, 455, 82, 184, 0, Math.PI, TAU); g.stroke(); g.setLineDash([]); } g.fillStyle = dark(W.cap, .75); g.fillRect(0, 458, 90, 40); g.fillRect(S - 90, 458, 90, 40); g.fillStyle = '#c8a040'; g.fillRect(24, 456, 14, 44); }
    return cTex(cv);
  }
  function shoeTex(W) {
    const S = 1024, cv = canvas(S, S), g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(shoeM.image, 0, 0, S, S); const d = g.getImageData(0, 0, S, S), q = d.data, a = new THREE.Color(W.shoe), b = new THREE.Color(W.sole), l = new THREE.Color(W.lace), o = new THREE.Color();
    for (let i = 0; i < q.length; i += 4) { const sh = q[i] / 255 * 1.45, up = q[i + 1] / 255, k = q[i + 2] / 255; o.copy(b).lerp(a, up).lerp(l, k * up).convertLinearToSRGB(); const kk = lerp(1, up > .4 ? 1 : .5, k); const f = (x) => clamp(x * lerp(1, sh, up > .5 ? .85 : .6) * kk * 255, 0, 255); q[i] = f(o.r); q[i + 1] = f(o.g); q[i + 2] = f(o.b); }
    g.putImageData(d, 0, 0); return cTex(cv);
  }
  const twill = (() => { const S = 64, cv = canvas(S, S), g = cv.getContext('2d'), d = g.createImageData(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const h = Math.sin((x + y) / S * TAU * 8), i = (y * S + x) * 4; d.data[i] = 128 + h * 26; d.data[i + 1] = 128 + h * 26; d.data[i + 2] = 250; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(26, 26); t.anisotropy = aniso; return t; })();
  const rubber = (() => { const w = 64, h = 256, cv = canvas(w, h), g = cv.getContext('2d'); g.fillStyle = '#1a1b1e'; g.fillRect(0, 0, w, h); g.fillStyle = '#2b2d31'; for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) g.fillRect(x + (y / 8 % 2) * 4, y, 3, 3); g.fillStyle = '#d8dade'; g.fillRect(0, 246, w, 3); const t = cTex(cv); t.wrapS = THREE.RepeatWrapping; t.repeat.set(3, 1); return t; })();

  /* ================= clubs =================
     Local frame: origin at the top of the grip, shaft along -y. Heads are built flat on the ground in their own frame
     (x = toe, z = away from the target, y = up) and tilted to the angle the shaft makes at address. */
  const steel = lit({ color: 0xc9ced6, metalness: 1, roughness: .24, envMapIntensity: .8 }), satin = lit({ color: 0xb4b9c1, metalness: 1, roughness: .42, envMapIntensity: .7 }), black = lit({ color: 0x0c0d10, metalness: .2, roughness: .16, envMapIntensity: .5 }), graphite = lit({ color: 0x15171c, metalness: .3, roughness: .3, envMapIntensity: .5 }), gripM = lit({ map: rubber, roughness: .9, envMapIntensity: .15 }), faceM = lit({ color: 0x8b9098, metalness: .9, roughness: .5, envMapIntensity: .6 }), white = lit({ color: 0xf0f0f0, roughness: .4 }), red = lit({ color: 0xc62330, roughness: .35 });
  const add = (g, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  function headOf(kind, loft) {
    const g = new THREE.Group(), a = loft * Math.PI / 180;
    if (kind === 'driver' || kind === 'wood') {
      const k = kind === 'driver' ? 1 : .74, geo = new THREE.SphereGeometry(1, 48, 32), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const back = z > 0; const tz = back ? z * .092 : -Math.min(.026, -z * .06), ty = y > 0 ? y * .036 * (1 - .35 * Math.max(0, z)) : y * .024 * (1 - .25 * Math.max(0, z)); x = x * .062 * (1 - .24 * Math.max(0, z) ** 2) * (x < 0 ? .92 : 1.03); let zz = tz; if (!back) zz -= .006 * (1 - (x / .062) ** 2); zz += (ty) * Math.tan(a) * (back ? 0 : 1); p.setXYZ(i, x * k, (ty + .024) * k, zz * k); }
      geo.computeVertexNormals(); add(g, geo, black, .05 * k, .002, .012 * k);
      const face = new THREE.CircleGeometry(1, 32); const f = add(g, face, faceM, .05 * k, .029 * k, -.0225 * k); f.scale.set(.045 * k, .021 * k, 1); f.rotation.set(0, Math.PI, 0); f.rotation.x = a * .9;
      const ring = add(g, new THREE.TorusGeometry(1, .02, 8, 48, Math.PI), kind === 'driver' ? red : steel, .05 * k, .022 * k, .02 * k); ring.scale.set(.06 * k, .083 * k, .06 * k); ring.rotation.x = Math.PI / 2;
      add(g, new THREE.BoxGeometry(.004 * k, .001, .018 * k), white, .05 * k, .0605 * k, -.004);
      g.userData.neck = [.012 * k, .05 * k, .006];
    } else if (kind === 'iron') {
      // a cavity-back iron: sole wide, topline thin, toe high
      const s = new THREE.Shape(), w = loft > 45 ? 1.04 : 1; s.moveTo(-.006, .006); s.quadraticCurveTo(.03, -.004, .062 * w, .003); s.quadraticCurveTo(.08 * w, .008, .0805 * w, .028); s.quadraticCurveTo(.08 * w, .053 * w, .068 * w, .055 * w); s.quadraticCurveTo(.055, .055, .008, .031); s.quadraticCurveTo(-.004, .028, -.006, .006);
      const geo = new THREE.ExtrudeGeometry(s, { depth: .006, bevelEnabled: true, bevelThickness: .002, bevelSize: .002, bevelSegments: 3, curveSegments: 16 }), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i); p.setZ(i, (z > .004 ? z + .013 * sm(.026, .002, y) : z) + y * Math.tan(a)); } geo.computeVertexNormals(); add(g, geo, satin, 0, 0, -.004);
      for (let i = 0; i < 8; i++) { const y = .008 + i * .0042; add(g, new THREE.BoxGeometry(.05, .0009, .0009), graphite, .037, y, -.0061 + y * Math.tan(a)); }
      const cav = add(g, new THREE.BoxGeometry(.045, .017, .002), graphite, .04, .029, .0045 + .029 * Math.tan(a)); cav.rotation.x = a; g.userData.neck = [.0, .035, .0];
    } else {
      // a mallet putter with a white sight line
      const s = new THREE.Shape(); s.moveTo(-.05, 0); s.lineTo(.052, 0); s.quadraticCurveTo(.056, .03, .044, .05); s.quadraticCurveTo(0, .082, -.042, .05); s.quadraticCurveTo(-.054, .03, -.05, 0);
      const body = add(g, new THREE.ExtrudeGeometry(s, { depth: .016, bevelEnabled: true, bevelThickness: .003, bevelSize: .003, bevelSegments: 4, curveSegments: 20 }), graphite, .03, .024, .002); body.rotation.x = Math.PI / 2;
      add(g, new THREE.BoxGeometry(.108, .022, .008), satin, .031, .0135, .0); add(g, new THREE.BoxGeometry(.004, .001, .058), white, .03, .0275, .034); for (const d of [-.022, .022]) add(g, new THREE.BoxGeometry(.0022, .001, .046), white, .03 + d, .0275, .028);
      const n1 = add(g, new THREE.CylinderGeometry(.0052, .0052, .05, 12), satin, -.002, .05, .004); void n1; g.userData.neck = [-.002, .07, .004];
    }
    return g;
  }
  function makeClub(key, fit) {
    const [L0, , loft, kind] = CLUB[key], L = L0 * fit, g = new THREE.Group(), wood = kind === 'driver' || kind === 'wood', head = headOf(kind, loft), pivot = new THREE.Group();
    const grip = add(g, new THREE.CylinderGeometry(kind === 'putter' ? .0155 : .0138, kind === 'putter' ? .0125 : .0098, .27, 20, 8), gripM, 0, -.135, 0); grip.geometry.translate(0, 0, 0); add(g, new THREE.SphereGeometry(kind === 'putter' ? .0155 : .0138, 16, 8, 0, TAU, 0, Math.PI / 2), gripM, 0, 0, 0).scale.y = .35;
    pivot.position.y = -L; pivot.add(head); g.add(pivot); const shaft = add(g, new THREE.CylinderGeometry(.0074, wood ? .0046 : .005, 1, 14), wood ? graphite : steel); const hosel = add(g, new THREE.CylinderGeometry(.0068, .0075, 1, 14), wood ? black : satin), fer = add(g, new THREE.CylinderGeometry(.0062, .0068, .022, 14), black);
    g.userData = { key, L, kind, pivot, head, shaft, hosel, fer };
    // the shaft meets the head at its heel, whatever angle it leans at
    g.userData.lean = (tilt) => { pivot.rotation.z = -tilt; const n = new V3(...head.userData.neck).applyAxisAngle(Z, -tilt).add(pivot.position), from = new V3(0, -.268, 0), to = n.clone(), put = (o, a, b) => { o.position.copy(a).add(b).multiplyScalar(.5); o.scale.y = a.distanceTo(b); o.quaternion.setFromUnitVectors(Y, a.clone().sub(b).normalize()); }; const d = to.clone().sub(from).normalize(); put(shaft, from, to.clone().addScaledVector(d, -.03)); put(hosel, to.clone().addScaledVector(d, -.035), to.clone().addScaledVector(d, kind === 'putter' ? .0 : .028)); fer.position.copy(to).addScaledVector(d, -.045); fer.quaternion.copy(shaft.quaternion); };
    return g;
  }

  /* ================= bodies ================= */
  const AT = { Float32Array, Int8Array, Uint8Array, Uint16Array };
  async function create(who) {
    const W = WHO[who], [B, buf, skinT, hairT, eyeT, browT, lashT] = await Promise.all([j(base + W.file + '.json'), bin(base + W.file + '.bin'), tex((W.skin === 'e' ? base : shared) + 'skin-' + W.skin + '.jpg', 1), tex((W.hair === 'hairTail' ? base : shared) + W.hair + '.webp', 1), tex(shared + 'eye-' + W.eyes + '.webp', 1), tex((W.brows === 'brows2' ? base : shared) + W.brows + '.webp', 1), tex((W.lashes === 'lashes2' ? base : shared) + W.lashes + '.webp', 1)]);
    const A = {}; for (const [k, l] of Object.entries(B.layout)) A[k] = new AT[l.type](buf, l.off, l.len);
    const bones = B.bones, BI = Object.fromEntries(bones.map((b, i) => [b.name, i])), hv = n => new V3(...bones[BI[n]].head);
    const hairC = new THREE.Color(W.hairC), bc = hairC.clone().multiplyScalar(.5), own = [], T = t => { own.push(t); return t; }, col = c => ({ value: new THREE.Color(c) }), neck = hv('neck01'), sh = hv('upperarm01.R'), chestY = lerp(hv('spine02').y, neck.y, .36);
    const mask = { tMask: { value: wearM }, uBelt: col(W.belt), uMetal: col(W.metal) }, ns = k => new THREE.Vector2(k, k), hd = hv('head'), tail = { uTail: { value: new THREE.Vector4(0, 0, 0, 1) }, uTie: { value: new V3(hd.x - .135, hd.y + .06, 0) } };
    const mats = {
      skin: surface(std({ map: skinT, color: W.tint, normalMap: skinN, normalScale: ns(.5), roughness: W.rough, envMapIntensity: .32 }), 'skin', { tBeard: { value: beard }, uBeard: { value: new THREE.Vector4(bc.r, bc.g, bc.b, W.beard) } }),
      glove: surface(lit({ color: 0xf2f2f0, roughness: .62, normalMap: skinN, normalScale: ns(.9) }), 'glove'),
      shirt: surface(std({ color: W.shirt, normalMap: wearN, normalScale: ns(1), roughness: .82, side: THREE.DoubleSide, envMapIntensity: .22 }), 'shirt', { ...mask, uCollar: col(W.collar), uStripe: col(W.stripe), uStripe2: col(W.stripe2), uNeck: { value: new THREE.Vector4(neck.x, neck.y - .004, neck.z, .125) }, uBand: { value: new THREE.Vector4(chestY, chestY + .055, 0, Math.abs(sh.z) + .012) } }),
      trousers: surface(std({ color: W.trousers, normalMap: wearN, normalScale: ns(.8), roughness: .85, side: THREE.DoubleSide, envMapIntensity: .22 }), 'trousers', mask),
      shoes: surface(std({ map: T(shoeTex(W)), normalMap: shoeN, normalScale: ns(.8), roughness: .38, envMapIntensity: .4 }), 'shoes'), socks: surface(std({ color: W.sock, roughness: .95 }), 'socks'),
      hat: surface(std({ map: T(hatTex(W)), normalMap: twill, normalScale: ns(.35), roughness: .85, side: THREE.DoubleSide, alphaTest: .5, envMapIntensity: .2 }), 'hat'),
      hair: surface(std({ map: hairT, color: hairC.clone().multiply(new THREE.Color(1.6, 1.42, 1.28)), alphaTest: .3, side: THREE.DoubleSide, roughness: .5, envMapIntensity: .35, alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }), W.hair === 'hairTail' ? 'tail' : 'hair', tail),
      eyes: surface(std({ map: eyeT, roughness: .06, alphaTest: .3, envMapIntensity: .5 }), 'eyes'),
      brows: lit({ map: browT, color: hairC.clone().multiplyScalar(.7), transparent: true, depthWrite: false, roughness: .8, polygonOffset: true, polygonOffsetFactor: -1 }), lashes: lit({ map: lashT, color: 0x1a1210, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: .8 }),
      teeth: new THREE.MeshBasicMaterial({ color: 0xb9ac9a })
    };
    const joints = bones.map(b => { const o = new THREE.Bone(); o.name = b.name; return o; }); bones.forEach((b, i) => { if (b.parent < 0) joints[i].position.set(...b.head); else { const q = bones[b.parent].head; joints[i].position.set(b.head[0] - q[0], b.head[1] - q[1], b.head[2] - q[2]); joints[b.parent].add(joints[i]); } });
    const root = new THREE.Group(), man = new THREE.Group(); root.add(man); man.add(joints[0]); root.updateMatrixWorld(true); const skel = new THREE.Skeleton(joints), N = B.vertices, um = B.uvMax / 65535;
    const geometry = (names) => {
      const map = new Int32Array(N).fill(-1), list = [], index = [], geo = new THREE.BufferGeometry(); let g0 = 0; names.forEach((n, m) => { for (const v of A['t_' + n]) { if (map[v] < 0) { map[v] = list.length; list.push(v); } index.push(map[v]); } geo.addGroup(g0, index.length - g0, m); g0 = index.length; });
      const n = list.length, at = (C, k, fn, norm) => { const a = new C(n * k); list.forEach((v, i) => fn(a, i, v)); return new THREE.BufferAttribute(a, k, norm); };
      geo.setAttribute('position', at(Float32Array, 3, (a, i, v) => { for (let k = 0; k < 3; k++) a[i * 3 + k] = A.pos[v * 3 + k] * B.step + B.lo[k]; })); geo.setAttribute('normal', at(Int8Array, 4, (a, i, v) => { for (let k = 0; k < 3; k++) a[i * 4 + k] = A.nor[v * 4 + k]; }, true)); geo.setAttribute('uv', at(Float32Array, 2, (a, i, v) => { a[i * 2] = A.uv[v * 2] * um; a[i * 2 + 1] = A.uv[v * 2 + 1] * um; }));
      geo.setAttribute('ao', at(Uint8Array, 1, (a, i, v) => { a[i] = A.ao[v]; }, true)); geo.setAttribute('scalp', at(Uint8Array, 1, (a, i, v) => { a[i] = A.scalp[v]; }, true)); for (const [n2, s] of [['skinIndex', 'si'], ['skinWeight', 'sw']]) geo.setAttribute(n2, at(Uint8Array, 4, (a, i, v) => { for (let k = 0; k < 4; k++) a[i * 4 + k] = A[s][v * 4 + k]; }, s === 'sw')); geo.setIndex(index); return geo;
    };
    const mesh = (names, cast) => { const m = new THREE.SkinnedMesh(geometry(names), names.map(n => mats[n])); m.bind(skel, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; man.add(m); return m; };
    const mMain = mesh(['skin', 'glove', 'shirt', 'trousers', 'shoes', 'socks', 'hat', 'hair'], true), mFine = mesh(['eyes', 'brows', 'lashes', 'teeth'], false);
    const st = { who, W, root, man, joints, BI, mMain, mFine, mats, own, clubs: {}, club: null, cur: newPose(), from: newPose(), out: newPose(), face: { blink: 0, shout: 0, smile: 0, effort: 0, sad: 0, breathe: 0 }, seed: who * 1.7 + .4, hy: 0, hp: 0, first: true, fade: 1, act: '', look: new V3(0, 0, 0) };
    if (W.hair === 'hairTail') st.tail = { u: tail.uTail.value, q: new Q4() }; st.k = hv('upperleg01.R').y / ROOT.leg; st.fit = 1 + (st.k - 1) * .8; st.rest = hv; st.LEG = {}; st.ARM = {}; st.AX = {}; const dir = (a, b) => hv(b).sub(hv(a)).normalize();
    for (const s of ['L', 'R']) {
      st.LEG[s] = { hip: hv('upperleg01.' + s).sub(hv('root')), kn: hv('lowerleg01.' + s).sub(hv('upperleg01.' + s)), an: hv('foot.' + s).sub(hv('lowerleg01.' + s)), ay: hv('foot.' + s).y, fl: Math.abs(hv('toe2-1.' + s).x - hv('foot.' + s).x) };
      st.AX['arm' + s] = dir('upperarm01.' + s, 'lowerarm01.' + s); st.AX['fore' + s] = dir('lowerarm01.' + s, 'wrist.' + s); st.AX['thigh' + s] = dir('upperleg01.' + s, 'lowerleg01.' + s); st.AX['shin' + s] = dir('lowerleg01.' + s, 'foot.' + s);
      // the hand: fingers point along f, a runs from the index to the little finger, n comes out of the palm
      const f = hv('finger3-1.' + s).sub(hv('wrist.' + s)).normalize(), a = hv('finger5-1.' + s).sub(hv('finger2-1.' + s)); a.addScaledVector(f, -a.dot(f)).normalize(); const n = f.clone().cross(a).normalize(); if (n.y > 0) n.negate();
      st.ARM[s] = { a: hv('lowerarm01.' + s).distanceTo(hv('upperarm01.' + s)), b: hv('wrist.' + s).distanceTo(hv('lowerarm01.' + s)), f, a_: a, n, knuckle: hv('finger3-1.' + s).sub(hv('wrist.' + s)) };
      { const t1 = hv('finger1-1.' + s), to = hv('finger3-1.' + s).addScaledVector(n, .042).addScaledVector(f, -.012); st.ARM[s].fist = new Q4().setFromUnitVectors(hv('finger1-3.' + s).sub(t1).normalize(), to.sub(t1).normalize()); }
    }
    // fingers curl about the line across the knuckles
    st.curl = []; for (const s of ['L', 'R']) { const across = hv('finger5-1.' + s).sub(hv('finger2-1.' + s)).normalize(), mid = hv('finger3-2.' + s).sub(hv('finger3-1.' + s)), sg = across.clone().cross(mid).dot(st.ARM[s].n) > 0 ? 1 : -1; for (let f = 1; f <= 5; f++) for (let q = 1; q <= 3; q++) { let ax = across.clone(); if (f === 1) { const d = hv('finger1-3.' + s).sub(hv('finger1-1.' + s)).normalize(); ax = d.cross(across).cross(d).normalize().lerp(across, .4).normalize(); } st.curl.push({ j: joints[BI[`finger${f}-${q}.${s}`]], ax, f, q, s, sg }); } }
    return st;
  }

  /* ================= movement ================= */
  const newPose = () => { const a = Array.from({ length: NJ }, () => new Q4()); a.p = new V3(); a.club = new Q4(); a.grip = new V3(); return a; };
  const copyPose = (a, b) => { for (let k = 0; k < NJ; k++) a[k].copy(b[k]); a.p.copy(b.p); a.club.copy(b.club); a.grip.copy(b.grip); return a; };
  const mixPose = (a, b, t) => { for (let k = 0; k < NJ; k++) a[k].slerp(b[k], t); a.p.lerp(b.p, t); a.club.slerp(b.club, t); a.grip.lerp(b.grip, t); return a; };
  const rd = (m, o, q) => q.set(m[o] / 32767, m[o + 1] / 32767, m[o + 2] / 32767, m[o + 3] / 32767).normalize(), rp = (m, o, v) => v.set(m[o] / 1e4, m[o + 1] / 1e4, m[o + 2] / 1e4);
  const frame = (c, f, out) => { let o = c.off + f * STR; for (let k = 0; k < NJ; k++, o += 4) rd(motion, o, out[k]); rp(motion, o, out.p); rd(motion, o + 3, out.club); rp(motion, o + 7, out.grip); return out; };
  const S1 = newPose(), S2 = newPose(), S3 = newPose();
  // tau: 0 address, 1 top of the backswing, 2 impact, 3 finish
  function sample(name, tau, out) { const c = clips[name]; tau = clamp(tau, 0, 3); const i = Math.min(2, Math.floor(tau)), f = lerp(c.keys[i], c.keys[i + 1], tau - i), a = Math.min(c.n - 1, Math.floor(f)), b = Math.min(c.n - 1, a + 1); frame(c, a, out); mixPose(out, frame(c, b, S2), f - a); return out; }
  function idleAt(t, out) { let f = ((t * idle.fps) % idle.n + idle.n) % idle.n; const i = Math.floor(f), get = (k, o) => { let q = idle.off + k * (NJ * 4 + 3); for (let a = 0; a < NJ; a++, q += 4) rd(idleM, q, o[a]); rp(idleM, q, o.p); return o; }; get(i, out); return mixPose(out, get((i + 1) % idle.n, S2), f - i); }
  const ROOT = { leg: .9 }; { const b = Object.fromEntries((await j(base + 'pip.json')).bones.map(q => [q.name, q.head])); ROOT.leg = b['upperleg01.R'][1]; }

  const qa = new Q4(), qb = new Q4(), qc = new Q4(), tw = new Q4(), h1 = new Q4(), id = new Q4(), tv = new V3(), tv2 = new V3();
  const twist = (q, ax, out) => { const d = q.x * ax.x + q.y * ax.y + q.z * ax.z; out.set(ax.x * d, ax.y * d, ax.z * d, q.w); const l = out.length(); return l < 1e-5 ? out.identity() : out.normalize(); };
  const bone = (st, n) => st.joints[st.BI[n]];
  function split(st, q, ax, n1, n2, k) { twist(q, ax, tw); if (tw.w < 0) tw.set(-tw.x, -tw.y, -tw.z, -tw.w); h1.copy(id).slerp(tw, k); bone(st, n1).quaternion.copy(q).multiply(qc.copy(h1).invert()); bone(st, n2).quaternion.copy(h1); }
  const drop = (st, s, q, out) => { tv.copy(st.AX['arm' + s]).applyQuaternion(qa.copy(q)); return out.copy(rx((s === 'L' ? 1 : -1) * -.16 * sm(-.55, -.98, tv.y))); };   // hanging arms let the shoulders fall
  function drive(st, o) {                                                   // spread the 22 joint turns over the real skeleton
    const b = n => bone(st, n), half = (q, k, out) => out.copy(id).slerp(q, k);
    st.joints[0].position.copy(o.p); st.joints[0].quaternion.copy(o[0]);
    half(o[J.waist], .5, b('spine05').quaternion); half(o[J.waist], .5, b('spine04').quaternion); half(o[J.chest], .5, b('spine03').quaternion); half(o[J.chest], .5, b('spine02').quaternion); b('spine01').quaternion.copy(o[J.upper]);
    half(o[J.neck], .5, b('neck01').quaternion); half(o[J.neck], .5, b('neck02').quaternion); half(o[J.head], .5, b('neck03').quaternion); half(o[J.head], .5, b('head').quaternion);
    for (const s of ['L', 'R']) {
      const fall = drop(st, s, o[J['arm' + s]], new Q4()); b('clavicle.' + s).quaternion.copy(o[J['clav' + s]]).multiply(fall); const arm = fall.invert().multiply(o[J['arm' + s]]), sh = b('shoulder01.' + s).quaternion; half(arm, .34, sh); qa.copy(sh).invert().multiply(arm); split(st, qa, st.AX['arm' + s], 'upperarm01.' + s, 'upperarm02.' + s, .5);
      split(st, o[J['fore' + s]], st.AX['fore' + s], 'lowerarm01.' + s, 'lowerarm02.' + s, .6); b('wrist.' + s).quaternion.copy(o[J['hand' + s]]);
      split(st, o[J['thigh' + s]], st.AX['thigh' + s], 'upperleg01.' + s, 'upperleg02.' + s, .5); split(st, o[J['shin' + s]], st.AX['shin' + s], 'lowerleg01.' + s, 'lowerleg02.' + s, .5);
      b('foot.' + s).quaternion.copy(o[J['foot' + s]]); b('toe2-1.' + s).quaternion.copy(o[J['toe' + s]]);
    }
  }
  /* ----- legs: ankles go where they are told ----- */
  const wq = [new Q4(), new Q4(), new Q4(), new Q4()], SOLE = [[-.06, 0], [.11, 0], [.2, .012]], leg = () => ({ hip: new V3(), kn: new V3(), an: new V3(), low: 0, q1: new Q4(), q2: new Q4(), q3: new Q4() });
  function footOf(o, s, L, out) {
    const t = J['thigh' + s]; wq[0].copy(o[0]); out.q1.copy(wq[0]).multiply(o[t]); out.q2.copy(out.q1).multiply(o[t + 1]); out.q3.copy(out.q2).multiply(o[t + 2]);
    out.hip.copy(L.hip).applyQuaternion(wq[0]).add(o.p); out.kn.copy(L.kn).applyQuaternion(out.q1).add(out.hip); out.an.copy(L.an).applyQuaternion(out.q2).add(out.kn); let lo = 1e9; for (const [x, y] of SOLE) lo = Math.min(lo, out.an.y + tv.set(x, y - L.ay, 0).applyQuaternion(out.q3).y); out.low = lo; return out;
  }
  // a standing foot is flat on the ground: keep only the way it points
  const flat = (o, s, k) => { if (k <= 0) return; const t = J['thigh' + s]; wq[0].copy(o[0]).multiply(o[t]).multiply(o[t + 1]); wq[1].copy(wq[0]).multiply(o[t + 2]); tv.set(1, 0, 0).applyQuaternion(wq[1]); const y = ry(Math.atan2(-tv.z, tv.x)); wq[1].slerp(y, k); o[t + 2].copy(wq[0].invert()).multiply(wq[1]); o[J['toe' + s]].slerp(id, k); };
  const e1 = new V3(), e2 = new V3(), e3 = new V3(), dq = new Q4();
  function reach(o, s, L, f, target) {
    const t = J['thigh' + s], a = L.kn.length(), b = L.an.length(); e1.copy(target).sub(f.hip); const d = clamp(e1.length(), Math.abs(a - b) + .02, a + b - .002);
    const cur = Math.acos(clamp((a * a + b * b - f.hip.distanceToSquared(f.an)) / (2 * a * b), -1, 1)), want = Math.acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
    e2.copy(f.kn).sub(f.hip); e3.copy(f.an).sub(f.kn); const ax = e2.clone().cross(e3); if (ax.lengthSq() < 1e-5) ax.set(0, 0, -1).applyQuaternion(f.q1); ax.normalize(); dq.setFromAxisAngle(ax, cur - want);
    const q2 = dq.clone().multiply(f.q2), an = L.an.clone().applyQuaternion(q2).add(f.kn).sub(f.hip).normalize(), sw = new Q4().setFromUnitVectors(an, e1.normalize());
    const q1 = sw.clone().multiply(f.q1), q22 = sw.multiply(q2); o[t].copy(qa.copy(o[0]).invert()).multiply(q1); o[t + 1].copy(qa.copy(q1).invert()).multiply(q22); o[t + 2].copy(qa.copy(q22).invert()).multiply(f.q3);
  }
  /* ----- arms: wrists go where the club needs them ----- */
  const inMan = (st, n, out) => { bone(st, n).getWorldPosition(out); return st.man.worldToLocal(out); };
  const mq = new Q4(), rootQ = new Q4(); const worldQ = (st, n, out) => { let o = bone(st, n); out.identity(); while (o && o !== st.man) { out.premultiply(o.quaternion); o = o.parent; } return out; };
  const S = new V3(), E = new V3(), Wt = new V3(), pole = new V3(), dA = new V3(), dB = new V3(), Qa = new Q4(), Qf = new Q4(), Qh = new Q4(), Qs = new Q4();
  function posOf(st, n, out) { const chain = []; let o = bone(st, n); while (o && o !== st.man) { chain.push(o); o = o.parent; } out.set(0, 0, 0); for (const b of chain) out.applyQuaternion(b.quaternion).add(b.position); return out; }
  function armTo(st, s, target, handQ, k, swivel = 0) {
    const A = st.ARM[s]; posOf(st, 'upperarm01.' + s, S); posOf(st, 'lowerarm01.' + s, E); worldQ(st, 'shoulder01.' + s, Qs); worldQ(st, 'upperarm02.' + s, Qa); worldQ(st, 'lowerarm02.' + s, Qf); posOf(st, 'wrist.' + s, tv2); worldQ(st, 'wrist.' + s, Qh);
    Wt.copy(tv2).lerp(target, k); const d0 = Wt.distanceTo(S), d = clamp(d0, .12, A.a + A.b - .003); dA.copy(Wt).sub(S).normalize(); Wt.copy(S).addScaledVector(dA, d);
    const x = (A.a * A.a - A.b * A.b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, A.a * A.a - x * x)); pole.copy(E).sub(S); pole.addScaledVector(dA, -pole.dot(dA)); if (pole.lengthSq() < 1e-6) pole.set(0, -1, 0); pole.normalize(); if (swivel) pole.applyAxisAngle(dA, swivel);
    const el = S.clone().addScaledVector(dA, x).addScaledVector(pole, h);
    dB.copy(st.AX['arm' + s]).applyQuaternion(Qa); Qa.premultiply(qb.setFromUnitVectors(dB, tv.copy(el).sub(S).normalize())); dB.copy(st.AX['fore' + s]).applyQuaternion(Qf); Qf.premultiply(qb.setFromUnitVectors(dB, tv.copy(Wt).sub(el).normalize()));
    if (handQ) { Qh.slerp(handQ, k); qb.copy(Qf).invert().multiply(Qh); twist(qb, st.AX['fore' + s], tw); if (tw.w < 0) tw.set(-tw.x, -tw.y, -tw.z, -tw.w); h1.copy(id).slerp(tw, .8); Qf.multiply(h1); }       // the forearm turns with the hand
    qb.copy(Qs).invert().multiply(Qa); split(st, qb, st.AX['arm' + s], 'upperarm01.' + s, 'upperarm02.' + s, .5); qb.copy(Qa).invert().multiply(Qf); split(st, qb, st.AX['fore' + s], 'lowerarm01.' + s, 'lowerarm02.' + s, .75); bone(st, 'wrist.' + s).quaternion.copy(Qf).invert().multiply(Qh); return d0 - d;
  }
  /* How each hand holds the club, in the club's own frame: palms face each other, the little finger is nearest the top. */
  const basis = (x, y, z) => new Q4().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  const GRIP = { L: { at: -.07, slant: .85, roll: .25, out: .025, along: -.014, thumb: [.017, -.112, .008] }, R: { at: -.16, slant: .75, roll: .15, out: .025, along: -.014, thumb: [.018, -.205, -.012] } };
  function holdOf(st, s, putt) {
    const A = st.ARM[s], g = GRIP[s], sl = putt ? .7 : g.slant, f = new V3(-Math.cos(sl), -Math.sin(sl), 0), n = new V3(0, 0, s === 'L' ? 1 : -1), a = new V3().crossVectors(n, f), a0 = new V3().crossVectors(A.n, A.f);
    const q = basis(f, a, n).multiply(basis(A.f, a0, A.n).invert()).premultiply(ry(putt ? 0 : g.roll)); const kn = A.knuckle.clone().addScaledVector(A.n, g.out).addScaledVector(A.f, g.along).applyQuaternion(q);   // the point between fingers and palm that touches the shaft
    const p = new V3(0, g.at, 0).sub(kn);
    // the thumb lies along the shaft
    const w = st.rest('wrist.' + s), t1 = st.rest('finger1-1.' + s).sub(w), t3 = st.rest('finger1-3.' + s).sub(w), to = new V3(...g.thumb).sub(p).applyQuaternion(q.clone().invert());
    return { q, p, thumb: new Q4().setFromUnitVectors(t3.sub(t1).normalize(), to.sub(t1).normalize()) };
  }

  /* ================= one moment of a golfer =================
     s: { act: 'swing' | 'stand' | 'react', key: club, tau, pw, top, look: V3 in his frame or null, mood } */
  const G1 = leg(), G2 = leg(), legs = { L: G1, R: G2 }, home = { L: new V3(), R: new V3() };
  const hitDir = (st, out) => { out.copy(st.grip0).lerp(st.imp.grip, .35); out.z = lerp(st.grip0.z, st.imp.grip.z, .5) - .02; return out.sub(st.sole).normalize(); };      // which way the shaft points at impact
  function setup(st, key) {                                                 // where the ball sits for this club, and how much he bends to it
    if (st.key === key) return; st.key = key; const putt = CLUB[key][3] === 'putter';
    if (st.club) st.club.visible = false; st.club = st.clubs[key] || (st.clubs[key] = makeClub(key, st.fit)); if (!st.club.parent) st.man.add(st.club); st.club.visible = true; st.putt = putt; st.clip = putt ? 'putt' : 'swing'; st.hold = { L: holdOf(st, 'L', putt), R: holdOf(st, 'R', putt) };
    const L = CLUB[key][0] * st.fit, kind = CLUB[key][3]; sample(st.clip, 0, S1); S1.p.multiplyScalar(st.k); st.sink = Math.min(footOf(S1, 'L', st.LEG.L, legs.L).low, footOf(S1, 'R', st.LEG.R, legs.R).low); sample(st.clip, 0, S1); const g = S1.grip.clone().multiplyScalar(st.k), up = .105, away = putt ? .13 : .15;           // the recorded hands are 10 cm below the top of the club
    st.drop = putt ? .035 : clamp((1.13 - L) * .32, 0, .08); const lie = { driver: 58, wood: 58, iron: 63, putter: 72 }[kind] * Math.PI / 180, hy = Math.min(g.y - st.drop * 1.35 - (putt ? .02 : .055), (L - up) * Math.sin(lie)), hx = g.x + st.drop * .2 + away, l = L - up, out = Math.sqrt(Math.max(.02, l * l - hy * hy)); st.sole = new V3(hx + out, 0, g.z - CLUB[key][1] + .03); st.ball = st.sole.clone().add(tv.set({ driver: .05, wood: .037, iron: .037, putter: .03 }[kind], 0, { driver: -.052, wood: -.044, iron: -.03, putter: -.03 }[kind])); st.grip0 = new V3(hx, hy, g.z); st.up = up;
    const dir = st.grip0.clone().sub(st.sole).normalize(), q = new Q4().setFromUnitVectors(tv.set(0, 1, 0).applyQuaternion(S1.club), dir).multiply(S1.club); st.fix0 = q.clone().multiply(S1.club.clone().invert()); st.club.userData.lean(Math.atan2(dir.x < 0 ? -dir.x : dir.x, dir.y));
    S1.p.multiplyScalar(st.k); S1.p.y -= st.sink; st.home = {}; for (const s of ['L', 'R']) st.home[s] = footOf(S1, s, st.LEG[s], legs[s]).an.clone();
    st.bend = st.bend2 = 0; for (let n = 0; n < 24; n++) { const o = S3; swingPose(st, { tau: 0, top: 1 }, o); drive(st, o); let over = -1; const butt = tv.copy(st.grip0).addScaledVector(dir, up).clone(); for (const s of ['L', 'R']) { const h = st.hold[s]; e1.copy(h.p).applyQuaternion(q).add(butt); over = Math.max(over, e1.distanceTo(posOf(st, 'upperarm01.' + s, S)) - (st.ARM[s].a + st.ARM[s].b) * .985); } if (Math.abs(over) < .002) break; st.bend = clamp(st.bend + over * 1.1, -.12, .5); }
    st.bend2 = st.bend;
    for (let n = 0; n < 24; n++) {                                          // and the same for the moment of impact
      const o = S3; swingPose(st, { tau: 2, top: 1 }, o); st.imp = { grip: o.grip.clone(), club: o.club.clone() }; drive(st, o); hitDir(st, e2); const cl = new Q4().setFromUnitVectors(e1.set(0, 1, 0).applyQuaternion(o.club), e2).multiply(o.club), butt = st.sole.clone().addScaledVector(e2, L); let over = -1;
      for (const s of ['L', 'R']) { const h = st.hold[s]; e1.copy(h.p).applyQuaternion(cl).add(butt); over = Math.max(over, e1.distanceTo(posOf(st, 'upperarm01.' + s, S)) - (st.ARM[s].a + st.ARM[s].b) * .99); } if (over < 0) break; st.bend2 = clamp(st.bend2 + (over + .003) * 1.1, -.12, .7);
    } sample(st.clip, 2, S1); S1.p.multiplyScalar(st.k); S1.p.y -= st.sink; st.f2 = footOf(S1, 'R', st.LEG.R, legs.R).an.clone();
  }
  const bell = (x, c, w) => Math.max(0, 1 - Math.abs(x - c) / w) ** 2 * (3 - 2 * Math.max(0, 1 - Math.abs(x - c) / w));
  const cq = new Q4(), gp = new V3(), head = new V3(), tgt = new V3();
  function swingPose(st, s, o) {
    const back = clamp(s.top, 0, 1); if (s.tau < 1 || (s.tau === 1 && back >= .97)) sample(st.clip, s.tau, o); else if (s.tau < 2 && back < .97) { const u = s.tau - 1; sample(st.clip, 1 + lerp((1 - back) * .85, 1, u), o); sample(st.clip, back, S3); mixPose(S3, o, sm(0, .6, u)); copyPose(o, S3); } else sample(st.clip, s.tau, o);
    o.p.multiplyScalar(st.k); o.p.y -= st.sink; o.grip.multiplyScalar(st.k);
    // bend from the hips until the arms hang to the club: more for a short club, and held through the swing
    const b = lerp(st.bend, st.bend2, bell(s.tau, 2, 1)) * (1 - .55 * sm(2, 2.8, s.tau)); e1.copy(o.p); o[0].premultiply(qb.setFromAxisAngle(Z, -b * .62)); o.p.x -= b * .13; o.p.y -= b * .05; qb.setFromAxisAngle(Z, -b); o.grip.sub(e1).applyQuaternion(qb).add(o.p); o.club.premultiply(qb); for (const q of [J.waist, J.chest]) o[q].multiply(rz(-b * .19)); o[J.neck].multiply(rz(b * .3)); for (const q of [J.thighL, J.thighR]) o[q].premultiply(qb.setFromAxisAngle(Z, b * .62));
  }
  function update(st, s, dt, t) {
    setup(st, s.key || 'DR'); const o = st.out, m = { smile: 0, effort: 0, shout: 0, sad: 0, breathe: 0 }, swing = s.act === 'swing'; Object.assign(m, s.mood);
    if (s.act !== st.act) { if (st.act) { copyPose(st.from, st.last || o); st.fade = 0; } if (st.club && st.act) { st.c0 = { p: st.club.position.clone(), q: st.club.quaternion.clone() }; } st.act = s.act; st.fadeT = s.fade || .5; }
    if (s.snap) st.fade = 1;
    if (swing) { swingPose(st, s, o); m.effort = Math.max(m.effort, st.putt ? 0 : sm(1.1, 1.6, s.tau) * (1 - sm(2.2, 2.6, s.tau)) * s.pw); } else standPose(st, s, t, o, m); if (!swing && s.look) for (const q of [J.neck, J.head]) o[q].slerp(id, .7);
    if (st.fade < 1) { st.fade = Math.min(1, st.fade + dt / st.fadeT); const u = st.fade * st.fade * (3 - 2 * st.fade); copyPose(S1, st.from); mixPose(S1, o, u); copyPose(o, S1); }
    copyPose(st.last || (st.last = newPose()), o);
    // breathing, and a small waggle while waiting over the ball
    const br = Math.sin(t * 1.7 + st.seed * 9) * .011; o[J.upper].multiply(rz(br)); o[J.neck].multiply(rz(-br)); o[J.clavL].multiply(rx(br * .8)); o[J.clavR].multiply(rx(-br * .8));
    // feet: planted; the back heel comes up only as the recording lifts it after impact
    if (swing) { for (const q of ['L', 'R']) { flat(o, q, q === 'L' ? 1 - .5 * sm(2.2, 3, s.tau) : 1 - sm(1.9, 2.2, s.tau)); const f = footOf(o, q, st.LEG[q], legs[q]); tgt.copy(st.home[q]); if (q === 'R' && s.tau > 2) { tgt.x += f.an.x - st.f2.x; tgt.z += f.an.z - st.f2.z; } tgt.y = f.an.y - f.low; reach(o, q, st.LEG[q], f, tgt); } }
    else { flat(o, 'L', 1); flat(o, 'R', 1); const lo = Math.min(footOf(o, 'L', st.LEG.L, legs.L).low, footOf(o, 'R', st.LEG.R, legs.R).low); o.p.y -= lo; for (const q of ['L', 'R']) { const f = footOf(o, q, st.LEG[q], legs[q]); tgt.copy(f.an); tgt.y -= f.low; reach(o, q, st.LEG[q], f, tgt); } }
    // eyes: on the ball until it has gone, then after it
    let hy = 0, hp = 0; const eye = s.look && (!swing || s.tau < .3 || s.tau > 2.25) ? 1 : 0; if (eye) { qa.copy(o[0]).multiply(o[J.waist]).multiply(o[J.chest]).multiply(o[J.upper]).multiply(o[J.neck]).multiply(o[J.head]); tv.copy(s.look).sub(tv2.set(o.p.x + .1, st.W.eye || 1.6 * st.k, o.p.z)).normalize().applyQuaternion(qa.invert()); hy = clamp(Math.atan2(-tv.z, tv.x), -1.25, 1.25); hp = clamp(Math.atan2(tv.y, Math.hypot(tv.x, tv.z)), -.6, .5); }
    const hf = 1 - Math.exp(-dt * 7); st.hy += (hy - st.hy) * hf; st.hp += (hp - st.hp) * hf; dq.copy(ry(st.hy * .42)).multiply(rz(st.hp * .4)); o[J.neck].multiply(dq); o[J.head].multiply(dq);
    drive(st, o);
    if (swing) holdClub(st, s, o, t); else restClub(st, s, o, t);
    if (st.tail) { worldQ(st, 'head', Qs); e1.set(0, -1, 0).applyQuaternion(Qs.invert()); if (e1.x > .02) { e1.x = .02; e1.normalize(); } qb.setFromUnitVectors(e2.set(0, -1, 0), e1); st.tail.q.slerp(qb, 1 - Math.exp(-dt * 6)); st.tail.u.set(st.tail.q.x, st.tail.q.y, st.tail.q.z, st.tail.q.w); }    // the ponytail hangs down, a moment behind the head
    st.first = false; face(st, m, dt, t);
  }
  function holdClub(st, s, o, t) {
    // the club: turned as recorded, corrected so that it rests behind the ball at address and strikes it at impact
    const L = CLUB[st.key][0] * st.fit, u0 = s.tau - 1, a0 = s.tau < 1 ? 1 - sm(0, .5, s.tau) : (1 - sm(0, .5, s.top)) * (1 - sm(0, .6, u0)), a2 = bell(s.tau, 2, st.putt ? .9 : .55), top = sm(.45, 1, s.tau) * (1 - sm(1, 1.55, s.tau)) * sm(.45, 1, s.top), end = sm(2.35, 2.95, s.tau);
    cq.copy(o.club); gp.copy(o.grip); const axisP = tv.set(0, 1, 0).applyQuaternion(cq);
    if (!st.putt) { const lag = st.club.userData.kind === 'driver' ? .95 : .65; if (top) cq.premultiply(qb.setFromAxisAngle(e1.set(-.75, .2, -.62).normalize(), 0)).premultiply(qb.setFromAxisAngle(e1.set(1, 0, .12).normalize(), -lag * top)); if (end) cq.premultiply(qb.setFromAxisAngle(e1.set(.95, 0, -.25).normalize(), (.7 + .15 * s.pw) * end)); } void axisP;
    const pull = (w, G0) => { if (w <= 0) return; gp.lerp(G0, w); };
    pull(a0, st.grip0); if (a2 > 0) { hitDir(st, e1); const hit = e2.copy(st.sole).addScaledVector(e1, L - st.up); gp.addScaledVector(e3.copy(hit).sub(st.imp.grip), a2); }
    if (a0 > 0) { e1.set(0, 1, 0).applyQuaternion(cq); e2.copy(gp).sub(st.sole).normalize(); qb.setFromUnitVectors(e1, e2); cq.premultiply(qa.copy(id).slerp(qb, a0)); }
    if (a2 > 0) { e1.set(0, 1, 0).applyQuaternion(st.imp.club); hitDir(st, e2); qb.setFromUnitVectors(e1, e2); cq.premultiply(qa.copy(id).slerp(qb, a2)); }
    // never through the turf
    const butt = head.set(0, st.up, 0).applyQuaternion(cq).add(gp); e1.set(0, -L, 0).applyQuaternion(cq).add(butt); if (e1.y < .0) { const lift = -e1.y; butt.y += lift; }
    if (s.tau < .02) { const w = Math.sin(t * 1.1 + st.seed) * Math.max(0, Math.sin(t * .33)) * .012; butt.x += w * .3; }
    st.club.quaternion.copy(cq); let miss = 0; for (let k = 0; k < 2; k++) { for (const q of ['L', 'R']) { const h = st.hold[q]; tgt.copy(h.p).applyQuaternion(cq).add(butt); posOf(st, 'upperarm01.' + q, S); const over = tgt.distanceTo(S) - (st.ARM[q].a + st.ARM[q].b - .004); if (over > 0) { butt.addScaledVector(e2.copy(S).sub(tgt).normalize(), over); miss = Math.max(miss, over); } } } st.miss = miss;
    st.club.position.copy(butt); for (const q of ['R', 'L']) { const h = st.hold[q]; tgt.copy(h.p).applyQuaternion(cq).add(butt); armTo(st, q, tgt, Qg.copy(cq).multiply(h.q), 1); }
    fingers(st, 1, 1.12); for (const q of ['L', 'R']) { bone(st, 'finger1-1.' + q).quaternion.copy(st.hold[q].thumb); bone(st, 'finger1-2.' + q).quaternion.identity(); bone(st, 'finger1-3.' + q).quaternion.identity(); }
  }
  const Qg = new Q4();
  /* ----- between shots ----- */
  function standPose(st, s, t, o) { idleAt(t + st.seed * 5, o); o.p.multiplyScalar(st.k); o.club.identity(); }
  function restClub(st, s, o, t) {
    const L = CLUB[st.key][0] * st.fit; void t; // the club stands beside him like a cane, one hand on top
    const hx = .16, hz = .34 * st.k * st.k; cq.setFromUnitVectors(Y, e1.set(-.12, 1, -.10).normalize()); const butt = head.set(hx, 0, hz).addScaledVector(e1, L); if (st.fade < 1 && st.c0) { const u = sm(0, 1, st.fade); butt.lerpVectors(st.c0.p, tv2.copy(butt), u); cq.copy(qc.copy(st.c0.q).slerp(cq, u)); } st.club.quaternion.copy(cq); st.club.position.copy(butt);
    const h = st.hold.R; tgt.copy(h.p).applyQuaternion(cq).add(butt); armTo(st, 'R', tgt, Qg.copy(cq).multiply(h.q), 1); let fist = .3;
    // a good one: the free hand pumps the air
    if (s.cheer > .01) { const c = s.cheer, q = 'L', w = Math.sin(t * 8) * .5 + .5; posOf(st, 'upperarm01.L', S); tgt.copy(S).add(e2.set(.26, lerp(.05, .24, w), -.10)); const A = st.ARM.L, up = e1.set(-.15, 1, .05).normalize(), n = e3.set(-1, -.1, .1); n.addScaledVector(up, -n.dot(up)).normalize(); Qg.copy(basis(up, new V3().crossVectors(n, up), n)).multiply(basis(A.f, new V3().crossVectors(A.n, A.f), A.n).invert()); armTo(st, q, tgt, Qg, c); fist = lerp(.3, 1.1, c); }
    fingers(st, fist, 1); if (s.cheer > .01) { bone(st, 'finger1-1.L').quaternion.slerp(st.ARM.L.fist, s.cheer); for (const q of [2, 3]) bone(st, `finger1-${q}.L`).quaternion.identity(); } bone(st, 'finger1-1.R').quaternion.copy(st.hold.R.thumb);
  }
  const CURL = { 1: [.25, .3, .35], 2: [.95, 1.05, .7], 3: [1.1, 1.2, .75], 4: [1.15, 1.25, .8], 5: [1.15, 1.2, .8] };
  function fingers(st, l, r) { for (const h of st.curl) { const k = h.s === 'L' ? l : r; h.j.quaternion.setFromAxisAngle(h.ax, h.sg * CURL[h.f][h.q - 1] * k); } }
  function face(st, m, dt, t) {
    const F = st.face, e = 1 - Math.exp(-dt * 10), bt = (t + st.seed * 3) % (3.4 + st.seed * .6); F.blink = lerp(.06 + F.effort * .1 + F.smile * .12, 1, bt < .16 ? Math.sin(bt / .16 * Math.PI) : 0); for (const n of ['shout', 'smile', 'effort', 'sad', 'breathe']) F[n] += ((m[n] || 0) - F[n]) * e;
    for (const n of faceBones) { if (st.BI[n] == null) continue; const q = bone(st, n).quaternion.identity(); for (const k in F) { const u = FACE[k] && FACE[k][n]; if (u && F[k] > .01) q.multiply(qa.copy(id).slerp(u, F[k])); } }
    const ey = clamp(st.hy * .25, -.35, .35); for (const s of ['L', 'R']) bone(st, 'eye.' + s).quaternion.copy(ry(ey)).multiply(rz(clamp(st.hp * .3, -.25, .2)));
  }
  function remove(st) { st.root.parent && st.root.parent.remove(st.root); st.mMain.geometry.dispose(); st.mFine.geometry.dispose(); st.mMain.skeleton.dispose(); Object.values(st.mats).forEach(m => m.dispose()); st.own.forEach(t => t.dispose()); }
  function handed(st, left) { if (st.left === left) return; st.left = left; const m = st.mats.hat; if (!st.hats) st.hats = [m.map]; if (left && !st.hats[1]) st.own.push(st.hats[1] = hatTex(st.W, true)); m.map = st.hats[left ? 1 : 0]; }     // a left-hander is mirrored, the letter on the cap is not
  const all = {}; const person = (i) => all[i] || (all[i] = create(i));
  return { person, update, handed, remove, clips, gain, clock, setup, WHO, CLUB, env };
}
