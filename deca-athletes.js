/* The athletes in Decathlon: bodies, kit and movement.
   decathlon3d.js draws the stadium and calls this for every athlete.

   - Bodies come from deca/body.bin (tools/build-deca-body.js): one decathlete with "morphs" that are mixed
     so each of the eight has their own face, build and height.
   - Walking, jogging and standing are motion capture of real people (soccer/motion.bin). Sprinting follows the
     hip, knee and ankle angles measured on real sprinters. The jumps, throws and vaults are built from key
     positions of the real technique, then feet are held to the ground and hands to the shot, discus, javelin,
     pole and starting line.
   Frame: x = where the athlete faces, y = up, z = their right. Metres and radians. */
import * as THREE from './three.module.min.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const V3 = THREE.Vector3, Q4 = THREE.Quaternion, X = new V3(1, 0, 0), Y = new V3(0, 1, 0), Z = new V3(0, 0, 1);
const rx = a => new Q4().setFromAxisAngle(X, a), ry = a => new Q4().setFromAxisAngle(Y, a), rz = a => new Q4().setFromAxisAngle(Z, a);
const J = { hips: 0, waist: 1, chest: 2, upper: 3, neck: 4, head: 5, clavL: 6, armL: 7, foreL: 8, handL: 9, clavR: 10, armR: 11, foreR: 12, handR: 13, thighL: 14, shinL: 15, footL: 16, toeL: 17, thighR: 18, shinR: 19, footR: 20, toeR: 21 }, NJ = 22;

