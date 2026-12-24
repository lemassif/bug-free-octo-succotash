/* The realistic players in Super Strikers: bodies, kits and movement.
   soccer3d.js draws the stadium and calls this for the ten players.

   - Bodies come from soccer/body.bin (tools/build-soccer-body.js): one athletic adult with "morphs"
     that are mixed so every player has his own face, build and height.
   - Movement comes from soccer/motion.bin (tools/build-soccer-motion.js): motion capture of real people
     running, kicking and flipping, blended with a few hand-made moves (tackle, dive, celebrations).
     On top of that feet are planted on the grass, players lean into turns, watch the ball, blink,
     breathe and shout.
   Frame: x = where he faces, y = up, z = his right. Angles are radians. */
import * as THREE from './three.module.min.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const V3 = THREE.Vector3, Q4 = THREE.Quaternion, X = new V3(1, 0, 0), Y = new V3(0, 1, 0), Z = new V3(0, 0, 1);
const rx = a => new Q4().setFromAxisAngle(X, a), ry = a => new Q4().setFromAxisAngle(Y, a), rz = a => new Q4().setFromAxisAngle(Z, a);
const J = { hips: 0, waist: 1, chest: 2, upper: 3, neck: 4, head: 5, clavL: 6, armL: 7, foreL: 8, handL: 9, clavR: 10, armR: 11, foreR: 12, handR: 13, thighL: 14, shinL: 15, footL: 16, toeL: 17, thighR: 18, shinR: 19, footR: 20, toeR: 21 }, NJ = 22;

