/* ================================================================
   SPEED FISTS: Chance shadow boxes with 3D boxing gloves, seen from
   his own eyes, in a gym at night. A spotlight behind him throws his
   real shadow on the wall, and the shadow boxes along with him.

   - His fists start slow (sleepy fists) and get faster with every
     punch: boxer, cheetah, race car, jet, sonic boom, rocket,
     lightning, the speed of light, and then INFINITY (pretend: in real
     life nothing goes faster than light, and the game says so).
   - At top speeds the fists blur into afterimages, leave light trails
     and make shock rings in the air.
   - Punch the pads to earn coins. Spend them in the Fist Shop on glove
     skins: golden, chrome, lightning, fire, ice, lava, rainbow,
     galaxy, diamond, candy cane and the speed of light.

   Controls: tap the left or right side to jab with that hand, hold to
   punch super fast with both, swipe up for an uppercut, swipe sideways
   for a hook. Keys: arrows or A/D/W/S, and hold Space.
   Everything is saved in this browser only (localStorage).
   ================================================================ */
import * as THREE from './three.module.min.js';

const $ = (id) => document.getElementById(id);
const canvas = $('c');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { renderer = null; }
if (!renderer) { $('msg').textContent = 'Speed Fists needs a browser with 3D graphics (WebGL). Try Safari or Chrome.'; $('msg').classList.remove('hide'); throw new Error('no webgl'); }
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

/* ----------------------------- save ----------------------------- */
const KEY = 'arcade.fists.v1';
const S = Object.assign({ coins: 0, owned: ['red'], skin: 'red', best: 0, punches: 0, hits: 0, sound: true, firsts: {} }, (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } })());
if (!Array.isArray(S.owned) || S.owned.indexOf('red') < 0) S.owned = ['red'].concat(Array.isArray(S.owned) ? S.owned : []);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ----------------------------- the gym ----------------------------- */
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x120a1e);
scene.fog = new THREE.Fog(0x120a1e, 9, 22);
const camera = new THREE.PerspectiveCamera(60, 1, 0.03, 1200);
camera.position.set(0, 1.5, 0);
const LOOK = new THREE.Vector3(0, 1.3, -3);
camera.lookAt(LOOK);

const hemi = new THREE.HemisphereLight(0xb8a8ff, 0x2a1a20, 0.42); scene.add(hemi);
const key = new THREE.DirectionalLight(0xfff0e0, 1.5); key.position.set(1.2, 3, 1.5); key.target.position.set(0, 1.3, -0.8); scene.add(key, key.target);
const rim = new THREE.DirectionalLight(0x7a9cff, 0.9); rim.position.set(-2, 2, -3); scene.add(rim);
// the spotlight behind him that throws his shadow on the wall
const spot = new THREE.SpotLight(0xfff2dc, 5.5, 0, 0.5, 0.5, 0);
spot.position.set(0, 1.15, 1.9); spot.target.position.set(0, 2.2, -7);
spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0004; spot.shadow.camera.near = 0.3; spot.shadow.camera.far = 12;
scene.add(spot, spot.target);
// a soft studio sky for shiny gloves to reflect
(() => {
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 p; void main(){ vec3 n = normalize(p); float h = n.y; vec3 c = mix(vec3(0.25,0.18,0.35), vec3(1.6,1.5,1.7), smoothstep(-0.1, 0.7, h)); c += vec3(1.2,0.9,0.6) * pow(max(0.0, dot(n, normalize(vec3(0.6,0.5,0.6)))), 18.0) * 3.0; c += vec3(0.5,0.6,1.4) * pow(max(0.0, dot(n, normalize(vec3(-0.7,0.3,-0.5)))), 10.0) * 2.0; gl_FragColor = vec4(c, 1.0); }'
  })));
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, 0.03).texture; scene.environmentIntensity = 0.9; pm.dispose();
})();
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

/* Every piece of the gym remembers where it belongs, so at the speed of
   light it can blast out into space and later fly back into place. */
const gymParts = [];
let farFloor = null;
function addPart(m) { scene.add(m); gymParts.push({ m, p0: m.position.clone(), q0: m.quaternion.clone(), s0: m.scale.clone(), v: new THREE.Vector3(), w: new THREE.Vector3(), delay: 0, from: new THREE.Vector3(), fromQ: new THREE.Quaternion() }); return m; }
(function gym() {
  // the floor and the back wall are built from tiles, so they can blast apart at the speed of light
  const floorM = new THREE.MeshStandardMaterial({ color: 0x2a1d18, roughness: 0.8 }), tileF = new THREE.BoxGeometry(2.98, 0.1, 2.98);
  for (let i = -6; i <= 6; i++) for (let j = -7; j <= 3; j++) { const t = new THREE.Mesh(tileF, floorM); t.position.set(i * 3, -0.05, j * 3); t.receiveShadow = true; addPart(t); }
  farFloor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), floorM); farFloor.rotation.x = -Math.PI / 2; farFloor.position.y = -0.11; scene.add(farFloor);
  // the ring: a blue canvas mat with a white edge, ropes in front and at the sides, red and blue corner pads
  const mat = new THREE.Mesh(new THREE.BoxGeometry(7, 0.12, 7.5), new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.85 }));
  mat.position.set(0, 0.06, -1.2); mat.receiveShadow = true; addPart(mat);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(7.1, 0.1, 7.6), new THREE.MeshStandardMaterial({ color: 0xf0f0f0, roughness: 0.8 })); edge.position.set(0, 0.04, -1.2); addPart(edge);
  const postM = new THREE.MeshStandardMaterial({ color: 0xc9ced6, metalness: 0.8, roughness: 0.3 });
  const ropeCols = [0xd8262e, 0xf4f4f4, 0x1e5fd6];
  [[-3.3, -4.8], [3.3, -4.8], [-3.3, 2.4], [3.3, 2.4]].forEach(([x, z], i) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.7, 12), postM); p.position.set(x, 0.85, z); p.castShadow = true; addPart(p);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.1, 0.22), new THREE.MeshStandardMaterial({ color: i % 2 ? 0x1e5fd6 : 0xd8262e, roughness: 0.6 })); pad.position.set(x, 0.95, z); addPart(pad);
  });
  const rope = (x1, z1, x2, z2, y, c) => { const len = Math.hypot(x2 - x1, z2 - z1); const r = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 8), new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 })); r.position.set((x1 + x2) / 2, y, (z1 + z2) / 2); r.rotation.z = Math.PI / 2; r.rotation.y = -Math.atan2(z2 - z1, x2 - x1); addPart(r); };
  [0.55, 0.95, 1.35].forEach((y, k) => { rope(-3.3, -4.8, 3.3, -4.8, y, ropeCols[k]); rope(-3.3, -4.8, -3.3, 2.4, y, ropeCols[k]); rope(3.3, -4.8, 3.3, 2.4, y, ropeCols[k]); });
  // the back wall, lit by the spotlight, where his shadow boxes
  const wallM = new THREE.MeshStandardMaterial({ color: 0x8a80a0, roughness: 0.95 }), tileW = new THREE.BoxGeometry(1.99, 1.49, 0.14);
  for (let i = -6; i <= 6; i++) for (let j = 0; j < 7; j++) { const t = new THREE.Mesh(tileW, wallM); t.position.set(i * 2, 0.75 + j * 1.5, -7.27); t.receiveShadow = true; addPart(t); }
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.05), new THREE.MeshStandardMaterial({ roughness: 0.7, map: canvasTex(1024, 192, (g, w, h) => {
    g.fillStyle = '#c8102e'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd34d'; g.fillRect(0, 10, w, 8); g.fillRect(0, h - 18, w, 8);
    g.font = '900 104px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText("CHANCE'S GYM", w / 2, h / 2 + 6);
  }) }));
  banner.position.set(0, 5.6, -7.12); addPart(banner);
  // a heavy bag hanging in the corner, and lamps
  const bag = new THREE.Group(); bag.position.set(-2.3, 0, -4.2); addPart(bag);
  const bagBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.9, 8, 20), new THREE.MeshStandardMaterial({ color: 0x8a1020, roughness: 0.45 })); bagBody.position.y = 1.25; bagBody.castShadow = true; bag.add(bagBody);
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.7, 6), postM); chain.position.y = 2.6; bag.add(chain);
  [-2.2, 0, 2.2].forEach(x => {
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.3, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0x2a2a30, side: THREE.DoubleSide })); shade.position.set(x, 6.2, -3.2); addPart(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 10), new THREE.MeshBasicMaterial({ color: 0xfff1c8 })); bulb.position.set(x, 6.05, -3.2); addPart(bulb);
  });
})();

/* ----------------------------- space -----------------------------
   At the speed of light the gym blasts apart and he is out among the
   stars: thousands of stars, the Milky Way, real constellations drawn
   where they really are in the sky (from each star's right ascension
   and declination), the Andromeda Galaxy and glowing nebulas. The sky
   turns slowly and a caption tells about the constellation in view. */