export async function loadAthletes(renderer) {
  const get = (u, k) => fetch('./' + u).then(r => { if (!r.ok) throw new Error(u); return r[k](); }), j = u => get(u, 'json'), bin = u => get(u, 'arrayBuffer');
  const loader = new THREE.TextureLoader(), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()), cache = {};
  const tex = (n, srgb) => cache[n] || (cache[n] = loader.loadAsync('./' + n).then(t => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; return t; }));
  const HAIR = ['hairCrop', 'hairMessy', 'hairSwept', 'hairSlick', 'hairAfro', 'hairTail', 'hairBun'], HAIR_AT = { hairAfro: 'deca/', hairBun: 'deca/', hairTail: 'golf/' }, EYES = ['brown', 'darkbrown', 'blue', 'green'];
  const [body, bbuf, mot, mbuf, skinN, shirtN, shirtS, shortsN, shortsS, bootM, bootN, beard, scalpB] = await Promise.all([j('deca/body.json'), bin('deca/body.bin'), j('soccer/motion.json'), bin('soccer/motion.bin'),
    tex('soccer/skin-n.webp'), tex('soccer/shirt-n.webp'), tex('soccer/shirt-s.webp'), tex('soccer/shorts-n.webp'), tex('soccer/shorts-s.webp'), tex('soccer/boot-m.webp'), tex('soccer/boot-n.webp'), tex('soccer/beard.webp'), bin('deca/scalp.bin')]);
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
     - cloth: a fine knit up close, a soft sheen at grazing angles, and air that fills the singlet and shorts at speed */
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

  /* The eight athletes. skin = sheet, tint and lift; w = how the face and build are mixed. */
  const AF = { african: .85, asian: .05, caucasian: .1 }, EU = { african: 0, asian: .1, caucasian: .9 }, AS = { african: 0, asian: 1, caucasian: 0 }, MIX = { african: .35, asian: .25, caucasian: .4 };
  const LOOKS = [
    { skin: 'deca/skin-a.jpg', tint: '#f6dcc4', w: Object.assign({}, EU, { bulk: .15, faceA: .55, faceB: .4 }), hair: 'hairSwept', hc: '#6b4a2b', eyes: 'green', height: 1.86, beard: .14, trim: '#ffffff' },
    { skin: 'deca/skin-d.jpg', tint: '#ffdcc4', lift: 2.0, w: Object.assign({}, AF, { bulk: .35, faceD: .5, faceA: .4 }), hair: 'buzz', hc: '#15100d', eyes: 'darkbrown', height: 1.91, beard: .3, trim: '#ffffff' },
    { skin: 'deca/skin-a.jpg', tint: '#ffffff', w: Object.assign({}, EU, { bulk: -.1, faceC: .75, faceB: .2 }), hair: 'hairMessy', hc: '#d9b87a', eyes: 'blue', height: 1.88, beard: .1, trim: '#14233f' },
    { skin: 'deca/skin-c.jpg', tint: '#fff1e6', w: Object.assign({}, AS, { bulk: .05, faceB: .6, faceD: .25 }), hair: 'hairCrop', hc: '#17120f', eyes: 'darkbrown', height: 1.82, beard: .06, trim: '#ffffff' },
    { skin: 'deca/skin-d.jpg', tint: '#ffe2d2', lift: 1.45, w: Object.assign({}, AF, { bulk: -.15, faceB: .5, faceC: .35 }), hair: 'hairAfro', hc: '#1a1310', eyes: 'darkbrown', height: 1.85, beard: 0, trim: '#ffd23f' },
    { skin: 'deca/skin-b.jpg', tint: '#dcb08c', w: Object.assign({}, MIX, { bulk: .4, faceA: .8, faceC: .3 }), hair: 'hairSlick', hc: '#231811', eyes: 'brown', height: 1.89, beard: .9, trim: '#ffffff' },
    { skin: 'deca/skin-f.jpg', tint: '#f3d3b8', w: Object.assign({}, EU, { woman: 1, bulk: .05, faceB: .5 }), hair: 'hairTail', hc: '#3d2817', eyes: 'brown', height: 1.77, beard: 0, brow: .7, trim: '#ffffff' },
    { skin: 'deca/skin-e.jpg', tint: '#f6e6d6', lift: 1.75, w: Object.assign({}, AF, { woman: 1, bulk: .15, faceB: .35, faceD: .25 }), hair: 'hairBun', hc: '#17100d', eyes: 'darkbrown', height: 1.8, beard: 0, brow: .7, trim: '#14233f' }
  ];

  /* ----- kit, painted on the singlet and shorts' own layouts ----- */
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const cTex = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; };
  const lum = (c) => { const q = new THREE.Color(c); return q.r * .3 + q.g * .59 + q.b * .11; }, dark = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
  function singletTex(c, trim, bib, name) {
    const W = 1536, H = 768, cv = canvas(W, H), g = cv.getContext('2d'), F = .178, K = .532; g.fillStyle = c; g.fillRect(0, 0, W, H);
    const low = g.createLinearGradient(0, H * .5, 0, H); low.addColorStop(0, 'rgba(0,0,0,0)'); low.addColorStop(1, 'rgba(0,0,0,.28)'); g.fillStyle = low; g.fillRect(0, 0, W, H);
    g.save(); g.beginPath(); g.rect(0, 0, W * .68, H); g.clip(); g.fillStyle = trim; for (const u of [F, K]) { g.beginPath(); g.moveTo((u - .16) * W, H * .7); g.lineTo((u + .16) * W, H * .3); g.lineTo((u + .16) * W, H * .37); g.lineTo((u - .16) * W, H * .79); g.fill(); } g.restore();   // a sash across the body
    g.fillStyle = trim; for (const [x0, x1] of [[.008, .026], [.324, .345], [.402, .414], [.65, .664]]) g.fillRect(x0 * W, 0, (x1 - x0) * W, H); g.fillRect(0, .95 * H, W * .68, H * .02);
    const paper = (u, v, w, h, big) => {      // the number bib, pinned at its corners
      const x = u * W, y = v * H, bw = w * W, bh = h * H; g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 8; g.shadowOffsetY = 2; g.fillStyle = '#fbfbf8'; g.fillRect(x - bw / 2, y - bh / 2, bw, bh); g.restore();
      g.fillStyle = '#14233f'; g.fillRect(x - bw / 2, y - bh / 2, bw, bh * .2); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 ' + Math.round(bh * .13) + 'px "Helvetica Neue", Arial, sans-serif'; g.fillText('DECATHLON', x, y - bh * .395);
      g.fillStyle = '#0c1526'; g.font = '900 ' + Math.round(bh * (big ? .52 : .56)) + 'px "Arial Narrow", "Helvetica Neue", Arial, sans-serif'; g.fillText(String(bib), x, y + bh * .02);
      g.font = '800 ' + Math.round(bh * .15) + 'px "Helvetica Neue", Arial, sans-serif'; g.fillText(name.toUpperCase(), x, y + bh * .39, bw * .92);
      g.fillStyle = '#9aa3ad'; for (const a of [-1, 1]) for (const b of [-1, 1]) { g.beginPath(); g.arc(x + a * bw * .465, y + b * bh * .45, 3.4, 0, TAU); g.fill(); }
      g.strokeStyle = 'rgba(0,0,0,.08)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - bw * .3, y - bh * .3); g.lineTo(x - bw * .22, y + bh * .5); g.moveTo(x + bw * .34, y - bh * .3); g.lineTo(x + bw * .25, y + bh * .5); g.stroke();
    };
    paper(F, .54, .17, .27); paper(K, .5, .18, .29, 1);
    g.globalCompositeOperation = 'multiply'; g.globalAlpha = .5; g.drawImage(shirtS.image, 0, 0, W, H); return cTex(cv);
  }
  function shortsTex(c) { const W = 512, H = 256, cv = canvas(W, H), g = cv.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'multiply'; g.globalAlpha = .5; g.drawImage(shortsS.image, 0, 0, W, H); return cTex(cv); }
  function bootTex(c, flash) {
    const S = 512, cv = canvas(S, S), g = cv.getContext('2d'); g.drawImage(bootM.image, 0, 0, S, S); const d = g.getImageData(0, 0, S, S), a = new THREE.Color(c), b = new THREE.Color(flash), q = d.data, o = new THREE.Color();
    for (let i = 0; i < q.length; i += 4) { const m = q[i] / 255, sh = q[i + 1] / 255, k = q[i + 2] / 255; o.copy(b).lerp(a, m).convertLinearToSRGB(); const f = (x) => clamp(lerp(x, .07, k) * sh * 255, 0, 255); q[i] = f(o.r); q[i + 1] = f(o.g); q[i + 2] = f(o.b); }
    g.putImageData(d, 0, 0); return cTex(cv);
  }

  const N = body.vertices, NB = bones.length;
  function shape(w, scale) {            // every vertex and joint of this one athlete
    const P = new Float32Array(N * 3), H = bones.map(b => b.head.slice()); P.set(A.pos);
    body.morphs.forEach((m, k) => { const f = w[m.name]; if (!f) return; const d = A['m_' + m.name], s = m.scale * f; for (let i = 0; i < N * 3; i++) P[i] += d[i] * s; bones.forEach((b, i) => { for (let a = 0; a < 3; a++) H[i][a] += b.dHead[k][a] * f; }); });
    let lo = 1e9; const st = body.parts.studs; for (let i = st.v0; i < st.v0 + st.vn; i++) lo = Math.min(lo, P[i * 3 + 1]);
    let hi = 0; const sk = body.parts.skin; for (let i = sk.v0; i < sk.v0 + sk.vn; i++) hi = Math.max(hi, P[i * 3 + 1]);
    const s = scale / (hi - lo); for (let i = 0; i < N; i++) { P[i * 3] *= s; P[i * 3 + 1] = (P[i * 3 + 1] - lo) * s; P[i * 3 + 2] *= s; } H.forEach(h => { h[0] *= s; h[1] = (h[1] - lo) * s; h[2] *= s; });
    return { P, H };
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
  const S1 = newPose(), S2 = newPose(), L1 = newPose(), L2 = newPose();
  function sample(name, t, out) { const c = clips[name]; let f = t * c.fps; if (c.loop) f = ((f % c.n) + c.n) % c.n; else f = clamp(f, 0, c.n - 1.001); const i = Math.floor(f), k = c.loop ? (i + 1) % c.n : Math.min(i + 1, c.n - 1); frameQ(c, i, out); frameQ(c, k, S2); for (let q = 0; q < NJ; q++) out[q].normalize(); mixPose(out, S2, f - i); return out; }
  const dirRest = (a, b) => new V3(...bones[BI[b]].head).sub(new V3(...bones[BI[a]].head)).normalize(), DOWN = new V3(0, -1, 0);
  const R0 = {}; for (const s of ['L', 'R']) { R0['arm' + s] = new Q4().setFromUnitVectors(dirRest('upperarm01.' + s, 'lowerarm01.' + s), DOWN); R0['fore' + s] = new Q4().setFromUnitVectors(dirRest('lowerarm01.' + s, 'wrist.' + s), DOWN); R0['thigh' + s] = new Q4().setFromUnitVectors(dirRest('upperleg01.' + s, 'lowerleg01.' + s), DOWN); R0['shin' + s] = new Q4().setFromUnitVectors(dirRest('lowerleg01.' + s, 'foot.' + s), DOWN); }
  const HIP0 = bones[BI['upperleg01.R']].head[1], ROOT0 = bones[BI.root].head[1];


  /* A pose from joint angles. Thighs (T) and arms (A) swing forward +, Ta and Aa spread them to the side, Tw and Aw twist them, K and E bend
     knees and elbows. lean, side and twist work the spine; pitch (+ backwards), roll and yaw (+ to the left) turn the whole body and spin
     turns it about its own long axis. An is the ankle (+ toes up); left out, the sole follows the ground. When lG or rG is up, that foot
     stands at (X, Z) with its sole at F (- heel up) and its toes turned out by To. */
  const P0 = { y: .97, fwd: 0, sid: 0, roll: 0, pitch: 0, yaw: 0, spin: 0, lean: .06, side: 0, twist: 0, nod: 0, look: 0, tilt: 0, lT: 0, rT: 0, lTa: .05, rTa: .05, lTw: .12, rTw: .12, lK: .06, rK: .06, lF: 0, rF: 0, lAn: null, rAn: null, lA: 0, rA: 0, lAa: .14, rAa: .14, lE: .25, rE: .25, lAw: 0, rAw: 0, lH: 0, rH: 0, lG: 0, rG: 0, lX: 0, rX: 0, lZ: -.1, rZ: .1, lY: 0, rY: 0, lTo: .1, rTo: .1 };
  const qa = new Q4(), qb = new Q4(), id = new Q4(), tv = new V3(), tv2 = new V3();
  function handPose(o, out) {
    out[J.hips].copy(ry(o.yaw)).multiply(rx(o.roll)).multiply(rz(o.pitch)).multiply(ry(o.spin));
    const third = ry(o.twist / 3).multiply(rx(o.side / 3)).multiply(rz(-o.lean / 3)); out[J.waist].copy(third); out[J.chest].copy(third); out[J.upper].copy(third);
    out[J.neck].copy(ry(o.look / 2)).multiply(rx(o.tilt / 2)).multiply(rz((o.lean * .5 - o.nod) / 2)); out[J.head].copy(out[J.neck]);
    for (const s of ['L', 'R']) {
      const l = s === 'L', k = l ? 'l' : 'r', d = l ? 1 : -1;
      const lift = clamp((o[k + 'Aa'] - 1.1) / 1.6, 0, 1) + clamp((o[k + 'A'] - 1.4) / 1.8, 0, 1); out[J['clav' + s]].copy(rx(d * .42 * Math.min(1, lift)));      // the shoulder rises with a lifted arm
      const arm = rx(d * o[k + 'Aa']).multiply(rz(o[k + 'A'])).multiply(ry(d * o[k + 'Aw'])); out[J['arm' + s]].copy(out[J['clav' + s]]).invert().multiply(arm).multiply(R0['arm' + s]);
      out[J['fore' + s]].copy(qa.copy(R0['arm' + s]).invert()).multiply(rz(o[k + 'E'])).multiply(R0['fore' + s]); out[J['hand' + s]].copy(qa.copy(R0['fore' + s]).invert()).multiply(rz(o[k + 'H'])).multiply(R0['fore' + s]);
      const th = rx(d * o[k + 'Ta']).multiply(rz(o[k + 'T'])).multiply(ry(d * o[k + 'Tw'])); out[J['thigh' + s]].copy(th).multiply(R0['thigh' + s]);
      out[J['shin' + s]].copy(qa.copy(R0['thigh' + s]).invert()).multiply(rz(-o[k + 'K'])).multiply(R0['shin' + s]);
      const pitch = o[k + 'T'] - o[k + 'K'] + o.pitch; out[J['foot' + s]].copy(qa.copy(R0['shin' + s]).invert()).multiply(rz(o[k + 'An'] != null ? o[k + 'An'] : o[k + 'F'] - clamp(pitch, -.75, .5))); out[J['toe' + s]].identity();
    }
    out.p.set(o.fwd, o.y * ROOT0 / .97, o.sid); return out;
  }
  /* Key positions joined by smooth curves that never overshoot. keys: [[time, { what changes }], ...]; anything not named keeps its value. */
  function track(base, keys) {
    let cur = Object.assign({}, P0, base); const T = keys.map(k => k[0]), full = keys.map(k => cur = Object.assign({}, cur, k[1])), n = T.length, names = Object.keys(P0), tan = {};
    for (const q of names) { const v = full.map(f => f[q]), m = tan[q] = new Float32Array(n); if (v[0] == null) continue; for (let i = 1; i < n - 1; i++) { const a = (v[i] - v[i - 1]) / (T[i] - T[i - 1]), b = (v[i + 1] - v[i]) / (T[i + 1] - T[i]); m[i] = a * b <= 0 ? 0 : 2 * a * b / (a + b); } }
    return (t, over) => {
      let i = 0; while (i < n - 2 && t > T[i + 1]) i++; const h = n > 1 ? T[i + 1] - T[i] : 1, u = n > 1 ? clamp((t - T[i]) / h, 0, 1) : 0, a = full[i], b = full[Math.min(n - 1, i + 1)], u2 = u * u, u3 = u2 * u, o = {};
      for (const q of names) { const x = a[q], y = b[q]; o[q] = x == null || y == null ? (u < .5 ? x : y) : x === y ? x : (2 * u3 - 3 * u2 + 1) * x + (u3 - 2 * u2 + u) * h * tan[q][i] + (3 * u2 - 2 * u3) * y + (u3 - u2) * h * tan[q][i + 1]; }
      return over ? Object.assign(o, over) : o;
    };
  }
  const blend = (a, b, k) => { const o = {}; for (const q in a) o[q] = a[q] == null || b[q] == null ? (k < .5 ? a[q] : b[q]) : lerp(a[q], b[q], k); return o; };

  /* ================= running ================= */
  // a curve that repeats once a stride, through [part of the stride, degrees]
  const wave = (pts, k = Math.PI / 180) => { const n = pts.length; return (p) => { p -= Math.floor(p); let i = n - 1; for (let q = 0; q < n; q++) if (pts[q][0] <= p) i = q; const at = (q) => { const w = Math.floor(q / n), e = pts[((q % n) + n) % n]; return [e[0] + w, e[1]]; }; if (p < pts[0][0]) { p += 1; } const [t0, a] = at(i), [t1, b] = at(i + 1), [tm, z] = at(i - 1), [tp, c] = at(i + 2), h = t1 - t0, u = (p - t0) / h, m0 = (b - z) / (t1 - tm) * h, m1 = (c - a) / (tp - t0) * h, u2 = u * u, u3 = u2 * u; return ((2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * b + (u3 - u2) * m1) * k; }; };
  // right foot touches down at 0; hip, knee and ankle of a sprinter at full speed
  const THIGH = wave([[0, 29], [.08, 12], [.16, -13], [.225, -27], [.30, -26], [.38, -8], [.47, 21], [.56, 50], [.65, 68], [.73, 68], [.82, 54], [.91, 38]]), KNEE = wave([[0, 17], [.07, 32], [.15, 30], [.225, 20], [.30, 48], [.38, 92], [.46, 124], [.54, 126], [.62, 106], [.71, 80], [.80, 48], [.88, 24], [.95, 12]]), ANKLE = wave([[0, 0], [.07, 17], [.15, 10], [.225, -30], [.31, -34], [.42, -12], [.55, 6], [.75, 10], [.92, 4]]), SOLEF = wave([[0, -5], [.06, -6], [.11, -14], [.17, -36], [.225, -60], [.3, -70], [.5, -40], [.8, 0], [.95, 0]]);
  const strideOf = (v) => clamp(1.0 + .37 * v, 1.3, 4.75), contact = .225;
  function sprintPose(ph, v, drive, m) {      // drive: 1 out of the blocks, 0 upright
    const k = clamp((v - 2) / 7.5, .25, 1), L = strideOf(v), o = Object.assign({}, P0), amp = lerp(.6, 1, k);
    const leg = (p) => ({ T: THIGH(p) * amp + .1 * drive, K: lerp(.35, 1, k) * KNEE(p) + (1 - k) * .1 }), R = leg(ph), Le = leg(ph + .5), dif = (R.T - Le.T);
    o.rT = R.T; o.rK = R.K; o.lT = Le.T; o.lK = Le.K; o.rAn = ANKLE(ph); o.lAn = ANKLE(ph + .5);
    o.y = .945 - .03 * drive + .026 * Math.cos((2 * ph - .72) * TAU) * lerp(.7, 1, k); o.pitch = -.06 - .12 * drive; o.yaw = .1 * dif; o.lean = .12 + .5 * drive; o.twist = -.23 * dif; o.nod = -.1 - .1 * drive;
    o.rT -= o.pitch * .6; o.lT -= o.pitch * .6; o.rTa = o.lTa = .02; o.rTw = o.lTw = .02;
    const arm = (p) => { const c = Math.cos((p - .2) * TAU), s = Math.sin((p - .2) * TAU); return { A: (-.18 + .92 * c * lerp(.55, 1.05, k)) + o.lean * .6, E: 1.62 + .34 * c + .1 * s, Aw: -.12 - .3 * Math.max(0, c), Aa: .2 - .06 * c }; }, a = arm(ph), b = arm(ph + .5);
    for (const q in a) { o['r' + q] = a[q]; o['l' + q] = b[q]; }
    // the standing foot stays where it lands while the body passes over it
    for (const [s, p0] of [['r', ph], ['l', ph + .5]]) { const p = p0 - Math.floor(p0), near = sm(-.02, .012, p) * (1 - sm(contact - .03, contact + .015, p)) + sm(.985, 1.0, p); if (near > .001) { const q = p > .9 ? p - 1 : p; o[s + 'G'] = near; o[s + 'X'] = (.105 - q) * L * .93 + .04 + .12 * drive * -1; o[s + 'Z'] = (s === 'r' ? 1 : -1) * lerp(.1, .055, k); o[s + 'F'] = SOLEF(p); o[s + 'To'] = .08; } }
    m.fist = .85; m.effort = .25 + .6 * k; m.breathe = 1; return o;
  }
  const RUN_OFF = .955;                   // the recorded clips start with the right foot farthest forward

  /* ================= key positions of each event ================= */
  // on the line: hands down behind it, right knee on the ground, then hips up
  const MARKS = track({ y: .56, fwd: -.66, pitch: -.62, lean: 1.0, nod: .35, lG: 1, rG: 1, lX: -.52, rX: -.98, lZ: -.12, rZ: .12, lF: -.95, rF: -1.2, lT: 1.9, lK: 2.2, rT: 1.0, rK: 1.9, lA: 1.7, rA: 1.7, lE: .05, rE: .05, lAa: .22, rAa: .22, lTo: 0, rTo: 0 }, [[0, {}]]);
  const SET = track({ y: .8, fwd: -.56, pitch: -1.12, lean: 1.0, nod: .55, lG: 1, rG: 1, lX: -.52, rX: -.98, lZ: -.12, rZ: .12, lF: -.95, rF: -1.2, lT: 1.9, lK: 1.7, rT: 1.3, rK: 1.0, lA: 1.7, rA: 1.7, lE: .03, rE: .03, lAa: .2, rAa: .2, lTo: 0, rTo: 0 }, [[0, {}]]);
  const LINE = track({ y: .9, fwd: -.32, lean: .42, pitch: -.12, nod: -.25, lG: 1, rG: 1, lX: -.06, rX: -.62, lZ: -.1, rZ: .12, rF: -.35, lT: .5, lK: .5, rT: 0, rK: .5, lA: -.5, rA: .75, lE: 1.3, rE: 1.3 }, [[0, {}]]);      // a standing start
  // over a hurdle: right leg leads, left leg trails out to the side and comes through high
  const HURDLE = track({ lean: .3, pitch: -.1, lTw: .02, rTw: .02, rTa: .02, lTa: .04, rAn: 0, lAn: -.4 }, [
    [0, { rT: 1.35, rK: 1.75, lT: -.45, lK: .12, lean: .4, lA: .7, lE: 1.3, rA: -.9, rE: 1.5, lAn: -.6 }],
    [.24, { rT: 1.62, rK: .55, lT: -.3, lTa: .35, lK: .95, lean: .85, lA: 1.5, lE: .45, lAa: .1, rA: -.95, rE: 1.6, rAn: .2, twist: -.2 }],
    [.46, { rT: 1.55, rK: .12, lT: .15, lTa: 1.15, lK: 1.9, lTw: -.25, lean: 1.0, lA: 1.45, lE: .5, lAa: .35, lAn: .2, rE: 1.5, rA: -.7 }],
    [.68, { rT: 1.0, rK: .06, lT: .95, lTa: 1.05, lK: 2.0, lTw: -.2, lean: .8, lA: .3, lAa: 1.0, lE: .9, rA: -.1, rAn: -.15 }],
    [.86, { rT: .55, rK: .06, lT: 1.45, lTa: .45, lK: 1.95, lTw: 0, lean: .5, lA: -.6, lAa: .5, lE: 1.4, rA: .6, rE: 1.5, rAn: -.35, twist: .05 }],
    [1, { rT: .3, rK: .12, lT: 1.5, lTa: .1, lK: 1.7, lean: .3, pitch: -.06, lA: -.8, lAa: .25, lE: 1.5, rA: .8, rAn: -.2 }]]);
  // long jump: off the left foot, hang, reach
  const LJ_OFF = track({ lG: 1, lZ: -.04, lTw: .02, rTw: .02, lean: .02, pitch: .06, rTa: .02 }, [
    [0, { y: .9, fwd: -.28, lX: .02, lF: .05, lT: .5, lK: .35, rT: -.35, rK: 1.5, lA: -.8, rA: .7, lE: 1.4, rE: 1.5, pitch: .1 }],
    [.35, { y: .9, fwd: -.05, lF: 0, lT: .05, lK: .35, rT: .5, rK: 1.75, lA: .2, rA: -.2 }],
    [1, { y: 1.05, fwd: .3, lF: -.75, lT: -.42, lK: .08, rT: 1.4, rK: 1.45, lA: 1.3, rA: -1.0, lE: 1.25, rE: 1.3, lean: 0, pitch: .04 }]]);
  const LJ_FLY = track({ lTw: .02, rTw: .02 }, [
    [0, { lT: -.42, lK: .08, rT: 1.4, rK: 1.45, lA: 1.3, rA: -1.0, lE: 1.25, rE: 1.3, lean: 0, pitch: .04, lAn: -.7, rAn: 0 }],
    [.2, { lT: -.3, lK: .9, rT: .45, rK: .5, lA: 1.9, rA: .8, rAa: .9, lAa: .5, lE: .6, rE: .5, lean: -.16, lAn: -.4 }],
    [.42, { lT: -.35, lK: 1.35, rT: -.3, rK: 1.15, lA: 2.75, rA: 2.6, rAa: .45, lAa: .45, lE: .35, rE: .35, lean: -.32, pitch: .08, nod: -.1, rAn: -.4 }],
    [.64, { lT: .75, lK: 1.3, rT: .75, rK: 1.35, lA: 2.6, rA: 2.6, lAa: .25, rAa: .25, lean: .15, pitch: .1, nod: 0, lAn: 0, rAn: 0 }],
    [.84, { lT: 1.55, lK: .55, rT: 1.55, rK: .6, lA: 1.7, rA: 1.7, lean: .85, pitch: .12, lAn: .15, rAn: .15 }],
    [1, { lT: 1.45, lK: .12, rT: 1.45, rK: .15, lA: 1.0, rA: 1.0, lE: .15, rE: .15, lean: 1.0, pitch: .1, lAn: .2, rAn: .2 }]]);
  const LJ_LAND = track({ lG: 1, rG: 1, lZ: -.13, rZ: .13, lX: 0, rX: 0 }, [      // x = 0 is where the heels break the sand
    [0, { y: .5, fwd: -.62, lT: 1.5, rT: 1.5, lK: .2, rK: .2, lF: .35, rF: .35, lean: 1.0, pitch: .12, lA: .9, rA: .9, lE: .15, rE: .15 }],
    [.16, { y: .36, fwd: -.28, lT: 2.1, rT: 2.1, lK: 1.9, rK: 1.9, lF: .1, rF: .1, lean: 1.1, pitch: 0, lA: .2, rA: .2 }],
    [.34, { y: .42, fwd: .05, lT: 1.9, rT: 1.9, lK: 2.3, rK: 2.3, lF: -.35, rF: -.35, pitch: -.35, lean: 1.0, lA: 1.1, rA: 1.1, lE: .3, rE: .3 }],
    [.7, { y: .62, fwd: .22, lF: -.3, rF: -.05, rX: .32, lean: .85, pitch: -.3, lA: 1.0, rA: .9 }],
    [1.05, { y: .93, fwd: .32, lF: 0, rF: 0, lX: .2, lT: .1, rT: .1, lK: .2, rK: .2, lean: .12, pitch: 0, lA: 0, rA: 0, lE: .4, rE: .4 }]]);
  // shot put, the glide: back to the throw, slide across, turn and push
  const SP_READY = track({ yaw: Math.PI, rG: 1, lG: 1, rX: -.82, lX: -.62, rZ: -.12, lZ: .16, fwd: -.76, lA: .5, lE: .6, lAa: .3 }, [[0, { y: .95, lean: .06, lF: -.5 }]]);
  const SP_ROCK = track({ yaw: Math.PI, rG: 1, rX: -.82, rZ: -.12, fwd: -.8, sid: -.06, lAa: .25 }, [
    [0, { y: .74, lean: .95, pitch: -.5, nod: -.2, rT: 1.4, rK: 1.3, lT: .2, lK: .55, lA: 1.6, lE: .2, lAn: -.3 }],
    [1, { y: .68, lean: 1.0, pitch: -.62, nod: -.2, rT: 1.5, rK: 1.5, lT: 1.0, lK: 1.6, lA: 1.35, lE: .3, lAn: 0 }],
    [2, { y: .74, lean: .95, pitch: -.5, rT: 1.4, rK: 1.3, lT: .2, lK: .55, lA: 1.6, lE: .2 }]]);
  const SP_GLIDE = track({ yaw: Math.PI, rG: 1, rZ: -.1, lZ: -.1 }, [
    [0, { y: .7, fwd: -.8, rX: -.82, lean: 1.0, pitch: -.6, rT: 1.5, rK: 1.5, lT: 1.0, lK: 1.6, lA: 1.4, lE: .3, nod: -.2 }],
    [.3, { y: .74, fwd: -.35, rX: -.6, rY: .02, lean: .95, pitch: -.45, lT: -.5, lK: .1, lA: 1.5, lG: .2, lX: .8, rF: .2 }],
    [.52, { y: .74, fwd: -.05, rX: -.05, rY: .03, lG: 1, lX: .82, lF: -.2, rF: -.2, yaw: 2.75, lean: .9, pitch: -.35 }],
    [.75, { y: .73, fwd: .06, rX: -.02, rY: 0, yaw: 2.45, twist: .35, lean: .8, pitch: -.25, rF: -.4, lF: 0, lTo: .9, rTo: -.4, lA: 1.2, lAa: .3 }],
    [1.6, { y: .71, yaw: 2.35, twist: .4 }]]);
  const SP_PUT = track({ rG: 1, lG: 1, rZ: -.08, lZ: -.12, rX: -.02, lX: .82 }, [
    [0, { y: .71, fwd: .06, yaw: 2.35, twist: .4, lean: .8, pitch: -.25, rF: -.4, lF: 0, lTo: .9, rTo: -.4, lA: 1.2, lAa: .3, lE: .4 }],
    [.1, { y: .84, fwd: .26, yaw: 1.15, twist: .1, lean: .25, pitch: .1, rF: -.8, rTo: .4, lTo: .5, lA: .6, lAa: 1.3, lE: .8 }],
    [.19, { y: 1.02, fwd: .46, yaw: .12, twist: .3, lean: -.12, pitch: -.02, nod: -.25, rF: -1.0, rTo: .1, lF: -.25, lTo: .3, lA: -.2, lAa: .8, lE: 1.3 }],
    [.32, { y: 1.06, fwd: .62, yaw: .3, twist: .35, lean: .3, rG: 0, lG: .3, rT: .5, rK: .7, lT: -.3, lK: .4, rX: .5 }],
    [.5, { y: .86, fwd: .66, yaw: .55, twist: .3, lean: .7, pitch: -.15, rG: 1, rX: .84, rZ: .02, rF: 0, rT: .9, rK: .9, lG: 0, lT: -.75, lTa: .2, lK: .9, lAn: -.4, lA: -.7, lAa: .9, lE: .5 }],
    [.95, { y: .9, fwd: .62, yaw: .3, lean: .35, pitch: -.1, lT: -.45, lK: .7, twist: .1 }],
    [1.5, { y: .95, fwd: .5, yaw: .05, lean: .1, pitch: 0, nod: -.1, lG: 1, lX: .34, lZ: -.14, rX: .66, lF: 0, twist: 0, lA: 0, lAa: .2 }]]);
  // discus: low and wide, the arm dragging behind the shoulder
  const DT_READY = track({ y: .84, yaw: 2.6, lG: 1, rG: 1, lX: -.16, rX: .16, lZ: .27, rZ: -.27, lTo: 2.9, rTo: -2.3 }, [[0, { twist: -.5, lean: .2, lA: 1.2, lE: .5, lAa: .5, rA: -.4, rAa: 1.0, rE: .1 }], [1, { twist: -1.0, lean: .15, rAa: 1.25, rA: -.75, lA: 1.6, y: .82 }], [2, { twist: -.5, lean: .2, rA: -.4, rAa: 1.0, lA: 1.2, y: .84 }]]);
  const DT_SPIN = track({ rA: -.55, rAa: 1.42, rE: .06, lA: .55, lAa: 1.35, lE: .2, twist: -.65, lean: .12, y: .83 }, [
    [0, { lG: 1, rG: 1, lX: .1, rX: .02, lZ: -.3, rZ: .3, lF: -.35, rF: -.3, pitch: .04 }],
    [.3, { rG: 0, lX: .02, lZ: -.12, rT: .75, rK: .95, rTa: .55, rX: .3 }],
    [.55, { rG: 1, rX: .0, rZ: .06, rF: -.4, lG: .4, lX: .1, y: .8 }],
    [.75, { lG: 0, lT: .35, lK: 1.15, lTa: .25, rX: 0, rZ: .04 }],
    [1, { lG: 1, rG: 1, lX: .1, rX: .02, lZ: -.3, rZ: .3, y: .83, lF: -.35 }]]);
  const DT_THROW = track({ lG: 1, rG: 1, lX: .38, lZ: -.16, rX: -.3, rZ: .2 }, [
    [0, { y: .83, yaw: .75, twist: -.95, rA: -.75, rAa: 1.4, rE: .05, lA: .8, lAa: 1.3, lE: .3, rF: -.6, lF: 0, lean: .05, pitch: .1, lTo: 0, rTo: -.4 }],
    [.1, { y: .97, yaw: .45, twist: .15, rA: .75, rAa: 1.42, rE: .04, lA: -.4, lAa: .7, lE: 1.3, rF: -1.0, lean: -.12, pitch: .05, nod: -.2 }],
    [.22, { y: 1.02, fwd: .16, yaw: .9, twist: .7, rA: 1.6, rAa: 1.0, rE: .4, lG: .2, rG: 0, rT: .5, rK: .8, lT: -.2, lK: .5 }],
    [.42, { y: .9, fwd: .3, yaw: 2.0, twist: .5, rA: 1.3, rAa: .8, rE: .9, rG: 1, rX: .5, rZ: -.1, rF: 0, lG: 0, lT: -.5, lK: .9, lean: .4, pitch: -.1 }],
    [.8, { yaw: 3.4, y: .9, twist: .2, rA: .7, rAa: .6, rX: .42, rZ: 0, fwd: .34, lT: -.35 }],
    [1.4, { yaw: 5.9, y: .95, twist: 0, lean: .08, pitch: 0, nod: -.1, lG: 1, lX: .1, lZ: -.15, rX: .36, rZ: .1, lF: 0, rA: .1, rAa: .2, rE: .3, lA: 0, lAa: .2, lE: .3, fwd: .22 }]]);
  // javelin: the last long stride and the throw over a braced left leg
  const JT_AIM = track({ rG: 1, rTo: 1.0, lTo: .1, rZ: .08, lZ: -.12, yaw: -.75, twist: -.6, lA: 1.35, lAa: .4, lE: .7 }, [
    [0, { y: .88, fwd: 0, rX: .1, lG: 0, lT: 1.0, lK: 1.0, pitch: .14, rT: 0, rK: .5, lean: -.06 }],
    [.35, { y: .84, fwd: .16, rX: .1, lG: 1, lX: .98, lF: .28, lT: .85, lK: .12, pitch: .2 }],
    [.6, { y: .83, fwd: .3, rF: -.4, rX: .1, lF: 0, lX: .98, pitch: .17 }], [1.5, { fwd: .36, y: .82, rF: -.55 }]]);
  const JT_THROW = track({ rG: 1, lG: 1, rX: .1, lX: .98, rZ: .08, lZ: -.12, lF: 0, lTo: .1 }, [
    [0, { y: .82, fwd: .34, yaw: -.7, twist: -.6, pitch: .17, lean: -.08, rTo: .9, rF: -.5, lA: 1.35, lAa: .4, lE: .7 }],
    [.07, { y: .86, fwd: .52, yaw: .05, twist: -.35, pitch: .12, lean: -.3, rTo: .3, rF: -.9, lA: .6, lAa: 1.0, lE: 1.1 }],
    [.14, { y: .9, fwd: .72, yaw: .25, twist: .15, pitch: -.1, lean: .15, rF: -1.2, rX: .18, lA: -.2, lAa: .8, lE: 1.5 }],
    [.28, { y: .92, fwd: .98, yaw: .4, twist: .4, pitch: -.3, lean: .65, rG: 0, rT: .3, rK: 1.0, lF: -.4 }],
    [.48, { y: .84, fwd: 1.3, yaw: .35, twist: .35, pitch: -.25, lean: .75, rG: 1, rX: 1.62, rZ: .06, rF: 0, rT: .9, rK: .7, lG: 0, lT: -.75, lK: .9, lTa: .15, lA: -.6, lAa: .9, lE: .6 }],
    [.85, { y: .9, fwd: 1.45, lean: .45, pitch: -.15, lT: -.35, lK: .8, rX: 1.62 }],
    [1.4, { y: .95, fwd: 1.5, yaw: 0, lean: .1, pitch: 0, twist: 0, lG: 1, lX: 1.42, lZ: -.16, rX: 1.58, rZ: .1, lA: 0, lAa: .2, lE: .3 }]]);
  // high jump: off the left foot, turn the back to the bar, arch, kick clear, land on the shoulders
  const HJ_FLY = track({ lTw: .02, rTw: .02 }, [
    [0, { y: .97, pitch: .05, roll: 0, lT: -.15, lK: .08, rT: 1.45, rK: 1.75, lA: 2.2, rA: 1.6, lE: .9, rE: 1.0, lAa: .3, rAa: .4, lAn: -.7, lean: -.04 }],
    [.18, { pitch: .4, lT: -.1, lK: .3, rT: 1.1, rK: 1.6, lA: 2.4, rA: 2.0, look: .4, lean: -.08 }],
    [.36, { pitch: 1.05, lT: .1, lK: .9, rT: .35, rK: 1.4, lTa: .22, rTa: .22, lA: .5, rA: .8, lAa: .5, rAa: .6, lE: .3, rE: .4, lean: -.3, nod: -.3 }],
    [.52, { pitch: 1.62, lT: -.25, lK: 1.55, rT: -.25, rK: 1.6, lTa: .3, rTa: .3, lA: -.2, rA: -.2, lAa: .35, rAa: .35, lE: .15, rE: .15, lean: -.62, nod: -.55 }],
    [.68, { pitch: 2.0, lT: .55, lK: 1.15, rT: .55, rK: 1.2, lTa: .2, rTa: .2, lean: .1, nod: .35 }],
    [.84, { pitch: 2.05, lT: 1.45, lK: .22, rT: 1.45, rK: .25, lA: .1, rA: .1, lAa: .9, rAa: .9, lean: .6, nod: .7 }],
    [1, { pitch: 1.95, lT: 1.5, lK: .5, rT: 1.5, rK: .5, lA: 0, rA: 0, lAa: 1.2, rAa: 1.2, lean: .75, nod: .8 }]]);
  const MAT = track({ y: .1 }, [      // on the mat, on the back; the origin is the top of the mat
    [0, { pitch: 1.95, lT: 1.5, lK: .5, rT: 1.5, rK: .5, lAa: 1.2, rAa: 1.2, lean: .75, nod: .8, lTa: .2, rTa: .2, y: .3 }],
    [.3, { pitch: 1.62, lT: 1.7, lK: 1.6, rT: 1.7, rK: 1.6, lean: .45, nod: .5, y: .14 }],
    [.75, { pitch: 1.15, lT: 1.75, lK: 1.7, rT: 1.6, rK: 1.65, lean: .7, nod: .1, lA: -.5, rA: -.5, lAa: .5, rAa: .5, lE: .2, rE: .2, y: .13 }],
    [1.2, { pitch: .5, lT: 2.05, lK: 1.95, rT: 1.8, rK: 1.75, lean: .35, nod: -.1, lA: 2.2, rA: 2.2, lAa: .5, rAa: .5, lE: .7, rE: .7, y: .13 }]]);
  // pole vault: k = 0 leaves the ground, 1 is upside down along the pole
  const PV_SWING = track({ lTw: .02, rTw: .02 }, [
    [0, { pitch: .02, lT: -.4, lK: .1, rT: 1.35, rK: 1.5, lean: -.05, nod: -.25, lAn: -.7 }],
    [.14, { pitch: -.12, lT: -.75, lK: .35, rT: .9, rK: 1.5, lean: -.3, nod: -.3 }],
    [.32, { pitch: .35, lT: .35, lK: .12, rT: .8, rK: 1.35, lean: 0, nod: 0, lAn: -.3 }],
    [.5, { pitch: 1.05, lT: 1.35, lK: .2, rT: 1.4, rK: 1.3, lean: .5, nod: .3 }],
    [.72, { pitch: 1.9, lT: 1.65, lK: .5, rT: 1.7, rK: .9, lean: .5, nod: .4 }],
    [1, { pitch: 2.65, lT: 1.0, lK: .3, rT: 1.05, rK: .45, lean: .2, nod: .1, lAn: -.6, rAn: -.6 }]]);
  const PV_FLY = track({ lTw: .02, rTw: .02, lTa: .04, rTa: .06, lAn: -.7, rAn: -.7 }, [
    [0, { pitch: 2.65, spin: 0, lT: 1.0, lK: .3, rT: 1.05, rK: .45, lean: .2 }],
    [.12, { pitch: 3.0, spin: .9, lT: .35, lK: .1, rT: .4, rK: .2, lean: 0 }],
    [.25, { pitch: 3.05, spin: 2.7, lT: .08, lK: .05, rT: .1, rK: .1, lean: -.02, lA: 2.8, rA: 2.8, lE: .4, rE: .3 }],
    [.38, { pitch: 2.35, spin: Math.PI, lT: .5, rT: .55, lean: .3, lA: 2.0, rA: 2.5, lE: .6, rE: .2 }],
    [.5, { pitch: 1.55, lT: 1.0, rT: 1.0, lean: .75, lA: 1.2, rA: 1.6, lE: .7, rE: .5, lAa: .5, rAa: .4, nod: .1 }],
    [.62, { pitch: .8, lT: .85, rT: .8, lK: .2, rK: .2, lean: .3, lA: 2.4, rA: 2.5, lAa: .7, rAa: .7, lE: .6, rE: .6, nod: 0 }],
    [.8, { pitch: -.3, lT: 1.0, rT: .9, lK: .9, rK: .9, lean: .3, lAa: 1.3, rAa: 1.3, lA: .6, rA: .6, lE: .3, rE: .3 }],
    [1, { pitch: -1.35, lT: 1.45, rT: 1.4, lK: .9, rK: .9, lean: .55, nod: .6, lAa: 1.2, rAa: 1.2, lA: 0, rA: 0 }]]);

  /* ----- between efforts ----- */
  const ARMS = [J.clavL, J.armL, J.foreL, J.handL, J.clavR, J.armR, J.foreR, J.handR], arms = (out, o, k) => { handPose(Object.assign({}, P0, o), L1); for (const q of ARMS) out[q].slerp(L1[q], k); };
  const HIPS = { lA: -.45, rA: -.45, lAa: .75, rAa: .75, lE: 1.55, rE: 1.55, lAw: -1.1, rAw: -1.1 }, HEAD = { lA: .9, rA: .9, lAa: 1.6, rAa: 1.6, lE: 2.3, rE: 2.3, lAw: 1.2, rAw: 1.2 };

  /* The clip heights are measured once so that soles rest exactly on the ground. */
  const restAt = (n) => new V3(...bones[BI[n]].head), LEG0 = {}; for (const s of ['L', 'R']) LEG0[s] = { hip: restAt('upperleg01.' + s).sub(restAt('root')), kn: restAt('lowerleg01.' + s).sub(restAt('upperleg01.' + s)), an: restAt('foot.' + s).sub(restAt('lowerleg01.' + s)), ay: restAt('foot.' + s).y };
  const SOLE = [new V3(-.055, 0, 0), new V3(.12, 0, 0), new V3(.19, .012, 0)], wq = [new Q4(), new Q4(), new Q4(), new Q4()];
  function footOf(pose, s, L, out) {     // hip, knee, ankle and lowest sole height, in the athlete's own frame
    const t = J['thigh' + s]; wq[0].copy(pose[0]); wq[1].copy(wq[0]).multiply(pose[t]); wq[2].copy(wq[1]).multiply(pose[t + 1]); wq[3].copy(wq[2]).multiply(pose[t + 2]);
    out.hip.copy(L.hip).applyQuaternion(wq[0]).add(pose.p); out.kn.copy(L.kn).applyQuaternion(wq[1]).add(out.hip); out.an.copy(L.an).applyQuaternion(wq[2]).add(out.kn);
    out.low = out.an.y - drop(wq[3], L); out.q1.copy(wq[1]); out.q2.copy(wq[2]); out.q3.copy(wq[3]); return out;
  }
  const drop = (q, L) => { let lo = 1e9; for (const o of SOLE) { tv.set(o.x, o.y - L.ay, 0).applyQuaternion(q); lo = Math.min(lo, tv.y); } return -lo; };      // how far the ankle sits above the lowest point of the sole
  const newLeg = () => ({ hip: new V3(), kn: new V3(), an: new V3(), low: 0, q1: new Q4(), q2: new Q4(), q3: new Q4() }), F1 = newLeg(), F2 = newLeg(), legs = { L: newLeg(), R: newLeg() };
  for (const c of Object.values(clips)) { const lows = []; for (let f = 0; f < c.n; f++) { frameQ(c, f, S1); lows.push(Math.min(footOf(S1, 'L', LEG0.L, F1).low, footOf(S1, 'R', LEG0.R, F2).low)); } lows.sort((a, b) => a - b); c.lift = -lows[Math.floor(lows.length * (c.loop ? .12 : .06))]; }
  // move one ankle to a point by bending the knee and swinging the leg
  const e1 = new V3(), e2 = new V3(), e3 = new V3(), dq = new Q4();
  function reach(o, s, L, f, target, foot) {
    const t = J['thigh' + s], a = L.kn.length(), b = L.an.length(); e1.copy(target).sub(f.hip); const d = clamp(e1.length(), Math.abs(a - b) + .02, a + b - .002);
    const cur = Math.acos(clamp((a * a + b * b - f.hip.distanceToSquared(f.an)) / (2 * a * b), -1, 1)), want = Math.acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
    const ax = e2.set(0, 0, -1).applyQuaternion(qa.copy(f.q1).multiply(qb.copy(R0['thigh' + s]).invert())).normalize().clone(); dq.setFromAxisAngle(ax, cur - want);      // the knee bends one way only
    const q2 = dq.clone().multiply(f.q2), an = L.an.clone().applyQuaternion(q2).add(f.kn).sub(f.hip).normalize(), sw = new Q4().setFromUnitVectors(an, e1.normalize());
    const q1 = sw.clone().multiply(f.q1), q22 = sw.multiply(q2); o[t].copy(qa.copy(o[0]).invert()).multiply(q1); o[t + 1].copy(qa.copy(q1).invert()).multiply(q22); o[t + 2].copy(qa.copy(q22).invert()).multiply(foot || f.q3);
  }

  /* What the body does right now. Fills out (the pose) and m (face, hands, what may be corrected); st.o keeps the planted feet. */
  function pose(st, S, t, dt, out) {
    const m = st.mood; Object.assign(m, { shout: 0, smile: .12, effort: 0, sad: 0, breathe: clamp(st.puff, 0, 1), fist: .3, fistL: null, fistR: null, free: false, ground: 0, rest: 0 }); st.ik.L = st.ik.R = null; st.o = null;
    const v = S.v || 0, use = (o) => { st.o = o; handPose(o, out); return out; }, armTo = (s, ref, p, hint, w = 1, extra) => { st.ik[s] = Object.assign({ ref, p, hint, w }, extra); };
    const NECK = () => armTo('R', 'head', [.075, -.12, .115], [-.2, -.5, 1], 1, { palm: [-.35, .75, -.55], fingers: [-.2, .8, .3] });      // the shot rests in the neck, elbow out
    switch (S.act) {
      case 'marks': use(MARKS(0)); m.fistL = m.fistR = .15; for (const [s, z] of [['L', -.3], ['R', .3]]) armTo(s, 'root', [-.06, .1, z], [-1, .1, z * 2], 1, { palm: [-.5, -.75, 0], fingers: [.35, -.8, 0] }); m.smile = 0; return out;
      case 'set': use(SET(0)); m.fistL = m.fistR = .15; for (const [s, z] of [['L', -.3], ['R', .3]]) armTo(s, 'root', [-.06, .1, z], [-1, .1, z * 2], 1, { palm: [-.5, -.75, 0], fingers: [.35, -.8, 0] }); m.effort = .35; m.smile = 0; return out;
      case 'line': use(LINE(0)); m.fist = .6; m.smile = 0; return out;
      case 'run': return running(st, S, v, t, dt, out, m, armTo);
      case 'hurdle': { const o = HURDLE(S.k); o.y = .97 + (S.y || 0); use(o); m.free = true; m.effort = .8; m.fist = .5; st.ph = RUN0; return out; }
      case 'ljoff': use(LJ_OFF(clamp(S.k, 0, 1))); m.effort = .9; m.fist = .4; return out;
      case 'ljfly': { const o = LJ_FLY(S.k); o.y = S.y; o.fwd = S.fwd || 0; use(o); m.free = true; m.effort = .7; m.shout = .3; m.fist = .15; return out; }
      case 'ljland': use(LJ_LAND(S.t)); m.effort = S.t < .4 ? .8 : 0; m.fist = .15; return out;
      case 'spready': use(SP_READY(0)); m.fistR = .25; NECK(); return out;
      case 'sprock': { const o = SP_ROCK((S.p || 0) % 2); use(o); m.fistR = .25; m.effort = .3 + .4 * (S.power || 0); NECK(); return out; }
      case 'spaim': use(SP_GLIDE(S.k)); m.fistR = .25; m.effort = .8; NECK(); return out;
      case 'spput': { const T = S.t; use(SP_PUT(T)); m.effort = T < .5 ? 1 : .2; m.shout = T > .1 && T < .7 ? .9 : 0; m.fistR = .12; const u = sm(.05, .19, T), a = S.ang || .7;
        if (T < .06) NECK(); else armTo('R', 'root', [lerp(.35, .56 + .72 * Math.cos(a), u), lerp(1.45, 1.62 + .78 * Math.sin(a), u), lerp(.05, .1, u)], [.1, -.4, 1], 1 - sm(.24, .42, T), { palm: [Math.cos(a), Math.sin(a), 0], fingers: [-.3 * u, 1, .1], flex: 1 }); return out; }
      case 'dtready': use(DT_READY((t * .8) % 2)); m.fistR = .3; return out;
      case 'dtspin': { const o = DT_SPIN(((S.yaw / TAU) % 1 + 1) % 1); o.yaw = S.yaw; const c = Math.cos(S.yaw), s = Math.sin(S.yaw); for (const q of ['l', 'r']) { const x = o[q + 'X'], z = o[q + 'Z']; o[q + 'X'] = x * c + z * s; o[q + 'Z'] = -x * s + z * c; o[q + 'To'] = q === 'l' ? S.yaw : -S.yaw; } use(o); m.fistR = .3; m.effort = .5; return out; }
      case 'dtthrow': use(DT_THROW(S.t)); m.fistR = S.t < .12 ? .3 : .1; m.effort = S.t < .5 ? 1 : 0; m.shout = S.t > .08 && S.t < .7 ? .9 : 0; return out;
      case 'jtready': stand(st, t, out); arms(out, { lAa: .16, lE: .3 }, .4); armTo('R', 'body', [.02, .74, .3], [.6, -.6, .6], 1, { palm: [0, 1, 0], fingers: [-.5, .3, -.5] }); m.fistR = .75; return out;
      case 'jtaim': use(JT_AIM(S.k)); m.effort = .8; m.fistR = .75; armTo('R', 'body', [-.72, .58, .34], [-.2, -1, .3], 1, { palm: [0, 1, 0], fingers: [-.4, .2, .5] }); return out;
      case 'jtthrow': { const T = S.t; use(JT_THROW(T)); m.effort = T < .4 ? 1 : .2; m.shout = T > .06 && T < .7 ? 1 : 0; m.fistR = T < .13 ? .7 : .15;
        const w = 1 - sm(.3, .5, T), a = sm(0, .065, T), b = sm(.055, .135, T), c = sm(.135, .3, T), y0 = .82 + (st.o.y - .82) * .8; const p = [lerp(lerp(lerp(-.38, .32, a), 1.12, b), 1.5, c), lerp(lerp(lerp(1.4, 1.62, a), 1.98, b), .75, c) + (y0 - .82) * .2, lerp(lerp(lerp(.34, .42, a), .22, b), -.3, c)]; armTo('R', 'root', p, [.3 * a, lerp(-1, .15, a), 1], w, { palm: [0, 1, 0], fingers: [-.4, .2, -.3] }); return out; }
      case 'hjoff': { const o = LJ_OFF(clamp(.2 + S.k * .8, 0, 1)); o.lA = lerp(o.lA, 2.2, S.k); o.rA = lerp(o.rA, 1.6, S.k); o.lean = -.1; o.roll = -.2 * (1 - S.k); use(o); m.effort = .9; return out; }
      case 'hjfly': { const o = HJ_FLY(S.k), a = S.arch == null ? 1 : S.arch, w = sm(.36, .5, S.k) * (1 - sm(.55, .7, S.k)); o.lean *= lerp(1, .15 + .95 * a, w); o.lT += w * (1 - a) * .55; o.rT += w * (1 - a) * .55; o.y = S.y; o.yaw = S.yaw || 0; use(o); m.free = true; m.effort = .5; m.fist = .1; return out; }
      case 'mat': { const T = S.t, o = MAT(T); if (S.ok === false) { o.lA = Math.min(o.lA, .4); o.rA = Math.min(o.rA, .4); o.lAa = Math.max(o.lAa, .5); } else if (T > 1) { const p = Math.max(0, Math.sin((T - 1) * 11)) * .25; o.lA += p; o.rA += p; m.shout = .8; m.smile = 1; } o.y += S.y; o.yaw = S.yaw || 0; use(o); m.free = true; m.fist = S.ok ? .9 : .2; m.sad = S.ok === false && T > .4 ? 1 : 0; return out; }
      case 'pvready': stand(st, t, out); carry(st, S, out, armTo, m); return out;
      case 'pvoff': case 'pvswing': case 'pvfly': return vault(st, S, out, m, armTo);
      case 'cheer': { const k = S.style == null ? st.look.i % 3 : S.style, T = S.t || 0; m.shout = .9; m.smile = .9; m.fist = .9;
        if (k === 1 && clips.dance && T > .4) { sample('dance', T * 1.1, out); out.p.y += clips.dance.lift; out.p.x *= .5; out.p.z *= .5; m.shout = .3; m.fist = .4; m.ground = 1; return out; }
        stand(st, t, out); const j = Math.max(0, Math.sin(T * 7)) * (T < 2.6 ? 1 : 0); out.p.y += j * j * .26; m.free = j > .1; for (const s of ['L', 'R']) { const b = (1 - j) * .3; out[J['thigh' + s]].multiply(rz(b)); out[J['shin' + s]].multiply(rz(-b * 1.8)); out[J['foot' + s]].multiply(rz(b * .8 - j * .7)); }
        const w = Math.sin(T * 7 + .6) * .22; if (k === 2) arms(out, { rAa: 2.5, rA: .5 + w, rE: .9 - w * 2, rAw: 1, lA: -.4, lAa: .8, lE: 1.5, lAw: -1 }, sm(0, .25, T)); else arms(out, { lAa: 2.5 + w, rAa: 2.5 - w, lA: .25, rA: .25, lE: .4, rE: .4, lAw: 1.2, rAw: 1.2 }, sm(0, .25, T)); if (m.free) return out; m.ground = 1; return out; }
      case 'wave': stand(st, t, out); { const w = Math.sin(t * 8 + st.seed * 9) * .3; arms(out, { rAa: 2.35, rA: .3, rE: .7 + w, rAw: 1.1, lA: .02, lAa: .16, lE: .25 }, 1); } m.smile = 1; m.fist = .08; m.ground = 1; return out;
      case 'podium': stand(st, t, out); { const c = (t * .22 + st.seed) % 1, up = S.place === 1 ? 1 - sm(.62, .7, c) + sm(.96, 1, c) : sm(.3, .36, c) * (1 - sm(.62, .7, c)), w = Math.sin(t * 6 + st.seed * 9) * .12; arms(out, S.place === 1 ? { lAa: 2.5 + w, rAa: 2.5 - w, lA: .25, rA: .25, lE: .35, rE: .35, lAw: 1.2, rAw: 1.2 } : { rAa: 2.35, rA: .3, rE: .7 + w * 2, rAw: 1.1, lA: .02, lAa: .16, lE: .25 }, up); m.shout = up * .5; } m.smile = 1; m.fist = .25; m.ground = 1; return out;
      case 'sad': stand(st, t, out); { const k = sm(0, .5, S.t == null ? 1 : S.t); out[J.waist].multiply(rz(-.15 * k)); out[J.neck].multiply(rz(-.28 * k)); out[J.head].multiply(rz(-.2 * k)); arms(out, st.look.i % 2 ? HEAD : HIPS, k); } m.sad = 1; m.smile = 0; m.ground = 1; return out;
      case 'puff': stand(st, t, out); { out.p.y -= .07; for (const s of ['L', 'R']) { out[J['thigh' + s]].multiply(rz(.5)); out[J['shin' + s]].multiply(rz(-.55)); } out[J.waist].multiply(rz(-.55)); out[J.chest].multiply(rz(-.3)); out[J.neck].multiply(rz(.2)); armTo('L', 'knee', [.06, .06, -.02], [-.3, 0, -1], 1, { palm: [-.3, -1, 0], fingers: [.6, -.8, 0] }); armTo('R', 'knee', [.06, .06, .02], [-.3, 0, 1], 1, { palm: [-.3, -1, 0], fingers: [.6, -.8, 0] }); } m.breathe = 1; m.fist = .15; m.smile = 0; m.ground = 1; return out;
      default: stand(st, t, out); { const g = Math.floor(t / 3.4 + st.seed * 7), q = Math.sin(g * 12.9 + st.seed * 78) * 43758.5, r = q - Math.floor(q), u = (t / 3.4 + st.seed * 7) % 1, w = sm(0, .12, u) * (1 - sm(.86, 1, u)); if (r < .3) { arms(out, HIPS, w); } else if (r < .5) { const s = Math.sin(t * 16) * .1; arms(out, { lA: s, rA: -s, lAa: .28, rAa: .28, lE: .2, rE: .2 }, w); } } m.ground = 1; return out;
    }
  }
  function stand(st, t, out) { sample('idle', t + st.seed * 17, out); out.p.y += clips.idle.lift; return out; }
  const RUN0 = 0;
  function running(st, S, v, t, dt, out, m, armTo) {
    const L = v > 3.2 ? strideOf(v) : lerp(1.384, 2.342, sm(1.2, 3.05, v)), d = S.drive || 0; st.ph = ((st.ph || 0) + v * dt / Math.max(.8, L)) % 1; const ph = st.ph;
    const at = (n, q) => { const c = clips[n]; sample(n, (ph - RUN_OFF + 1) % 1 * c.n / c.fps, q); q.p.y += c.lift; return q; };
    const k = sm(3.0, 5.2, v + d * 4); let o = null;
    if (k > 0) { o = sprintPose(ph, Math.max(v, 3.5), d, m); if (S.fwd) o.fwd += S.fwd; if (S.roll) o.roll += S.roll; }
    if (k >= 1) { st.o = o; handPose(o, out); }
    else { at('walk', out); if (v > 1.3) mixPose(out, at('jog', L2), sm(1.3, 3.05, v)); if (k > 0) { handPose(o, L2); mixPose(out, L2, k); } m.fist = .45; const still = 1 - sm(.15, 1.0, v); if (still > 0) { stand(st, t, L2); mixPose(out, L2, still); } }
    if (S.hold === 'jav') {      // carried over the shoulder, then drawn back with the arm long and the chest turned
      const w = S.draw || 0; out[J.waist].premultiply(ry(-.28 * w)); out[J.chest].premultiply(ry(-.4 * w)); out[J.upper].premultiply(ry(-.32 * w)); out[J.neck].premultiply(ry(.5 * w)); out[J.head].premultiply(ry(.45 * w));
      armTo('R', 'body', [lerp(-.04, -.62, w), lerp(.76, .6, w), lerp(.27, .36, w)], [lerp(.7, -.2, w), lerp(-.5, -1, w), .4], 1, { palm: [0, 1, 0], fingers: [-.5, .3, lerp(-.5, .4, w)] }); m.fistR = .75; if (w > .1) arms(out, { lA: 1.35, lAa: .35, lE: .75 }, w * .0);
    }
    if (S.hold === 'pole') carry(st, S, out, armTo, m);
    return out;
  }
  /* carrying the pole: right hand at the hip, left hand in front of the chest; then both go up to plant it */
  function carry(st, S, out, armTo, m) {
    const u = S.plant || 0; m.fistL = m.fistR = .8; const a = sm(0, .5, u), b = sm(.4, 1, u), q = (p0, p1, p2) => p0.map((x, i) => lerp(lerp(x, p1[i], a), p2[i], b));
    armTo('R', 'body', q([-.3, .12, .3], [-.05, .42, .3], [.12, 1.16, .06]), [-1, lerp(.1, .3, b), 1], 1, { palm: [lerp(0, .7, b), lerp(-.9, .3, b), 0], fingers: [0, lerp(0, .8, b), -1] }); armTo('L', 'body', q([.28, .3, .1], [.36, .5, .12], [.34, .78, .02]), [lerp(-.3, .3, b), -1, -.8], 1, { palm: [lerp(0, .7, b), lerp(-.9, .3, b), 0], fingers: [0, lerp(0, .8, b), 1] });
  }
  /* on the pole: the stadium says where both hands are (S.hr, S.hl, in the athlete's frame) and where the hips hang */
  function vault(st, S, out, m, armTo) {
    let o; if (S.act === 'pvoff') { o = LJ_OFF(clamp(S.k, 0, 1)); o.lA = o.rA = 2.7; o.fwd += S.fwd || 0; } else { o = S.act === 'pvswing' ? PV_SWING(S.k) : PV_FLY(S.k); if (S.from != null && S.k < .2) o = blend(PV_SWING(S.from), o, sm(0, .2, S.k)); o.y = S.y; o.fwd = S.fwd || 0; m.free = true; }
    st.o = o; handPose(o, out); m.effort = .9; m.fistL = m.fistR = S.w > .4 ? .85 : .15; if (S.w > 0) { armTo('R', 'root', S.hr, [-1, -.3, 1], S.w, {}); armTo('L', 'root', S.hl, [-.6, -.3, -1], S.wl == null ? S.w : S.wl, {}); } return out;
  }

  /* ================= one athlete ================= */
  const FADE = { line: .4,  run: .16, set: .32, marks: .4, hurdle: .07, ljoff: .1, ljfly: .06, ljland: .05, spaim: .12, spput: .04, sprock: .3, dtspin: .2, dtthrow: .05, jtaim: .14, jtthrow: .04, hjoff: .1, hjfly: .07, mat: .06, pvoff: .1, pvswing: .12, pvfly: .06, cheer: .3, sad: .5 };
  const twist = (q, ax, tw) => { const d = q.x * ax.x + q.y * ax.y + q.z * ax.z; tw.set(ax.x * d, ax.y * d, ax.z * d, q.w); const l = tw.length(); return l < 1e-5 ? tw.identity() : tw.normalize(); };
  const tw = new Q4(), h1 = new Q4(), FACE = body.face, faceBones = [...new Set(Object.values(FACE).flatMap(o => Object.keys(o)))], faceQ = Object.fromEntries(Object.entries(FACE).map(([k, o]) => [k, Object.fromEntries(Object.entries(o).map(([n, q]) => [n, new Q4(...q)]))]));

  /* who = { look: 0..7, color: kit colour, bib, name } */
  async function create(who) {
    const i = ((who.look % LOOKS.length) + LOOKS.length) % LOOKS.length, K = LOOKS[i], hairName = K.hair === 'buzz' ? null : K.hair;
    const [skinT, hairT, eyeT, brows, lashes] = await Promise.all([tex(K.skin, 1), hairName ? tex((HAIR_AT[hairName] || 'soccer/') + hairName + '.webp', 1) : null, tex('soccer/eye-' + K.eyes + '.webp', 1), tex('soccer/brows.webp', 1), tex('soccer/lashes.webp', 1)]);
    const { P, H } = shape(K.w, K.height), own = [], T = (x) => { own.push(x); return x; }, hc = new THREE.Color(K.hc), bc = hc.clone().multiplyScalar(.55), lift = K.lift || 1;
    const light = lum(who.color) > .32, trim = light ? '#14233f' : '#ffffff', shortC = light ? '#16233f' : '#f3f5f9', shoe = ['#ff4d2e', '#d6ff3a', '#39e0c8', '#ff3d8b', '#ffd23f', '#f4f6fb', '#8f6bff', '#ff8a1f'][i];
    const air = { value: new THREE.Vector4(0, i * 2.1, 0, K.height) }, sweat = { value: .12 };
    const mats = {
      skin: surface(std({ map: skinT, color: new THREE.Color(K.tint).multiplyScalar(lift), normalMap: skinN, normalScale: new THREE.Vector2(.55, .55), roughness: .5, envMapIntensity: .6 }), 'skin', { tBeard: { value: beard }, uBeard: { value: new THREE.Vector4(bc.r, bc.g, bc.b, K.beard) }, uSweat: sweat }),
      shirt: surface(std({ map: T(singletTex(who.color, trim, who.bib, who.name)), normalMap: shirtN, normalScale: new THREE.Vector2(.36, .36), roughness: .7, side: THREE.DoubleSide, envMapIntensity: .5 }), 'shirt', { uAir: air }),
      shorts: surface(std({ map: T(shortsTex(shortC)), normalMap: shortsN, normalScale: new THREE.Vector2(.5, .5), roughness: .72, side: THREE.DoubleSide, envMapIntensity: .5 }), 'shorts', { uAir: air }),
      socks: surface(std({ color: 0xf2f4f7, roughness: .92, envMapIntensity: .4 }), 'plain'),
      boots: surface(std({ map: T(bootTex(shoe, i % 2 ? '#15171c' : '#ffffff')), normalMap: bootN, roughness: .38, side: THREE.DoubleSide }), 'boots'), studs: std({ color: 0x9aa0a8, roughness: .3, metalness: .6 }),
      hair: surface(std({ map: hairT, color: hc.clone().multiply(new THREE.Color(1.6, 1.42, 1.28)), alphaTest: .3, alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide, roughness: .62, envMapIntensity: .4 }), 'hair'),
      eyes: surface(std({ map: eyeT, roughness: .08, alphaTest: .3, envMapIntensity: .8 }), 'eyes'),
      brows: std({ map: brows, color: hc.clone().multiplyScalar(.7), transparent: true, opacity: K.brow || 1, depthWrite: false, roughness: .8, polygonOffset: true, polygonOffsetFactor: -1 }), lashes: std({ map: lashes, color: 0x1a1210, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: .8 }),
      teeth: new THREE.MeshBasicMaterial({ color: 0xb9ac9a })
    };
    const main = ['skin', 'shirt', 'shorts', 'socks', 'boots', 'studs'].concat(hairName ? ['hair'] : []), fine = ['eyes', 'brows', 'lashes', 'teeth'], file = n => n === 'hair' ? hairName : n;
    const joints = bones.map(b => { const o = new THREE.Bone(); o.name = b.name; return o; }); bones.forEach((b, n) => { const h = H[n]; if (b.parent < 0) joints[n].position.set(...h); else { const q = H[b.parent]; joints[n].position.set(h[0] - q[0], h[1] - q[1], h[2] - q[2]); joints[b.parent].add(joints[n]); } });
    const root = new THREE.Group(); root.add(joints[0]); root.updateMatrixWorld(true); const skel = new THREE.Skeleton(joints);
    const mesh = (names, cast) => { const m = new THREE.SkinnedMesh(geometry(P, names.map(file), names.map((_, q) => q), cast ? Math.max(0, HAIR.indexOf(hairName)) : null), names.map(n => mats[n])); m.bind(skel, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; root.add(m); return m; };
    const mMain = mesh(main, true), mFine = mesh(fine, false);
    const hv = n => new V3(...H[BI[n]]), LEG = {}; for (const s of ['L', 'R']) LEG[s] = { hip: hv('upperleg01.' + s).sub(hv('root')), kn: hv('lowerleg01.' + s).sub(hv('upperleg01.' + s)), an: hv('foot.' + s).sub(hv('lowerleg01.' + s)), ay: hv('foot.' + s).y };
    // hands: which way the fingers, knuckles and palm point at rest; fingers curl about the line across the knuckles
    const curl = [], hand = {}; for (const s of ['L', 'R']) { const a = hv('finger2-1.' + s), b = hv('finger5-1.' + s), across = b.clone().sub(a).normalize(), mid = hv('finger3-1.' + s).sub(hv('wrist.' + s)); for (let f = 1; f <= 5; f++) for (let q = 1; q <= 3; q++) { let ax = across.clone(); if (f === 1) { const d = hv('finger1-3.' + s).sub(hv('finger1-1.' + s)).normalize(); ax = d.cross(across).cross(d).normalize().lerp(across, .4).normalize(); } curl.push({ j: joints[BI[`finger${f}-${q}.${s}`]], ax, f, q, s, sg: 1 }); } const dn = across.clone().cross(hv('finger3-2.' + s).sub(hv('finger3-1.' + s))), sg = dn.dot(Y) > 0 ? -1 : 1; curl.slice(-15).forEach(c => { c.sg = sg; });
      const fi = mid.clone().normalize(), pn = across.clone().cross(fi).normalize(); if (pn.y > 0) pn.negate(); hand[s] = { fi, pn, rest: basis(fi, pn).invert(), len: mid.length() }; }      // arms hang a little out, palms down
    return { root, joints, mMain, mFine, mats, own, LEG, curl, hand, look: Object.assign({ i }, K), air: air.value, sweat, seed: (i * .137 + who.bib * .31) % 1, cur: newPose(), from: newPose(), out: newPose(), act: null, fade: 1, fadeT: .2, mood: {}, ik: {}, ikw: { L: 0, R: 0 }, face: { blink: 0, shout: 0, smile: 0, effort: 0, sad: 0, breathe: 0 }, puff: 0, hy: 0, hp: 0, fL: .3, fR: .3, k: hv('upperleg01.R').y / HIP0, ph: 0, first: true };
  }
  function basis(fi, pn) { const a = fi.clone().normalize(), n = pn.clone().sub(a.clone().multiplyScalar(pn.dot(a))).normalize(), c = a.clone().cross(n); return new Q4().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, n, c)); }
  const bone = (st, n) => st.joints[BI[n]], AX = {}; for (const s of ['L', 'R']) { AX['arm' + s] = dirRest('upperarm01.' + s, 'lowerarm01.' + s); AX['fore' + s] = dirRest('lowerarm01.' + s, 'wrist.' + s); AX['thigh' + s] = dirRest('upperleg01.' + s, 'lowerleg01.' + s); AX['shin' + s] = dirRest('lowerleg01.' + s, 'foot.' + s); }
  function drive(st, o) {                                                   // spread the 22 joint turns over the real skeleton
    const b = n => bone(st, n), half = (q, k, out) => out.copy(id).slerp(q, k);
    st.joints[0].position.copy(o.p); st.joints[0].quaternion.copy(o[0]);
    half(o[J.waist], .5, b('spine05').quaternion); half(o[J.waist], .5, b('spine04').quaternion); half(o[J.chest], .5, b('spine03').quaternion); half(o[J.chest], .5, b('spine02').quaternion); b('spine01').quaternion.copy(o[J.upper]);
    half(o[J.neck], .5, b('neck01').quaternion); half(o[J.neck], .5, b('neck02').quaternion); half(o[J.head], .5, b('neck03').quaternion); half(o[J.head], .5, b('head').quaternion);
    const split = (q, ax, n1, n2, k) => { twist(q, ax, tw); half(tw, k, h1); b(n1).quaternion.copy(q).multiply(h1.invert()); b(n2).quaternion.copy(h1); };
    for (const s of ['L', 'R']) {
      b('clavicle.' + s).quaternion.copy(o[J['clav' + s]]); const arm = o[J['arm' + s]], sh = b('shoulder01.' + s).quaternion; half(arm, .18, sh); qa.copy(sh).invert().multiply(arm); split(qa, AX['arm' + s], 'upperarm01.' + s, 'upperarm02.' + s, .5); b('upperarm02.' + s).quaternion.invert();
      split(o[J['fore' + s]], AX['fore' + s], 'lowerarm01.' + s, 'lowerarm02.' + s, .6); b('lowerarm02.' + s).quaternion.invert(); b('wrist.' + s).quaternion.copy(o[J['hand' + s]]);
      split(o[J['thigh' + s]], AX['thigh' + s], 'upperleg01.' + s, 'upperleg02.' + s, .5); b('upperleg02.' + s).quaternion.invert(); split(o[J['shin' + s]], AX['shin' + s], 'lowerleg01.' + s, 'lowerleg02.' + s, .5); b('lowerleg02.' + s).quaternion.invert();
      b('foot.' + s).quaternion.copy(o[J['foot' + s]]); b('toe2-1.' + s).quaternion.copy(o[J['toe' + s]]);
    }
  }
  /* Bring a palm to a point: bend the elbow the right way, turn the hand to hold. Works on the finished skeleton, in the athlete's own frame. */
  const M4 = new THREE.Matrix4(), RI = new THREE.Matrix4(), pS = new V3(), pE = new V3(), pW = new V3(), tq = new Q4(), rq = new Q4(), d1 = new V3(), d2 = new V3(), hn = new V3();
  const lp = (st, n, out) => out.setFromMatrixPosition(M4.multiplyMatrices(RI, bone(st, n).matrixWorld)), lq = (st, n, out) => { M4.multiplyMatrices(RI, bone(st, n).matrixWorld); return out.setFromRotationMatrix(M4); };
  const swing = (st, n, q) => { const b = bone(st, n); lq(st, b.parent.name, tq); rq.copy(tq).multiply(b.quaternion); b.quaternion.copy(tq.invert()).multiply(q).multiply(rq); b.updateMatrixWorld(true); };      // turn a bone by q, given in the athlete's frame
  const fromTo = new Q4();
  function hold(st, s, I, w, o) {
    const g = new V3(...I.p), h = st.hand[s], u = '.' + s; hn.set(...I.hint);
    if (I.ref === 'body') g.add(o.p); else if (I.ref === 'head') { lp(st, 'head', d1); lq(st, 'head', tq); g.applyQuaternion(tq).add(d1); hn.applyQuaternion(tq); } else if (I.ref === 'knee') { lp(st, 'lowerleg01' + u, d1); g.add(d1); }
    lp(st, 'upperarm01' + u, pS); lp(st, 'lowerarm01' + u, pE); lp(st, 'wrist' + u, pW); const a = pS.distanceTo(pE), b = pE.distanceTo(pW);
    // the palm goes to the point, so the wrist stops short of it
    let want = null; if (I.palm) { const f = new V3(...I.fingers), p = new V3(...I.palm); if (I.ref === 'head') { p.applyQuaternion(tq); f.applyQuaternion(tq); } want = basis(f, p).multiply(h.rest); g.addScaledVector(p.normalize(), -.028).addScaledVector(f.clone().addScaledVector(p, -f.dot(p)).normalize(), -h.len * .82); }
    else { d1.copy(g).sub(pS).normalize(); g.addScaledVector(d1, -h.len * .75); }
    g.lerpVectors(pW, g, w); d1.copy(g).sub(pS); let D = d1.length(); d1.normalize(); D = clamp(D, Math.abs(a - b) + .02, a + b - .004);
    hn.addScaledVector(d1, -hn.dot(d1)); if (hn.lengthSq() < 1e-4) hn.set(0, -1, 0); hn.normalize(); if (w < 1) { d2.copy(pE).sub(pS); d2.addScaledVector(d1, -d2.dot(d1)); if (d2.lengthSq() > 1e-4) hn.lerpVectors(d2.normalize(), hn, w).normalize(); }
    const c = clamp((a * a + D * D - b * b) / (2 * a * D), -1, 1), E = new V3().copy(pS).addScaledVector(d1, a * c).addScaledVector(hn, a * Math.sqrt(1 - c * c));
    swing(st, 'upperarm01' + u, fromTo.setFromUnitVectors(d2.copy(pE).sub(pS).normalize(), d1.copy(E).sub(pS).normalize()));
    lp(st, 'lowerarm01' + u, pE); lp(st, 'wrist' + u, pW); swing(st, 'lowerarm01' + u, fromTo.setFromUnitVectors(d2.copy(pW).sub(pE).normalize(), d1.copy(g).sub(pE).normalize()));
    if (want) { const wr = bone(st, 'wrist' + u); lq(st, wr.parent.name, tq); rq.copy(tq.invert()).multiply(want); /* a wrist only bends so far */ const an = 2 * Math.acos(clamp(Math.abs(rq.w), 0, 1)), cap = 1.35; if (an > cap) rq.copy(id).slerp(qa.copy(tq).multiply(want), cap / an); wr.quaternion.slerp(rq, w); wr.updateMatrixWorld(true); }
  }

  const wrap = a => ((a + Math.PI * 3) % TAU + TAU) % TAU - Math.PI, look1 = new V3();
  /* S: act and its numbers; x, y, z, head place the athlete; look = a point to watch (world) */
  function update(st, S, dt, t, near) {
    const o = st.out, m = st.mood;
    if (S.act !== st.act) { copyPose(st.from, o);
      if (st.act && !S.cut) { const R = st.root, a = S.head || 0, dx = R.position.x - (S.x || 0), dz = R.position.z - (S.z || 0), far = Math.hypot(dx, dz) > 4; if (!far) { tv.copy(o.p).applyQuaternion(ry(R.rotation.y)); tv.x += dx; tv.z += dz; tv.y += R.position.y - (S.py || 0); st.from.p.copy(tv.applyQuaternion(ry(-a))); st.from[0].premultiply(ry(R.rotation.y - a)); } }      /* carry on from exactly where the body was */ st.fade = S.cut ? 1 : 0; st.fadeT = FADE[S.act] || .22; if (S.act === 'run' && st.act === 'hurdle') st.fadeT = .1; if (S.act === 'run' && st.act === 'set') st.fadeT = .24; st.act = S.act; }
    pose(st, S, t, dt, st.cur); if (!m.free) st.cur.p.multiplyScalar(st.k); else { st.cur.p.x *= st.k; st.cur.p.z *= st.k; }
    // feet that stand somewhere
    copyPose(o, st.cur); const q0 = st.o; if (q0) for (const s of ['L', 'R']) { const k = s === 'L' ? 'l' : 'r', w = q0[k + 'G']; if (!(w > .001)) continue; const L = st.LEG[s], f = footOf(o, s, L, legs[s]), foot = ry((s === 'L' ? 1 : -1) * q0[k + 'To']).multiply(rz(q0[k + 'F'])); if (w < 1) foot.copy(f.q3.clone().slerp(foot, w)); const p = q0[k + 'F'], roll = p < 0 ? .12 - .12 * Math.cos(p) - L.ay * Math.sin(p) : .055 * Math.cos(p) - .055 - L.ay * Math.sin(p), to = (s === 'L' ? 1 : -1) * q0[k + 'To'];      // the foot rolls over its ball or its heel
      tv2.set(lerp(f.an.x, q0[k + 'X'] * st.k + roll * Math.cos(to), w), lerp(f.an.y, drop(foot, L) + q0[k + 'Y'], w), lerp(f.an.z, q0[k + 'Z'] - roll * Math.sin(to), w)); reach(o, s, L, f, tv2, foot); }
    if (st.first) st.fade = 1; st.fade = Math.min(1, st.fade + dt / st.fadeT); if (st.fade < 1) { const u = st.fade * st.fade * (3 - 2 * st.fade); copyPose(S1, st.from); mixPose(S1, o, u); copyPose(o, S1); }
    copyPose(st.keep || (st.keep = newPose()), o);
    st.puff += ((S.v || 0) > 5 || S.tired ? 1 - st.puff : -st.puff) * dt * ((S.v || 0) > 5 ? .5 : .1); const br = Math.sin(t * lerp(1.7, 4.4, st.puff) + st.seed * 9) * lerp(.012, .035, st.puff); o[J.upper].multiply(rz(br)); o[J.neck].multiply(rz(-br)); o[J.clavL].multiply(rx(br * .8)); o[J.clavR].multiply(rx(-br * .8));
    st.root.position.set(S.x || 0, S.py || 0, S.z || 0); st.root.rotation.set(0, S.head || 0, 0);
    // eyes and head on something worth watching
    let hy = 0, hp = 0; const wl = S.look ? 1 : 0; if (S.look) { const dx = S.look.x - S.x, dz = S.look.z - S.z, d = Math.hypot(dx, dz); look1.set(1, 0, 0).applyQuaternion(qa.copy(o[0]).multiply(o[J.waist]).multiply(o[J.chest]).multiply(o[J.upper])); const by = Math.atan2(-look1.z, look1.x); hy = wrap(Math.atan2(-dz, dx) - (S.head || 0) - by); hy = Math.abs(hy) > 2.3 ? 0 : clamp(hy, -1.15, 1.15); hp = clamp(Math.atan2(S.look.y - (S.py || 0) - 1.65, Math.max(d, .5)), -.62, .7); }
    const hf = 1 - Math.exp(-dt * 7); st.hy += (hy - st.hy) * hf; st.hp += (hp - st.hp) * hf; st.wl = (st.wl || 0) + (wl - (st.wl || 0)) * hf; if (st.wl > .01) { dq.copy(ry(st.hy * .5)).multiply(rz(st.hp * .45)); o[J.neck].slerp(id, .6 * st.wl).multiply(dq); o[J.head].slerp(id, .6 * st.wl).multiply(dq); }
    // never through the ground
    if (!m.free || S.floor) { const low = Math.min(footOf(o, 'L', st.LEG.L, legs.L).low, footOf(o, 'R', st.LEG.R, legs.R).low); if (low < 0 || m.ground) o.p.y -= low; }
    clock.value = t % 600; st.air.x += (clamp((S.v || 0) / 9, 0, 1) - st.air.x) * (1 - Math.exp(-dt * 5)); st.sweat.value = Math.min(1, st.sweat.value + dt * (S.v || 0) / 700);
    drive(st, o); st.root.updateMatrixWorld(true);
    if (st.ik.L || st.ik.R || st.ikw.L > .02 || st.ikw.R > .02) { RI.copy(st.root.matrixWorld).invert(); for (const s of ['L', 'R']) { const I = st.ik[s]; if (I) { st.ikw[s] = st.first || S.cut ? 1 : Math.min(1, st.ikw[s] + dt * 7); const u = st.ikw[s]; st.ikl = st.ikl || {}; hold(st, s, I, (I.w == null ? 1 : I.w) * u * u * (3 - 2 * u), o); } else st.ikw[s] = 0; } }
    copyPose(o, st.keep); st.first = false;
    // hands and face
    const fk = 1 - Math.exp(-dt * 16); st.fL += ((m.fistL == null ? m.fist : m.fistL) - st.fL) * fk; st.fR += ((m.fistR == null ? m.fist : m.fistR) - st.fR) * fk;
    for (const h of st.curl) { const k = h.s === 'L' ? st.fL : st.fR; h.j.quaternion.setFromAxisAngle(h.ax, h.sg * (h.f === 1 ? k * [.55, .95, 1.1][h.q - 1] : k * [1.05, 1.45, .9][h.q - 1] + (h.f - 3) * .03)); }
    if (near !== false) {
      const F = st.face, e = 1 - Math.exp(-dt * 12), bt = (t + st.seed * 11) % (3.1 + st.seed * 2); F.blink = lerp(.06 + F.effort * .1 + F.smile * .12, 1, bt < .16 ? Math.sin(bt / .16 * Math.PI) : 0); for (const n of ['shout', 'smile', 'effort', 'sad', 'breathe']) F[n] += ((m[n] || 0) - F[n]) * e;
      for (const n of faceBones) { const q = bone(st, n).quaternion.identity(); for (const k in F) { const u = faceQ[k] && faceQ[k][n]; if (u && F[k] > .01) q.multiply(qa.copy(id).slerp(u, F[k])); } }
      const ey = clamp(st.hy * .25, -.35, .35); for (const s of ['L', 'R']) bone(st, 'eye.' + s).quaternion.copy(ry(ey));
    }
  }
  /* The middle of a palm, in the world. */
  const pa = new V3(), pb = new V3();
  function palm(st, s, out) { bone(st, 'wrist.' + s).updateWorldMatrix(true, true); bone(st, 'finger3-1.' + s).getWorldPosition(pa); bone(st, 'wrist.' + s).getWorldPosition(pb); bone(st, 'wrist.' + s).getWorldQuaternion(tq); d1.copy(st.hand[s].pn).applyQuaternion(tq); return out.copy(pb).lerp(pa, .82).addScaledVector(d1, .028); }
  function remove(st) { st.root.parent && st.root.parent.remove(st.root); st.mMain.geometry.dispose(); st.mFine.geometry.dispose(); st.mMain.skeleton.dispose(); Object.values(st.mats).forEach(m => m.dispose()); st.own.forEach(x => x.dispose()); }
  return { create, update, remove, palm, bone, strideOf, LOOKS };
}