export async function loadPlayers(renderer, base = './soccer/', extra = {}) {
  const j = u => fetch(base + u).then(r => { if (!r.ok) throw new Error(u); return r.json(); }), bin = u => fetch(base + u).then(r => { if (!r.ok) throw new Error(u); return r.arrayBuffer(); });
  const loader = new THREE.TextureLoader(), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const tex = (n, srgb) => loader.loadAsync(base + n).then(t => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; return t; });
  const HAIR = ['hairCrop', 'hairMessy', 'hairSwept', 'hairSlick'].concat(extra.hair || []), EYES = ['brown', 'darkbrown', 'blue', 'green'];
  const [body, bbuf, mot, mbuf, skinN, shirtN, shirtS, shortsN, shortsS, bootM, bootN, brows, lashes, beard, scalpB, ...rest] = await Promise.all([j('body.json'), bin('body.bin'), j('motion.json'), bin('motion.bin'),
    tex('skin-n.webp'), tex('shirt-n.webp'), tex('shirt-s.webp'), tex('shorts-n.webp'), tex('shorts-s.webp'), tex('boot-m.webp'), tex('boot-n.webp'), tex('brows.webp', 1), tex('lashes.webp', 1), tex('beard.webp'), bin('scalp.bin'),
    ...['a', 'b', 'c', 'd'].map(k => tex('skin-' + k + '.jpg', 1)), ...HAIR.map(h => tex(h + '.webp', 1)), ...EYES.map(e => tex('eye-' + e + '.webp', 1))]);
  const skins = rest.slice(0, 4), hairT = Object.fromEntries(HAIR.map((h, i) => [h, rest[4 + i]])), eyeT = rest.slice(4 + HAIR.length);
  const AT = { Float32Array, Int16Array, Uint8Array, Uint16Array }, A = {}; for (const [k, l] of Object.entries(body.layout)) A[k] = new AT[l.type](bbuf, l.off, l.len);
  const scalp = new Uint8Array(scalpB), SKIN = body.parts.skin;
  const motion = new Int16Array(mbuf), bones = body.bones, BI = Object.fromEntries(bones.map((b, i) => [b.name, i])), clips = mot.clips;

  /* ================= bodies ================= */
  const env = (() => {   // what shiny things reflect: sky above, pitch below, the stands round the edge, a bright sun
    const s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 32, 24), c = [], p = g.attributes.position, col = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10; if (y > .32) col.setRGB(.42, .66, 1.05).lerp(new THREE.Color(.2, .42, .9), (y - .32) / .68); else if (y > .02) col.setRGB(.34, .36, .42); else col.setRGB(.17, .22, .12); c.push(col.r, col.g, col.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const sun = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(26, 23, 18) })); sun.position.set(-3, 7.7, 3.9); s.add(sun);
    const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(s, .03).texture; pm.dispose(); return t;
  })();
  const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ envMap: env, envMapIntensity: .55, metalness: 0 }, o));
  /* Every surface knows how much open sky it sees (baked into the body file), so armpits, collars and the gaps between
     fingers fall into soft shade. On top of that:
     - skin: light passes a little way in, so the edge of a shadow is soft and red rather than hard and grey; beards grow; sweat shines
     - cloth: a fine knit up close, a soft sheen at grazing angles, and air that fills the shirt and shorts at speed */
  const clock = { value: 0 };
  function surface(m, kind, u = {}) {
    const skin = kind === 'skin', glove = kind === 'glove', cloth = kind === 'shirt' || kind === 'shorts' || kind === 'socks', loose = kind === 'shirt' || kind === 'shorts';
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u, { uClock: clock });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute float ao; varying float vAo; varying vec2 vU; uniform float uClock; ${loose ? 'uniform vec4 uAir;' : ''}${skin ? 'attribute float scalp; varying float vScalp;' : ''}${glove ? 'uniform vec3 uWrist; varying vec3 vG;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>
        vAo = ao; vU = uv; ${skin ? 'vScalp = scalp;' : ''}${glove ? 'vG = vec3( distance( vec3( position.xy, abs( position.z ) ), uWrist ), objectNormal.y, position.x );' : ''}
        ${loose ? `{ float low = ${kind === 'shirt' ? 'smoothstep( .3, .0, abs( position.y / uAir.w - .6 ) / .5 ) * step( abs( position.z ), .2 * uAir.w )' : 'smoothstep( .54, .36, position.y / uAir.w )'};
          float w = sin( uClock * 19. + position.y * 26. + position.z * 17. + uAir.y ) * .5 + .5, back = max( 0., -objectNormal.x );
          transformed += objectNormal * low * uAir.x * ( ${kind === 'shirt' ? '.004 + .022 * back' : '.005 + .012 * back'} ) * ( .45 + .75 * w ); }` : ''}`);
      let f = s.fragmentShader.replace('#include <common>', `#include <common>
        varying float vAo; varying vec2 vU; ${glove ? 'varying vec3 vG; uniform vec3 uCuff;' : ''}${skin ? 'varying float vScalp; uniform sampler2D tBeard; uniform vec4 uBeard; uniform float uSweat;' : ''}`);
      if (skin) f = f.replace('#include <map_fragment>', `#include <map_fragment>
        vec2 hc = vU * vec2( 1500., 1500. ); float speck = mix( fract( sin( dot( floor( hc ), vec2( 12.99, 78.23 ) ) ) * 43758.5 ), .5, smoothstep( .3, 1., max( fwidth( hc.x ), fwidth( hc.y ) ) ) ); float hairs = max( texture2D( tBeard, vU ).r * uBeard.a, clamp( vScalp * ( .8 + .55 * speck ), 0., .9 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, uBeard.rgb * ( .6 + .6 * diffuseColor.rgb ), hairs );`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix( roughnessFactor - uSweat * .16, .8, hairs );`)
        .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
        void RE_Direct_Skin( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
          RE_Direct_Physical( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
          float nl = dot( geometryNormal, directLight.direction ); vec3 wrap = vec3( .42, .2, .13 );
          vec3 soft = max( vec3( 0. ), ( nl + wrap ) / ( 1. + wrap ) ) - max( nl, 0. );
          reflectedLight.directDiffuse += max( vec3( 0. ), soft ) * directLight.color * BRDF_Lambert( material.diffuseColor ) * .8;
        }
        #undef RE_Direct
        #define RE_Direct RE_Direct_Skin`);
      if (glove) f = f.replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb = vG.x < .035 ? uCuff : vG.y < -.25 ? vec3( .035, .037, .045 ) : mix( diffuseColor.rgb, uCuff, smoothstep( .062, .066, vG.x ) * smoothstep( .1, .096, vG.x ) );`);
      if (cloth) f = f.replace('#include <map_fragment>', `#include <map_fragment>
        { vec2 k = vU * ${kind === 'socks' ? 'vec2( 90., 160. )' : 'vec2( 520., 260. )'}; float fade = 1. - smoothstep( .25, .8, max( fwidth( k.x ), fwidth( k.y ) ) ); vec2 c = fract( vec2( k.x + .5 * step( 1., mod( k.y, 2. ) ), k.y ) ) - .5; diffuseColor.rgb *= 1. - fade * .3 * smoothstep( .3, .5, length( c ) ); }`);
      f = f.replace('#include <aomap_fragment>', `#include <aomap_fragment>
        { float a = mix( 1., vAo, ${kind === 'eyes' ? '.35' : kind === 'hair' ? '.75' : '.95'} ); vec3 bounce = pow( vec3( a ), ${skin ? 'vec3( .8, 1.1, 1.2 )' : 'vec3( 1.05 )'} );
          reflectedLight.indirectDiffuse *= bounce; reflectedLight.indirectSpecular *= a * a; reflectedLight.directDiffuse *= mix( vec3( 1. ), bounce, .4 ); reflectedLight.directSpecular *= smoothstep( .1, .6, a );
          ${cloth ? 'reflectedLight.indirectDiffuse += diffuseColor.rgb * pow( 1. - saturate( dot( normal, geometryViewDir ) ), 3. ) * .22 * a;' : ''} }`);
      s.fragmentShader = f;
    };
    m.customProgramCacheKey = () => 'sc-' + kind; return m;
  }

  const TONES = [[0, '#fff1e6'], [1, '#f6dcc4'], [2, '#e2b48e'], [3, '#ffdcc4', 2.1], [3, '#ffe2d2', 1.5], [0, '#ffffff']];   // sheet, tint: matches the six skin colours in soccer.html
  const RACE = [[.0, .1, .9], [.1, .3, .6], [.35, .35, .3], [.85, .05, .1], [1, 0, 0], [0, 0, 1]];
  const FACES = [[.8, 0, 0, .2], [0, .9, 0, 0], [0, 0, 1, 0], [0, 0, 0, .9], [.5, .5, 0, 0], [.4, 0, .5, 0], [0, .5, 0, .5], [-.3, 0, .6, .5], [.9, -.3, 0, .4], [0, .6, .5, 0]];
  const BEARDS = [.0, .95, .16, .0, .62, .2, .0, .8, .0, .4];      // clean shaven, stubble or a full beard
  function look(p) {      // who he is: the same every time for the same shirt
    if (p.look) return Object.assign({ w: {}, hair: 'hairCrop', eyes: 0, height: 1.8, tone: 0, blink: 1, beard: 0 }, p.look);
    const s = p.team * 5 + p.i, tone = (p.team * 5 + p.i * 3 + 1) % 6, r = (k) => { const v = Math.sin(s * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
    const w = { african: RACE[tone][0], asian: RACE[tone][1], caucasian: RACE[tone][2], bulk: (p.role === 'GK' ? .5 : lerp(-.6, .5, r(1))), legs: 0, faceA: FACES[s][0], faceB: FACES[s][1], faceC: FACES[s][2], faceD: FACES[s][3] };
    let hair = tone >= 3 && tone < 5 ? ['buzz', 'hairCrop', 'buzz'][s % 3] : ['hairMessy', 'hairCrop', 'hairSwept', 'hairSlick'][s % 4], eyes = tone >= 2 && tone < 5 ? 1 : [0, 2, 3, 0][s % 4], height = p.role === 'GK' ? 1.89 : lerp(1.73, 1.86, r(2));
    if (p.big) { w.legs = 1.5; w.bulk = .45; height = 1.82; }
    return { w, hair, eyes, height, tone, blink: r(3) * 4, beard: p.big ? 0 : BEARDS[s] };
  }

  /* ----- kits, painted on the shirt and shorts' own layouts ----- */
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const cTex = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; };
  const dark = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
  function shirtTex(c, trim, num, p) {
    const W = 1024, H = 512, cv = canvas(W, H), g = cv.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, W, H);
    g.globalAlpha = .1; g.fillStyle = '#000'; for (let x = 0; x < W; x += 26) g.fillRect(x, 0, 13, H); g.globalAlpha = 1;             // tone-on-tone stripes in the weave
    g.fillStyle = trim;                                                                                                             // side panels, hem and sleeve cuffs
    for (const [x0, x1] of [[.008, .03], [.318, .345], [.402, .42], [.644, .664]]) g.fillRect(x0 * W, .4 * H, (x1 - x0) * W, H * .62);
    g.fillRect(0, .915 * H, W * .68, H * .02);
    g.lineWidth = H * .035; g.strokeStyle = trim; for (const y of [.545, .935]) { g.beginPath(); g.moveTo(.69 * W, (y + .005) * H); g.quadraticCurveTo(.81 * W, (y - .075) * H, .945 * W, (y + .005) * H); g.stroke(); }
    g.lineWidth = H * .045; g.beginPath(); g.ellipse(.178 * W, .045 * H, .047 * W, .125 * H, 0, 0, Math.PI); g.stroke(); g.beginPath(); g.moveTo(.47 * W, .095 * H); g.quadraticCurveTo(.532 * W, .15 * H, .595 * W, .095 * H); g.stroke();
    g.fillStyle = num; g.textAlign = 'center'; g.textBaseline = 'middle';
    const put = (s, x, y, h, wmax, sp) => { g.save(); g.translate(x * W, y * H); g.scale(.8, 1); g.font = '900 ' + Math.round(h * H) + 'px "Arial Narrow", "Helvetica Neue", Arial, sans-serif'; if ('letterSpacing' in g) g.letterSpacing = sp || '0px'; g.fillText(s, 0, 0, wmax * W); g.restore(); };
    put(p.name, .532, .3, .085, .2, '3px'); put(String(p.num), .532, .53, .36, .17); put(String(p.num), .185, .47, .15, .08);
    const bx = .228 * W, by = .37 * H, r = .034 * H;                                                                                 // a small crest over the heart
    g.fillStyle = num; g.beginPath(); g.moveTo(bx - r, by - r); g.lineTo(bx + r, by - r); g.lineTo(bx + r, by + r * .3); g.quadraticCurveTo(bx + r * .8, by + r * 1.2, bx, by + r * 1.6); g.quadraticCurveTo(bx - r * .8, by + r * 1.2, bx - r, by + r * .3); g.fill();
    g.fillStyle = c; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU - Math.PI / 2, q = r * (k % 2 ? .28 : .66); g.lineTo(bx + Math.cos(a) * q, by + r * .1 + Math.sin(a) * q); } g.fill();
    g.globalCompositeOperation = 'multiply'; g.globalAlpha = .55; g.drawImage(shirtS.image, 0, 0, W, H); return cTex(cv);
  }
  function shortsTex(c, trim) { const W = 512, H = 256, cv = canvas(W, H), g = cv.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, W, H); g.fillStyle = trim; g.fillRect(.36 * W, 0, .035 * W, H); g.fillRect(0, 0, .03 * W, H); g.fillRect(.72 * W, 0, .05 * W, H); g.globalCompositeOperation = 'multiply'; g.globalAlpha = .55; g.drawImage(shortsS.image, 0, 0, W, H); return cTex(cv); }
  const rib = (() => { const W = 256, H = 256, cv = canvas(W, H), g = cv.getContext('2d'); for (let x = 0; x < W; x++) { const k = Math.cos(x / W * TAU * 32); g.fillStyle = `rgb(${128 + k * 34 | 0},128,250)`; g.fillRect(x, 0, 1, H); } const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.anisotropy = aniso; return t; })();
  function sockTex(c, trim) { const W = 64, H = 256, cv = canvas(W, H), g = cv.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, W, H); g.fillStyle = trim; g.fillRect(0, 12, W, 12); g.fillRect(0, 34, W, 8); const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, 'rgba(0,0,0,.25)'); s.addColorStop(.04, 'rgba(0,0,0,0)'); s.addColorStop(.85, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,.4)'); g.fillStyle = s; g.fillRect(0, 0, W, H); const t = cTex(cv); t.wrapS = THREE.RepeatWrapping; return t; }
  function bootTex(c, flash) {
    const S = 512, cv = canvas(S, S), g = cv.getContext('2d'); g.drawImage(bootM.image, 0, 0, S, S); const d = g.getImageData(0, 0, S, S), a = new THREE.Color(c), b = new THREE.Color(flash), q = d.data, o = new THREE.Color();
    for (let i = 0; i < q.length; i += 4) { const m = q[i] / 255, sh = q[i + 1] / 255, k = q[i + 2] / 255; o.copy(b).lerp(a, m).convertLinearToSRGB(); const f = (x) => clamp(lerp(x, .07, k) * sh * 255, 0, 255); q[i] = f(o.r); q[i + 1] = f(o.g); q[i + 2] = f(o.b); }
    g.putImageData(d, 0, 0); return cTex(cv);
  }

  const N = body.vertices, NB = bones.length;
  function shape(w, scale, big) {       // every vertex and joint of this one player
    const P = new Float32Array(N * 3), H = bones.map(b => b.head.slice()); P.set(A.pos);
    body.morphs.forEach((m, k) => { const f = w[m.name]; if (!f) return; const d = A['m_' + m.name], s = m.scale * f; for (let i = 0; i < N * 3; i++) P[i] += d[i] * s; bones.forEach((b, i) => { for (let a = 0; a < 3; a++) H[i][a] += b.dHead[k][a] * f; }); });
    let lo = 1e9; const st = body.parts.studs; for (let i = st.v0; i < st.v0 + st.vn; i++) lo = Math.min(lo, P[i * 3 + 1]);
    let hi = 0; const sk = body.parts.skin; for (let i = sk.v0; i < sk.v0 + sk.vn; i++) hi = Math.max(hi, P[i * 3 + 1]);
    const s = scale / (hi - lo); for (let i = 0; i < N; i++) { P[i * 3] *= s; P[i * 3 + 1] = (P[i * 3 + 1] - lo) * s; P[i * 3 + 2] *= s; } H.forEach(h => { h[0] *= s; h[1] = (h[1] - lo) * s; h[2] *= s; });
    void big; return { P, H };
  }
  function geometry(P, names, mats, hair) {   // the named parts, one draw group each
    const map = new Int32Array(N).fill(-1), list = [], index = [], geo = new THREE.BufferGeometry(); let g0 = 0;
    names.forEach((n, m) => { for (const v of A['t_' + n]) { if (map[v] < 0) { map[v] = list.length; list.push(v); } index.push(map[v]); } if (mats) { geo.addGroup(g0, index.length - g0, mats[m]); g0 = index.length; } });
    const n = list.length, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), ao = new Uint8Array(n), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), acc = new Map(), nor = new Float32Array(n * 3);
    list.forEach((v, i) => { for (let k = 0; k < 3; k++) pos[i * 3 + k] = P[v * 3 + k]; ao[i] = A.ao[v]; uv[i * 2] = A.uv[v * 2]; uv[i * 2 + 1] = A.uv[v * 2 + 1]; for (let k = 0; k < 4; k++) { si[i * 4 + k] = A.si[v * 4 + k]; sw[i * 4 + k] = A.sw[v * 4 + k]; } });
    const weld = list.map(v => { const w = A.weld[v]; let a = acc.get(w); if (!a) acc.set(w, a = [0, 0, 0]); return a; });
    for (let t = 0; t < index.length; t += 3) { const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3], ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (let k = 0; k < 3; k++) { const o = weld[index[t + k]]; o[0] += nx; o[1] += ny; o[2] += nz; } }
    weld.forEach((o, i) => { const L = Math.hypot(...o) || 1; for (let k = 0; k < 3; k++) nor[i * 3 + k] = o[k] / L; });
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('ao', new THREE.BufferAttribute(ao, 1, true));
    if (hair != null) { const sc = new Uint8Array(n); list.forEach((v, i) => { if (v >= SKIN.v0 && v < SKIN.v0 + SKIN.vn) sc[i] = scalp[hair * SKIN.vn + v - SKIN.v0]; }); geo.setAttribute('scalp', new THREE.BufferAttribute(sc, 1, true)); } geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); geo.setIndex(index); return geo;
  }

  /* ================= movement ================= */
  const frameQ = (c, f, out) => { let o = c.off + f * (NJ * 4 + 3); for (let k = 0; k < NJ; k++, o += 4) out[k].set(motion[o] / 32767, motion[o + 1] / 32767, motion[o + 2] / 32767, motion[o + 3] / 32767); out.p.set(motion[o] / 1e4, motion[o + 1] / 1e4, motion[o + 2] / 1e4); return out; };
  const newPose = () => { const a = Array.from({ length: NJ }, () => new Q4()); a.p = new V3(); return a; };
  const copyPose = (a, b) => { for (let k = 0; k < NJ; k++) a[k].copy(b[k]); a.p.copy(b.p); return a; };
  const mixPose = (a, b, t) => { for (let k = 0; k < NJ; k++) a[k].slerp(b[k], t); a.p.lerp(b.p, t); return a; };
  const S1 = newPose(), S2 = newPose();
  function sample(name, t, out) { const c = clips[name]; let f = t * c.fps; if (c.loop) f = ((f % c.n) + c.n) % c.n; else f = clamp(f, 0, c.n - 1.001); const i = Math.floor(f), k = c.loop ? (i + 1) % c.n : Math.min(i + 1, c.n - 1); frameQ(c, i, out); frameQ(c, k, S2); for (let q = 0; q < NJ; q++) out[q].normalize(); mixPose(out, S2, f - i); return out; }
  const dirRest = (a, b) => new V3(...bones[BI[b]].head).sub(new V3(...bones[BI[a]].head)).normalize(), DOWN = new V3(0, -1, 0);
  const R0 = {}; for (const s of ['L', 'R']) { R0['arm' + s] = new Q4().setFromUnitVectors(dirRest('upperarm01.' + s, 'lowerarm01.' + s), DOWN); R0['fore' + s] = new Q4().setFromUnitVectors(dirRest('lowerarm01.' + s, 'wrist.' + s), DOWN); R0['thigh' + s] = new Q4().setFromUnitVectors(dirRest('upperleg01.' + s, 'lowerleg01.' + s), DOWN); R0['shin' + s] = new Q4().setFromUnitVectors(dirRest('lowerleg01.' + s, 'foot.' + s), DOWN); }
  const HIP0 = bones[BI['upperleg01.R']].head[1], ROOT0 = bones[BI.root].head[1];

  /* A hand-made pose from joint angles. Thighs and arms swing forward +, Ta/Aa spread them to the side, K and E bend knees and
     elbows, F points the toes, lean tips the trunk forward, roll/pitch/yaw turn the whole body (roll + to his right, pitch + backwards). */
  const P0 = { y: .97, roll: 0, pitch: 0, yaw: 0, lean: .06, side: 0, twist: 0, nod: 0, look: 0, lT: 0, rT: 0, lTa: .05, rTa: .05, lTw: .12, rTw: .12, lK: .06, rK: .06, lF: 0, rF: 0, lA: 0, rA: 0, lAa: .14, rAa: .14, lE: .25, rE: .25, lAw: 0, rAw: 0, lH: 0, rH: 0, fwd: 0 };
  const qa = new Q4(), qb = new Q4();
  function handPose(o, out) {
    out[J.hips].copy(ry(o.yaw)).multiply(rx(o.roll)).multiply(rz(o.pitch));
    const third = ry(o.twist / 3).multiply(rx(o.side / 3)).multiply(rz(-o.lean / 3)); out[J.waist].copy(third); out[J.chest].copy(third); out[J.upper].copy(third);
    out[J.neck].copy(ry(o.look / 2)).multiply(rz((o.lean * .5 - o.nod) / 2)); out[J.head].copy(out[J.neck]);
    for (const s of ['L', 'R']) {
      const l = s === 'L', k = l ? 'l' : 'r', d = l ? 1 : -1;
      const lift = clamp((o[k + 'Aa'] - 1.1) / 1.6, 0, 1) + clamp((o[k + 'A'] - 1.4) / 1.8, 0, 1); out[J['clav' + s]].copy(rx(d * .42 * Math.min(1, lift)));      // the shoulder rises with a lifted arm
      const arm = rx(d * o[k + 'Aa']).multiply(rz(o[k + 'A'])).multiply(ry(d * o[k + 'Aw'])); out[J['arm' + s]].copy(out[J['clav' + s]]).invert().multiply(arm).multiply(R0['arm' + s]);
      out[J['fore' + s]].copy(qa.copy(R0['arm' + s]).invert()).multiply(rz(o[k + 'E'])).multiply(R0['fore' + s]); out[J['hand' + s]].copy(qa.copy(R0['fore' + s]).invert()).multiply(rz(o[k + 'H'])).multiply(R0['fore' + s]);
      const th = rx(d * o[k + 'Ta']).multiply(rz(o[k + 'T'])).multiply(ry(d * o[k + 'Tw'])); out[J['thigh' + s]].copy(th).multiply(R0['thigh' + s]);
      out[J['shin' + s]].copy(qa.copy(R0['thigh' + s]).invert()).multiply(rz(-o[k + 'K'])).multiply(R0['shin' + s]);
      // by default the sole stays level with the ground (F tilts it)
      qb.copy(th).multiply(rz(-o[k + 'K'])); const pitch = o[k + 'T'] - o[k + 'K']; out[J['foot' + s]].copy(qa.copy(R0['shin' + s]).invert()).multiply(rz(o[k + 'F'] - clamp(pitch, -.75, .5) - o.pitch * 0)); out[J['toe' + s]].identity();
    }
    out.p.set(o.fwd, o.y * ROOT0 / .97, 0); return out;
  }
  // keyframes: [[time, {angles}], ...]; an angle not given holds its last value
  const keyed = (keys, t, base) => { const o = Object.assign({}, P0, base); let a = o, b = null, u = 0; const full = []; let cur = o; for (const [k, v] of keys) { cur = Object.assign({}, cur, v); full.push([k, cur]); } if (t <= full[0][0]) return full[0][1]; for (let i = 0; i < full.length - 1; i++) if (t < full[i + 1][0]) { a = full[i][1]; b = full[i + 1][1]; u = (t - full[i][0]) / (full[i + 1][0] - full[i][0]); u = u * u * (3 - 2 * u); break; } if (!b) return full[full.length - 1][1]; const r = {}; for (const k in a) r[k] = lerp(a[k], b[k], u); return r; };

  const TACKLE = [[0, { y: .8, lean: .3, rT: .6, rK: .6, lT: -.3, lK: .9, lA: -.5, rA: .4 }], [.16, { y: .36, pitch: .5, lean: .15, roll: .18, rT: 1.0, rK: .08, rF: .35, lT: .9, lK: 2.1, lTa: .15, lTw: 1.4, lF: -.6, lA: -.9, lAa: .7, lE: .3, rA: .5, rAa: .75, rE: .5 }], [.5, { y: .2, pitch: .72, roll: .05, lean: .35, nod: -.2, rT: .8, rK: .04, rF: .35, lT: .72, lK: 2.25, lTa: .25, lTw: 1.6, lA: -1.2, lAa: .55, rA: .2, rAa: 1.1 }], [.85, { y: .42, pitch: .3, lean: .5, rT: 1.2, rK: 1.1, rF: 0, lT: 1.1, lK: 2.2, lA: -.7, rA: .5, rAa: .5 }]];
  const DIVE = [[0, { y: .82, lean: .35, lT: .5, rT: .5, lK: .9, rK: .9, lA: .6, rA: .6, lAa: .6, rAa: .6, lE: .8, rE: .8 }], [.16, { y: .9, roll: .55, lean: .1, rT: .1, rK: .15, rTa: .25, lT: .8, lK: 1.3, lAa: 2.3, rAa: 2.2, lA: .3, rA: .3, lE: .25, rE: .25, side: .1 }], [.38, { y: .98, roll: 1.32, rT: -.05, rK: .15, lT: .9, lK: 1.35, lAa: 2.85, rAa: 2.75, lA: .3, rA: .25, lE: .08, rE: .08, side: .15 }], [.62, { y: .36, roll: 1.5, side: -.02, rTa: -.04, lTa: 0, rAa: 3.05 }], [.78, { y: .2, roll: 1.54, side: 0, rTa: -.06, lT: .7, lK: 1.1, lAa: 2.4, rAa: 3.1, lE: .5, rE: .3 }], [1.0, { y: .22, roll: 1.45, lT: .9, lK: 1.4, rT: .4, rK: .6, lAa: 1.6, lE: .9 }]];
  const THROW = { lA: 2.9, rA: 2.9, lAa: .2, rAa: .2, lE: 1.5, rE: 1.5, lAw: 0, rAw: 0, lean: -.22, rT: .25, lT: -.28, rK: .1, lK: .3, y: .94, nod: .05 };
  const HEAD = { lA: .9, rA: .9, lAa: 1.6, rAa: 1.6, lE: 2.3, rE: 2.3, lAw: 1.2, rAw: 1.2 };
  const HOLD = { lA: .1, rA: .1, lAa: .35, rAa: .35, lAw: -.6, rAw: -.6, lE: 1.2, rE: 1.2 };
  const SIU = [[0, { y: .9, lean: .3, lA: -.4, rA: .5, lT: .5, rT: -.2, lK: .7, rK: .3, lE: .8, rE: .8 }], [.17, { y: .74, lean: .55, lA: -1.15, rA: -1.15, lAa: .3, rAa: .3, lT: .95, rT: .95, lK: 1.35, rK: 1.35, lE: .3, rE: .3 }], [.3, { y: 1.06, lean: .02, lA: .9, rA: .9, lAa: .5, rAa: .5, lE: .9, rE: .9, lT: 0, rT: 0, lK: .1, rK: .1, lF: -.7, rF: -.7, yaw: .15 }], [.6, { y: 1.5, yaw: 1.9, lA: 1.1, rA: 1.1, lAa: 1.2, rAa: 1.2, lE: .9, rE: .9, lT: .35, rT: .15, lK: .85, rK: .7 }], [.86, { y: 1.16, yaw: 2.95, lA: .2, rA: .2, lAa: 1.5, rAa: 1.5, lE: .3, rE: .3, lT: .1, rT: .1, lK: .15, rK: .15, lTa: .3, rTa: .3, lF: -.5, rF: -.5 }], [.98, { y: .8, yaw: Math.PI, lean: .18, lA: -.25, rA: -.25, lAa: .75, rAa: .75, lE: .06, rE: .06, lTa: .4, rTa: .4, lT: .42, rT: .42, lK: .72, rK: .72, lF: 0, rF: 0, nod: 0 }], [1.16, { y: .9, lean: -.17, nod: -.16, lA: -.52, rA: -.52, lAa: .55, rAa: .55, lE: .02, rE: .02, lH: -.35, rH: -.35, lTa: .38, rTa: .38, lT: .1, rT: .1, lK: .16, rK: .16 }], [4, { lean: -.13 }]];
  const SLIDE = [[0, { y: .92, lean: .2, lT: .6, lK: .8, rT: -.3, rK: .5, lA: -.6, rA: .6, lE: .9, rE: .9 }], [.24, { y: .72, lean: .15, pitch: .05, lT: .5, lK: 1.5, rT: .3, rK: 1.3, lA: -.3, rA: -.3, lAa: .8, rAa: .8, lF: -.5, rF: -.5 }], [.42, { y: .5, lean: -.05, pitch: .42, lT: .1, rT: .1, lK: 2.02, rK: 2.02, lTa: .2, rTa: .2, lF: -2.2, rF: -2.2, lA: .35, rA: .35, lAa: 1.7, rAa: 1.7, lE: .5, rE: .5 }], [.95, { y: .47, pitch: .5, lK: 2.1, rK: 2.1, lean: -.3, nod: -.35, lAa: 2.45, rAa: 2.45, lA: .1, rA: .1, lE: .35, rE: .35, lAw: 1.2, rAw: 1.2 }], [1.6, { y: .5, pitch: .2, lean: -.12, nod: -.1, lK: 1.82, rK: 1.82, lAa: 2.2, rAa: 2.2, lE: .9, rE: .9 }], [4, {}]];

  /* The clip heights are measured once so that soles rest exactly on the grass. */
  const restAt = (n) => new V3(...bones[BI[n]].head);
  const LEG0 = {}; for (const s of ['L', 'R']) LEG0[s] = { hip: restAt('upperleg01.' + s).sub(restAt('root')), kn: restAt('lowerleg01.' + s).sub(restAt('upperleg01.' + s)), an: restAt('foot.' + s).sub(restAt('lowerleg01.' + s)), ay: restAt('foot.' + s).y };
  const SOLE = [new V3(-.055, 0, 0), new V3(.12, 0, 0), new V3(.19, .012, 0)];
  const wq = [new Q4(), new Q4(), new Q4(), new Q4()], tv = new V3(), tv2 = new V3();
  function footOf(pose, s, L, out) {     // hip, knee, ankle and lowest sole height, in the player's own frame
    const t = J['thigh' + s]; wq[0].copy(pose[0]); wq[1].copy(wq[0]).multiply(pose[t]); wq[2].copy(wq[1]).multiply(pose[t + 1]); wq[3].copy(wq[2]).multiply(pose[t + 2]);
    out.hip.copy(L.hip).applyQuaternion(wq[0]).add(pose.p); out.kn.copy(L.kn).applyQuaternion(wq[1]).add(out.hip); out.an.copy(L.an).applyQuaternion(wq[2]).add(out.kn);
    let lo = 1e9; for (const o of SOLE) { tv.set(o.x, o.y - L.ay, 0).applyQuaternion(wq[3]); lo = Math.min(lo, out.an.y + tv.y); } out.low = lo; out.q1 = out.q1 || new Q4(); out.q1.copy(wq[1]); out.q2 = out.q2 || new Q4(); out.q2.copy(wq[2]); out.q3 = out.q3 || new Q4(); out.q3.copy(wq[3]); return out;
  }
  const newLeg = () => ({ hip: new V3(), kn: new V3(), an: new V3(), low: 0 }), F1 = newLeg(), F2 = newLeg();
  for (const [n, c] of Object.entries(clips)) { const lows = []; for (let f = 0; f < c.n; f++) { frameQ(c, f, S1); lows.push(Math.min(footOf(S1, 'L', LEG0.L, F1).low, footOf(S1, 'R', LEG0.R, F2).low)); } lows.sort((a, b) => a - b); c.lift = -lows[Math.floor(lows.length * (c.loop ? .12 : .06))]; void n; }
  // the average pose of the run, so a sprint can be made by swinging wider round it
  const runMean = newPose(); { const c = clips.run; frameQ(c, 0, runMean); for (let f = 1; f < c.n; f++) { frameQ(c, f, S1); mixPose(runMean, S1, 1 / (f + 1)); } }
  const widen = (q, m, k) => { qa.copy(m).invert().multiply(q); if (qa.w < 0) qa.set(-qa.x, -qa.y, -qa.z, -qa.w); const h = Math.acos(clamp(qa.w, -1, 1)), s = Math.sin(h); if (s < 1e-4) return q; const n = Math.sin(h * k) / s; qa.set(qa.x * n, qa.y * n, qa.z * n, Math.cos(h * k)); return q.copy(m).multiply(qa); };
  const WIDE = [[J.thighL, 1], [J.thighR, 1], [J.shinL, .75], [J.shinR, .75], [J.armL, .7], [J.armR, .7], [J.foreL, .2], [J.foreR, .2], [J.hips, .35], [J.chest, .3]];

  const L1 = newPose(), L2 = newPose();
  function locomotion(st, p, t, out) {
    const v = p.speed, ph = p.ph || 0;
    const at = (n, o) => { const c = clips[n]; sample(n, ph * c.n / c.fps, o); o.p.y += c.lift; return o; };
    if (v < 3.05) { at('walk', out); if (v > 1.3) mixPose(out, at('jog', L2), sm(1.3, 3.05, v)); } else { at('jog', out); mixPose(out, at('run', L2), sm(3.05, 3.7, v)); }
    if (v > 3.6) { const k = clamp((v - 3.6) / 5.4, 0, 1); for (const [q, g] of WIDE) widen(out[q], runMean[q], 1 + .52 * k * g); out[J.waist].multiply(rz(-.1 * k)); out[J.neck].multiply(rz(.07 * k)); out.p.y -= .012 * k; }
    const still = 1 - sm(.15, 1.1, v); if (still > 0) { const o = sample('idle', t * 1.0 + st.seed * 7, L2); o.p.y += clips.idle.lift; if (p.ready) crouch(o, p.ready); mixPose(out, o, still); }
    return out;
  }
  // on his toes: knees bent and trunk forward, the way players wait for the ball
  const crouch = (o, k) => { for (const s of ['L', 'R']) { o[J['thigh' + s]].premultiply(rx(s === 'L' ? .1 * k : -.1 * k).multiply(rz(.42 * k))); o[J['shin' + s]].multiply(rz(-.78 * k)); o[J['foot' + s]].multiply(rz(.36 * k)); o[J['fore' + s]].multiply(rz(.5 * k)); } o.p.y -= .085 * k; o[J.waist].multiply(rz(-.2 * k)); o[J.neck].multiply(rz(.12 * k)); return o; };

  const ARMS = [J.clavL, J.armL, J.foreL, J.handL, J.clavR, J.armR, J.foreR, J.handR], arms = (out, o, k) => { handPose(o, L1); for (const q of ARMS) out[q].slerp(L1[q], k); };
  /* The pose for this moment, before planting feet. Also says what the face and hands do. */
  function pose(st, p, G, t, out) {
    const a = p.anim, T = p.animT, m = st.mood; m.shout = 0; m.smile = 0; m.effort = p.speed > 6 ? .45 : 0; m.sad = 0; m.breathe = clamp(st.puff, 0, 1); m.fist = p.speed > 3 ? .85 : .35; m.watch = 1; m.plant = 1; m.free = false; m.rest = 0; m.yaw = 0;
    const far = G.ball ? Math.hypot(G.ball.x - p.x, G.ball.y - p.y) : 9; st.alert = lerp(st.alert == null ? 1 : st.alert, far < 21 ? 1 : 0, .03);
    if (p.role !== 'GK' || st.alert < .5) m.smile = .22;
    p.ready = p.role === 'GK' && a === 'run' ? .85 * st.alert : G.mode === 'play' || G.mode === 'kickoff' ? .32 : 0;
    if (a === 'kick') { const c = clips[p.kickHard ? 'shot' : 'pass'], w = p.windup || .1; sample(p.kickHard ? 'shot' : 'pass', c.hit - w + T, out); out.p.y += c.lift; m.effort = p.kickHard ? 1 : .3; m.yaw = 1; return out; }
    if (a === 'tackle') { handPose(keyed(TACKLE, T), out); m.effort = 1; m.free = true; m.rest = sm(.06, .2, T) * (1 - sm(.6, .85, T) * .4); return out; }
    if (p.dive) st.dive = p.dive; if (a === 'dive' && st.dive) { const D = st.dive; const s = Math.sign((D.side || 1) * Math.cos(p.face)) || 1, o = Object.assign({}, keyed(DIVE, T)); o.y += clamp((D.tz || 1) - 1, -.45, .5) * .55 * Math.sin(Math.PI * clamp(T / .62, 0, 1)); if (s < 0) { const q = Object.assign({}, o); for (const k of ['T', 'Ta', 'K', 'F', 'A', 'Aa', 'E', 'Tw', 'Aw', 'H']) { o['l' + k] = q['r' + k]; o['r' + k] = q['l' + k]; } o.roll = -q.roll; o.side = -q.side; } handPose(o, out); m.effort = 1; m.free = true; m.rest = sm(.5, .68, T); m.fist = 0; return out; }
    if (a === 'pose') { handPose(Object.assign({}, P0, p.pose), out); Object.assign(m, { watch: 0, free: true }, p.mood); return out; }      // the crowd picture
    if (a === 'throw') { const rel = p.hands ? 0 : sm(0, .22, T), o = Object.assign({}, P0, THROW); o.lA = o.rA = lerp(2.95, 1.35, rel); o.lE = o.rE = lerp(1.5, .15, rel); o.lean = lerp(-.24, .34, rel); o.nod = lerp(.05, -.05, rel); handPose(o, out); m.fist = .2; m.effort = rel; return out; }
    if (a === 'celebrate') return celebrate(st, p, T, t, out, m);
    locomotion(st, p, t, out); if (a === 'run') gestures(st, p, G, t, out, m, far);
    if (a === 'hold') { arms(out, Object.assign({}, P0, HOLD), 1); m.fist = .35; }
    else if (a === 'cheer') { const j = Math.max(0, Math.sin(t * 7 + st.seed * 6)); out.p.y += j * j * .3; for (const s of ['L', 'R']) { const b = (1 - j) * .3; out[J['thigh' + s]].multiply(rz(b)); out[J['shin' + s]].multiply(rz(-b * 1.8)); out[J['foot' + s]].multiply(rz(b * .8 - j * .7)); } const w = Math.sin(t * 7 + st.seed * 6 + .6) * .25; arms(out, Object.assign({}, P0, { lAa: 2.55 + w, rAa: 2.55 - w, lA: .25, rA: .25, lE: .4, rE: .4, lAw: 1.2, rAw: 1.2 }), 1); m.shout = .9; m.smile = .7; m.fist = .9; m.free = j > .1; }
    else if (a === 'sad') { out[J.waist].multiply(rz(-.13)); out[J.neck].multiply(rz(-.28)); out[J.head].multiply(rz(-.22)); arms(out, Object.assign({}, P0, p.i % 2 ? HEAD : { lA: -.45, rA: -.45, lAa: .75, rAa: .75, lE: 1.55, rE: 1.55, lAw: -1.1, rAw: -1.1 }), 1); m.sad = 1; m.watch = 0; m.fist = .3; }
    return out;
  }
  /* The small things people do between the big ones. Each has a strength that rises and falls smoothly. */
  const HIPS = { lA: -.45, rA: -.45, lAa: .75, rAa: .75, lE: 1.55, rE: 1.55, lAw: -1.1, rAw: -1.1 }, CLAP = { lA: 1.0, rA: 1.0, lAa: -.02, rAa: -.02, lE: 1.15, rE: 1.15, lAw: -.72, rAw: -.72 };
  function gestures(st, p, G, t, out, m, far) {
    const g = st.g || (st.g = { t, trip: 0, tripT: 9, call: 0, hips: 0, clap: 0, stun: 0 }), dt = clamp(t - g.t, 0, .05), to = (k, v, r) => { g[k] += (v - g[k]) * (1 - Math.exp(-dt * r)); }; g.t = t;
    if (p.stun > .45 && g.stun <= .45) g.tripT = 0; g.stun = p.stun; g.tripT += dt;                                   // tackled: he pitches forward, arms flying, and catches himself
    const T = g.tripT, trip = sm(0, .14, T) * (1 - sm(.4, 1.05, T)), o = G.ball && G.ball.owner, play = G.mode === 'play', slot = Math.floor(t / 2.3 + st.seed * 11), pick = (k) => { const v = Math.sin((slot + st.seed * 97) * k) * 43758.5; return v - Math.floor(v); };
    const wants = play && o && o !== p && o.team === p.team && p.role !== 'GK' && far > 6 && far < 24 && pick(12.9) < .34;                       // unmarked: arm up, "pass it!"
    to('call', wants ? 1 : 0, 6); to('hips', !trip && p.speed < .5 && (p.role === 'GK' ? st.alert < .3 && pick(3.7) < .7 : !play && pick(5.1) < .5) ? 1 : 0, 4); to('clap', p.speed < 1.2 && !g.hips && p.role === 'GK' && st.alert < .5 && pick(3.7) > .8 ? 1 : 0, 6);
    if (g.hips > .01) { arms(out, Object.assign({}, P0, HIPS), g.hips); m.fist = lerp(m.fist, .3, g.hips); }
    if (g.clap > .01) { const b = Math.max(0, Math.sin(t * 11)) * .22; arms(out, Object.assign({}, P0, CLAP, { lAa: -.02 + b, rAa: -.02 + b }), g.clap); m.fist = 0; m.shout = Math.max(m.shout, g.clap * .6); }
    if (g.call > .01) { const s = st.seed * 10 % 2 < 1 ? 'L' : 'R', k = s === 'L' ? 'l' : 'r', w = Math.sin(t * 9) * .16; handPose(Object.assign({}, P0, { [k + 'Aa']: 2.45 + w, [k + 'A']: .5, [k + 'E']: .3, [k + 'Aw']: 1 }), L1); for (const q of ['clav', 'arm', 'fore', 'hand']) out[J[q + s]].slerp(L1[J[q + s]], g.call); m.shout = Math.max(m.shout, g.call * .8); m.fist = lerp(m.fist, .05, g.call); }
    if (trip > .01) { const w = Math.sin(T * 13); out[J.waist].multiply(rz(-.42 * trip)); out[J.chest].multiply(rz(-.2 * trip)).multiply(rx(.16 * w * trip)); out[J.neck].multiply(rz(.42 * trip)); for (const s of ['L', 'R']) { out[J['thigh' + s]].multiply(rz(.3 * trip)); out[J['shin' + s]].multiply(rz(-.55 * trip)); out[J['foot' + s]].multiply(rz(.25 * trip)); } out.p.y -= .07 * trip; arms(out, Object.assign({}, P0, { lA: .9 + .5 * w, rA: .7 - .5 * w, lAa: 1.05, rAa: 1.15, lE: .55, rE: .5 }), trip * .9); m.effort = Math.max(m.effort, trip); m.fist = lerp(m.fist, .05, trip); }
  }
  function celebrate(st, p, T, t, out, m) {
    const c = p.celebType; m.watch = 0; m.smile = .8; m.shout = .5;
    if (c === 'siu') { const o = Object.assign({}, keyed(SIU, T)); if (T > 1.0 && T < 1.35) o.y -= .03 * Math.sin((T - 1) * 40) * Math.exp(-(T - 1) * 10); handPose(o, out); m.shout = T > .9 && T < 2.9 ? 1 : .35; m.smile = .5; m.fist = T > .9 ? .05 : .5; m.free = T > .24 && T < .9; m.effort = T < .9 ? .6 : 0; }
    else if (c === 'slide') { handPose(keyed(SLIDE, T), out); m.shout = 1; m.fist = T > 1 ? .95 : .3; m.free = true; m.rest = sm(.26, .42, T); }
    else if (c === 'plane') { locomotion(st, p, t, out); arms(out, Object.assign({}, P0, { lAa: 1.52, rAa: 1.52, lE: .04, rE: .04, lAw: 0, rAw: 0 }), sm(0, .3, T)); out[J.waist].multiply(rx(.2 * Math.sin(T * 1.9) + .16)); m.fist = 0; }
    else if (c === 'flip') { const c2 = clips.flip, dur = c2.n / c2.fps, st0 = .1; sample('flip', st0 + T, out); out.p.y += c2.lift; m.free = true; m.effort = T < 1.3 ? 1 : 0; m.shout = T > 1.3 ? .9 : 0; const e = sm(dur - .35, dur - st0 + .1, T); if (e > 0) { const k = out.p.x, z = out.p.z; locomotion(st, p, t, L2); L2.p.x += k; L2.p.z += z; arms(L2, Object.assign({}, P0, { lAa: 2.5, rAa: 2.5, lA: .2, rA: .2, lE: .3, rE: .3, lAw: 1.2, rAw: 1.2 }), 1); mixPose(out, L2, e); } }
    else { sample('dance', T * 1.15 + .3, out); out.p.y += clips.dance.lift; out.p.x *= .6; out.p.z *= .6; m.fist = .4; }
    return out;
  }

  /* ================= a player on the pitch ================= */
  const FADE = { kick: .07, tackle: .1, dive: .06, throw: .2, celebrate: .16, hold: .16, cheer: .25, sad: .5, run: .22 };
  const twist = (q, ax, tw) => { const d = q.x * ax.x + q.y * ax.y + q.z * ax.z; tw.set(ax.x * d, ax.y * d, ax.z * d, q.w); const l = tw.length(); return l < 1e-5 ? tw.identity() : tw.normalize(); };
  const id = new Q4(), tw = new Q4(), h1 = new Q4(), h2 = new Q4();
  const FACE = body.face, faceBones = [...new Set(Object.values(FACE).flatMap(o => Object.keys(o)))], faceQ = Object.fromEntries(Object.entries(FACE).map(([k, o]) => [k, Object.fromEntries(Object.entries(o).map(([n, q]) => [n, new Q4(...q)]))]));

  function create(p, teams) {
    const kit = teams[p.team].kit, gk = p.role === 'GK', L = look(p), { P, H } = shape(L.w, L.height, p.big);
    const shirtC = gk ? (p.team === 0 ? (kit.id === 'green' ? '#ff8a3d' : '#22c55e') : (kit.id === 'yellow' ? '#c84dff' : '#ffb000')) : kit.shirt, trim = gk ? '#14181f' : kit.trim, numC = gk ? '#111111' : kit.num, shortC = gk ? '#1d2433' : kit.shorts, sockC = gk ? shirtC : kit.socks;
    const own = [], T = (t) => { own.push(t); return t; }, hairC = new THREE.Color(L.tone === 3 || L.tone === 4 ? '#17110d' : p.hair);
    const bootC = p.big ? '#ffd23f' : ['#f4f6fb', '#15171c', '#ff4d2e', '#39e0c8', '#15171c'][(p.i + p.team * 2) % 5], flash = p.big ? '#111111' : bootC === '#15171c' ? '#f4f6fb' : '#15171c';
    const [sheet, tint, lift = 1] = TONES[L.tone];
    const air = { value: new THREE.Vector4(0, p.i * 2.1 + p.team, 0, L.height) }, sweat = { value: 0 }, bc = hairC.clone().multiplyScalar(.55);
    const mats = {
      skin: surface(std({ map: skins[sheet], color: new THREE.Color(tint).multiplyScalar(lift), normalMap: skinN, normalScale: new THREE.Vector2(.55, .55), roughness: .52, envMapIntensity: .6 }), 'skin', { tBeard: { value: beard }, uBeard: { value: new THREE.Vector4(bc.r, bc.g, bc.b, L.beard) }, uSweat: sweat }),
      shirt: surface(std({ map: T(shirtTex(shirtC, trim, numC, p)), normalMap: shirtN, normalScale: new THREE.Vector2(.95, .95), roughness: .82, side: THREE.DoubleSide, envMapIntensity: .45 }), 'shirt', { uAir: air }),
      shorts: surface(std({ map: T(shortsTex(shortC, trim)), normalMap: shortsN, normalScale: new THREE.Vector2(.9, .9), roughness: .8, side: THREE.DoubleSide, envMapIntensity: .45 }), 'shorts', { uAir: air }),
      socks: surface(std({ map: T(sockTex(sockC, trim)), normalMap: rib, normalScale: new THREE.Vector2(.7, .7), roughness: .92, envMapIntensity: .4 }), 'socks'),
      boots: surface(std({ map: T(bootTex(bootC, flash)), normalMap: bootN, roughness: .36, side: THREE.DoubleSide }), 'boots'),
      studs: std({ color: 0x24262b, roughness: .5 }), sleeves: surface(std({ color: dark(shirtC, .8), roughness: .6 }), 'plain'), gloves: surface(std({ color: 0xf0f2f6, roughness: .75 }), 'glove', { uCuff: { value: new THREE.Color(shirtC) }, uWrist: { value: new THREE.Vector3(...H[BI['wrist.R']]) } }),
      hair: surface(std({ map: hairT[L.hair] || null, color: hairC.clone().multiply(new THREE.Color(1.6, 1.42, 1.28)), alphaTest: .3, alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide, roughness: .62, envMapIntensity: .4 }), 'hair'),
      eyes: surface(std({ map: eyeT[L.eyes], roughness: .08, alphaTest: .3, envMapIntensity: .8 }), 'eyes'),
      brows: std({ map: brows, color: hairC.clone().multiplyScalar(.7), transparent: true, depthWrite: false, roughness: .8, polygonOffset: true, polygonOffsetFactor: -1 }), lashes: std({ map: lashes, color: 0x1a1210, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: .8 }),
      teeth: new THREE.MeshBasicMaterial({ color: 0xb9ac9a })
    };
    const main = ['skin', 'shirt', 'shorts', 'socks', 'boots', 'studs'].concat(gk ? ['sleeves', 'gloves'] : [], L.hair === 'buzz' ? [] : ['hair']), fine = ['eyes', 'brows', 'lashes', 'teeth'], file = n => n === 'hair' ? L.hair : n;
    const joints = bones.map(b => { const o = new THREE.Bone(); o.name = b.name; return o; }); bones.forEach((b, i) => { const h = H[i]; if (b.parent < 0) joints[i].position.set(...h); else { const q = H[b.parent]; joints[i].position.set(h[0] - q[0], h[1] - q[1], h[2] - q[2]); joints[b.parent].add(joints[i]); } });
    const root = new THREE.Group(); root.add(joints[0]); root.updateMatrixWorld(true); const skel = new THREE.Skeleton(joints);
    const mesh = (names, cast) => { const m = new THREE.SkinnedMesh(geometry(P, names.map(file), names.map((_, i) => i), cast ? Math.max(0, HAIR.indexOf(L.hair)) % 4 : null), names.map(n => mats[n])); m.bind(skel, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; root.add(m); return m; };
    const mMain = mesh(main, true), mFine = mesh(fine, false);
    const hv = n => new V3(...H[BI[n]]), LEG = {}; for (const s of ['L', 'R']) LEG[s] = { hip: hv('upperleg01.' + s).sub(hv('root')), kn: hv('lowerleg01.' + s).sub(hv('upperleg01.' + s)), an: hv('foot.' + s).sub(hv('lowerleg01.' + s)), ay: hv('foot.' + s).y };
    const k = hv('upperleg01.R').y / HIP0;                                  // clip heights are for the average player
    // fingers curl about the line across the knuckles
    const curl = []; for (const s of ['L', 'R']) { const a = hv('finger2-1.' + s), b = hv('finger5-1.' + s), across = b.clone().sub(a).normalize(); for (let f = 1; f <= 5; f++) for (let q = 1; q <= 3; q++) { const n = `finger${f}-${q}.${s}`, i = BI[n]; let ax = across.clone(); if (f === 1) { const d = hv('finger1-3.' + s).sub(hv('finger1-1.' + s)).normalize(); ax = d.cross(across).cross(d).normalize().lerp(across, .4).normalize(); } curl.push({ j: joints[i], ax, f, q, sg: 1 }); } const mid = hv('finger3-2.' + s).sub(hv('finger3-1.' + s)), down = across.clone().cross(mid), palm = hv('finger1-1.' + s).sub(hv('wrist.' + s)); const sg = down.dot(new V3(0, 1, 0)) > 0 ? -1 : 1; void palm; curl.slice(-15).forEach(c => { c.sg = sg; }); }
    const st = { air: air.value, sweat, p, root, joints, mMain, mFine, mats, own, LEG, k, curl, look: L, seed: (p.team * 5 + p.i) / 10 + .03, cur: newPose(), from: newPose(), out: newPose(), anim: 'run', fade: 1, fadeT: .2, mood: {}, face: { blink: 0, shout: 0, smile: 0, effort: 0, sad: 0, breathe: 0 }, puff: 0, lean: 0, tip: 0, vx: 0, vy: 0, hy: 0, hp: 0, kyaw: 0, fist: .35, first: true, foot: { L: { on: 0, x: 0, y: 0 }, R: { on: 0, x: 0, y: 0 } } };
    return st;
  }
  const bone = (st, n) => st.joints[BI[n]], AX = {}; for (const s of ['L', 'R']) { AX['arm' + s] = dirRest('upperarm01.' + s, 'lowerarm01.' + s); AX['fore' + s] = dirRest('lowerarm01.' + s, 'wrist.' + s); AX['thigh' + s] = dirRest('upperleg01.' + s, 'lowerleg01.' + s); AX['shin' + s] = dirRest('lowerleg01.' + s, 'foot.' + s); }
  function drive(st, o) {                                                   // spread the 22 joint turns over the real skeleton
    const b = n => bone(st, n), half = (q, k, out) => out.copy(id).slerp(q, k);
    st.joints[0].position.copy(o.p); st.joints[0].quaternion.copy(o[0]);
    half(o[J.waist], .5, b('spine05').quaternion); half(o[J.waist], .5, b('spine04').quaternion); half(o[J.chest], .5, b('spine03').quaternion); half(o[J.chest], .5, b('spine02').quaternion); b('spine01').quaternion.copy(o[J.upper]);
    half(o[J.neck], .5, b('neck01').quaternion); half(o[J.neck], .5, b('neck02').quaternion); half(o[J.head], .5, b('neck03').quaternion); half(o[J.head], .5, b('head').quaternion);
    const split = (q, ax, n1, n2, k) => { twist(q, ax, tw); half(tw, k, h1); half(tw, 1 - k, h2); b(n1).quaternion.copy(q).multiply(h1.invert()); b(n2).quaternion.copy(h1); void h2; };
    for (const s of ['L', 'R']) {
      b('clavicle.' + s).quaternion.copy(o[J['clav' + s]]); const arm = o[J['arm' + s]], sh = b('shoulder01.' + s).quaternion; half(arm, .18, sh); qa.copy(sh).invert().multiply(arm); split(qa, AX['arm' + s], 'upperarm01.' + s, 'upperarm02.' + s, .5); b('upperarm02.' + s).quaternion.invert();
      split(o[J['fore' + s]], AX['fore' + s], 'lowerarm01.' + s, 'lowerarm02.' + s, .6); b('lowerarm02.' + s).quaternion.invert(); b('wrist.' + s).quaternion.copy(o[J['hand' + s]]);
      split(o[J['thigh' + s]], AX['thigh' + s], 'upperleg01.' + s, 'upperleg02.' + s, .5); b('upperleg02.' + s).quaternion.invert(); split(o[J['shin' + s]], AX['shin' + s], 'lowerleg01.' + s, 'lowerleg02.' + s, .5); b('lowerleg02.' + s).quaternion.invert();
      b('foot.' + s).quaternion.copy(o[J['foot' + s]]); b('toe2-1.' + s).quaternion.copy(o[J['toe' + s]]);
    }
  }
  // move one ankle to a point by bending the knee and swinging the leg
  const e1 = new V3(), e2 = new V3(), e3 = new V3(), dq = new Q4();
  function reach(o, s, L, f, target) {
    const t = J['thigh' + s], a = L.kn.length(), b = L.an.length(); e1.copy(target).sub(f.hip); let d = clamp(e1.length(), Math.abs(a - b) + .02, a + b - .002);
    const cur = Math.acos(clamp((a * a + b * b - f.hip.distanceToSquared(f.an)) / (2 * a * b), -1, 1)), want = Math.acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
    e2.copy(f.kn).sub(f.hip); e3.copy(f.an).sub(f.kn); const ax = e2.clone().cross(e3); if (ax.lengthSq() < 1e-7) ax.set(0, 0, -1).applyQuaternion(f.q1); ax.normalize(); dq.setFromAxisAngle(ax, cur - want);
    const q2 = dq.clone().multiply(f.q2), an = L.an.clone().applyQuaternion(q2).add(f.kn).sub(f.hip).normalize(), sw = new Q4().setFromUnitVectors(an, e1.normalize());
    const q1 = sw.clone().multiply(f.q1), q22 = sw.multiply(q2); o[t].copy(qa.copy(o[0]).invert()).multiply(q1); o[t + 1].copy(qa.copy(q1).invert()).multiply(q22); o[t + 2].copy(qa.copy(q22).invert()).multiply(f.q3);
  }
  const wrap = a => ((a + Math.PI * 3) % TAU + TAU) % TAU - Math.PI, legs = { L: newLeg(), R: newLeg() }, look1 = new V3();
  function update(st, G, dt, t, near) {
    const p = st.p, o = st.out, m = st.mood;
    if (p.anim !== st.anim || (p.animT < st.lastT - .05 && p.anim !== 'run')) { copyPose(st.from, st.out); st.fade = 0; st.fadeT = FADE[p.anim] || .2; if (st.anim === 'tackle' || st.anim === 'dive') st.fadeT = .42; st.anim = p.anim; } st.lastT = p.animT;
    pose(st, p, G, t, st.cur); st.cur.p.multiplyScalar(st.k);
    if (st.first) { st.fade = 1; }
    copyPose(o, st.cur); st.fade = Math.min(1, st.fade + dt / st.fadeT); if (st.fade < 1) { const u = st.fade * st.fade * (3 - 2 * st.fade); copyPose(S1, st.from); mixPose(S1, st.cur, u); copyPose(o, S1); }
    copyPose(st.keep || (st.keep = newPose()), o);
    // lean into turns, forward to speed up, back to brake
    const c = Math.cos(p.face), s = Math.sin(p.face), ax = dt > 0 ? (p.vx - st.vx) / dt : 0, ay = dt > 0 ? (p.vy - st.vy) / dt : 0, f = 1 - Math.exp(-dt * 7); st.vx = p.vx; st.vy = p.vy;
    const calm = p.anim === 'run' || p.anim === 'hold' || p.anim === 'sad' || (p.anim === 'celebrate' && p.celebType === 'plane') ? 1 : 0; st.lean += (clamp((-ax * s + ay * c) / 9.8 * .55, -.34, .34) * calm - st.lean) * f; st.tip += (clamp((ax * c + ay * s) / 9.8 * .3, -.26, .24) * calm - st.tip) * f;
    if (Math.abs(st.lean) + Math.abs(st.tip) > .002) { dq.copy(rx(st.lean)).multiply(rz(-st.tip)); o[0].premultiply(dq); tv.copy(o.p).applyQuaternion(dq); o.p.copy(tv); }
    st.puff += ((p.speed > 5 ? 1 : 0) - st.puff) * dt * (p.speed > 5 ? .5 : .12); const br = Math.sin(t * lerp(1.7, 4.2, st.puff) + st.seed * 9) * lerp(.012, .035, st.puff); o[J.upper].multiply(rz(br)); o[J.neck].multiply(rz(-br)); o[J.clavL].multiply(rx(br * .8)); o[J.clavR].multiply(rx(-br * .8));
    // turn the body toward where the ball is being kicked
    const ky = m.yaw && p.kickDir != null ? clamp(wrap(p.kickDir - p.face), -1.25, 1.25) : 0; st.kyaw += (ky - st.kyaw) * (1 - Math.exp(-dt * (m.yaw ? 26 : 8))); const face = p.face + st.kyaw;
    // eyes and head follow the ball
    let hy = 0, hp = 0; const b = G.watch || G.ball; if (b && m.watch) { const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy); if (d > .25) { look1.set(1, 0, 0).applyQuaternion(qa.copy(o[0]).multiply(o[J.waist]).multiply(o[J.chest]).multiply(o[J.upper])); const by = Math.atan2(-look1.z, look1.x); hy = wrap(Math.atan2(dy, dx) - face + by); hy = Math.abs(hy) > 2.3 ? 0 : clamp(hy, -1.15, 1.15); hp = clamp(Math.atan2((b.z || 0) - 1.62, Math.max(d, .5)) + (d < 1.6 ? .25 : .12), -.62, .4); } }
    const hf = 1 - Math.exp(-dt * 9); st.hy += (hy * m.watch - st.hy) * hf; st.hp += (hp * m.watch - st.hp) * hf; if (m.watch || Math.abs(st.hy) > .01) { dq.copy(ry(-st.hy * .45)).multiply(rz(st.hp * .4)); o[J.neck].slerp(id, .5 * m.watch).multiply(dq); o[J.head].slerp(id, .5 * m.watch).multiply(dq); }
    // feet: never through the grass, and a planted foot stays where it was put
    const fc = Math.cos(face), fs = Math.sin(face); for (const q of ['L', 'R']) footOf(o, q, st.LEG[q], legs[q]);
    let low = Math.min(legs.L.low, legs.R.low);
    if (m.rest) {        // lying or kneeling: whatever hangs lowest touches the grass
      let q = low; for (const n of ['L', 'R']) q = Math.min(q, legs[n].kn.y - .062, legs[n].an.y - .05, legs[n].hip.y - .105);
      for (const [y, r] of [[.42, .15], [.2, .13]]) q = Math.min(q, o.p.y + tv.set(0, y, 0).applyQuaternion(o[0]).y - r);
      const d = -q * m.rest; o.p.y += d; for (const n of ['L', 'R']) { const g = legs[n]; g.hip.y += d; g.kn.y += d; g.an.y += d; g.low += d; } low = 0;
    }
    if (!m.free || low < 0) { const rise = low < 0 ? -low : (p.speed < .4 && p.anim !== 'cheer' && !m.free ? -low : 0); if (rise) { o.p.y += rise; for (const q of ['L', 'R']) { const g = legs[q]; g.hip.y += rise; g.kn.y += rise; g.an.y += rise; g.low += rise; } } }
    for (const q of ['L', 'R']) {
      const g = legs[q], F = st.foot[q], wx = p.x + g.an.x * fc - g.an.z * fs, wy = p.y + g.an.x * fs + g.an.z * fc, vel = dt > 0 && F.px != null ? Math.hypot(wx - F.px, wy - F.py) / dt : 9; F.px = wx; F.py = wy;
      const down = !m.free && g.low < .03 && !st.first; if (down && !F.lock && vel < 1.6 + p.speed * .25) { F.lock = true; F.x = wx; F.y = wy; } const gap = Math.hypot(F.x - wx, F.y - wy); if (F.lock && (g.low > .05 || gap > .16 || m.free)) F.lock = false; F.on += ((F.lock ? 1 : 0) - F.on) * (1 - Math.exp(-dt * (F.lock ? 40 : 14)));
      if (F.on > .02 && gap < .4) { const tx = lerp(wx, F.x, F.on) - p.x, ty = lerp(wy, F.y, F.on) - p.y; tv2.set(tx * fc + ty * fs, g.an.y, -tx * fs + ty * fc); reach(o, q, st.LEG[q], g, tv2); }
    }
    clock.value = t % 600; st.air.x += (clamp(p.speed / 8, 0, 1) * (m.free ? .5 : 1) - st.air.x) * (1 - Math.exp(-dt * 5)); st.sweat.value = Math.min(1, st.sweat.value + dt * p.speed / 500);
    st.root.position.set(p.x, 0, p.y); st.root.rotation.y = -face; drive(st, o); copyPose(o, st.keep); st.first = false;
    // hands and face
    st.fist += (m.fist - st.fist) * (1 - Math.exp(-dt * 12)); for (const h of st.curl) { const k = st.fist; h.j.quaternion.setFromAxisAngle(h.ax, h.sg * (h.f === 1 ? k * [.35, .75, .9][h.q - 1] : k * [1.05, 1.45, .9][h.q - 1] + (h.f - 3) * .03)); }
    if (near) {
      const F = st.face, e = 1 - Math.exp(-dt * 12), bt = (t + st.look.blink * 3) % (3.1 + st.seed * 2); F.blink = lerp(.06 + F.effort * .1 + F.smile * .12, 1, bt < .16 ? Math.sin(bt / .16 * Math.PI) : 0); for (const n of ['shout', 'smile', 'effort', 'sad', 'breathe']) F[n] += ((m[n] || 0) - F[n]) * e;
      for (const n of faceBones) { const q = bone(st, n).quaternion.identity(); for (const k in F) { const u = faceQ[k] && faceQ[k][n]; if (u && F[k] > .01) q.multiply(qa.copy(id).slerp(u, F[k])); } }
      const ey = clamp(st.hy * .25, -.35, .35); for (const s of ['L', 'R']) bone(st, 'eye.' + s).quaternion.copy(ry(-ey));
    }
  }
  /* Where the ball sits when it is in his hands: between the palms. */
  const pa = new V3(), pb = new V3();
  function between(st, out) { bone(st, 'finger3-1.L').getWorldPosition(pa); bone(st, 'finger3-1.R').getWorldPosition(pb); return out.copy(pa).add(pb).multiplyScalar(.5); }
  function remove(st) { st.root.parent && st.root.parent.remove(st.root); st.mMain.geometry.dispose(); st.mFine.geometry.dispose(); st.mMain.skeleton.dispose(); Object.values(st.mats).forEach(m => m.dispose()); st.own.forEach(t => t.dispose()); }
  return { create, update, remove, between };
}