const SKY_R = 420;
// a sky position (right ascension in hours, declination in degrees) to a point in the scene
function radec(raH, decD, r) {
  const a = raH / 24 * Math.PI * 2, d = decD * Math.PI / 180;
  return new THREE.Vector3(Math.cos(d) * Math.cos(a), Math.sin(d), -Math.cos(d) * Math.sin(a)).multiplyScalar(r || SKY_R);
}
// the Milky Way lies along the galactic plane: galactic longitude and latitude to the same sky
const GAL = [[-0.0548755604, -0.8734370902, -0.4838350155], [0.4941094279, -0.4448296300, 0.7469822445], [-0.8676661490, -0.1980763734, 0.4559837762]];
function galactic(lD, bD, r) {
  const l = lD * Math.PI / 180, b = bD * Math.PI / 180, g = [Math.cos(b) * Math.cos(l), Math.cos(b) * Math.sin(l), Math.sin(b)];
  const e = [0, 1, 2].map(i => GAL[0][i] * g[0] + GAL[1][i] * g[1] + GAL[2][i] * g[2]);       // the transpose turns galactic back into equatorial
  return new THREE.Vector3(e[0], e[2], -e[1]).multiplyScalar(r || SKY_R);
}
const starMat = new THREE.ShaderMaterial({
  uniforms: { uOp: { value: 0 }, uTime: { value: 0 }, uPx: { value: Math.min(devicePixelRatio || 1, 2) } },
  vertexShader: 'attribute float size; attribute vec3 color; uniform float uOp; uniform float uTime; uniform float uPx; varying vec3 vC; varying float vA; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; float tw = 0.78 + 0.22 * sin(uTime * 2.3 + position.x * 0.37 + position.z * 0.21); vA = uOp * tw; gl_PointSize = size * uPx; }',
  fragmentShader: 'varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); a = a * a; gl_FragColor = vec4(vC * a * vA, 1.0); }',
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
});
const sky = new THREE.Group(), skySpin = new THREE.Group(), skyFades = [], skyInfo = [];
sky.add(skySpin); sky.visible = false; scene.add(sky);
sky.rotation.x = 0.42;                                   // tip the sky so the northern constellations come into view too
function starPoints(list) {
  const pos = new Float32Array(list.length * 3), col = new Float32Array(list.length * 3), size = new Float32Array(list.length);
  list.forEach((st, i) => { pos.set([st.p.x, st.p.y, st.p.z], i * 3); col.set([st.c.r, st.c.g, st.c.b], i * 3); size[i] = st.s; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const pts = new THREE.Points(g, starMat); pts.frustumCulled = false; return pts;
}
const STAR_COLS = [0x9bb0ff, 0xaabfff, 0xcad7ff, 0xf8f7ff, 0xfff4ea, 0xffd2a1, 0xffb36b];
(function makeStars() {
  const list = [];
  for (let i = 0; i < 7000; i++) {
    const v = new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)); if (v.lengthSq() > 1 || v.lengthSq() < 0.01) { i--; continue; }
    const m = Math.pow(Math.random(), 3.2);
    list.push({ p: v.normalize().multiplyScalar(SKY_R), c: new THREE.Color(STAR_COLS[Math.floor(Math.random() * STAR_COLS.length)]).multiplyScalar(0.65 + m * 0.7), s: 1.8 + m * 5.5 });
  }
  // the Milky Way: a band of faint stars, thickest toward the center of our galaxy (in Sagittarius)
  for (let i = 0; i < 26000; i++) {
    const l = Math.random() < 0.55 ? (Math.random() - 0.5) * 140 * Math.sqrt(Math.random()) : rnd(0, 360), lc = ((l % 360) + 360) % 360;
    const b = (Math.random() + Math.random() + Math.random() - 1.5) * (lc < 25 || lc > 335 ? 9 : 5);          // fatter at the middle of the galaxy
    const warm = Math.random();
    list.push({ p: galactic(l, b), c: new THREE.Color().setRGB(0.78 + warm * 0.2, 0.74 + warm * 0.12, 0.7 + (1 - warm) * 0.3).multiplyScalar(0.32 + Math.random() * 0.35), s: 1.5 + Math.random() * 1.8 });
  }
  skySpin.add(starPoints(list));
  // soft glowing clouds along the band
  const cloudTex = canvasTex(128, 128, (g) => { const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64); rg.addColorStop(0, 'rgba(255,255,255,.5)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, 128, 128); });
  for (let i = 0; i < 70; i++) {
    const l = Math.random() < 0.6 ? (Math.random() - 0.5) * 140 : rnd(0, 360), b = (Math.random() - 0.5) * 8;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, color: new THREE.Color().setHSL(rnd(0.05, 0.12), 0.4, 0.6), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    sp.position.copy(galactic(l, b, SKY_R * 0.98)); sp.scale.setScalar(rnd(50, 100)); sp.userData.op = rnd(0.18, 0.36); skySpin.add(sp); skyFades.push(sp);
  }
})();
// real constellations: [name, fact, stars {name: [RA hours, Dec degrees]}, lines]
const CONST = [
  ['Orion', 'Orion the Hunter. Find the 3 stars in a row: his belt!', { Betelgeuse: [5.919, 7.41], Rigel: [5.242, -8.2], Bellatrix: [5.418, 6.35], Mintaka: [5.533, -0.3], Alnilam: [5.603, -1.2], Alnitak: [5.679, -1.94], Saiph: [5.796, -9.67], Meissa: [5.585, 9.93] },
    [['Meissa', 'Betelgeuse'], ['Meissa', 'Bellatrix'], ['Betelgeuse', 'Alnitak'], ['Bellatrix', 'Mintaka'], ['Mintaka', 'Alnilam'], ['Alnilam', 'Alnitak'], ['Alnitak', 'Saiph'], ['Mintaka', 'Rigel']]],
  ['Big Dipper', 'The Big Dipper. Its 2 front stars point to the North Star.', { Dubhe: [11.062, 61.75], Merak: [11.031, 56.38], Phecda: [11.897, 53.69], Megrez: [12.257, 57.03], Alioth: [12.9, 55.96], Mizar: [13.399, 54.93], Alkaid: [13.792, 49.31] },
    [['Dubhe', 'Merak'], ['Merak', 'Phecda'], ['Phecda', 'Megrez'], ['Megrez', 'Dubhe'], ['Megrez', 'Alioth'], ['Alioth', 'Mizar'], ['Mizar', 'Alkaid']]],
  ['Little Dipper', 'The Little Dipper. Polaris, the North Star, is the end of its handle.', { Polaris: [2.53, 89.26], Yildun: [17.537, 86.59], Epsilon: [16.766, 82.04], Zeta: [15.734, 77.79], Kochab: [14.845, 74.16], Pherkad: [15.345, 71.83], Eta: [16.292, 75.76] },
    [['Polaris', 'Yildun'], ['Yildun', 'Epsilon'], ['Epsilon', 'Zeta'], ['Zeta', 'Kochab'], ['Kochab', 'Pherkad'], ['Pherkad', 'Eta'], ['Eta', 'Zeta']]],
  ['Cassiopeia', 'Cassiopeia, the queen. Her stars make a big W.', { Caph: [0.153, 59.15], Schedar: [0.675, 56.54], Gamma: [0.945, 60.72], Ruchbah: [1.43, 60.24], Segin: [1.907, 63.67] },
    [['Caph', 'Schedar'], ['Schedar', 'Gamma'], ['Gamma', 'Ruchbah'], ['Ruchbah', 'Segin']]],
  ['Cygnus', 'Cygnus the Swan, also called the Northern Cross.', { Deneb: [20.69, 45.28], Sadr: [20.37, 40.26], Albireo: [19.512, 27.96], Gienah: [20.77, 33.97], Delta: [19.75, 45.13] },
    [['Deneb', 'Sadr'], ['Sadr', 'Albireo'], ['Gienah', 'Sadr'], ['Sadr', 'Delta']]],
  ['Lyra', 'Lyra the harp. Vega is one of the brightest stars in the sky.', { Vega: [18.616, 38.78], Zeta: [18.746, 37.6], Sheliak: [18.835, 33.36], Sulafat: [18.982, 32.69], Delta: [18.908, 36.9] },
    [['Vega', 'Zeta'], ['Zeta', 'Sheliak'], ['Sheliak', 'Sulafat'], ['Sulafat', 'Delta'], ['Delta', 'Zeta']]],
  ['Scorpius', 'Scorpius the scorpion. Red Antares is its heart.', { Acrab: [16.091, -19.81], Dschubba: [16.006, -22.62], Pi: [15.981, -26.11], Antares: [16.49, -26.43], Tau: [16.598, -28.22], Epsilon: [16.836, -34.29], Mu: [16.864, -38.05], Zeta: [16.91, -42.36], Eta: [17.203, -43.24], Sargas: [17.622, -43.0], Iota: [17.793, -40.13], Kappa: [17.708, -39.03], Shaula: [17.56, -37.1], Lesath: [17.513, -37.3] },
    [['Acrab', 'Dschubba'], ['Dschubba', 'Pi'], ['Dschubba', 'Antares'], ['Antares', 'Tau'], ['Tau', 'Epsilon'], ['Epsilon', 'Mu'], ['Mu', 'Zeta'], ['Zeta', 'Eta'], ['Eta', 'Sargas'], ['Sargas', 'Iota'], ['Iota', 'Kappa'], ['Kappa', 'Shaula'], ['Shaula', 'Lesath']]],
  ['Leo', 'Leo the lion. His head looks like a backward question mark.', { Regulus: [10.14, 11.97], Eta: [10.122, 16.76], Algieba: [10.333, 19.84], Adhafera: [10.278, 23.42], Rasalas: [9.879, 26.01], Epsilon: [9.764, 23.77], Zosma: [11.235, 20.52], Denebola: [11.818, 14.57], Chertan: [11.237, 15.43] },
    [['Regulus', 'Eta'], ['Eta', 'Algieba'], ['Algieba', 'Adhafera'], ['Adhafera', 'Rasalas'], ['Rasalas', 'Epsilon'], ['Algieba', 'Zosma'], ['Zosma', 'Denebola'], ['Denebola', 'Chertan'], ['Chertan', 'Regulus']]],
  ['Gemini', 'Gemini, the twins. The 2 bright stars are Castor and Pollux.', { Castor: [7.577, 31.89], Pollux: [7.755, 28.03], Alhena: [6.629, 16.4], Mebsuta: [6.732, 25.13], Tejat: [6.383, 22.51], Wasat: [7.335, 21.98] },
    [['Castor', 'Pollux'], ['Castor', 'Mebsuta'], ['Mebsuta', 'Tejat'], ['Pollux', 'Wasat'], ['Wasat', 'Alhena']]],
  ['Taurus', 'Taurus the bull. Red Aldebaran is its eye.', { Aldebaran: [4.599, 16.51], Elnath: [5.438, 28.61], Zeta: [5.627, 21.14], Ain: [4.477, 19.18], Gamma: [4.33, 15.63], Delta: [4.382, 17.54] },
    [['Aldebaran', 'Zeta'], ['Gamma', 'Aldebaran'], ['Gamma', 'Delta'], ['Delta', 'Ain'], ['Ain', 'Elnath']]],
  ['Canis Major', 'Canis Major, the big dog. Sirius is the brightest star in the night sky.', { Sirius: [6.752, -16.72], Mirzam: [6.378, -17.96], Muliphein: [7.062, -15.63], Wezen: [7.14, -26.39], Adhara: [6.977, -28.97], Aludra: [7.402, -29.3] },
    [['Sirius', 'Mirzam'], ['Sirius', 'Muliphein'], ['Sirius', 'Wezen'], ['Wezen', 'Adhara'], ['Wezen', 'Aludra']]]
];
const RED = { Betelgeuse: 1, Antares: 1, Aldebaran: 1, Pollux: 0.5 };
const lineMat = new THREE.LineBasicMaterial({ color: 0x7fb2ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
function labelSprite(text, color, size) {
  const t = canvasTex(512, 96, (g, w, h) => { g.font = '800 54px -apple-system, "Segoe UI", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 8; g.fillText(text, w / 2, h / 2); });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  sp.scale.set(size * 5.3, size, 1); sp.userData.op = 0.85; skyFades.push(sp); return sp;
}
(function makeConstellations() {
  const bright = [], seg = [];
  CONST.forEach(([name, fact, stars, lines]) => {
    const P = {}, c = new THREE.Vector3();
    Object.entries(stars).forEach(([n, [ra, dec]]) => { P[n] = radec(ra, dec, SKY_R * 0.97); c.add(P[n]); const big = ['Sirius', 'Vega', 'Rigel', 'Betelgeuse', 'Antares', 'Aldebaran', 'Polaris', 'Deneb', 'Regulus', 'Pollux', 'Castor'].indexOf(n) >= 0; bright.push({ p: P[n], c: new THREE.Color(RED[n] ? 0xffb070 : 0xe8f0ff), s: big ? 12 : 8 }); });
    lines.forEach(([a, b]) => seg.push(P[a].x, P[a].y, P[a].z, P[b].x, P[b].y, P[b].z));
    c.divideScalar(Object.keys(stars).length);
    const lab = labelSprite(name, '#bcd6ff', 16); lab.position.copy(c.clone().normalize().multiplyScalar(SKY_R * 0.95)).add(new THREE.Vector3(0, -14, 0)); skySpin.add(lab);
    skyInfo.push({ name, fact, dir: c.clone().normalize() });
  });
  skySpin.add(starPoints(bright));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3));
  const ls = new THREE.LineSegments(g, lineMat); ls.frustumCulled = false; skySpin.add(ls);
  // the Andromeda Galaxy (drawn bigger than it looks from Earth) and two glowing nebulas
  const galTex = canvasTex(256, 256, (g2) => {
    g2.translate(128, 128); const rg = g2.createRadialGradient(0, 0, 0, 0, 0, 120); rg.addColorStop(0, 'rgba(255,240,210,1)'); rg.addColorStop(0.2, 'rgba(230,210,255,.55)'); rg.addColorStop(1, 'rgba(120,140,255,0)'); g2.fillStyle = rg; g2.scale(1, 0.42); g2.beginPath(); g2.arc(0, 0, 120, 0, 7); g2.fill();
    for (let k = 0; k < 900; k++) { const arm = k % 2, t = Math.random() * 3.6, r = 10 + t * 30, a = t * 1.25 + arm * Math.PI; g2.fillStyle = 'rgba(210,220,255,' + (0.25 + Math.random() * 0.4) + ')'; g2.fillRect(Math.cos(a) * r + rnd(-6, 6), Math.sin(a) * r + rnd(-6, 6), 2, 2); }
  });
  const neb = (raH, dec, size, col, name, fact, tex) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex || cloudTex2, color: col, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    sp.position.copy(radec(raH, dec, SKY_R * 0.96)); sp.scale.setScalar(size); sp.userData.op = 0.95; skySpin.add(sp); skyFades.push(sp);
    const lab = labelSprite(name, '#ffd9f2', 10); lab.position.copy(sp.position).add(new THREE.Vector3(0, -size * 0.55, 0)); skySpin.add(lab);
    skyInfo.push({ name, fact, dir: sp.position.clone().normalize() });
  };
  const cloudTex2 = canvasTex(128, 128, (g2) => { for (let k = 0; k < 6; k++) { const x = 64 + rnd(-18, 18), y = 64 + rnd(-18, 18), rg = g2.createRadialGradient(x, y, 0, x, y, rnd(26, 50)); rg.addColorStop(0, 'rgba(255,255,255,.55)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g2.fillStyle = rg; g2.fillRect(0, 0, 128, 128); } });
  neb(0.712, 41.27, 46, 0xffffff, 'Andromeda Galaxy', 'The Andromeda Galaxy: a whole galaxy of stars, our nearest big neighbor.', galTex);
  neb(5.588, -5.39, 16, 0xff7ad0, 'Orion Nebula', 'The Orion Nebula: a giant cloud where new stars are being born.');
  neb(18.06, -24.38, 18, 0xff6a9a, 'Lagoon Nebula', 'The Lagoon Nebula: a glowing cloud of gas near the center of our galaxy.');
  neb(3.791, 24.1, 12, 0x9ac8ff, 'Pleiades', 'The Pleiades, the Seven Sisters: a family of young blue stars.');
})();
// start with Orion right in front of him
skySpin.rotation.y = Math.atan2(radec(5.6, 0).x, -radec(5.6, 0).z) * -1;
const spaceS = { on: false, t: 0, amt: 0, cap: '', capT: 0 };
function explode() {
  if (spaceS.on) return;
  spaceS.on = true; spaceS.t = 0;
  const c = new THREE.Vector3(0, 1.4, 0);
  gymParts.forEach(pt => {
    const p = pt.m.position, d = p.clone().sub(c); const dist = d.length();
    pt.delay = dist / 30; pt.v.copy(d.normalize().multiplyScalar(rnd(8, 22))).add(new THREE.Vector3(rnd(-3, 3), rnd(-1, 5), rnd(-3, 3)));
    pt.w.set(rnd(-3, 3), rnd(-3, 3), rnd(-3, 3)); pt.mode = 'out'; pt.t = 0;
  });
  farFloor.visible = false;
  sky.visible = true;
  flash(0.9); sfx.boom(); sfx.space();
  setTimeout(() => toast('🌌 You blasted into space!', 'Pretend, of course! Look for the constellations.'), 700);
}
function rebuild() {
  if (!spaceS.on) return;
  spaceS.on = false; spaceS.t = 0;
  gymParts.forEach(pt => { pt.from.copy(pt.m.visible ? pt.m.position : pt.p0.clone().addScaledVector(pt.v, 2.5)); pt.fromQ.copy(pt.m.quaternion); pt.mode = 'back'; pt.t = 0; pt.delay = rnd(0, 0.4); pt.m.visible = true; });
  sfx.whooshBack();
  $('sky').classList.add('hide');
}
const _e = new THREE.Euler(), _qq = new THREE.Quaternion();
function spaceFrame(dt, now) {
  spaceS.t += dt;
  spaceS.amt = clamp(spaceS.amt + (spaceS.on ? dt / 1.6 : -dt / 1.2), 0, 1);
  const a = spaceS.amt;
  gymParts.forEach(pt => {
    if (pt.mode === 'out') {
      pt.t += dt; if (pt.t < pt.delay) return;
      pt.m.position.addScaledVector(pt.v, dt); pt.v.multiplyScalar(1 - dt * 0.12);
      _qq.setFromEuler(_e.set(pt.w.x * dt, pt.w.y * dt, pt.w.z * dt)); pt.m.quaternion.multiply(_qq);
      const k = pt.t - pt.delay; if (k > 2) pt.m.scale.copy(pt.s0).multiplyScalar(Math.max(0.001, 1 - (k - 2) / 1.5));
      if (k > 3.5) { pt.m.visible = false; pt.mode = 'gone'; }
    } else if (pt.mode === 'back') {
      pt.t += dt; const k = clamp((pt.t - pt.delay) / 1.4, 0, 1), e = 1 - Math.pow(1 - k, 3);
      pt.m.position.lerpVectors(pt.from, pt.p0, e); pt.m.quaternion.copy(pt.fromQ).slerp(pt.q0, e); pt.m.scale.copy(pt.s0).multiplyScalar(Math.max(0.001, e));
      if (k >= 1) { pt.mode = 'home'; pt.m.scale.copy(pt.s0); }
    }
  });
  if (!spaceS.on && a <= 0 && !farFloor.visible && gymParts.every(pt => pt.mode === 'home')) farFloor.visible = true;
  // the room darkens to space, the stars come out
  scene.background.setRGB(0.07 * (1 - a) + 0.006 * a, 0.04 * (1 - a) + 0.004 * a, 0.12 * (1 - a) + 0.03 * a);
  scene.fog.near = 9 + a * 400; scene.fog.far = 22 + a * 600;
  spot.intensity = 5.5 * (1 - a); hemi.intensity = 0.42 + a * 0.15; hemi.color.setRGB(0.72 - a * 0.3, 0.66 - a * 0.2, 1);
  sky.visible = a > 0;
  starMat.uniforms.uOp.value = a; starMat.uniforms.uTime.value = now * 0.001;
  lineMat.opacity = a * 0.6;
  skyFades.forEach(sp => { sp.material.opacity = a * sp.userData.op; });
  skySpin.rotation.y += dt * (game.level >= LEVELS.length - 1 ? 0.06 : 0.025);
  // tell him about the constellation closest to the middle of the view
  spaceS.capT -= dt;
  if (a > 0.9 && spaceS.capT <= 0) {
    spaceS.capT = 0.5;
    const fwd = camera.getWorldDirection(_v); let best = null, bd = 0.93;
    skyInfo.forEach(si => { const d = si.dir.clone().applyMatrix4(skySpin.matrixWorld).sub(sky.position).normalize().dot(fwd); if (d > bd) { bd = d; best = si; } });
    if (best && best.name !== spaceS.cap) { spaceS.cap = best.name; $('sky').innerHTML = '✨ ' + best.fact; $('sky').classList.remove('hide'); }
  }
}

/* ----------------------------- glove skins ----------------------------- */
const galaxyTex = canvasTex(512, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#12052e'); gr.addColorStop(0.5, '#2a0a52'); gr.addColorStop(1, '#06123a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 14; i++) { const x = Math.random() * w, y = Math.random() * h, r = 30 + Math.random() * 70, c = ['rgba(255,80,200,', 'rgba(90,120,255,', 'rgba(120,255,240,'][i % 3]; const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, c + '.45)'); rg.addColorStop(1, c + '0)'); g.fillStyle = rg; g.fillRect(0, 0, w, h); }
  for (let i = 0; i < 420; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.4 + Math.random() * 0.6) + ')'; const s = Math.random() < 0.08 ? 2.4 : 1.1; g.fillRect(Math.random() * w, Math.random() * h, s, s); }
});
const lavaTex = canvasTex(512, 256, (g, w, h) => {
  g.fillStyle = '#1a0d08'; g.fillRect(0, 0, w, h);
  g.lineCap = 'round';
  for (let k = 0; k < 26; k++) {
    let x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y);
    for (let s = 0; s < 6; s++) { x += rnd(-40, 40); y += rnd(-30, 30); g.lineTo(x, y); }
    g.strokeStyle = 'rgba(255,90,10,.9)'; g.lineWidth = 7; g.stroke(); g.strokeStyle = 'rgba(255,220,80,.95)'; g.lineWidth = 2.5; g.stroke();
  }
});
const candyTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8102a';
  for (let i = -8; i < 8; i++) { g.save(); g.translate(i * 48, 0); g.transform(1, 0, 0.9, 1, 0, 0); g.fillRect(0, 0, 22, h); g.restore(); }
});
candyTex.wrapS = candyTex.wrapT = THREE.RepeatWrapping; candyTex.repeat.set(2, 2);
const phys = (o) => new THREE.MeshPhysicalMaterial(Object.assign({ roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12 }, o));
const SKINS = [
  { id: 'red', name: 'Classic Red', price: 0, sw: 'radial-gradient(circle at 35% 30%, #ff8a8a, #c8102e 55%, #5a0010)', mat: () => phys({ color: 0xc8102e }), cuff: 0xf4f4f4, trail: 0xff3b5c },
  { id: 'blue', name: 'Champion Blue', price: 20, sw: 'radial-gradient(circle at 35% 30%, #8ab8ff, #1e5fd6 55%, #0a2468)', mat: () => phys({ color: 0x1e5fd6 }), cuff: 0xf4f4f4, trail: 0x4aa8ff },
  { id: 'candy', name: 'Candy Cane', price: 40, sw: 'repeating-linear-gradient(45deg, #fff 0 8px, #d8102a 8px 16px)', mat: () => phys({ color: 0xffffff, map: candyTex, roughness: 0.25 }), cuff: 0x1e8a3e, trail: 0xff6a80 },
  { id: 'midnight', name: 'Midnight', price: 60, sw: 'radial-gradient(circle at 35% 30%, #5a5a6a, #15151c 60%)', mat: () => phys({ color: 0x15151c, roughness: 0.25 }), cuff: 0xffc83a, trail: 0xc8b0ff },
  { id: 'gold', name: 'Golden', price: 100, sw: 'radial-gradient(circle at 35% 30%, #fff3b0, #ffc83a 45%, #8a5a00)', mat: () => new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: 1, roughness: 0.18 }), cuff: 0xffe9a0, trail: 0xffd34d, fx: 'sparkle' },
  { id: 'chrome', name: 'Chrome', price: 150, sw: 'radial-gradient(circle at 35% 30%, #ffffff, #b8c4d0 45%, #4a5462)', mat: () => new THREE.MeshStandardMaterial({ color: 0xe6edf4, metalness: 1, roughness: 0.07 }), cuff: 0x2a2f38, trail: 0xdfe8ff, fx: 'sparkle' },
  { id: 'lightning', name: 'Lightning', price: 250, sw: 'radial-gradient(circle at 35% 30%, #e8f6ff, #3a8cff 45%, #0a1a6a)', mat: () => phys({ color: 0x1a3cff, emissive: 0x3a8cff, emissiveIntensity: 0.9 }), cuff: 0xffe14a, trail: 0x7ad0ff, fx: 'zap', glow: 0x6ab8ff },
  { id: 'fire', name: 'Fire', price: 300, sw: 'radial-gradient(circle at 35% 70%, #fff3a0, #ff7a1a 40%, #c81a00 75%)', mat: () => phys({ color: 0xc81800, emissive: 0xff2200, emissiveIntensity: 0.55 }), cuff: 0x2a1408, trail: 0xff8a1a, fx: 'fire', glow: 0xff6a1a },
  { id: 'ice', name: 'Ice', price: 400, sw: 'radial-gradient(circle at 35% 30%, #ffffff, #bfeaff 45%, #4aa8d8)', mat: () => phys({ color: 0xbfeaff, roughness: 0.04, transparent: true, opacity: 0.82, emissive: 0x2a6a9a, emissiveIntensity: 0.35 }), cuff: 0xffffff, trail: 0xbff0ff, fx: 'frost', glow: 0xbff0ff },
  { id: 'lava', name: 'Lava', price: 500, sw: 'radial-gradient(circle at 40% 40%, #ffb020 0 12%, #2a120a 30%, #ff5a0a 46%, #1a0d08 62%)', mat: () => new THREE.MeshStandardMaterial({ color: 0x3a2018, map: lavaTex, emissive: 0xffffff, emissiveMap: lavaTex, emissiveIntensity: 1.2, roughness: 0.7 }), cuff: 0x1a0d08, trail: 0xff5a0a, fx: 'lava', glow: 0xff5a0a },
  { id: 'rainbow', name: 'Rainbow', price: 600, sw: 'conic-gradient(#ff3b3b, #ffd34d, #4adf6a, #3ab8ff, #9a5bff, #ff3b9a, #ff3b3b)', mat: () => phys({ color: 0xff0000, emissive: 0x220000, emissiveIntensity: 1 }), cuff: 0xffffff, trail: 0xffffff, fx: 'rainbow' },
  { id: 'galaxy', name: 'Galaxy', price: 750, sw: 'radial-gradient(circle at 30% 30%, #ff7adf 0 6%, #2a0a52 30%, #06123a 70%)', mat: () => phys({ color: 0xffffff, map: galaxyTex, emissive: 0xffffff, emissiveMap: galaxyTex, emissiveIntensity: 0.55 }), cuff: 0x1a0a3a, trail: 0xc07aff, fx: 'stars', glow: 0x9a5bff },
  { id: 'diamond', name: 'Diamond', price: 900, sw: 'conic-gradient(from 30deg, #ffffff, #d0f4ff, #ffe0ff, #ffffff, #d8ffe8, #ffffff)', mat: () => phys({ color: 0xf4fbff, roughness: 0.02, iridescence: 1, iridescenceIOR: 1.8, metalness: 0.15 }), cuff: 0xdfe8ff, trail: 0xe8f8ff, fx: 'sparkle' },
  { id: 'light', name: 'Speed of Light', price: 1200, sw: 'radial-gradient(circle, #ffffff 0 30%, #fff6c8 50%, #9ad8ff 80%)', mat: () => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6e0, emissiveIntensity: 1.1, roughness: 0.3 }), cuff: 0xfff2b0, trail: 0xffffff, fx: 'light', glow: 0xfff6d8 }
];
const skinOf = (id) => SKINS.find(k => k.id === id) || SKINS[0];

