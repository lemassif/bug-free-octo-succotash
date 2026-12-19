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
const camera = new THREE.PerspectiveCamera(60, 1, 0.03, 60);
camera.position.set(0, 1.5, 0);
const LOOK = new THREE.Vector3(0, 1.42, -3);
camera.lookAt(LOOK);

scene.add(new THREE.HemisphereLight(0xb8a8ff, 0x2a1a20, 0.42));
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

(function gym() {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x2a1d18, roughness: 0.8 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  // the ring: a blue canvas mat with a white edge, ropes in front and at the sides, red and blue corner pads
  const mat = new THREE.Mesh(new THREE.BoxGeometry(7, 0.12, 7.5), new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.85 }));
  mat.position.set(0, 0.06, -1.2); mat.receiveShadow = true; scene.add(mat);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(7.1, 0.1, 7.6), new THREE.MeshStandardMaterial({ color: 0xf0f0f0, roughness: 0.8 })); edge.position.set(0, 0.04, -1.2); scene.add(edge);
  const postM = new THREE.MeshStandardMaterial({ color: 0xc9ced6, metalness: 0.8, roughness: 0.3 });
  const ropeCols = [0xd8262e, 0xf4f4f4, 0x1e5fd6];
  [[-3.3, -4.8], [3.3, -4.8], [-3.3, 2.4], [3.3, 2.4]].forEach(([x, z], i) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.7, 12), postM); p.position.set(x, 0.85, z); p.castShadow = true; scene.add(p);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.1, 0.22), new THREE.MeshStandardMaterial({ color: i % 2 ? 0x1e5fd6 : 0xd8262e, roughness: 0.6 })); pad.position.set(x, 0.95, z); scene.add(pad);
  });
  const rope = (x1, z1, x2, z2, y, c) => { const len = Math.hypot(x2 - x1, z2 - z1); const r = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 8), new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 })); r.position.set((x1 + x2) / 2, y, (z1 + z2) / 2); r.rotation.z = Math.PI / 2; r.rotation.y = -Math.atan2(z2 - z1, x2 - x1); scene.add(r); };
  [0.55, 0.95, 1.35].forEach((y, k) => { rope(-3.3, -4.8, 3.3, -4.8, y, ropeCols[k]); rope(-3.3, -4.8, -3.3, 2.4, y, ropeCols[k]); rope(3.3, -4.8, 3.3, 2.4, y, ropeCols[k]); });
  // the back wall, lit by the spotlight, where his shadow boxes
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(26, 9), new THREE.MeshStandardMaterial({ color: 0x8a80a0, roughness: 0.95 }));
  wall.position.set(0, 4.5, -7.2); wall.receiveShadow = true; scene.add(wall);
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.05), new THREE.MeshStandardMaterial({ roughness: 0.7, map: canvasTex(1024, 192, (g, w, h) => {
    g.fillStyle = '#c8102e'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd34d'; g.fillRect(0, 10, w, 8); g.fillRect(0, h - 18, w, 8);
    g.font = '900 104px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText("CHANCE'S GYM", w / 2, h / 2 + 6);
  }) }));
  banner.position.set(0, 5.6, -7.15); scene.add(banner);
  // a heavy bag hanging in the corner, and lamps
  const bag = new THREE.Group(); bag.position.set(-2.3, 0, -4.2); scene.add(bag);
  const bagBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.9, 8, 20), new THREE.MeshStandardMaterial({ color: 0x8a1020, roughness: 0.45 })); bagBody.position.y = 1.25; bagBody.castShadow = true; bag.add(bagBody);
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.7, 6), postM); chain.position.y = 2.6; bag.add(chain);
  [-2.2, 0, 2.2].forEach(x => {
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.3, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0x2a2a30, side: THREE.DoubleSide })); shade.position.set(x, 6.2, -3.2); scene.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 10), new THREE.MeshBasicMaterial({ color: 0xfff1c8 })); bulb.position.set(x, 6.05, -3.2); scene.add(bulb);
  });
})();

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
const SKIN_C = 0xe0a782, GS = 0.66;            // GS: glove size
const skinM = new THREE.MeshStandardMaterial({ color: SKIN_C, roughness: 0.6 });
const sleeveM = new THREE.MeshStandardMaterial({ color: 0x1e5fd6, roughness: 0.6 });
const glowTex = canvasTex(128, 128, (g, w) => { const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.35, 'rgba(255,255,255,.45)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, w, w); });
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
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); glow.scale.setScalar(0.5); g.add(glow);
  // the arm: a sleeve from the shoulder to the elbow and a forearm to the glove
  const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.05, 1, 14), sleeveM); upper.castShadow = true; scene.add(upper);
  const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.042, 1, 14), sleeveM); fore.castShadow = true; scene.add(fore);
  // ghost afterimages for the blur at high speed
  const ghosts = [];
  for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(GLOVE, new THREE.MeshBasicMaterial()); m.scale.setScalar(GS); m.visible = false; scene.add(m); ghosts.push(m); }
  return { side, g, body, thumb, cuff, cuffM, band, glow, upper, fore, ghosts, t: 1, dur: 0.6, type: 'jab', impact: false, queue: null,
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
    h.ghosts.forEach(gm => { const g2 = k.mat(); g2.transparent = true; g2.depthWrite = false; g2.opacity = 0.3; gm.material = g2; });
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
    guard: { p: new THREE.Vector3(s * 0.15, 1.31, -0.5), q: E(0.5, s * 0.15, -s * 1.1) },
    jab: { p: new THREE.Vector3(s * 0.05, 1.43, -0.98), c: new THREE.Vector3(s * 0.11, 1.4, -0.75), q: E(0.05, s * 0.06, -s * 0.12) },
    hook: { p: new THREE.Vector3(-s * 0.03, 1.43, -0.84), c: new THREE.Vector3(s * 0.5, 1.45, -0.74), q: E(0.0, s * 0.85, -s * 0.2) },
    upper: { p: new THREE.Vector3(s * 0.04, 1.6, -0.78), c: new THREE.Vector3(s * 0.12, 1.08, -0.62), q: E(1.35, s * 0.1, -s * 2.6) }
  };
});
const OUT = 0.42, HOLD = 0.5;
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
  else if (game.level >= 9) { sfx.boom(); sfx.levelUp(); flash(0.45); boomRing(); }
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
  if (up) free.base.set(side * 0.06, 1.74, -0.84); else free.base.set(side * 0.07, 1.44, -1.13);
  free.g.position.copy(free.base); free.g.visible = true; free.g.scale.setScalar(0.01);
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
function boomRing() { ring(_v.set(0, 1.45, -1.4), 0xffffff, 4); ring(_v.set(0, 1.45, -1.4), skinNow.trail, 6); }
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
      let p = _v.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(0.13).add(h.p);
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
  pads.forEach(p => { p.on = false; p.g.visible = false; });
  padWait = 0.8;
  $('title').classList.add('hide'); $('hud').classList.remove('hide'); $('help').classList.remove('hide'); $('help').style.opacity = 1;
  toast('🐌 Sleepy fists', 'They start slow. Keep punching to get faster!');
}
function home() { game.state = 'title'; game.hold = 0; holdKeys.clear(); ptrs.clear(); $('hud').classList.add('hide'); $('help').classList.add('hide'); $('title').classList.remove('hide'); showBest(); save(); }
$('bGo').addEventListener('click', start);
$('bHome').addEventListener('click', (e) => { e.stopPropagation(); home(); });
$('bSnd').addEventListener('click', (e) => { e.stopPropagation(); S.sound = !S.sound; save(); $('bSnd').textContent = S.sound ? '🔊' : '🔇'; audio(); });
$('bSnd').textContent = S.sound ? '🔊' : '🔇';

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
const SH = { '-1': new THREE.Vector3(-0.19, 1.1, -0.1), '1': new THREE.Vector3(0.19, 1.1, -0.1) };
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
function stretch(mesh, a, b) { _m.copy(b).sub(a); const len = _m.length(); mesh.position.copy(a).addScaledVector(_m, 0.5); mesh.quaternion.setFromUnitVectors(UP, _m.divideScalar(len || 1)); mesh.scale.set(1, len, 1); }
// invisible head and body so the shadow on the wall looks like a whole boxer
const shadowM = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
const shHead = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), shadowM); shHead.position.set(0, 1.56, 0.12); shHead.castShadow = true; scene.add(shHead);
const shBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.2), shadowM); shBody.position.set(0, 1.08, 0.16); shBody.castShadow = true; scene.add(shBody);
let last = performance.now(), hudT = 0, hue = 0;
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
    if (game.idle > 1.6) { game.prog -= dt * 7; if (game.prog < 0) { if (game.level > 0) { game.level--; game.prog = need(game.level) * 0.6; } else game.prog = 0; } }
    if (game.comboT > 0) game.comboT -= dt;
    padWait -= dt; if (padWait <= 0) { padWait = 0.25; if (pads.filter(p => p.on).length < (game.level >= 5 ? 3 : 2)) spawnPad(); }
  }
  // the mph number rolls toward this level's speed
  const nextMph = LEVELS[Math.min(LEVELS.length - 1, game.level + 1)].mph, frac = game.level >= LEVELS.length - 1 ? 1 : game.prog / need(game.level);
  const target = game.level >= LEVELS.length - 1 ? Infinity : nextMph === Infinity ? L.mph : Math.exp(Math.log(L.mph) + (Math.log(nextMph) - Math.log(L.mph)) * frac * 0.9);
  if (target === Infinity) game.mph = Infinity; else { if (game.mph === Infinity) game.mph = target; game.mph += (target - game.mph) * Math.min(1, dt * 5); }

  // the fists
  hue = (hue + dt * 0.35) % 1;
  [-1, 1].forEach(s => {
    const h = H(s), P = POSE[s];
    if (game.shop) {
      // showing off the gloves in the shop
      const tt = now * 0.001;
      h.p.set(s * 0.115, 1.66 + Math.sin(tt * 2 + s) * 0.01, -0.68); h.q.setFromEuler(new THREE.Euler(-0.2, Math.PI - s * 0.5 + Math.sin(tt * 0.8 + s) * 0.3, -s * 0.25, 'YXZ'));
      h.t = 1;
    } else if (h.t < 1) {
      h.t = Math.min(1, h.t + dt / h.dur);
      poseAt(h, h.t, h.type, h.p, h.q);
      if (!h.impact && h.t >= OUT) {
        h.impact = true;
        const front = _a.set(0, 0, -0.15 * GS).applyQuaternion(h.q).add(h.p);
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
    h.g.position.copy(h.p); h.g.quaternion.copy(h.q);
    // the arm follows the glove
    const wrist = _a.set(0, 0, 0.215 * GS).applyQuaternion(h.q).add(h.p), sh = SH[s];
    const reach = Math.min(1, sh.distanceTo(wrist) / 0.95), elbow = _b.copy(sh).lerp(wrist, 0.5); elbow.y -= 0.16 * (1 - reach) + 0.04; elbow.x += s * (0.1 - 0.06 * reach);
    stretch(h.upper, sh, elbow); stretch(h.fore, elbow, wrist); h.upper.visible = h.fore.visible = !game.shop;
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
    h.glow.scale.setScalar(0.42 + sp * 0.35 + (skinNow.fx === 'fire' ? Math.sin(now * 0.02 + s) * 0.04 : 0));
    // the trail
    const front = _a.set(0, 0.02, -0.12 * GS).applyQuaternion(h.q).add(h.p);
    h.trail.unshift(front.clone()); if (h.trail.length > TN) h.trail.pop();
    const tr = trails[s], tp = tr.geometry.attributes.position.array, tc = tr.geometry.attributes.color.array;
    const strength = game.shop ? 0 : game.state === 'box' ? Math.min(0.6, 0.2 + game.level * 0.05) : 0.15;
    for (let i = 0; i < TN; i++) {
      const a = h.trail[Math.min(i, h.trail.length - 1)], b = h.trail[Math.min(i + 1, h.trail.length - 1)];
      _m.copy(a).sub(b); const side = _v.crossVectors(_m, _v2.copy(a).sub(camera.position)).normalize().multiplyScalar(0.022 * (1 - i / TN));
      tp[i * 6] = a.x + side.x; tp[i * 6 + 1] = a.y + side.y; tp[i * 6 + 2] = a.z + side.z; tp[i * 6 + 3] = a.x - side.x; tp[i * 6 + 4] = a.y - side.y; tp[i * 6 + 5] = a.z - side.z;
      const f = (1 - i / TN) * strength;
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
    if (p.on) { p.t += dt; const k = Math.min(1, p.t / 0.18); p.g.scale.setScalar(k * (1 + Math.sin(k * Math.PI) * 0.15)); p.g.position.copy(p.base); p.g.position.y += Math.sin(p.t * 2.5) * 0.012; }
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
  camera.position.set(rnd(-1, 1) * game.shake, 1.5 + rnd(-1, 1) * game.shake, 0); camera.lookAt(LOOK); game.shake *= Math.exp(-dt * 18);
  hudT += dt; if (hudT > 0.07 && game.state === 'box') { hudT = 0; hud(); }
  renderer.render(scene, camera);
}

wear(S.skin);
showBest();
window.FISTS = { ok: true, punchDur, S, game, hands, H, pads, LEVELS, SKINS, throwPunch, start, home, openShop, closeShop, shopAction, wear, need, levelUp, select: (id) => { shopSel = id; wear(id); drawShop(); } };
requestAnimationFrame((t) => { last = t; frame(t); });