/* ----------------------------- the gloves -----------------------------
   A padded boxing glove: a deformed sphere (big knuckle pad at the front,
   flatter palm, narrow at the wrist), a thumb, a cuff with a band, and
   CHANCE written on the back. Knuckles point down -z. */
function gloveBodyGeo() {
  const g = new THREE.SphereGeometry(1, 56, 40), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let { x, y, z } = v;
    const f = Math.max(0, -z), b = Math.max(0, z);
    let sx = 0.096 + 0.016 * f, sy = 0.104 + 0.02 * f * (y > 0 ? 1 : 0.2), sz = 0.135;
    if (y < 0) { sy *= 0.84; z -= 0.12 * -y * f; }                    // the fingers curl under at the front
    const k = 1 - 0.34 * b * b; sx *= k; sy *= k;                      // narrower toward the wrist
    const ridge = Math.exp(-((v.z + 0.6) ** 2) / 0.06) * Math.max(0, y) * 0.014;   // the padded knuckles
    p.setXYZ(i, x * sx, y * sy + ridge, z * sz);
  }
  g.computeVertexNormals();
  return g;
}
const GLOVE = gloveBodyGeo();
const labelTex = canvasTex(256, 64, (g, w, h) => { g.font = '900 46px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 4; g.strokeText('CHANCE', w / 2, h / 2 + 2); g.fillText('CHANCE', w / 2, h / 2 + 2); });
const SKIN_C = 0xe0a782, GS = 0.56;            // GS: glove size
const skinM = new THREE.MeshStandardMaterial({ color: SKIN_C, roughness: 0.6 });
const sleeveM = new THREE.MeshStandardMaterial({ color: 0x1e5fd6, roughness: 0.6 });
const glowTex = canvasTex(128, 128, (g, w) => { const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.35, 'rgba(255,255,255,.45)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, w, w); });
/* Real fists: a palm, four curled fingers (three bones each: the first
   bones make the flat front of the fist, the middle bones fold back under,
   the tips tuck into the palm), knuckles on top, and the thumb wrapped
   across the front. All one smooth skin. Knuckles point down -z, the back
   of the hand is +y, like the gloves. */
const HS = 1.15;                                          // fist size
function mergeGeos(list) {
  let n = 0, ni = 0; list.forEach(g => { n += g.attributes.position.count; ni += g.index.count; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), ind = new Uint32Array(ni);
  let o = 0, io = 0;
  list.forEach(g => { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); uv.set(g.attributes.uv.array, o * 2); const gi = g.index.array; for (let i = 0; i < gi.length; i++) ind[io + i] = gi[i] + o; o += g.attributes.position.count; io += gi.length; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(ind, 1));
  return g;
}
const Y1 = new THREE.Vector3(0, 1, 0);
function capsuleBetween(a, b, r) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = Math.max(0.001, d.length());
  const g = new THREE.CapsuleGeometry(r, len, 6, 16);
  g.applyMatrix4(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(Y1, d.normalize()), new THREE.Vector3(1, 1, 1)));
  return g;
}
function blob(p, sx, sy, sz) { const g = new THREE.SphereGeometry(1, 28, 20); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz))); return g; }
function fistGeo(side) {
  const I = (x) => -side * x, L = [];                    // + x is toward the thumb
  L.push(blob([0, 0.0, 0.014], 0.042, 0.025, 0.048));                         // the palm and the back of the hand
  [[0.026, 0.0098, 1.0], [0.008, 0.0103, 1.06], [-0.01, 0.0097, 1.0], [-0.027, 0.0086, 0.88]].forEach(([x, r, k]) => {
    const mcp = [I(x), 0.008, -0.034], pip = [I(x * 1.02), -0.032 * k, -0.046 - 0.004 * k], dip = [I(x * 0.98), -0.037 * k, -0.016], tip = [I(x * 0.95), -0.021, -0.002];
    L.push(capsuleBetween(mcp, pip, r)); L.push(capsuleBetween(pip, dip, r * 0.93)); L.push(capsuleBetween(dip, tip, r * 0.85));
    L.push(blob([I(x), 0.013, -0.035], r * 1.12, r * 0.95, r * 1.1));          // the knuckle
  });
  // the thumb wraps across the front of the folded fingers
  L.push(capsuleBetween([I(0.034), -0.006, 0.03], [I(0.045), -0.026, -0.004], 0.0128));
  L.push(capsuleBetween([I(0.045), -0.026, -0.004], [I(0.024), -0.046, -0.03], 0.0115));
  L.push(capsuleBetween([I(0.024), -0.046, -0.03], [I(0.002), -0.049, -0.044], 0.0104));
  L.push(blob([I(0.027), -0.019, 0.016], 0.021, 0.019, 0.029));                // the pad of the thumb
  L.push(blob([I(-0.03), -0.012, 0.02], 0.014, 0.017, 0.03));                  // the pinky side of the palm
  L.push(capsuleBetween([0, -0.004, 0.04], [0, -0.004, 0.068], 0.021));        // the wrist
  return mergeGeos(L);
}
const FIST = { '-1': fistGeo(-1), '1': fistGeo(1) };
const skinNat = new THREE.MeshPhysicalMaterial({ color: 0xc68c66, roughness: 0.5, sheen: 0.25, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xffc8a8), clearcoat: 0.08, clearcoatRoughness: 0.6 });
const nailM = new THREE.MeshPhysicalMaterial({ color: 0xf0c4b4, roughness: 0.25, clearcoat: 0.6 });
// plain skins are hand wraps (like real boxers wear); the special skins turn the whole fist gold, lightning, fire...
const PLAIN = { red: 1, blue: 1, candy: 1, midnight: 1 };
let style = S.style === 'glove' ? 'glove' : 'fist';
/* Arms: one smooth tube from the shoulder through the elbow to the wrist,
   rebuilt every frame, thick at the shoulder, a biceps bump, narrower at
   the elbow, a forearm bump, slim at the wrist. A T-shirt sleeve covers the
   top. */
const armSkin = new THREE.MeshPhysicalMaterial({ color: 0xc68c66, roughness: 0.55, sheen: 0.25, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xffc8a8) });
function makeSweep(mat, rings, seg) {
  const pos = new Float32Array(rings * seg * 3), uv = new Float32Array(rings * seg * 2), idx = [];
  for (let i = 0; i < rings - 1; i++) for (let j = 0; j < seg; j++) { const j1 = (j + 1) % seg, a = i * seg + j, b = (i + 1) * seg + j, c = (i + 1) * seg + j1, d = i * seg + j1; idx.push(a, b, d, b, c, d); }
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { uv[(i * seg + j) * 2] = j / seg; uv[(i * seg + j) * 2 + 1] = i / (rings - 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, mat); m.castShadow = true; m.frustumCulled = false; m.userData = { rings, seg }; scene.add(m); return m;
}
const _T = new THREE.Vector3(), _N = new THREE.Vector3(), _B = new THREE.Vector3(), _P = new THREE.Vector3(), _ref = new THREE.Vector3();
function armRadius(t, f) {
  if (t < f) { const u = t / f; return 0.053 - 0.011 * u + 0.007 * Math.sin(Math.PI * Math.min(1, u * 1.1)); }
  const v = (t - f) / (1 - f); return 0.04 + 0.007 * Math.sin(Math.PI * Math.min(1, v * 1.7)) - 0.0125 * v;
}
// lay a sweep along shoulder, elbow, wrist, from t0 to t1 of the way, with extra thickness (for the sleeve)
function updateSweep(mesh, S0, E0, W0, t0, t1, extra) {
  const { rings, seg } = mesh.userData, pos = mesh.geometry.attributes.position.array;
  const a = S0.distanceTo(E0), b = E0.distanceTo(W0), f = a / (a + b);
  const at = (t, out) => t < f ? out.copy(S0).lerp(E0, t / f) : out.copy(E0).lerp(W0, (t - f) / (1 - f));
  for (let i = 0; i < rings; i++) {
    const t = t0 + (t1 - t0) * i / (rings - 1);
    at(t, _P); at(Math.min(1, t + 0.02), _T); at(Math.max(0, t - 0.02), _N); _T.sub(_N).normalize();
    _ref.set(0, 1, 0); if (Math.abs(_T.dot(_ref)) > 0.9) _ref.set(0, 0, 1);
    _B.crossVectors(_T, _ref).normalize(); _N.crossVectors(_B, _T);
    const r = armRadius(t, f) + extra;
    for (let j = 0; j < seg; j++) { const th = j / seg * Math.PI * 2, c = Math.cos(th) * r, sn = Math.sin(th) * r * 0.9, k = (i * seg + j) * 3; pos[k] = _P.x + _B.x * c + _N.x * sn; pos[k + 1] = _P.y + _B.y * c + _N.y * sn; pos[k + 2] = _P.z + _B.z * c + _N.z * sn; }
  }
  mesh.geometry.attributes.position.needsUpdate = true; mesh.geometry.computeVertexNormals();
}

function makeHand(side) {
  const g = new THREE.Group(); scene.add(g);
  const body = new THREE.Mesh(GLOVE, SKINS[0].mat()); body.castShadow = true; g.add(body);
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.027, 0.05, 8, 14), body.material);
  thumb.rotation.x = Math.PI / 2 + 0.25; thumb.rotation.y = side * 0.28; thumb.position.set(-side * 0.078, -0.028, -0.035); thumb.castShadow = true; g.add(thumb);
  const cuffM = new THREE.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.5 });
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.072, 0.13, 32), cuffM); cuff.rotation.x = Math.PI / 2; cuff.position.z = 0.16; cuff.castShadow = true; g.add(cuff);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0735, 0.0735, 0.024, 32), body.material); band.rotation.x = Math.PI / 2; band.position.z = 0.13; g.add(band);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.025), new THREE.MeshBasicMaterial({ map: labelTex, transparent: true, depthWrite: false })); label.rotation.x = -Math.PI / 2 + 0.12; label.position.set(0, 0.122, 0.0); g.add(label);
  g.scale.setScalar(GS);
  const gloveParts = [body, thumb, cuff, band, label];
  const fist = new THREE.Group(); fist.scale.setScalar(HS / GS); g.add(fist);
  const fistMesh = new THREE.Mesh(FIST[side], skinNat); fistMesh.castShadow = true; fist.add(fistMesh);
  const nail = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), nailM); nail.scale.set(0.0075, 0.0028, 0.009); nail.position.set(-side * 0.005, -0.059, -0.043); nail.rotation.set(0.25, 0, side * 0.3); fist.add(nail);
  // hand wraps: a band round the hand behind the knuckles and one round the wrist
  const wrapM = new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.85 });
  const wrap = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.042, 32), wrapM); wrap.rotation.x = Math.PI / 2; wrap.scale.set(0.045, 1, 0.0275); wrap.position.set(0, 0.001, 0.0); fist.add(wrap);
  const wrap2 = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.027, 0.055, 24), wrapM); wrap2.rotation.x = Math.PI / 2; wrap2.position.set(0, -0.004, 0.06); fist.add(wrap2);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); glow.scale.setScalar(0.5); g.add(glow);
  // the arm: a sleeve from the shoulder to the elbow and a forearm to the glove
  const upper = makeSweep(sleeveM, 9, 18), fore = makeSweep(armSkin, 30, 18);       // upper: the shirt sleeve; fore: the whole bare arm
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.054, 20, 14), sleeveM); cap.castShadow = true; scene.add(cap);
  // ghost afterimages for the blur at high speed
  const ghosts = [];
  for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(GLOVE, new THREE.MeshBasicMaterial()); m.scale.setScalar(GS); m.visible = false; scene.add(m); ghosts.push(m); }
  return { side, g, body, thumb, cuff, cuffM, band, glow, upper, fore, cap, ghosts, gloveParts, fist, fistMesh, nail, wrap, wrap2, wrapM, t: 1, dur: 0.6, type: 'jab', impact: false, queue: null,
    start: { p: new THREE.Vector3(), q: new THREE.Quaternion() }, p: new THREE.Vector3(), q: new THREE.Quaternion(), trail: [] };
}
const hands = { '-1': makeHand(-1), '1': makeHand(1) };
const H = (s) => hands[s < 0 ? '-1' : '1'];
let skinNow = null;
function wear(id) {
  const k = skinOf(id); skinNow = k;
  [-1, 1].forEach(s => {
    const h = H(s), m = k.mat();
    h.body.material = m; h.thumb.material = m; h.band.material = m; h.cuffM.color.set(k.cuff);
    h.glow.material.color.set(k.glow || k.trail);
    const plain = !!PLAIN[k.id], f = style === 'fist';
    h.gloveParts.forEach(p => { p.visible = !f; });
    h.fist.visible = f;
    h.fistMesh.material = plain ? skinNat : m; h.nail.visible = plain;
    h.wrap.material = h.wrap2.material = plain ? m : h.wrapM; h.wrap.visible = h.wrap2.visible = plain;
    if (REAL.ok) {
      h.fist.visible = false;
      if (s < 0) { REAL.hands.material = plain ? realSkin : m; REAL.hands.visible = f; }
      const rh = REAL.hand[s]; rh.wraps.forEach(w => { w.visible = f && plain; }); rh.wrapM.color.set(PLAIN[k.id] ? (k.id === 'candy' ? 0xffffff : m.color) : 0xffffff); rh.wrapM.map = k.id === 'candy' ? candyTex : null; rh.wrapM.needsUpdate = true;
    }
    h.ghosts.forEach(gm => { const g2 = (f && plain ? skinNat : k.mat()).clone(); g2.transparent = true; g2.depthWrite = false; g2.opacity = 0.3; gm.material = g2; gm.geometry = f ? FIST[s] : GLOVE; gm.scale.setScalar(f ? HS : GS); });
  });
}

/* ----------------------------- punches -----------------------------
   Each punch flies along a curve from where the fist is to the end
   point, holds for a blink, and comes back to the guard. The fist
   turns over as it lands (a corkscrew jab, a sideways hook, a rising
   uppercut). */
const E = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
const POSE = {};
[-1, 1].forEach(s => {
  POSE[s] = {
    guard: { p: new THREE.Vector3(s * 0.11, 1.4, -0.28), q: E(0.5, s * 0.15, -s * 1.1) },
    jab: { p: new THREE.Vector3(s * 0.035, 1.42, -0.37), c: new THREE.Vector3(s * 0.08, 1.39, -0.3), q: E(0.05, s * 0.06, -s * 0.12) },
    hook: { p: new THREE.Vector3(-s * 0.01, 1.42, -0.32), c: new THREE.Vector3(s * 0.3, 1.43, -0.28), q: E(0.0, s * 0.85, -s * 0.2) },
    upper: { p: new THREE.Vector3(s * 0.03, 1.53, -0.3), c: new THREE.Vector3(s * 0.08, 1.22, -0.24), q: E(1.35, s * 0.1, -s * 2.6) }
  };
});
const OUT = 0.42, HOLD = 0.5;
const FRONT = () => style === 'fist' ? 0.065 * HS : 0.15 * GS, WRIST = () => style === 'fist' ? 0.072 * HS : 0.215 * GS;
const bez = (a, c, b, t, out) => { const u = 1 - t; return out.set(u * u * a.x + 2 * u * t * c.x + t * t * b.x, u * u * a.y + 2 * u * t * c.y + t * t * b.y, u * u * a.z + 2 * u * t * c.z + t * t * b.z); };
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion();
// where a fist is at time t of a punch (used for the fist and for its blurred copies)
function poseAt(h, t, type, outP, outQ) {
  const P = POSE[h.side], end = P[type], gd = P.guard;
  if (t < OUT) {
    const k = t / OUT, e = 1 - Math.pow(1 - k, 3);
    const c = _v2.copy(end.c).lerp(h.start.p, 0.25);
    bez(h.start.p, c, end.p, e, outP); outQ.copy(h.start.q).slerp(end.q, Math.min(1, e * 1.2));
  } else if (t < HOLD) { outP.copy(end.p); outQ.copy(end.q); }
  else { const k = (t - HOLD) / (1 - HOLD), e = k * k * (3 - 2 * k); outP.copy(end.p).lerp(gd.p, e); outQ.copy(end.q).slerp(gd.q, e); }
  return outP;
}
function throwPunch(side, type) {
  if (game.state !== 'box') return false;
  const h = H(side);
  if (h.t < HOLD) { h.queue = type; return true; }          // already punching: this one comes right after
  h.start.p.copy(h.p); h.start.q.copy(h.q);
  h.type = type; h.t = 0; h.dur = punchDur(); h.impact = false;
  sfx.whoosh();
  return true;
}

/* ----------------------------- speed levels ----------------------------- */
const LEVELS = [
  { ic: '🐌', name: 'Sleepy fists', mph: 3, rate: 2 },
  { ic: '🚶', name: 'Warming up', mph: 10, rate: 3, fact: 'Keep going!' },
  { ic: '🥊', name: 'Boxer', mph: 25, rate: 4, fact: 'As fast as a real boxer\'s punch, about 25 mph.' },
  { ic: '🐆', name: 'Cheetah', mph: 70, rate: 5.5, fact: 'A cheetah can run about 70 mph.' },
  { ic: '🏎️', name: 'Race car', mph: 220, rate: 7, fact: 'Race cars go over 200 mph.' },
  { ic: '✈️', name: 'Jet plane', mph: 600, rate: 9, fact: 'Jet planes fly about 600 mph.' },
  { ic: '💥', name: 'SONIC BOOM', mph: 767, rate: 12, fact: 'Faster than sound (767 mph) makes a BOOM!' },
  { ic: '🚀', name: 'Rocket', mph: 17500, rate: 16, fact: 'Rockets go about 17,500 mph to stay in space.' },
  { ic: '⚡', name: 'Lightning', mph: 270000, rate: 22, fact: 'A lightning bolt zips about 270,000 mph.' },
  { ic: '💡', name: 'SPEED OF LIGHT', mph: 670616629, rate: 30, fact: 'Light goes 670,616,629 mph. Nothing real is faster!' },
  { ic: '♾️', name: 'INFINITY!', mph: Infinity, rate: 44, fact: 'Pretend speed! In real life nothing beats light.' }
];
const need = (l) => 10 + l * 6;
const game = { state: 'title', level: 0, prog: 0, idle: 0, combo: 0, comboT: 0, hold: 0, holdT: 0, holdSide: -1, shake: 0, mph: 0, shop: false, preview: null, punches: 0 };
const punchDur = () => Math.max(0.035, Math.min(0.62, 1.8 / LEVELS[game.level].rate));
function addPunch(n) {
  game.idle = 0; game.punches++; S.punches++;
  if (game.level >= LEVELS.length - 1) { game.prog = need(game.level); return; }
  game.prog += n;
  if (game.prog >= need(game.level)) levelUp();
}
function levelUp() {
  game.level++; game.prog = 0; game.idle = 0;
  const L = LEVELS[game.level];
  if (game.level > S.best) S.best = game.level;
  let bonus = 0;
  if (!S.firsts[game.level]) { S.firsts[game.level] = 1; bonus = game.level === LEVELS.length - 1 ? 200 : game.level * 10; S.coins += bonus; }
  save();
  toast(L.ic + ' ' + L.name, (L.fact || '') + (bonus ? '  +' + bonus + ' 🪙 for your first time!' : ''));
  if (game.level === 6) { sfx.boom(); flash(0.35); boomRing(); }
  else if (game.level >= 9 && !spaceS.on) { boomRing(); explode(); }
  else if (game.level >= 9) { sfx.levelUp(); flash(0.3); boomRing(); }
  else sfx.levelUp();
}
function fmtMph(m) { return m === Infinity ? '∞' : Math.round(m).toLocaleString(); }

/* ----------------------------- pads to hit ----------------------------- */
const padTex = (up) => canvasTex(256, 256, (g, w) => {
  g.fillStyle = '#c8102e'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(128, 128, 92, 0, 7); g.fill();
  g.fillStyle = '#c8102e'; g.beginPath(); g.arc(128, 128, 66, 0, 7); g.fill();
  g.fillStyle = '#ffd34d'; g.beginPath(); g.arc(128, 128, 34, 0, 7); g.fill();
  if (up) { g.fillStyle = '#fff'; g.strokeStyle = '#3a0010'; g.lineWidth = 8; g.beginPath(); g.moveTo(128, 30); g.lineTo(190, 100); g.lineTo(150, 100); g.lineTo(150, 200); g.lineTo(106, 200); g.lineTo(106, 100); g.lineTo(66, 100); g.closePath(); g.stroke(); g.fill(); }
});
const PADTEX = [padTex(false), padTex(true)];
const pads = [];
for (let i = 0; i < 3; i++) {
  const g = new THREE.Group(); g.visible = false; scene.add(g);
  const back = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.11, 0.06, 32), new THREE.MeshStandardMaterial({ color: 0x15151c, roughness: 0.5 })); back.rotation.x = Math.PI / 2; back.position.z = -0.03; g.add(back);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.1, 40).translate(0, 0, 0.004), new THREE.MeshStandardMaterial({ map: PADTEX[0], roughness: 0.5, emissive: 0xffffff, emissiveMap: PADTEX[0], emissiveIntensity: 0.25 })); g.add(face);
  pads.push({ g, face, on: false, side: -1, up: false, t: 0, pop: 0, base: new THREE.Vector3() });
}
let padWait = 0.6;
function spawnPad() {
  const free = pads.find(p => !p.on && p.pop <= 0); if (!free) return;
  const used = pads.filter(p => p.on).map(p => p.side + (p.up ? 'u' : ''));
  let side = Math.random() < 0.5 ? -1 : 1, up = game.punches > 15 && Math.random() < 0.25 && !pads.some(p => p.on && p.up);
  if (used.indexOf(side + (up ? 'u' : '')) >= 0) side = -side;
  if (used.indexOf(side + (up ? 'u' : '')) >= 0) return;
  free.on = true; free.side = side; free.up = up; free.t = 0;
  free.face.material.map = free.face.material.emissiveMap = PADTEX[up ? 1 : 0]; free.face.material.needsUpdate = true;
  if (up) free.base.set(side * 0.045, 1.64, -0.36); else free.base.set(side * 0.05, 1.43, -0.5);
  free.g.position.copy(free.base); free.g.visible = true; free.g.scale.setScalar(0.01); free.k = 0.62;
  free.g.lookAt(camera.position);
}
function checkPads(h) {
  const want = h.type === 'upper';
  const pad = pads.find(p => p.on && p.side === h.side && p.up === want);
  if (!pad) return false;
  pad.on = false; pad.pop = 0.25;
  const coins = 1 + Math.floor(game.level / 3) + (game.level >= LEVELS.length - 1 ? 2 : 0);
  S.coins += coins; S.hits++;
  game.combo = game.comboT > 0 ? game.combo + 1 : 1; game.comboT = 2.2;
  if (game.combo > 1) showCombo();
  if (game.combo % 10 === 0) { S.coins += 5; toast('🔥 ' + game.combo + ' in a row!', '+5 bonus coins'); }
  burst(pad.g.position, skinNow.trail, 26, 1.6); sfx.pad(); sfx.coin();
  coinPop(pad.g.position, coins);
  padWait = Math.max(0.08, 0.5 - game.level * 0.04);
  addPunch(1);
  save();
  return true;
}

/* ----------------------------- effects ----------------------------- */
// sparks and flames: one big pool of glowing dots
const NP = 500, pPos = new Float32Array(NP * 3), pCol = new Float32Array(NP * 3), pVel = [], pLife = new Float32Array(NP), pMax = new Float32Array(NP), pBase = [];
for (let i = 0; i < NP; i++) { pVel.push(new THREE.Vector3()); pBase.push(new THREE.Color()); pPos[i * 3 + 1] = -99; }
const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
const dotTex = canvasTex(64, 64, (g) => { const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.4, 'rgba(255,255,255,.6)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, 64, 64); });
const parts = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.035, map: dotTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
parts.frustumCulled = false; scene.add(parts);
let pNext = 0;
const _c = new THREE.Color();
function emit(pos, vel, color, life) { const i = pNext; pNext = (pNext + 1) % NP; pPos[i * 3] = pos.x; pPos[i * 3 + 1] = pos.y; pPos[i * 3 + 2] = pos.z; pVel[i].copy(vel); pBase[i].set(color); pLife[i] = pMax[i] = life; }
function burst(pos, color, n, sp) { for (let k = 0; k < n; k++) emit(pos, _v.set(rnd(-1, 1), rnd(-0.6, 1.2), rnd(-0.4, 1)).normalize().multiplyScalar(rnd(0.3, 1) * sp), color, rnd(0.25, 0.6)); }
// shock rings that puff out where a fast punch lands
const rings = [];
for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.065, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.visible = false; scene.add(m); rings.push({ m, t: 1, big: 1 }); }
let ringNext = 0;
function ring(pos, color, big) { const r = rings[ringNext]; ringNext = (ringNext + 1) % rings.length; r.m.position.copy(pos); r.m.lookAt(camera.position); r.m.material.color.set(color); r.t = 0; r.big = big; r.m.visible = true; }
function boomRing() { ring(_v.set(0, 1.45, -0.9), 0xffffff, 4); ring(_v.set(0, 1.45, -0.9), skinNow.trail, 6); }
// light trails behind each fist
const TN = 16;
function makeTrail() {
  const pos = new Float32Array(TN * 2 * 3), col = new Float32Array(TN * 2 * 3), idx = [];
  for (let i = 0; i < TN - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, trailMat); m.frustumCulled = false; scene.add(m); return m;
}
const trailMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
const trails = { '-1': makeTrail(), '1': makeTrail() };
// crackling lightning around the Lightning gloves
const NA = 2 * 2 * 10;
const arcPos = new Float32Array(NA * 2 * 3);
const arcGeo = new THREE.BufferGeometry(); arcGeo.setAttribute('position', new THREE.BufferAttribute(arcPos, 3));
const arcs = new THREE.LineSegments(arcGeo, new THREE.LineBasicMaterial({ color: 0xbfe8ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
arcs.frustumCulled = false; arcs.visible = false; scene.add(arcs);
let arcT = 0;
function zapArcs() {
  let n = 0;
  [-1, 1].forEach(s => {
    const h = H(s);
    for (let a = 0; a < 2; a++) {
      let p = _v.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(style === 'fist' ? 0.06 : 0.09).add(h.p);
      const dir = _v2.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(0.035);
      for (let k = 0; k < 10; k++) {
        arcPos[n * 6] = p.x; arcPos[n * 6 + 1] = p.y; arcPos[n * 6 + 2] = p.z;
        p = p.clone().add(dir).add(new THREE.Vector3(rnd(-0.02, 0.02), rnd(-0.02, 0.02), rnd(-0.02, 0.02)));
        arcPos[n * 6 + 3] = p.x; arcPos[n * 6 + 4] = p.y; arcPos[n * 6 + 5] = p.z; n++;
      }
    }
  });
  arcGeo.attributes.position.needsUpdate = true;
}
// coins that pop up off a pad
const coinPops = [];
function coinPop(pos, n) { const el = document.createElement('div'); el.textContent = '+' + n + ' 🪙'; el.style.cssText = 'position:fixed;z-index:4;pointer-events:none;font-weight:900;font-size:26px;color:#ffd34d;text-shadow:0 3px 0 #5a3a00;transition:transform .7s ease-out, opacity .7s;'; document.body.appendChild(el); const v = pos.clone().project(camera); el.style.left = ((v.x + 1) / 2 * innerWidth - 30) + 'px'; el.style.top = ((1 - v.y) / 2 * innerHeight - 20) + 'px'; requestAnimationFrame(() => { el.style.transform = 'translateY(-70px)'; el.style.opacity = '0'; }); setTimeout(() => el.remove(), 800); coinPops.push(el); }

/* ----------------------------- sound ----------------------------- */
const AC = window.AudioContext || window.webkitAudioContext;
let ac = null, whir = null, lastWhoosh = 0;
function audio() {
  if (!AC) return;
  if (!ac) {
    ac = new AC(); const m = ac.createGain(); m.gain.value = 0.9; m.connect(ac.destination); ac.master = m;
    const len = ac.sampleRate, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; ac.noise = buf;
    // a steady whir for when the fists go too fast for single whooshes
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4; const g = ac.createGain(); g.gain.value = 0;
    src.connect(bp); bp.connect(g); g.connect(m); src.start(); whir = { g, bp };
  }
  if (ac.state === 'suspended') ac.resume();
}
function tone(dur, f0, f1, vol, type, delay) {
  if (!ac || !S.sound) return;
  const t = ac.currentTime + (delay || 0);
  let o;
  if (type === 'noise') { o = ac.createBufferSource(); o.buffer = ac.noise; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); o.connect(f); o.out = f; }
  else { o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); o.out = o; }
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.out.connect(g); g.connect(ac.master); o.start(t); o.stop(t + dur + 0.05);
}
const sfx = {
  whoosh: () => { const now = performance.now(); if (now - lastWhoosh < 70) return; lastWhoosh = now; const l = game.level; tone(Math.max(0.07, 0.22 - l * 0.015), 500 + l * 160, 2200 + l * 500, 0.22, 'noise'); if (skinNow && skinNow.fx === 'zap') tone(0.08, 1800, 600, 0.05, 'sawtooth'); },
  pad: () => { tone(0.14, 170, 60, 0.5, 'sine'); tone(0.06, 2400, 900, 0.18, 'noise'); },
  coin: () => { tone(0.07, 1320, 1320, 0.07, 'square', 0.03); tone(0.14, 1980, 1980, 0.06, 'square', 0.08); },
  levelUp: () => [523, 659, 784, 1047].forEach((f, i) => tone(0.22, f, f, 0.1, 'triangle', i * 0.07)),
  space: () => { [262, 392, 523, 659, 784, 1047].forEach((f, i) => tone(1.6, f, f, 0.06, 'sine', 0.4 + i * 0.12)); tone(2.2, 120, 2400, 0.12, 'noise', 0.1); },
  whooshBack: () => tone(1.2, 2400, 200, 0.18, 'noise'),
  boom: () => { tone(1.0, 80, 30, 0.6, 'sine'); tone(0.7, 400, 60, 0.4, 'noise'); },
  buy: () => [784, 988, 1175, 1568].forEach((f, i) => tone(0.25, f, f, 0.1, 'sine', i * 0.08))
};

/* ----------------------------- HUD ----------------------------- */
let toastT = null;
function toast(big, small) { const el = $('toast'); el.innerHTML = big + (small ? '<small>' + small + '</small>' : ''); el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2300); }
let comboTO = null;
function showCombo() { const el = $('combo'); el.textContent = '🎯 ' + game.combo + ' in a row!'; el.style.opacity = 1; clearTimeout(comboTO); comboTO = setTimeout(() => { el.style.opacity = 0; }, 900); }
function flash(o) { const f = $('flash'); f.style.transition = 'none'; f.style.opacity = o; requestAnimationFrame(() => { f.style.transition = 'opacity .7s'; f.style.opacity = 0; }); }
function hud() {
  $('coins').textContent = '🪙 ' + S.coins.toLocaleString();
  const L = LEVELS[game.level];
  $('mph').innerHTML = fmtMph(game.mph) + '<small>mph</small>';
  $('lvl').textContent = L.ic + ' ' + L.name;
  $('barIn').style.width = (game.level >= LEVELS.length - 1 ? 100 : 100 * game.prog / need(game.level)) + '%';
}
function showBest() { $('best').textContent = S.best ? 'Fastest so far: ' + LEVELS[S.best].ic + ' ' + LEVELS[S.best].name + ' · 🪙 ' + S.coins.toLocaleString() : '🪙 ' + S.coins.toLocaleString(); }

/* ----------------------------- the Fist Shop ----------------------------- */
let shopSel = null;
function openShop() {
  game.shop = true; shopSel = S.skin; $('shop').classList.remove('hide'); $('title').classList.add('hide'); $('help').classList.add('hide');
  drawShop();
}
function closeShop() {
  game.shop = false; $('shop').classList.add('hide'); wear(S.skin);
  if (game.state === 'title') { $('title').classList.remove('hide'); showBest(); } else $('help').classList.remove('hide');
}
function drawShop() {
  $('shopCoins').textContent = '🪙 ' + S.coins.toLocaleString();
  const box = $('skins'); box.innerHTML = '';
  SKINS.forEach(k => {
    const own = S.owned.indexOf(k.id) >= 0, d = document.createElement('button');
    d.className = 'skin' + (k.id === shopSel ? ' sel' : ''); d.dataset.id = k.id;
    d.innerHTML = '<div class="sw" style="background:' + k.sw + '"></div>' + k.name + '<span class="pr' + (own ? ' own' : '') + '">' + (k.id === S.skin ? '✓ Wearing' : own ? 'Yours' : '🪙 ' + k.price) + '</span>';
    d.addEventListener('click', () => { shopSel = k.id; wear(k.id); drawShop(); });
    box.appendChild(d);
  });
  $('bFist').classList.toggle('on', style === 'fist'); $('bGlove').classList.toggle('on', style === 'glove');
  const k = skinOf(shopSel), own = S.owned.indexOf(k.id) >= 0, b = $('bBuy');
  if (k.id === S.skin) { b.textContent = '✓ Wearing ' + k.name; b.disabled = true; b.style.opacity = 0.6; $('shopMsg').textContent = 'Tap a glove to try it on.'; }
  else if (own) { b.textContent = '🥊 Wear ' + k.name; b.disabled = false; b.style.opacity = 1; $('shopMsg').textContent = ''; }
  else { b.textContent = 'Buy ' + k.name + ' for 🪙 ' + k.price; b.disabled = false; b.style.opacity = S.coins >= k.price ? 1 : 0.55; $('shopMsg').textContent = S.coins >= k.price ? 'You have enough coins!' : 'You need ' + (k.price - S.coins) + ' more coins. Punch the pads to earn them!'; }
}
function shopAction() {
  const k = skinOf(shopSel), own = S.owned.indexOf(k.id) >= 0;
  if (k.id === S.skin) return;
  if (own) { S.skin = k.id; save(); sfx.levelUp(); drawShop(); return; }
  if (S.coins < k.price) { $('shopMsg').textContent = 'You need ' + (k.price - S.coins) + ' more coins. Punch the pads to earn them!'; sfx.pad(); return; }
  S.coins -= k.price; S.owned.push(k.id); S.skin = k.id; save();
  sfx.buy(); toast('🛒 ' + k.name + ' gloves!', 'They are yours to keep.'); burst(H(-1).p, k.trail, 40, 1.4); burst(H(1).p, k.trail, 40, 1.4);
  drawShop();
}
$('bShop').addEventListener('click', () => { audio(); openShop(); });
$('bShop2').addEventListener('click', (e) => { e.stopPropagation(); audio(); openShop(); });
$('bShut').addEventListener('click', closeShop);
$('bBuy').addEventListener('click', shopAction);

/* ----------------------------- start and stop ----------------------------- */
function start() {
  audio();
  Object.assign(game, { state: 'box', level: 0, prog: 0, idle: 0, combo: 0, comboT: 0, hold: 0, punches: 0 });
  gymHome();
  pads.forEach(p => { p.on = false; p.g.visible = false; });
  padWait = 0.8;
  $('title').classList.add('hide'); $('hud').classList.remove('hide'); $('help').classList.remove('hide'); $('help').style.opacity = 1;
  toast('🐌 Sleepy fists', 'They start slow. Keep punching to get faster!');
}
function gymHome() { spaceS.on = false; spaceS.amt = 0; gymParts.forEach(pt => { pt.mode = 'home'; pt.m.position.copy(pt.p0); pt.m.quaternion.copy(pt.q0); pt.m.scale.copy(pt.s0); pt.m.visible = true; }); farFloor.visible = true; $('sky').classList.add('hide'); }
function home() { gymHome(); game.state = 'title'; game.hold = 0; holdKeys.clear(); ptrs.clear(); $('hud').classList.add('hide'); $('help').classList.add('hide'); $('title').classList.remove('hide'); showBest(); save(); }
$('bGo').addEventListener('click', start);
$('bHome').addEventListener('click', (e) => { e.stopPropagation(); home(); });
$('bSnd').addEventListener('click', (e) => { e.stopPropagation(); S.sound = !S.sound; save(); $('bSnd').textContent = S.sound ? '🔊' : '🔇'; audio(); });
$('bSnd').textContent = S.sound ? '🔊' : '🔇';
$('bView').addEventListener('click', (e) => { e.stopPropagation(); view = view === 'eyes' ? 'behind' : 'eyes'; S.view = view; save(); toast(view === 'eyes' ? '👀 My eyes' : '🎥 Behind me'); });
function setStyle(st) { style = st; S.style = st; save(); wear(shopSel || S.skin); drawShop(); }
$('bFist').addEventListener('click', () => setStyle('fist'));
$('bGlove').addEventListener('click', () => setStyle('glove'));

/* ----------------------------- controls -----------------------------
   Tap: a jab with that side's hand (as soon as the finger touches).
   Hold still: both fists fire one-two-one-two at this level's speed.
   Swipe up: an uppercut. Swipe sideways: a hook. */
const ptrs = new Map(), holdKeys = new Set();
canvas.addEventListener('pointerdown', (e) => {
  audio();
  if (game.state !== 'box' || game.shop) return;
  const side = e.clientX < innerWidth / 2 ? -1 : 1;
  ptrs.set(e.pointerId, { x0: e.clientX, y0: e.clientY, t0: performance.now(), side, fired: false });
  try { canvas.setPointerCapture(e.pointerId); } catch (x) {}
  throwPunch(side, 'jab');
  if (game.punches > 3) $('help').style.opacity = 0;
});
canvas.addEventListener('pointermove', (e) => {
  const p = ptrs.get(e.pointerId); if (!p || p.fired) return;
  const dx = e.clientX - p.x0, dy = e.clientY - p.y0;
  if (dy < -45 && -dy > Math.abs(dx)) { p.fired = true; throwPunch(p.side, 'upper'); }
  else if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) { p.fired = true; throwPunch(dx > 0 ? -1 : 1, 'hook'); }
});
const endPtr = (e) => { ptrs.delete(e.pointerId); };
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
addEventListener('keydown', (e) => {
  if (e.repeat) { if (e.key === ' ') e.preventDefault(); return; }
  audio();
  if (game.state !== 'box') { if (e.key === 'Enter' && !game.shop) start(); return; }
  const k = e.key;
  if (k === 'ArrowLeft' || k === 'a') throwPunch(-1, 'jab');
  else if (k === 'ArrowRight' || k === 'd') throwPunch(1, 'jab');
  else if (k === 'ArrowUp' || k === 'w') { altSide = -altSide; throwPunch(altSide, 'upper'); e.preventDefault(); }
  else if (k === 'ArrowDown' || k === 's') { altSide = -altSide; throwPunch(altSide, 'hook'); e.preventDefault(); }
  else if (k === ' ') { holdKeys.add(' '); e.preventDefault(); }
});
addEventListener('keyup', (e) => { holdKeys.delete(e.key); });
let altSide = 1;
function holding() {
  if (holdKeys.has(' ') || game.forceHold) return true;
  const now = performance.now();
  for (const p of ptrs.values()) if (!p.fired && now - p.t0 > 220) return true;
  return false;
}

/* ----------------------------- each frame ----------------------------- */
function fit() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h;
  // tall screens get a wider view so both fists always fit
  camera.fov = Math.max(60, 2 * Math.atan(Math.tan(36 * Math.PI / 180) / camera.aspect) * 180 / Math.PI);
  camera.updateProjectionMatrix();
}
addEventListener('resize', fit); fit();
const SH0 = { '-1': new THREE.Vector3(-0.175, 1.27, 0.07), '1': new THREE.Vector3(0.175, 1.27, 0.07) }, SH = { '-1': new THREE.Vector3(), '1': new THREE.Vector3() };
/* His upper body: a T-shirt with CHANCE on the back, neck, head and hair.
   It is drawn when the camera is behind him (🎥), and it always throws
   its shadow on the gym wall. */
const shirtM = sleeveM, bodyG = new THREE.Group(); scene.add(bodyG);
(function makeBody() {
  const add = (m) => { m.castShadow = true; m.layers.set(1); bodyG.add(m); return m; };
  // a T-shirt torso: broad shoulders, a narrower waist, flatter front and back
  const tg = new THREE.SphereGeometry(1, 40, 28), tp = tg.attributes.position;
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i), y = tp.getY(i), z = tp.getZ(i);
    const sh = THREE.MathUtils.smoothstep(y, -0.3, 0.55), top = THREE.MathUtils.smoothstep(y, 0.7, 1);
    const w = 0.15 + 0.05 * sh - 0.07 * top, d = 0.1 + 0.015 * sh - 0.04 * top;
    tp.setXYZ(i, x * w / Math.max(0.2, Math.sqrt(Math.max(0, 1 - y * y))) * Math.sqrt(Math.max(0, 1 - y * y)), y * 0.3, z * d);
  }
  tg.computeVertexNormals();
  const torso = add(new THREE.Mesh(tg, shirtM)); torso.position.set(0, 1.0, 0.08);
  const shorts = add(new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.17, 0.3, 32), new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.5 }))); shorts.position.set(0, 0.66, 0.08); shorts.scale.z = 0.68;
  const belt = add(new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.158, 0.05, 32), new THREE.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.5 }))); belt.position.set(0, 0.79, 0.08); belt.scale.z = 0.68;
  const back = add(new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.05), new THREE.MeshBasicMaterial({ map: labelTex, transparent: true, depthWrite: false }))); back.position.set(0, 1.16, 0.197); back.rotation.x = -0.25; back.castShadow = false;
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.048, 0.13, 18), armSkin)).position.set(0, 1.37, 0.06);
  const head = add(new THREE.Mesh(new THREE.SphereGeometry(0.098, 32, 24), armSkin)); head.position.set(0, 1.5, 0.06); head.scale.set(0.95, 1.08, 1);
  const hair = add(new THREE.Mesh(new THREE.SphereGeometry(0.104, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), new THREE.MeshStandardMaterial({ color: 0x3a2414, roughness: 0.9 })));
  hair.position.set(0, 1.513, 0.064); hair.rotation.x = 0.6; hair.scale.set(0.98, 1.08, 1.03);
  [-1, 1].forEach(sd => { add(new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), armSkin)).position.set(sd * 0.095, 1.49, 0.07); });
})();
let view = S.view === 'behind' ? 'behind' : 'eyes';
spot.shadow.camera.layers.enable(1);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
function stretch(mesh, a, b) { _m.copy(b).sub(a); const len = _m.length(); mesh.position.copy(a).addScaledVector(_m, 0.5); mesh.quaternion.setFromUnitVectors(UP, _m.divideScalar(len || 1)); mesh.scale.set(1, len, 1); }

/* ---------------------------- his real body ----------------------------
   A real human body from MakeHuman (CC0): the base mesh shaped into a
   7-year-old boy with MakeHuman's own age targets, on MakeHuman's
   skeleton with every finger bone, built into fists-body.bin by
   tools/build-fists-body.js. Here it gets skin, a tank top, shorts and
   hair, and is posed every frame: the arms reach to each fist (two-bone
   IK with the elbows down), the fingers curl into real fists, the body
   twists into punches, knees bent in a boxing stance. Seen from his own
   eyes, the head is folded away (but still throws its shadow). If the
   file can't load, the simpler arms stay. */
const REAL = { ok: false };
const restQ = new THREE.Quaternion();
function skinNoise() {
  // fine skin texture: tiny bumps for a soft, not-plastic look
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), im = g.createImageData(256, 256);
  const h = new Float32Array(256 * 256); for (let i = 0; i < h.length; i++) h[i] = Math.random();
  for (let k = 0; k < 2; k++) for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const i = y * 256 + x; h[i] = (h[i] * 2 + h[y * 256 + ((x + 1) & 255)] + h[((y + 1) & 255) * 256 + x]) / 4; }
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const i = y * 256 + x, dx = h[y * 256 + ((x + 1) & 255)] - h[i], dy = h[((y + 1) & 255) * 256 + x] - h[i]; im.data[i * 4] = 128 + dx * 255; im.data[i * 4 + 1] = 128 + dy * 255; im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const realSkin = new THREE.MeshPhysicalMaterial({ color: 0xc58b68, roughness: 0.5, sheen: 0.35, sheenRoughness: 0.55, sheenColor: new THREE.Color(0xffb9a0), clearcoat: 0.06, clearcoatRoughness: 0.5, normalMap: skinNoise(), normalScale: new THREE.Vector2(0.18, 0.18) });
async function loadBody() {
  try {
    const [meta, bin] = await Promise.all([fetch('fists-body.json').then(r => r.json()), fetch('fists-body.bin').then(r => r.arrayBuffer())]);
    const A = (k) => { const L = meta.layout[k]; return new ({ Float32Array, Uint8Array, Uint16Array }[L.type])(bin, L.off, L.len); };
    const N = meta.vertices, pos = A('pos');
    // the skeleton: bones at rest point along the world axes, so poses can be worked out in world terms
    const bones = meta.bones.map(b => { const bo = new THREE.Bone(); bo.name = b.name; return bo; });
    meta.bones.forEach((b, i) => { const p = b.parent >= 0 ? meta.bones[b.parent].head : [0, 0, 0]; bones[i].position.set(b.head[0] - p[0], b.head[1] - p[1], b.head[2] - p[2]); if (b.parent >= 0) bones[b.parent].add(bones[i]); });
    const root = bones[0], rig = new THREE.Group(); rig.add(root); scene.add(rig); rig.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(bones);
    const B = Object.fromEntries(bones.map(b => [b.name, b])), M = Object.fromEntries(meta.bones.map(b => [b.name, b]));
    const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
    // shared attributes; normals from the whole body so skin and hands join smoothly
    const posA = new THREE.BufferAttribute(pos, 3), siA = new THREE.BufferAttribute(A('si'), 4), swA = new THREE.BufferAttribute(A('sw'), 4, true);
    const uv = new Float32Array(N * 2); for (let i = 0; i < N; i++) { uv[i * 2] = pos[i * 3] * 9 + pos[i * 3 + 2] * 7; uv[i * 2 + 1] = pos[i * 3 + 1] * 9 + pos[i * 3 + 2] * 3; }
    const uvA = new THREE.BufferAttribute(uv, 2);
    const all = new THREE.BufferGeometry(); all.setAttribute('position', posA); all.setIndex(new THREE.BufferAttribute(new Uint32Array([...A('skin'), ...A('hands')]), 1)); all.computeVertexNormals();
    const nrm = all.attributes.normal;
    const geo = (index, p, extra) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', p || posA); g.setAttribute('normal', nrm); g.setAttribute('uv', uvA); g.setAttribute('skinIndex', siA); g.setAttribute('skinWeight', swA); if (extra) Object.entries(extra).forEach(([k, a]) => g.setAttribute(k, a)); g.setIndex(new THREE.BufferAttribute(index, 1)); return g; };
    const shell = (off, wob) => { const q = new Float32Array(pos.length); for (let i = 0; i < N; i++) { const o = off + (wob ? (Math.sin(pos[i * 3] * 90) * Math.sin(pos[i * 3 + 2] * 80) + Math.sin(pos[i * 3 + 1] * 140)) * wob : 0); q[i * 3] = pos[i * 3] + nrm.getX(i) * o; q[i * 3 + 1] = pos[i * 3 + 1] + nrm.getY(i) * o; q[i * 3 + 2] = pos[i * 3 + 2] + nrm.getZ(i) * o; } return new THREE.BufferAttribute(q, 3); };
    const mk = (g, mat) => { const m = new THREE.SkinnedMesh(g, mat); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; rig.add(m); m.bind(skeleton); return m; };
    const body = mk(geo(A('skin')), realSkin);
    const hands = mk(geo(A('hands')), realSkin);
    // a tank top (blue, with CHANCE on the back) and red boxing shorts with a white waistband
    const shirt = mk(geo(A('shirt'), shell(0.005)), new THREE.MeshStandardMaterial({ color: 0x1e5fd6, roughness: 0.75 }));
    const waist = (B['spine04'] && M['spine04'].head[1]) || 0.9;
    const sCol = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const top = pos[i * 3 + 1] > waist - 0.05; sCol.set(top ? [1, 1, 1] : [0.78, 0.06, 0.12], i * 3); }
    const shorts = mk(geo(A('shorts'), shell(0.009), { color: new THREE.BufferAttribute(sCol, 3) }), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }));
    // hair: a short crop, a little rough so it doesn't look painted on
    const hairTex = canvasTex(256, 256, (g2, w, h) => { g2.fillStyle = '#2e1c10'; g2.fillRect(0, 0, w, h); for (let k = 0; k < 2600; k++) { g2.strokeStyle = Math.random() < 0.5 ? 'rgba(80,52,30,.7)' : 'rgba(18,10,4,.7)'; g2.lineWidth = 1; const x = Math.random() * w, y = Math.random() * h; g2.beginPath(); g2.moveTo(x, y); g2.lineTo(x + rnd(-3, 3), y + rnd(6, 14)); g2.stroke(); } });
    hairTex.wrapS = hairTex.wrapT = THREE.RepeatWrapping; hairTex.repeat.set(3, 3);
    const hair = mk(geo(A('hair'), shell(0.008, 0.0012)), new THREE.MeshStandardMaterial({ map: hairTex, roughness: 0.85, color: 0xffffff }));
    // the back of the shirt says CHANCE
    let bz = -1, by = 0; const ys = M['spine01'].head[1] - 0.05; for (let i = 0; i < N; i++) if (Math.abs(pos[i * 3]) < 0.02 && Math.abs(pos[i * 3 + 1] - ys) < 0.02 && pos[i * 3 + 2] > bz) { bz = pos[i * 3 + 2]; by = pos[i * 3 + 1]; }
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.04), new THREE.MeshBasicMaterial({ map: labelTex, transparent: true, depthWrite: false }));
    tag.position.set(0, by, bz + 0.009).sub(v3(M['spine01'].head)); tag.rotation.x = -0.15; B['spine01'].add(tag);
    // each hand: its rest frame (knuckles, back of the hand), where the fist's middle is, and how the fingers curl
    const hand = {};
    [-1, 1].forEach(sd => {
      const n = sd < 0 ? 'L' : 'R', W0 = v3(M['wrist.' + n].head), K = v3(M['finger3-1.' + n].head);
      const kd = K.clone().sub(W0).normalize(), lat = v3(M['finger2-1.' + n].head).sub(v3(M['finger5-1.' + n].head)); lat.addScaledVector(kd, -lat.dot(kd)).normalize();   // across the knuckles, square to the hand
      let back = new THREE.Vector3().crossVectors(kd, lat).normalize();
      if (v3(M['finger1-3.' + n].tail).sub(W0).dot(back) > 0) back.negate();            // the thumb is on the palm side
      const z = kd.clone().negate(), y = back.clone().sub(z.clone().multiplyScalar(back.dot(z))).normalize(), x = new THREE.Vector3().crossVectors(y, z);
      const Qrest = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
      const C = K.clone().addScaledVector(kd, -0.012).addScaledVector(back, -0.02);        // the middle of the closed fist
      const S0 = v3(M['upperarm01.' + n].head), E0 = v3(M['lowerarm01.' + n].head);
      // curl: turn each finger toward the palm about the knuckle line
      const curlAx = lat.clone(), test = new THREE.Vector3().copy(kd).applyAxisAngle(curlAx, 0.5);
      const sg = test.dot(back) < 0 ? 1 : -1;
      const curls = {};
      for (let f = 2; f <= 5; f++) [1.35, 1.65, 1.1].forEach((a, k) => { curls[`finger${f}-${k + 1}.${n}`] = new THREE.Quaternion().setFromAxisAngle(curlAx, sg * a); });
      // the thumb: worked out below, so its tip lies across the folded fingers
      hand[sd] = { n, Qrest, Qinv: Qrest.clone().invert(), CW: C.clone().sub(W0), a: E0.distanceTo(S0), b: W0.distanceTo(E0), u0: E0.clone().sub(S0).normalize(), f0: W0.clone().sub(E0).normalize(), curls, lat, back, kd, W0 };
      // hand wraps (shown with the plain skins): a band round the palm and one round the wrist
      const wm = new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.85 });
      const width = v3(M['finger2-1.' + n].head).distanceTo(v3(M['finger5-1.' + n].head));
      const band = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.024, 28), wm); band.scale.set(width * 0.55 + 0.004, 1, 0.017);
      band.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(lat, kd, back)); band.position.copy(W0.clone().lerp(K, 0.5)).addScaledVector(back, -0.003).sub(W0);    // (not used: it pokes through the hand)
      const cuffW = new THREE.Mesh(new THREE.CylinderGeometry(0.0225, 0.0245, 0.034, 24), wm); cuffW.quaternion.setFromUnitVectors(Y1, hand[sd].f0); cuffW.position.copy(hand[sd].f0).multiplyScalar(-0.006); B['wrist.' + n].add(cuffW);
      hand[sd].wraps = [cuffW]; hand[sd].wrapM = wm;
    });
    // fold each thumb: curl the fingers, then turn the three thumb joints (a few rounds of small turns, each
    // aiming the tip) until it lies across the middle bones of the first two fingers, on the palm side
    [-1, 1].forEach(sd => {
      const hd = hand[sd], n = hd.n;
      bones.forEach(b => b.quaternion.identity());
      Object.entries(hd.curls).forEach(([k, q]) => { if (B[k]) B[k].quaternion.copy(q); });
      rig.updateMatrixWorld(true);
      const mid = (nm) => B[nm].getWorldPosition(new THREE.Vector3()).lerp(B[nm].localToWorld(v3(M[nm].tail).sub(v3(M[nm].head))), 0.5);
      const target = mid('finger2-2.' + n).lerp(mid('finger3-2.' + n), 0.35).addScaledVector(hd.back, -0.013);
      const tipLocal = v3(M['finger1-3.' + n].tail).sub(v3(M['finger1-3.' + n].head));
      const chain = ['finger1-3.' + n, 'finger1-2.' + n, 'finger1-1.' + n].map(k => B[k]);
      const jp = new THREE.Vector3(), tip = new THREE.Vector3(), wq = new THREE.Quaternion(), pq = new THREE.Quaternion();
      for (let it = 0; it < 24; it++) chain.forEach(bone => {
        bone.getWorldPosition(jp); tip.copy(tipLocal); chain[0].localToWorld(tip);
        const a = tip.clone().sub(jp).normalize(), b = target.clone().sub(jp).normalize();
        const turn = new THREE.Quaternion().setFromUnitVectors(a, b), ang = 2 * Math.acos(Math.min(1, Math.abs(turn.w)));
        if (ang > 0.25) turn.slerp(new THREE.Quaternion(), 1 - 0.25 / ang);
        bone.getWorldQuaternion(wq); bone.parent.getWorldQuaternion(pq);
        bone.quaternion.copy(pq.invert().multiply(turn.multiply(wq))); rig.updateMatrixWorld(true);
      });
      chain.forEach(bone => { hd.curls[bone.name] = bone.quaternion.clone(); });
    });
    bones.forEach(b => b.quaternion.identity()); rig.updateMatrixWorld(true);
    // an invisible head that still throws a shadow when the real one is folded away
    const ghostHead = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    ghostHead.position.set(0, M.head.head[1] + 0.06, M.head.head[2] + 0.02); ghostHead.castShadow = true; scene.add(ghostHead);
    Object.assign(REAL, { ok: true, rig, B, M, skeleton, body, hands, shirt, shorts, hair, hand, ghostHead, root });
    // the old simple arms and body step aside
    [-1, 1].forEach(sd => { const h = H(sd); [h.fore, h.upper, h.cap].forEach(m => { m.visible = false; m.userData.off = true; }); });
    bodyG.visible = false;
    wear(skinNow ? skinNow.id : S.skin);
  } catch (e) { console.warn('real body not loaded', e); }
}
const _w = new THREE.Vector3(), _S = new THREE.Vector3(), _E = new THREE.Vector3(), _d = new THREE.Vector3(), _pq = new THREE.Quaternion(), _q1 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _pole = new THREE.Vector3();
const setLocal = (bone, worldQ) => { bone.parent.getWorldQuaternion(_pq); bone.quaternion.copy(_pq.invert().multiply(worldQ)); };
function twistOf(q, axis, out) { const d = q.x * axis.x + q.y * axis.y + q.z * axis.z; out.set(axis.x * d, axis.y * d, axis.z * d, q.w); if (out.lengthSq() < 1e-9) out.identity(); return out.normalize(); }
// the body: stance, twist, shoulders reaching forward with the punch
function poseRealBody(twist, reach) {
  const { B } = REAL;
  REAL.skeleton.bones.forEach(b => b.quaternion.identity());
  const rot = (n, x, y, z) => { const b = B[n]; if (b) b.quaternion.setFromEuler(new THREE.Euler(x, y, z, 'YXZ')); };
  rot('spine03', 0.04, twist * 0.35, 0); rot('spine02', 0.03, twist * 0.35, 0); rot('spine01', 0.02, twist * 0.3, 0);
  [-1, 1].forEach(sd => { const n = sd < 0 ? 'L' : 'R'; rot('clavicle.' + n, 0, sd * 0.25 * reach[sd], 0); rot('upperleg01.' + n, 0.22, 0, -sd * 0.06); rot('lowerleg01.' + n, -0.42, 0, 0); rot('foot.' + n, 0.2, 0, 0); });
  B.root.position.y = REAL.M.root.head[1] - 0.025;
  const hideHead = view === 'eyes' || game.shop;
  B.neck03.scale.setScalar(hideHead ? 1e-4 : 1); REAL.ghostHead.visible = hideHead;
  REAL.rig.updateMatrixWorld(true);
}
// keep each fist within arm's reach (so a hand never leaves its arm)
function reachClamp(sd, p, q) {
  const h = REAL.hand[sd], n = h.n;
  REAL.B['upperarm01.' + n].getWorldPosition(_S);
  const Qh = _q1.copy(q).multiply(h.Qinv), W = _w.copy(h.CW).applyQuaternion(Qh).negate().add(p);
  const max = (h.a + h.b) * 0.985, d = W.distanceTo(_S);
  if (d > max) p.addScaledVector(_d.copy(W).sub(_S).normalize(), max - d);
}
// the arm: shoulder, elbow and wrist bones turned so the fist lands at p, facing q
function poseRealArm(sd, p, q) {
  const h = REAL.hand[sd], n = h.n, B = REAL.B;
  B['upperarm01.' + n].getWorldPosition(_S);
  const Qh = _q1.copy(q).multiply(h.Qinv);
  const W = _w.copy(h.CW).applyQuaternion(Qh).negate().add(p);
  const a = h.a, b = h.b; let D = W.distanceTo(_S); const dir = _d.copy(W).sub(_S).normalize(); D = Math.min(D, (a + b) * 0.999);
  const ca = Math.max(-1, Math.min(1, (a * a + D * D - b * b) / (2 * a * D))), al = Math.acos(ca);
  _pole.set(sd * 0.55, -1, 0.35).normalize(); _pole.addScaledVector(dir, -_pole.dot(dir)).normalize();
  _E.copy(_S).addScaledVector(dir, Math.cos(al) * a).addScaledVector(_pole, Math.sin(al) * a);
  // upper arm
  const Qu = new THREE.Quaternion().setFromUnitVectors(h.u0, _v.copy(_E).sub(_S).normalize());
  setLocal(B['upperarm01.' + n], Qu); B['upperarm01.' + n].updateMatrixWorld(true);
  // forearm
  const curF = _v2.copy(h.f0).applyQuaternion(Qu), want = _v.copy(W).sub(_E).normalize();
  const Ql = new THREE.Quaternion().setFromUnitVectors(curF, want).multiply(Qu);
  setLocal(B['lowerarm01.' + n], Ql); B['lowerarm01.' + n].updateMatrixWorld(true);
  // the forearm takes the turn of the hand, the wrist bends the rest
  const R = _q3.copy(Ql).invert().multiply(Qh), tw = twistOf(R, h.f0, new THREE.Quaternion());
  B['lowerarm02.' + n].quaternion.copy(tw);
  B['wrist.' + n].quaternion.copy(tw.clone().invert().multiply(R));
  Object.entries(h.curls).forEach(([k, qq]) => { if (B[k]) B[k].quaternion.copy(qq); });
}
loadBody();

let last = performance.now(), hudT = 0, hue = 0;
const CAM_EYES = new THREE.Vector3(0, 1.5, 0), CAM_BEHIND = new THREE.Vector3(0.42, 1.7, 1.05), AIM_BEHIND = new THREE.Vector3(0.0, 1.3, -0.5);
const camPos = (view === 'behind' ? CAM_BEHIND : CAM_EYES).clone(), camAim = (view === 'behind' ? AIM_BEHIND : LOOK).clone();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(1 / 20, (now - last) / 1000); last = now;
  const boxing = game.state === 'box' && !game.shop, L = LEVELS[game.level];
  // holding: one-two-one-two at this level's speed
  if (boxing && holding()) {
    game.holdT -= dt;
    let guard = 0;
    while (game.holdT <= 0 && guard++ < 4) {
      game.holdT += 1 / L.rate; game.holdSide = -game.holdSide;
      // holding throws jabs, and an uppercut when a high pad is waiting on that side
      const s2 = game.holdSide, up = pads.some(p => p.on && p.side === s2 && p.up) && !pads.some(p => p.on && p.side === s2 && !p.up);
      throwPunch(s2, up ? 'upper' : 'jab');
    }
    game.hold = Math.min(1, game.hold + dt * 4);
  } else { game.holdT = 0; game.hold = Math.max(0, game.hold - dt * 4); }
  // speed slips back slowly when he stops punching
  if (boxing) {
    game.idle += dt;
    // (out in space he gets longer to look at the stars before slowing down)
    if (game.idle > (spaceS.on ? 7 : 1.6)) { game.prog -= dt * 7; if (game.prog < 0) { if (game.level > 0) { game.level--; game.prog = need(game.level) * 0.6; } else game.prog = 0; } }
    if (spaceS.on && game.level < 9) rebuild();
    if (game.comboT > 0) game.comboT -= dt;
    padWait -= dt; if (padWait <= 0) { padWait = 0.25; if (pads.filter(p => p.on).length < (game.level >= 5 ? 3 : 2)) spawnPad(); }
  }
  // the mph number rolls toward this level's speed
  const nextMph = LEVELS[Math.min(LEVELS.length - 1, game.level + 1)].mph, frac = game.level >= LEVELS.length - 1 ? 1 : game.prog / need(game.level);
  const target = game.level >= LEVELS.length - 1 ? Infinity : nextMph === Infinity ? L.mph : Math.exp(Math.log(L.mph) + (Math.log(nextMph) - Math.log(L.mph)) * frac * 0.9);
  if (target === Infinity) game.mph = Infinity; else { if (game.mph === Infinity) game.mph = target; game.mph += (target - game.mph) * Math.min(1, dt * 5); }

  // his body twists into each punch, and the shoulders go with it
  let twist = 0;
  [-1, 1].forEach(s => { const h = H(s); const ext = h.t >= 1 || game.shop ? 0 : h.t < OUT ? h.t / OUT : h.t < HOLD ? 1 : 1 - (h.t - HOLD) / (1 - HOLD); twist += s * 0.2 * ext * (h.type === 'hook' ? 1.5 : 1); });
  bodyG.rotation.y += (twist - bodyG.rotation.y) * Math.min(1, dt * 18);
  bodyG.position.y = Math.sin(now * 0.0022) * 0.004;
  [-1, 1].forEach(s => { SH[s].copy(SH0[s]).sub(_v.set(0, 0, 0.06)).applyAxisAngle(Y1, bodyG.rotation.y).add(_v.set(0, bodyG.position.y, 0.06)); });
  if (REAL.ok) { const rc = {}; [-1, 1].forEach(s => { const h = H(s); rc[s] = h.t >= 1 || game.shop ? 0 : h.t < OUT ? h.t / OUT : h.t < HOLD ? 1 : 1 - (h.t - HOLD) / (1 - HOLD); }); poseRealBody(bodyG.rotation.y, rc); }
  // the fists
  hue = (hue + dt * 0.35) % 1;
  [-1, 1].forEach(s => {
    const h = H(s), P = POSE[s];
    if (game.shop) {
      // showing off the gloves in the shop
      const tt = now * 0.001;
      h.p.set(s * 0.075, 1.5 + Math.sin(tt * 2 + s) * 0.006, -0.36); h.q.setFromEuler(new THREE.Euler(-0.2, Math.PI - s * 0.5 + Math.sin(tt * 0.8 + s) * 0.3, -s * 0.25, 'YXZ'));
      h.t = 1;
    } else if (h.t < 1) {
      h.t = Math.min(1, h.t + dt / h.dur);
      poseAt(h, h.t, h.type, h.p, h.q);
      if (!h.impact && h.t >= OUT) {
        h.impact = true;
        const front = _a.set(0, 0, -FRONT()).applyQuaternion(h.q).add(h.p);
        const hit = checkPads(h);
        if (!hit) addPunch(1);
        if (game.level >= 3 && Math.random() < 6 / LEVELS[game.level].rate) ring(front, skinNow.trail, 0.5 + game.level * 0.1);
        if (game.level >= 5 || hit) burst(front, skinNow.trail, hit ? 6 : Math.max(1, Math.round(30 / LEVELS[game.level].rate)), 0.6 + game.level * 0.08);
        game.shake = Math.min(0.012, 0.002 + game.level * 0.001);
      }
      if (h.t >= HOLD && h.queue) { const q = h.queue; h.queue = null; h.t = 1; throwPunch(s, q); }
    } else {
      // on guard: breathing and bobbing a little
      const tt = now * 0.001;
      h.p.copy(P.guard.p); h.p.y += Math.sin(tt * 2.2 + s) * 0.006; h.p.x += Math.sin(tt * 1.3) * 0.004;
      h.q.copy(P.guard.q);
    }
    if (REAL.ok) { reachClamp(s, h.p, h.q); poseRealArm(s, h.p, h.q); }
    h.g.position.copy(h.p); h.g.quaternion.copy(h.q);
    // the arm follows the glove
    const wrist = _a.set(0, style === 'fist' ? -0.004 * HS : 0, WRIST()).applyQuaternion(h.q).add(h.p), sh = SH[s];
    const reach = Math.min(1, sh.distanceTo(wrist) / 0.95), elbow = _b.copy(sh).lerp(wrist, 0.5); elbow.y -= 0.16 * (1 - reach) + 0.04; elbow.x += s * (0.1 - 0.06 * reach);
    updateSweep(h.fore, sh, elbow, wrist, 0, 1, 0); updateSweep(h.upper, sh, elbow, wrist, 0, 0.24, 0.011); h.cap.position.copy(sh);
    h.upper.visible = h.fore.visible = h.cap.visible = !game.shop && !REAL.ok;
    // the blur: see-through copies along the punch's path, more of them the faster he goes
    const blur = game.state === 'box' && !game.shop && h.t < 1 ? Math.min(12, Math.max(0, game.level - 2) * 1.5) : 0;
    h.ghosts.forEach((gm, i) => {
      if (i >= blur) { gm.visible = false; return; }
      let t = h.t - (i + 1) * 0.07;
      if (game.level >= 7 && i % 2) t = Math.random();                // at the top speeds: a hundred fists at once
      if (t < 0) { gm.visible = false; return; }
      poseAt(h, t, h.type, gm.position, gm.quaternion);
      if (game.level >= 8) gm.position.add(_v.set(rnd(-0.04, 0.04), rnd(-0.04, 0.04), 0));
      gm.material.opacity = Math.max(0.06, 0.34 - i * 0.026);
      gm.visible = true;
    });
    // the glow around the gloves grows with speed (and some skins always glow)
    const always = skinNow.glow ? 0.35 : 0, sp = game.state === 'box' ? game.level / 10 : 0;
    h.glow.material.opacity = Math.min(0.6, always * 0.75 + sp * 0.35);
    h.glow.scale.setScalar((style === 'fist' ? 0.5 : 1) * (0.42 + sp * 0.35 + (skinNow.fx === 'fire' ? Math.sin(now * 0.02 + s) * 0.04 : 0)));
    // the trail
    const front = _a.set(0, 0.01, -FRONT() * 0.85).applyQuaternion(h.q).add(h.p);
    h.trail.unshift(front.clone()); if (h.trail.length > TN) h.trail.pop();
    const tr = trails[s], tp = tr.geometry.attributes.position.array, tc = tr.geometry.attributes.color.array;
    const strength = game.shop ? 0 : game.state === 'box' ? Math.min(0.6, 0.2 + game.level * 0.05) : 0.15;
    for (let i = 0; i < TN; i++) {
      const a = h.trail[Math.min(i, h.trail.length - 1)], b = h.trail[Math.min(i + 1, h.trail.length - 1)];
      _m.copy(a).sub(b); const side = _v.crossVectors(_m, _v2.copy(a).sub(camera.position)).normalize().multiplyScalar(0.022 * (1 - i / TN));
      tp[i * 6] = a.x + side.x; tp[i * 6 + 1] = a.y + side.y; tp[i * 6 + 2] = a.z + side.z; tp[i * 6 + 3] = a.x - side.x; tp[i * 6 + 4] = a.y - side.y; tp[i * 6 + 5] = a.z - side.z;
      const f = h.t >= 1 ? 0 : (1 - i / TN) * strength * Math.min(1, _m.length() / 0.02);
      if (skinNow.fx === 'rainbow' || skinNow.fx === 'light') _c.setHSL((hue + i / TN) % 1, 1, 0.6); else _c.set(skinNow.trail);
      for (let k = 0; k < 2; k++) { tc[i * 6 + k * 3] = _c.r * f; tc[i * 6 + k * 3 + 1] = _c.g * f; tc[i * 6 + k * 3 + 2] = _c.b * f; }
    }
    tr.geometry.attributes.position.needsUpdate = true; tr.geometry.attributes.color.needsUpdate = true;
    // skin effects
    const fx = skinNow.fx;
    if (fx === 'fire' && Math.random() < dt * 60) emit(_v.set(rnd(-0.08, 0.08), rnd(-0.06, 0.1), rnd(-0.1, 0.1)).add(h.p), _v2.set(rnd(-0.05, 0.05), rnd(0.25, 0.6), 0), Math.random() < 0.5 ? 0xff7a1a : 0xffc83a, rnd(0.3, 0.6));
    if (fx === 'lava' && Math.random() < dt * 14) emit(_v.set(rnd(-0.08, 0.08), rnd(-0.05, 0.05), rnd(-0.1, 0.1)).add(h.p), _v2.set(rnd(-0.1, 0.1), rnd(0.05, 0.3), 0), 0xff5a0a, rnd(0.3, 0.7));
    if (fx === 'frost' && Math.random() < dt * 18) emit(_v.set(rnd(-0.12, 0.12), rnd(-0.1, 0.12), rnd(-0.12, 0.12)).add(h.p), _v2.set(rnd(-0.03, 0.03), rnd(-0.15, -0.05), 0), 0xe8f8ff, rnd(0.5, 1));
    if ((fx === 'sparkle' || fx === 'stars') && Math.random() < dt * 8) emit(_v.set(rnd(-0.1, 0.1), rnd(-0.08, 0.12), rnd(-0.12, 0.12)).add(h.p), _v2.set(0, 0.02, 0), fx === 'stars' ? 0xd8b0ff : 0xffffff, 0.35);
    if (fx === 'light' && Math.random() < dt * 30) emit(_v.set(rnd(-0.1, 0.1), rnd(-0.1, 0.1), rnd(-0.1, 0.1)).add(h.p), _v2.set(rnd(-0.2, 0.2), rnd(-0.2, 0.2), rnd(-0.2, 0.2)), _c.setHSL(Math.random(), 1, 0.75).getHex(), 0.4);
  });
  // the skins that change all the time
  const m = H(-1).body.material, fx = skinNow.fx;
  if (fx === 'rainbow') { m.color.setHSL(hue, 0.95, 0.5); m.emissive.setHSL(hue, 1, 0.12); }
  if (fx === 'zap') m.emissiveIntensity = 0.6 + Math.random() * 0.8;
  if (fx === 'fire') m.emissiveIntensity = 0.65 + Math.sin(now * 0.03) * 0.2 + Math.random() * 0.15;
  if (fx === 'lava') m.emissiveIntensity = 1.0 + Math.sin(now * 0.004) * 0.35;
  if (H(1).body.material !== m) { const m2 = H(1).body.material; if (fx === 'rainbow') { m2.color.copy(m.color); m2.emissive.copy(m.emissive); } m2.emissiveIntensity = m.emissiveIntensity; }
  arcs.visible = fx === 'zap'; arcT -= dt; if (arcs.visible && arcT <= 0) { arcT = 0.05; zapArcs(); }
  // pads
  pads.forEach(p => {
    if (p.on) { p.t += dt; const k = Math.min(1, p.t / 0.18); p.g.scale.setScalar(p.k * k * (1 + Math.sin(k * Math.PI) * 0.15)); p.g.position.copy(p.base); p.g.position.y += Math.sin(p.t * 2.5) * 0.012; }
    else if (p.pop > 0) { p.pop -= dt; const k = Math.max(0, p.pop / 0.25); p.g.scale.setScalar(k * 1.3); p.g.rotation.z += dt * 18; if (p.pop <= 0) p.g.visible = false; }
    else p.g.visible = false;
  });
  // particles, rings
  for (let i = 0; i < NP; i++) {
    if (pLife[i] <= 0) continue;
    pLife[i] -= dt; const v = pVel[i];
    pPos[i * 3] += v.x * dt; pPos[i * 3 + 1] += v.y * dt; pPos[i * 3 + 2] += v.z * dt; v.multiplyScalar(1 - dt * 1.5);
    const f = Math.max(0, pLife[i] / pMax[i]); pCol[i * 3] = pBase[i].r * f; pCol[i * 3 + 1] = pBase[i].g * f; pCol[i * 3 + 2] = pBase[i].b * f;
    if (pLife[i] <= 0) pPos[i * 3 + 1] = -99;
  }
  pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
  rings.forEach(r => { if (r.t >= 1) { r.m.visible = false; return; } r.t = Math.min(1, r.t + dt / 0.28); r.m.scale.setScalar(1 + r.t * 2.5 * r.big); r.m.material.opacity = (1 - r.t) * (r.big > 3 ? 0.5 : 0.3); });
  // speed lines, the whir, and a tiny shake
  $('lines').style.opacity = game.state === 'box' && !game.shop ? Math.max(0, Math.min(0.7, (game.level - 3) * 0.1 + game.hold * 0.1)) : 0;
  $('lines').style.transform = 'rotate(' + Math.random() * 6 + 'deg)';
  if (whir) { const on = boxing && game.hold > 0.5 && L.rate > 10; whir.g.gain.setTargetAtTime(S.sound && on ? 0.08 : 0, ac.currentTime, 0.06); whir.bp.frequency.setTargetAtTime(600 + game.level * 260, ac.currentTime, 0.1); }
  const behind = view === 'behind' && !game.shop;
  camPos.lerp(behind ? CAM_BEHIND : CAM_EYES, Math.min(1, dt * 6)); camAim.lerp(behind ? AIM_BEHIND : LOOK, Math.min(1, dt * 6));
  camera.position.copy(camPos).add(_v.set(rnd(-1, 1) * game.shake, rnd(-1, 1) * game.shake, 0)); camera.lookAt(camAim); game.shake *= Math.exp(-dt * 18);
  if (behind) camera.layers.enable(1); else camera.layers.disable(1);
  if (game.camOverride) { camera.position.copy(game.camOverride.pos); camera.lookAt(game.camOverride.aim); camera.layers.enable(1); }       // for tests
  spaceFrame(dt, now);
  hudT += dt; if (hudT > 0.07 && game.state === 'box') { hudT = 0; hud(); }
  renderer.render(scene, camera);
}

wear(S.skin);
showBest();
window.FISTS = { ok: true, REAL, setStyle, get style() { return style; }, get view() { return view; }, bodyG, punchDur, spaceS, explode, rebuild, gymParts, skySpin, camera, S, game, hands, H, pads, LEVELS, SKINS, throwPunch, start, home, openShop, closeShop, shopAction, wear, need, levelUp, select: (id) => { shopSel = id; wear(id); drawShop(); } };
requestAnimationFrame((t) => { last = t; frame(t); });
