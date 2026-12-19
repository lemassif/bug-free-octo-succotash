/* ================================================================
   LITTLE ENGINEER: BRIDGES. The game (3D, touch).

   Build: pick a material, then drag from a bolt or a joint to lay a beam
   (it snaps to a half-meter grid; too long turns red). The eraser removes
   a beam you tap. Undo, clear, and the 💡 idea button are there too.
   Test: a vehicle drives across. Every beam glows green (easy), yellow
   (working hard) or red (about to snap). If a beam snaps, the bridge may
   fall in the river; fix it and try again. The design for each level is
   kept, so you can keep improving it.

   The physics lives in bridge-engine.js (no graphics). Progress and your
   bridges are saved in this browser only (localStorage).
   ================================================================ */
import * as THREE from './three.module.min.js';
import { LOAD_WAIT, SKIES, LEVELS, WORLDS, COUPLER, MATERIALS, VEHICLES, GRID, STEP, WATER, CANYON, makeCanyon, makeSim, runTest, cost, canPlace, snap, anchorList, beamLen } from './bridge-engine.js';

export const BUILD = { n: 11, date: '2026-12-19', note: 'Moving Bridges: drawbridges lifted by hydraulic pistons for tall boats, and the grand finale.' };

const $ = (id) => document.getElementById(id);
const canvas = $('c');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { renderer = null; }
if (!renderer) { $('msg').textContent = 'Little Engineer needs a browser with 3D graphics (WebGL). Try Safari or Chrome.'; $('msg').classList.remove('hide'); throw new Error('no webgl'); }
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;

/* ----------------------------- save ----------------------------- */
const KEY = 'arcade.bridge.v1';
const S = Object.assign({ stars: {}, designs: {}, sound: true, last: 0, xray: false, follow: false, mirror: false, sandbox: null, album: [], badges: {}, best: {} }, (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } })());
if (!S.sandbox || typeof S.sandbox !== 'object') S.sandbox = { cfg: Object.assign({}, CANYON), design: [] };
if (!Array.isArray(S.album)) S.album = [];
if (!S.badges || typeof S.badges !== 'object') S.badges = {};
if (!S.best || typeof S.best !== 'object') S.best = {};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
const rnd = (a, b) => a + Math.random() * (b - a);
function canvasTex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } t.anisotropy = 4; return t; }

/* ----------------------------- the scene: a river canyon on a sunny day ----------------------------- */
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 600);
scene.background = new THREE.Color(0x8fd0f2);
scene.fog = new THREE.Fog(0x9fd6f2, 60, 170);
const hemi = new THREE.HemisphereLight(0xdff2ff, 0x6a7a4a, 1.0); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff4e0, 2.2); sun.position.set(-12, 22, 18); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 20, bottom: -20, near: 1, far: 80 }); sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);
// the sky: a soft gradient dome and puffy clouds
const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { dim: { value: 1 }, top: { value: new THREE.Color(0.3, 0.6, 0.92) }, bot: { value: new THREE.Color(0.72, 0.88, 0.96) } },
  vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform float dim; uniform vec3 top; uniform vec3 bot; varying vec3 p; void main(){ float h = clamp(p.y, -0.2, 1.0); gl_FragColor = vec4(mix(bot, top, smoothstep(0.0, 0.6, h)) * dim, 1.0); }' })); scene.add(sky);
const cloudTex = canvasTex(256, 128, (g, w, h) => { for (let k = 0; k < 9; k++) { const x = 40 + Math.random() * 176, y = 64 + Math.random() * 24 - 12, r = 26 + Math.random() * 26; const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, 'rgba(255,255,255,.95)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, w, h); } });
const clouds = [];
for (let k = 0; k < 9; k++) { const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, fog: false })); c.position.set(rnd(-70, 90), rnd(14, 30), rnd(-90, -50)); c.scale.set(rnd(22, 40), rnd(9, 14), 1); scene.add(c); clouds.push(c); }
// far hills
{ const hm = new THREE.MeshStandardMaterial({ color: 0x6ea860, roughness: 1, flatShading: true });
  for (let k = 0; k < 14; k++) { const h = new THREE.Mesh(new THREE.ConeGeometry(rnd(10, 20), rnd(8, 18), 7), hm); h.position.set(-80 + k * 14 + rnd(-4, 4), -2, rnd(-75, -55)); h.material = hm; scene.add(h); } }

/* textures */
const rockTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#9a8268'; g.fillRect(0, 0, w, h); for (let k = 0; k < 260; k++) { g.fillStyle = `rgba(${60 + Math.random() * 80},${50 + Math.random() * 60},${40 + Math.random() * 40},.35)`; g.fillRect(Math.random() * w, Math.random() * h, 6 + Math.random() * 30, 3 + Math.random() * 8); } g.strokeStyle = 'rgba(60,45,30,.35)'; for (let y = 12; y < h; y += 22 + Math.random() * 10) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + rnd(-6, 6)); g.stroke(); } }, true);
const grassTex = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#5cae48'; g.fillRect(0, 0, w, h); for (let k = 0; k < 500; k++) { g.fillStyle = Math.random() < 0.5 ? '#4e9a3e' : '#74c25c'; g.fillRect(Math.random() * w, Math.random() * h, 2, 4); } }, true);
const asphaltTex = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#3a3e46'; g.fillRect(0, 0, w, h); for (let k = 0; k < 400; k++) { g.fillStyle = Math.random() < 0.5 ? '#454a52' : '#30343a'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } g.fillStyle = '#ffd23a'; for (let x = 8; x < w; x += 64) g.fillRect(x, h / 2 - 3, 36, 6); g.fillStyle = '#f0f0f0'; g.fillRect(0, 3, w, 3); g.fillRect(0, h - 6, w, 3); }, true);
// railroad track from the side and above: gray stones, brown wooden ties, two steel rails
const trackTex = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#7a756c'; g.fillRect(0, 0, w, h); for (let k = 0; k < 500; k++) { g.fillStyle = Math.random() < 0.5 ? '#8c877c' : '#65615a'; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); } g.fillStyle = '#6a4424'; for (let x = 4; x < w; x += 21) g.fillRect(x, 8, 11, h - 16); g.fillStyle = '#c8ccd4'; g.fillRect(0, 15, w, 5); g.fillRect(0, h - 20, w, 5); }, true);
const concTex = canvasTex(128, 32, (g, w, h) => { g.fillStyle = '#b9b6ae'; g.fillRect(0, 0, w, h); for (let k = 0; k < 260; k++) { g.fillStyle = Math.random() < 0.5 ? '#a6a39b' : '#cdcac2'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }, true);
// reinforced concrete: the same, with the steel bars inside shown as dark lines
const rccTex = canvasTex(128, 32, (g, w, h) => { g.fillStyle = '#a9b0b6'; g.fillRect(0, 0, w, h); for (let k = 0; k < 220; k++) { g.fillStyle = Math.random() < 0.5 ? '#98a0a6' : '#bcc2c8'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } g.fillStyle = '#5a4a40'; g.fillRect(0, 7, w, 3); g.fillRect(0, h - 10, w, 3); }, true);
const woodTex = canvasTex(256, 32, (g, w, h) => { g.fillStyle = '#b57a3e'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(90,50,20,.45)'; for (let k = 0; k < 9; k++) { g.lineWidth = rnd(1, 2.5); g.beginPath(); const y = rnd(0, h); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + rnd(-4, 4), w * 0.6, y + rnd(-4, 4), w, y + rnd(-3, 3)); g.stroke(); } }, true);
const MAT = {
  rock: new THREE.MeshStandardMaterial({ map: rockTex, roughness: 0.95 }),
  grass: new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1 }),
  road: new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.8 }),
  track: new THREE.MeshStandardMaterial({ map: trackTex, roughness: 0.85 }),
  roadSide: new THREE.MeshStandardMaterial({ color: 0x8a8e96, roughness: 0.7 }),
  wood: new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.75 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x9db8d6, metalness: 0.35, roughness: 0.4 }),
  concrete: new THREE.MeshStandardMaterial({ map: concTex, roughness: 0.95 }),
  rcc: new THREE.MeshStandardMaterial({ map: rccTex, roughness: 0.9 }),
  piston: new THREE.MeshStandardMaterial({ color: 0xf0b020, roughness: 0.45, metalness: 0.2 }),
  cable: new THREE.MeshStandardMaterial({ color: 0x3a404a, metalness: 0.4, roughness: 0.45 }),
  bolt: new THREE.MeshStandardMaterial({ color: 0xd8dde4, metalness: 0.8, roughness: 0.3 }),
  anchor: new THREE.MeshStandardMaterial({ color: 0xe0402a, roughness: 0.5 }),
  tower: new THREE.MeshStandardMaterial({ color: 0xd8d0c0, roughness: 0.8 })
};

/* ----------------------------- the river ----------------------------- */
const water = new THREE.Mesh(new THREE.PlaneGeometry(260, 80, 120, 40), new THREE.ShaderMaterial({ transparent: true, fog: true,
  uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { t: { value: 0 }, dim: { value: 1 }, tint: { value: new THREE.Color(1, 1, 1) } }]),
  vertexShader: 'uniform float t; varying vec2 vUv; varying float h;\n#include <fog_pars_vertex>\nvoid main(){ vUv = uv; vec3 p = position; h = sin(p.x * 0.6 + t * 1.6) * 0.08 + sin(p.y * 0.9 - t * 1.2) * 0.06; p.z += h; vec4 mvPosition = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
  fragmentShader: 'uniform float t; uniform float dim; uniform vec3 tint; varying vec2 vUv; varying float h;\n#include <fog_pars_fragment>\nvoid main(){ float s = sin(vUv.x * 160.0 + t * 1.3 + sin(vUv.y * 40.0 + t * 0.7) * 1.5) * sin(vUv.y * 70.0 - t * 0.9 + sin(vUv.x * 55.0) * 2.0); vec3 c = mix(vec3(0.13, 0.43, 0.6), vec3(0.28, 0.62, 0.78), h * 4.0 + 0.45); c += vec3(0.7) * smoothstep(0.82, 1.0, s) * 0.35; gl_FragColor = vec4(c * tint * dim, 0.92);\n#include <fog_fragment>\n}' }));
water.rotation.x = -Math.PI / 2; water.position.set(0, -3.6, -10); scene.add(water);

/* ----------------------------- the level's land, bolts, piers and towers ----------------------------- */
const land = new THREE.Group(); scene.add(land);
let L = null, LI = 0;
function buildLand() {
  while (land.children.length) land.remove(land.children[0]);
  L.ground.forEach(([x0, x1]) => {
    const w = x1 - x0, cx = (x0 + x1) / 2;
    const cliff = new THREE.Mesh(new THREE.BoxGeometry(w, 12, 16), MAT.rock); cliff.position.set(cx, -6.15, -4); cliff.receiveShadow = true; cliff.castShadow = true;
    cliff.material = MAT.rock.clone(); cliff.material.map = rockTex.clone(); cliff.material.map.repeat.set(w / 8, 1.5); cliff.material.map.needsUpdate = true; land.add(cliff);
    const grass = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, 16), MAT.grass); grass.position.set(cx, -0.17, -4); grass.receiveShadow = true; land.add(grass);
    const road = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, 2.6), MAT.road.clone()); road.material.map = (L.train ? trackTex : asphaltTex).clone(); road.material.map.repeat.set(w / 4, 1); road.material.map.needsUpdate = true; road.position.set(cx, -0.08, 0); road.receiveShadow = true; land.add(road);
    // a few trees on the land, away from the road
    for (let k = 0; k < Math.min(6, w / 3); k++) { const x = x0 + rnd(0.5, w - 0.5); if (Math.abs(x) < 2 || L.ground.some(g => Math.abs(x - g[0]) < 1.5 || Math.abs(x - g[1]) < 1.5)) continue; const tr = tree(); tr.position.set(x, -0.15, rnd(-9, -4)); land.add(tr); }
  });
  (L.piers || []).forEach(([x, y]) => { const h = y + 3.6 + 1; const p = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, h, 10), MAT.rock); p.position.set(x, y - h / 2, 0); p.castShadow = p.receiveShadow = true; land.add(p); });
  (L.towers || []).forEach(([x, y]) => { [-1.2, 1.2].forEach(z => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, y + 0.2, 0.5), MAT.tower); p.position.set(x, (y + 0.2) / 2 - 0.2, z); p.castShadow = true; land.add(p); }); const top = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 3), MAT.tower); top.position.set(x, y + 0.2, 0); top.castShadow = true; land.add(top); });
  anchorList(L).forEach(([x, y]) => { [-1.2, 1.2].forEach(z => { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.2, 20), MAT.anchor); a.rotation.x = Math.PI / 2; a.position.set(x, y, z); land.add(a); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.24, 12), MAT.bolt); c.rotation.x = Math.PI / 2; c.position.set(x, y, z); land.add(c); }); });
  addLamps(); applySky(L.sky); buildBoat();
  // the finish flag
  const fx = L.ground[L.ground.length - 1][0] + 4, pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8), MAT.bolt); pole.position.set(fx, 1.3, -1.8); land.add(pole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.7), new THREE.MeshStandardMaterial({ map: canvasTex(64, 40, (g) => { for (let y = 0; y < 5; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#111' : '#fff'; g.fillRect(x * 8, y * 8, 8, 8); } }), side: THREE.DoubleSide })); flag.position.set(fx + 0.55, 2.25, -1.8); land.add(flag); land.userData.flag = flag;
}
function tree() {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 1.2, 7), new THREE.MeshStandardMaterial({ color: 0x7a5232 })); trunk.position.y = 0.6; trunk.castShadow = true; g.add(trunk);
  const top = new THREE.Mesh(new THREE.IcosahedronGeometry(rnd(0.8, 1.1), 0), new THREE.MeshStandardMaterial({ color: Math.random() < 0.5 ? 0x3f9a46 : 0x58b04c, flatShading: true })); top.position.y = 1.8; top.castShadow = true; g.add(top);
  return g;
}

/* ----------------------------- the bridge (drawn from the design, or from the test run) ----------------------------- */
const bridgeG = new THREE.Group(); scene.add(bridgeG);
const unitBox = new THREE.BoxGeometry(1, 1, 1), unitCyl = new THREE.CylinderGeometry(1, 1, 1, 10).rotateZ(Math.PI / 2), boltGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.3, 14).rotateX(Math.PI / 2);
const SIDE_Z = 1.15;
const arrowGeo = new THREE.ConeGeometry(0.16, 0.38, 12);
const arrowPull = new THREE.MeshBasicMaterial({ color: 0x2a8cff }), arrowPush = new THREE.MeshBasicMaterial({ color: 0xff8a1a });
// one beam is drawn as two side members (front and back), or for road a deck slab across
function makeBeamMesh(m) {
  const g = new THREE.Group();
  if (m === 'road' || m === 'track') {
    const slab = new THREE.Mesh(unitBox, MAT.road.clone()); slab.material.map = (m === 'track' ? trackTex : asphaltTex).clone(); slab.material.map.needsUpdate = true; slab.userData.kind = 'slab'; slab.castShadow = slab.receiveShadow = true; g.add(slab);
    [-1, 1].forEach(s => { const rail = new THREE.Mesh(unitBox, MAT.roadSide.clone()); rail.userData.kind = 'rail'; rail.userData.z = s * SIDE_Z; rail.castShadow = true; g.add(rail); });
  } else {
    [-1, 1].forEach(s => { const mm = new THREE.Mesh(m === 'cable' || m === 'piston' ? unitCyl : unitBox, MAT[m].clone()); mm.userData.kind = 'side'; mm.userData.z = s * SIDE_Z; mm.castShadow = true; g.add(mm);
      // a piston is a fat yellow barrel with a shiny rod that slides out of it
      if (m === 'piston') { const rod = new THREE.Mesh(unitCyl, MAT.bolt.clone()); rod.userData.kind = 'rod'; rod.userData.z = s * SIDE_Z; rod.castShadow = true; g.add(rod); } });
  }
  // X-ray arrows at each end (hidden until the X-ray is on): out for a pulled beam, in for a pushed one
  [0, 1].forEach(e => { const a = new THREE.Mesh(arrowGeo, arrowPull); a.userData.kind = 'arrow'; a.userData.end = e; a.visible = false; a.renderOrder = 3; g.add(a); });
  g.userData.m = m; return g;
}
const THICK = { road: 0.24, track: 0.26, wood: 0.18, steel: 0.16, cable: 0.04, concrete: 0.24, rcc: 0.24, piston: 0.3 };
function placeBeam(g, x0, y0, x1, y1) {
  const m = g.userData.m, dx = x1 - x0, dy = y1 - y0, L2 = Math.hypot(dx, dy), ang = Math.atan2(dy, dx), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, th = THICK[m];
  g.children.forEach(c => {
    c.position.set(cx, cy, 0); c.rotation.set(0, 0, ang);
    if (c.userData.kind === 'slab') { c.scale.set(L2 + 0.04, th, 2.6); c.position.y -= th / 2 - 0.02; if (c.material.map) c.material.map.repeat.set(L2 / 4, 1); }
    else if (c.userData.kind === 'rail') { c.scale.set(L2 + 0.04, 0.12, 0.1); c.position.z = c.userData.z; c.position.y += 0.06; }
    else if (c.userData.kind === 'arrow') { const out = c.userData.end ? 1 : -1, k = Math.min(0.45, L2 * 0.2); c.position.x += Math.cos(ang) * out * (L2 / 2 - k); c.position.y += Math.sin(ang) * out * (L2 / 2 - k); c.position.z = SIDE_Z + 0.32; }
    else if (m === 'cable') { c.scale.set(L2, th, th); c.position.z = c.userData.z; }
    else if (m === 'piston') {
      if (!g.userData.L0) g.userData.L0 = L2;
      const bl = c.userData.kind === 'rod' ? L2 : Math.min(L2, g.userData.L0 * 0.62), r = c.userData.kind === 'rod' ? 0.06 : 0.15;
      c.scale.set(bl, r, r); c.position.set(x0 + Math.cos(ang) * bl / 2, y0 + Math.sin(ang) * bl / 2, c.userData.z);
    }
    else { c.scale.set(L2 + 0.06, th, m === 'concrete' || m === 'rcc' ? 0.22 : 0.16); c.position.z = c.userData.z; if (c.material.map && !c.userData.rep) { c.material.map = c.material.map.clone(); c.material.map.needsUpdate = true; c.userData.rep = 1; } if (c.material.map) c.material.map.repeat.set(Math.max(1, L2 / 1.5), 1); }
  });
}
let beamMeshes = [], boltMeshes = [];
// Rivet can point at one beam (the one that worked hardest or snapped first): a soft glow that pulses
const hlMat = new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.35, depthWrite: false });
let hlMesh = null;
function drawDesign(design, sim) {
  while (bridgeG.children.length) bridgeG.remove(bridgeG.children[0]);
  hlMesh = null;
  if (game.hl && design[game.hl.i]) { const b = design[game.hl.i]; hlMat.color.set(game.hl.pull ? 0x2a8cff : 0xff6a1a); hlMesh = new THREE.Mesh(unitBox, hlMat); const L2 = beamLen(b); hlMesh.position.set((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, 0); hlMesh.rotation.z = Math.atan2(b[3] - b[1], b[2] - b[0]); hlMesh.scale.set(L2 + 0.5, 0.7, 3.2); hlMesh.renderOrder = 6; bridgeG.add(hlMesh); }
  beamMeshes = design.map((b) => { const g = makeBeamMesh(b[4]); placeBeam(g, b[0], b[1], b[2], b[3]); bridgeG.add(g); return g; });
  // bolts at the joints
  const seen = new Map(); design.forEach(b => { [[b[0], b[1]], [b[2], b[3]]].forEach(([x, y]) => seen.set(x.toFixed(2) + ',' + y.toFixed(2), [x, y])); });
  boltMeshes = [...seen.values()].map(([x, y]) => { const g = new THREE.Group(); [-1, 1].forEach(s => { const m = new THREE.Mesh(boltGeo, MAT.bolt); m.position.z = s * SIDE_Z; g.add(m); }); g.position.set(x, y, 0); g.userData.xy = [x, y]; bridgeG.add(g); return g; });
}
const cGreen = new THREE.Color(0x2fb04a), cYellow = new THREE.Color(0xffc21a), cRed = new THREE.Color(0xe0402a), _c = new THREE.Color();
function stressColor(s) { return s < 0.5 ? _c.copy(cGreen).lerp(cYellow, s / 0.5) : _c.copy(cYellow).lerp(cRed, Math.min(1, (s - 0.5) / 0.5)); }

/* ----------------------------- a test, frame by frame -----------------------------
   Each drawn frame is kept as a snapshot (every joint, every beam's stress, the
   wheels), so the moment a bridge breaks can be played again in slow motion. */
function snapshot(s) {
  const n = new Float32Array(s.nodes.length * 2); s.nodes.forEach((q, i) => { n[i * 2] = q.x; n[i * 2 + 1] = q.y; });
  const st = new Float32Array(s.beams.length), br = new Uint8Array(s.beams.length);
  s.beams.forEach((b, i) => { st[i] = b.force >= 0 ? b.stress : -b.stress; br[i] = b.broken ? 1 : 0; });
  return { t: s.t, n, st, br, car: s.cars.flatMap(c => [c.rear.x, c.rear.y, c.rear.spin, c.front.x, c.front.y, c.front.spin]) };
}
const view = { a: { x: 0, y: 0 }, b: { x: 0, y: 0 } };
let stubMeshes = [];
function clearStubs() { stubMeshes.forEach(m => bridgeG.remove(m)); stubMeshes = []; }
const stubMat = { road: null };
function drawSnap(s, snap, now) {
  const N = snap.n, P = (i) => [N[i * 2], N[i * 2 + 1]];
  s.beams.forEach((b, i) => {
    if (!b.mesh) return;
    if (snap.br[i]) { b.mesh.visible = false; return; }
    b.mesh.visible = true;
    const [ax, ay] = P(b.a.i), [bx, by] = P(b.b.i), sv = snap.st[i];
    placeBeam(b.mesh, ax, ay, bx, by);
    if (game.xray) { view.i = i; view.mesh = b.mesh; view.force = sv; view.stress = Math.abs(sv); view.a.x = ax; view.a.y = ay; view.b.x = bx; view.b.y = by; xrayBeam(view, now); return; }
    const col = stressColor(Math.abs(sv));
    b.mesh.children.forEach(c => { if (c.userData.kind === 'arrow') { c.visible = false; return; } c.material.emissive.copy(col); c.material.emissiveIntensity = c.userData.kind === 'slab' ? 0.25 + Math.abs(sv) * 0.35 : 0.45; if (c.userData.kind !== 'slab') c.material.color.copy(col); });
  });
  // the broken halves (made the first time they appear)
  s.stubs.forEach((st, k) => {
    const live = st.a.i * 2 < N.length && st.b.i * 2 < N.length && st.t <= snap.t + 1e-9;
    if (!stubMeshes[k]) { if (!live) return; const g = makeBeamMesh(st.m); g.children.forEach(c => { if (c.userData.kind === 'arrow') c.visible = false; else { c.material.color.multiplyScalar(0.8); } }); g.userData.stub = true; bridgeG.add(g); stubMeshes[k] = g; }
    const g = stubMeshes[k]; g.visible = live; if (!live) return;
    const [ax, ay] = P(st.a.i), [bx, by] = P(st.b.i); placeBeam(g, ax, ay, bx, by);
    g.children.forEach(c => { if (c.userData.kind === 'arrow') c.visible = false; });
  });
  boltMeshes.forEach(bm => { const i = bm.userData.node; if (i >= 0) { const [x, y] = P(i); bm.position.set(x, y, 0); } });
  const c = snap.car; for (let k = 0; k * 6 < c.length; k++) placeVehicle(k, { x: c[k * 6], y: c[k * 6 + 1], spin: c[k * 6 + 2] }, { x: c[k * 6 + 3], y: c[k * 6 + 4], spin: c[k * 6 + 5] });
}
// snaps and splashes: bits fly, water jumps up, and rings spread on the river
const rings = [];
for (let k = 0; k < 10; k++) { const r = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.85, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); r.position.y = -999; scene.add(r); rings.push({ m: r, life: 0 }); }
let ringNext = 0, splashT = 0;
function ripple(x) { const r = rings[ringNext]; ringNext = (ringNext + 1) % rings.length; r.m.position.set(x, WATER + 0.06, rnd(-0.6, 0.6)); r.life = 1; }
function playEvent(s, e) {
  if (e.k === 'snap') {
    const b = s.beams[e.i]; sfx.snap(); toast('SNAP!');
    const snap = game.state === 'replay' ? game.rec[game.replay.k] : null, N = snap && snap.n;
    const x = N ? (N[b.a.i * 2] + N[b.b.i * 2]) / 2 : (b.a.x + b.b.x) / 2, y = N ? (N[b.a.i * 2 + 1] + N[b.b.i * 2 + 1]) / 2 : (b.a.y + b.b.y) / 2;
    burst(x, y, 0, 18, b.m === 'wood' ? [0xb57a3e, 0xe0b080] : b.m === 'road' ? [0x3a3e46, 0x8a8e96] : b.m === 'concrete' || b.m === 'rcc' ? [0xb9b6ae, 0xdedad2, 0x8a877f] : [0x8aa0b8, 0xdde6f0], 2.2, 3);
  } else {
    const big = e.k === 'car';
    burst(e.x, WATER + 0.1, rnd(-0.8, 0.8), big ? 70 : 16, [0xffffff, 0xcfeeff, 0x9fd8ff], big ? 2.4 : 1.3, big ? 6 : 3.5); ripple(e.x); if (big) ripple(e.x + 0.8);
    if (performance.now() - splashT > 150) { splashT = performance.now(); big ? sfx.splash() : sfx.plop(); }
  }
}
function startReplay() {
  const s = game.sim; if (!s || !s.broke) return; award('replay');
  const first = s.beams.filter(b => b.broken).sort((a, b) => a.brokeAt - b.brokeAt)[0];
  const at = game.rec.findIndex(r => r.br[first.i]) , sn = game.rec[Math.max(0, at)];
  const focus = [(sn.n[first.a.i * 2] + sn.n[first.b.i * 2]) / 2, (sn.n[first.a.i * 2 + 1] + sn.n[first.b.i * 2 + 1]) / 2];
  game.replay = { t: Math.max(0, first.brokeAt - 1.2), end: first.brokeAt + 3.5, k: 0, speed: 0.3, focus };
  game.state = 'replay'; clearStubs(); $('result').classList.add('hide'); $('slowmo').classList.remove('hide'); drawTools();
  say('Watch the beam that snapped first. Slow motion!', 3500);
}
function endReplay() { game.state = 'test'; game.replay = null; $('slowmo').classList.add('hide'); drawTools(); const last = game.rec[game.rec.length - 1]; if (last) drawSnap(game.sim, last, performance.now()); $('result').classList.remove('hide'); }

/* ----------------------------- the Force X-ray -----------------------------
   A pulled beam (tension) glows blue, gets thinner and shows arrows pointing out,
   like a rope in a tug of war. A pushed beam (compression) glows orange, gets
   fatter and shows arrows pointing in, like a spring you squeeze. The stretch
   and squeeze are made much bigger than real so you can see them. */
const cPull = new THREE.Color(0x2a8cff), cPush = new THREE.Color(0xff8a1a), cCalm = new THREE.Color(0xe8eef6);
function xrayBeam(b, now) {
  const pull = b.force >= 0, s = Math.min(1, b.stress), k = s < 0.03 ? 0 : Math.min(1, 0.45 + s * 2);
  const col = _c.copy(cCalm).lerp(pull ? cPull : cPush, k), fat = pull ? 1 - 0.45 * s : 1 + 0.7 * s, wob = 1 + 0.12 * s * Math.sin(now * 0.012 + b.i);
  b.mesh.children.forEach(c => {
    if (c.userData.kind === 'arrow') {
      c.visible = s > 0.06; if (!c.visible) return;
      c.material = pull ? arrowPull : arrowPush;
      const out = (c.userData.end ? 1 : -1) * (pull ? 1 : -1), ang = Math.atan2(b.b.y - b.a.y, b.b.x - b.a.x) + (out > 0 ? 0 : Math.PI);
      c.rotation.set(0, 0, ang - Math.PI / 2); c.scale.setScalar((0.6 + s * 1.1) * wob);
      return;
    }
    c.material.color.copy(col); c.material.emissive.copy(col).multiplyScalar(0.25 + 0.5 * k); c.material.emissiveIntensity = 1;
    if (c.userData.kind !== 'rail') { c.scale.y *= fat; if (c.userData.kind === 'side') c.scale.z *= fat; }
  });
}
function lightsFor(on) { hemi.intensity = SKY.hemi * (on ? 0.25 : 1); sun.intensity = SKY.sun * (on ? 0.25 : 1); sky.material.uniforms.dim.value = water.material.uniforms.dim.value = on ? 0.35 : 1; }

/* ----------------------------- weather and time of day -----------------------------
   Each level can have its own sky: a sunny day, a sunset, rain, or evening.
   (Rain does not change how strong a bridge is here.) */
const SKY_PRESETS = {
  day:    { top: [0.3, 0.6, 0.92], bot: [0.72, 0.88, 0.96], sun: 2.2, sunCol: 0xfff4e0, sunPos: [-12, 22, 18], hemi: 1.0, hemiSky: 0xdff2ff, fog: 0x9fd6f2, near: 60, far: 170, cloud: 0xffffff, rain: 0, lamps: 0, water: [1, 1, 1] },
  sunset: { top: [0.28, 0.32, 0.62], bot: [1.0, 0.62, 0.4], sun: 1.9, sunCol: 0xffb070, sunPos: [-30, 7, 12], hemi: 0.85, hemiSky: 0xffd8c0, fog: 0xf0b090, near: 50, far: 160, cloud: 0xffc8a8, rain: 0, lamps: 0, water: [1.1, 0.88, 0.82] },
  rain:   { top: [0.42, 0.47, 0.54], bot: [0.66, 0.7, 0.75], sun: 0.9, sunCol: 0xdde4ee, sunPos: [-12, 22, 18], hemi: 1.0, hemiSky: 0xc8d2dc, fog: 0x98a2ac, near: 30, far: 120, cloud: 0x9aa4ae, rain: 1, lamps: 0, water: [0.78, 0.84, 0.88] },
  dusk:   { top: [0.08, 0.1, 0.3], bot: [0.62, 0.4, 0.55], sun: 0.9, sunCol: 0xffa888, sunPos: [-30, 5, 12], hemi: 0.55, hemiSky: 0xb0a8e0, fog: 0x584870, near: 40, far: 150, cloud: 0xb898c0, rain: 0, lamps: 1, water: [0.5, 0.46, 0.68] }
};
let SKY = SKY_PRESETS.day;
function applySky(kind) {
  SKY = SKY_PRESETS[kind] || SKY_PRESETS.day;
  sky.material.uniforms.top.value.setRGB(...SKY.top); sky.material.uniforms.bot.value.setRGB(...SKY.bot);
  water.material.uniforms.tint.value.setRGB(...SKY.water); sun.color.set(SKY.sunCol); hemi.color.set(SKY.hemiSky); scene.fog.color.set(SKY.fog); scene.fog.near = SKY.near; scene.fog.far = SKY.far;
  clouds.forEach(c => c.material.color.set(SKY.cloud)); rain.visible = !!SKY.rain; lamps.forEach(l => { l.visible = !!SKY.lamps; });
  lightsFor(false);
}
// rain: short falling streaks around the bridge
const NR = 700, rainPos = new Float32Array(NR * 6);
for (let i = 0; i < NR; i++) { const x = rnd(-25, 45), y = rnd(-4, 16), z = rnd(-12, 10); rainPos.set([x, y, z, x - 0.05, y - 0.45, z], i * 6); }
const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xc8d8ea, transparent: true, opacity: 0.55 })); rain.visible = false; rain.frustumCulled = false; scene.add(rain);
function stepRain(dt) { if (!rain.visible) return; const cx = camNow.look.x; for (let i = 0; i < NR; i++) { let y = rainPos[i * 6 + 1] - dt * 14; let x = rainPos[i * 6]; if (y < WATER) { y = 16; x = cx + rnd(-30, 30); } rainPos[i * 6] = x; rainPos[i * 6 + 1] = y; rainPos[i * 6 + 3] = x - 0.05; rainPos[i * 6 + 4] = y - 0.45; } rainGeo.attributes.position.needsUpdate = true; }
// harbor lamps for the evening: little posts with warm lights along the road
const lamps = [];
function addLamps() { lamps.length = 0; if (!L.lane && !L.sky) return; const xs = [L.ground[0][1] - 3, L.ground[0][1] - 9, L.ground[L.ground.length - 1][0] + 3, L.ground[L.ground.length - 1][0] + 9]; xs.forEach(x => { const g = new THREE.Group(); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 8), MAT.bolt); pole.position.y = 1.2; g.add(pole); const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffd890 })); bulb.position.y = 2.45; g.add(bulb); const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc870, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.set(2.4, 2.4, 1); glow.position.y = 2.45; g.add(glow); g.position.set(x, 0, -1.7); land.add(g); lamps.push(g); }); }
const glowTex = canvasTex(64, 64, (g, w, h) => { const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, w, h); });

/* ----------------------------- boats -----------------------------
   On harbor levels a boat sails down the river and under the bridge, through
   the boat lane. It is built to fit the lane, with room to spare. */
const boatG = new THREE.Group(); scene.add(boatG); boatG.visible = false;
let laneBox = null;
function buildBoat() {
  while (boatG.children.length) boatG.remove(boatG.children[0]);
  if (laneBox) { land.remove(laneBox); laneBox = null; }
  const LANE = L.lane || (L.draw && L.draw.lane);
  boatG.visible = !!LANE; if (!LANE) return;
  const [x0, x1, top] = LANE, hgt = top - WATER, wid = x1 - x0;
  // the lane: a see-through blue box with a dashed edge, only while building
  laneBox = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(wid, hgt, 2.4), new THREE.MeshBasicMaterial({ color: 0x3aa0ff, transparent: true, opacity: 0.16, depthWrite: false }));
  laneBox.add(box); const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(wid, hgt, 2.4)), new THREE.LineDashedMaterial({ color: 0x1e6ad8, dashSize: 0.3, gapSize: 0.2 })); edge.computeLineDistances(); laneBox.add(edge);
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(256, 64, (g, w, h) => { g.fillStyle = 'rgba(30,106,216,.85)'; g.beginPath(); if (g.roundRect) g.roundRect(4, 4, w - 8, h - 8, 18); else g.rect(4, 4, w - 8, h - 8); g.fill(); g.fillStyle = '#fff'; g.font = '900 30px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('⛵ Boat lane', w / 2, h / 2 + 2); }), transparent: true, depthWrite: false }));
  tag.scale.set(3, 0.75, 1); tag.position.set(0, -hgt / 2 + 0.7, 1.3); laneBox.add(tag);
  laneBox.position.set((x0 + x1) / 2, (top + WATER) / 2, 0); land.add(laneBox);
  // the boat: a hull, a cabin, one or two masts and sails, never taller than the lane
  const tall = hgt > 4.5, scale = Math.min(1, (wid - 1) / 4.2);
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.7, 5.2), new THREE.MeshStandardMaterial({ color: tall ? 0x7a4a2a : 0xf4f4f4, roughness: 0.6 })); hull.position.y = 0.25; boatG.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.4, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4), hull.material); bow.scale.set(1, 0.55, 1); bow.position.set(0, 0.25, 3.2); boatG.add(bow);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.14, 5.24), new THREE.MeshStandardMaterial({ color: 0xe0402a })); stripe.position.y = 0.45; boatG.add(stripe);
  const mastH = hgt - 0.6 - 0.6, sailMat = new THREE.MeshStandardMaterial({ color: 0xfffaf0, side: THREE.DoubleSide, roughness: 0.8 });
  (tall ? [-1.2, 1.2] : [0]).forEach((z, k) => {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, mastH, 8), MAT.tower); mast.position.set(0, 0.6 + mastH / 2, z); boatG.add(mast);
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0, mastH * 0.88); sh.lineTo(-1.9, 0); sh.lineTo(0, 0);
    const sail = new THREE.Mesh(new THREE.ShapeGeometry(sh), sailMat); sail.rotation.y = Math.PI / 2 - 0.7; sail.position.set(0, 0.8, z + 0.05); boatG.add(sail);
  });
  boatG.scale.setScalar(scale); boatG.userData = { x: (x0 + x1) / 2, z: -40 };
  boatG.position.set((x0 + x1) / 2, WATER, -60);
}
function stepBoat(dt, now) {
  if (!boatG.visible) return;
  const u = boatG.userData, s = game.sim;
  if (L.draw && s && (game.state === 'test' || game.state === 'replay')) { const t = game.state === 'replay' && game.replay ? game.rec[game.replay.k].t : s.t; u.z = (t - L.draw.boat) * 4; if (s.state === 'blocked') u.z = Math.min(u.z, -3.4); }
  else { u.z += dt * 3.2; if (u.z > 34) u.z = -60; }
  boatG.position.set(u.x, WATER + Math.sin(now * 0.002) * 0.05, u.z); boatG.rotation.z = Math.sin(now * 0.0015) * 0.03;
  if (laneBox) laneBox.visible = game.state === 'build';
}
function setXray(on) {
  game.xray = on; S.xray = on; save(); lightsFor(on); if (on) award('xray');
  $('legend').innerHTML = on ? 'Force X-ray:<br><i style="background:#2a8cff"></i>pulled (tension) ⟵⟶<br><i style="background:#ff8a1a"></i>pushed (compression) ⟶⟵'
    : 'How hard each beam works:<br><i style="background:#2fb04a"></i>easy<i style="background:#ffc21a"></i>hard<i style="background:#e0402a"></i>about to snap';
  if (game.state === 'test') drawTools();
}

/* ----------------------------- vehicles ----------------------------- */
const vehG = new THREE.Group(); scene.add(vehG);
let carList = [];
// all the vehicles of this level: one, or a whole train (a locomotive and its wagons)
function buildVehicle() { while (vehG.children.length) vehG.remove(vehG.children[0]); carList = (L.train || [L.vehicle]).map(k => { const p = makeVehicle(k); vehG.add(p.g); return p; }); }
function makeVehicle(kind) {
  const carG = new THREE.Group();
  const V = VEHICLES[kind], body = new THREE.Group(); carG.add(body);
  const paint = new THREE.MeshStandardMaterial({ color: V.color, roughness: 0.35, metalness: 0.2 }), glass = new THREE.MeshStandardMaterial({ color: 0x9fd8ff, roughness: 0.1, metalness: 0.3 }), dark = new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.6 }), white = new THREE.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.5 });
  const box = (w, h, d, x, y, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, 0); m.castShadow = true; body.add(m); return m; };
  const L2 = V.len, r = V.r;
  if (kind === 'car') { box(L2 + 0.9, 0.5, 1.5, 0, r + 0.2, paint); box(L2 * 0.6, 0.5, 1.3, -0.1, r + 0.65, glass); box(L2 * 0.6 + 0.04, 0.08, 1.34, -0.1, r + 0.92, paint); }
  else if (kind === 'truck') { box(1.1, 1.1, 1.6, L2 / 2 + 0.2, r + 0.55, paint); box(0.08, 0.5, 1.3, L2 / 2 + 0.76, r + 0.8, glass); box(L2 + 0.1, 0.8, 1.7, -0.45, r + 0.45, white); box(L2 + 0.1, 0.15, 1.72, -0.45, r + 0.9, paint); }
  else if (kind === 'bus') { box(L2 + 1.2, 1.4, 1.7, 0, r + 0.75, paint); for (let k = 0; k < 5; k++) box(0.5, 0.45, 1.72, -L2 / 2 + 0.2 + k * 0.75, r + 1.05, glass); box(L2 + 1.22, 0.1, 1.72, 0, r + 0.45, dark); }
  else if (kind === 'loco') {
    // a diesel locomotive: a long hood, a cab with windows, a yellow stripe and a little horn
    box(L2 + 0.7, 0.25, 1.6, 0, r + 0.15, dark); box(L2 * 0.62, 0.95, 1.2, L2 * 0.17, r + 0.75, paint); box(0.95, 1.4, 1.6, -L2 / 2 + 0.25, r + 0.98, paint);
    box(0.08, 0.45, 1.2, -L2 / 2 + 0.74, r + 1.3, glass); box(0.97, 0.12, 1.62, -L2 / 2 + 0.25, r + 1.74, dark);
    box(L2 + 0.72, 0.14, 1.62, 0, r + 0.45, new THREE.MeshStandardMaterial({ color: 0xffc21a, roughness: 0.5 }));
    box(0.18, 0.3, 0.18, L2 * 0.35, r + 1.35, MAT.bolt); box(0.1, 0.3, 1.7, L2 / 2 + 0.38, r + 0.2, new THREE.MeshStandardMaterial({ color: 0xe0402a }));
  } else if (kind === 'wagon') {
    // a hopper wagon full of gravel
    box(L2 + 0.6, 0.22, 1.5, 0, r + 0.15, dark); box(L2 + 0.4, 1.0, 1.6, 0, r + 0.8, paint); box(L2 + 0.2, 0.2, 1.4, 0, r + 1.25, new THREE.MeshStandardMaterial({ color: 0x8a8274, roughness: 1, flatShading: true }));
    for (let k = -1; k <= 1; k++) box(0.08, 0.95, 1.62, k * 1.1, r + 0.8, dark);
  }
  else { box(1.1, 1.2, 1.7, L2 / 2 + 0.25, r + 0.6, paint); box(0.08, 0.5, 1.3, L2 / 2 + 0.81, r + 0.85, glass); const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.55, 2.2, 18), white); drum.rotation.z = Math.PI / 2 - 0.15; drum.position.set(-0.45, r + 1.0, 0); drum.castShadow = true; body.add(drum); body.userData.drum = drum; box(L2, 0.3, 1.6, -0.3, r + 0.2, dark);
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.06, 8, 24), paint); stripe.rotation.y = Math.PI / 2; stripe.position.set(-0.45, r + 1.0, 0); body.add(stripe); }
  const wheels = [];
  [-L2 / 2, L2 / 2].forEach(x => (V.rail ? [-0.72, 0.72] : [-0.75, 0.75]).forEach(z => { const w = new THREE.Group(); const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.3, 20).rotateX(Math.PI / 2), dark); tire.castShadow = true; w.add(tire); const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.45, r * 0.45, 0.32, 12).rotateX(Math.PI / 2), MAT.bolt); w.add(hub); w.position.set(x, r, z); body.add(w); wheels.push(w); }));
  return { g: carG, body, wheels, V };
}
function placeVehicle(k, rear, front) {
  const P = carList[k]; if (!P) return;
  const V = P.V, cx = (rear.x + front.x) / 2, cy = (rear.y + front.y) / 2, ang = Math.atan2(front.y - rear.y, front.x - rear.x);
  P.g.position.set(cx, cy - V.r, 0); P.g.rotation.z = ang;
  P.wheels.forEach((w, i) => { w.rotation.z = -((i < 2 ? rear.spin : front.spin) || 0); });
  if (P.body.userData.drum) P.body.userData.drum.rotation.x += 0.05;
}

/* ----------------------------- building ----------------------------- */
const game = { load: false, tool: 'build', mirror: false, moving: null, rec: [], evI: 0, shown: false, replay: null, state: 'title', hl: null, report: null, xray: false, mat: 'road', erase: false, design: [], undo: [], drag: null, sim: null, acc: 0, resultT: 0 };
const ghosts = {}; Object.keys(MATERIALS).forEach(m => { const g = makeBeamMesh(m); g.visible = false; g.renderOrder = 5; scene.add(g); ghosts[m] = g; });
const mirrorLine = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 11), new THREE.MeshBasicMaterial({ color: 0xff6ad0, transparent: true, opacity: 0.6, depthWrite: false })); mirrorLine.position.set(0, 1.5, 0); mirrorLine.visible = false; scene.add(mirrorLine);
const lenTag = document.createElement('div'); lenTag.id = 'lenTag';
lenTag.style.cssText = 'position:fixed;z-index:3;pointer-events:none;display:none;transform:translate(-50%,-100%);color:#fff;font-weight:900;font-size:15px;padding:4px 10px;border-radius:10px;box-shadow:0 3px 0 rgba(0,0,0,.25);white-space:nowrap';
document.body.appendChild(lenTag);
const ghostOk = new THREE.MeshBasicMaterial({ color: 0x2fb04a, transparent: true, opacity: 0.55, depthWrite: false }), ghostBad = new THREE.MeshBasicMaterial({ color: 0xe0402a, transparent: true, opacity: 0.55, depthWrite: false });
// joints you can start a beam from: the bolts, and the ends of beams already placed
function joints() { const out = anchorList(L).map(([x, y]) => [x, y]); game.design.forEach(b => { out.push([b[0], b[1]], [b[2], b[3]]); }); return out; }
function nearestJoint(x, y, within, movable) { let best = null, bd = within; const fixed = movable ? anchorList(L) : []; joints().forEach(([jx, jy]) => { const d = Math.hypot(jx - x, jy - y); if (d < bd && !fixed.some(a => sameXY(a, [jx, jy]))) { bd = d; best = [jx, jy]; } }); return best; }
function nearestBeam(x, y) { let best = -1, bd = 0.6; game.design.forEach((b, i) => { const dx = b[2] - b[0], dy = b[3] - b[1], t = Math.max(0, Math.min(1, ((x - b[0]) * dx + (y - b[1]) * dy) / (dx * dx + dy * dy))), d = Math.hypot(b[0] + dx * t - x, b[1] + dy * t - y); if (d < bd) { bd = d; best = i; } }); return best; }
// where a beam dragged from (x0, y0) toward (x, y) ends: on a nearby joint, or on the grid, never longer than the material allows
function endPoint(x0, y0, x, y) {
  const j = nearestJoint(x, y, 0.45); if (j && (j[0] !== x0 || j[1] !== y0)) return j;
  const m = MATERIALS[game.mat]; let dx = x - x0, dy = y - y0; const d = Math.hypot(dx, dy);
  if (d > m.maxLen) { dx *= m.maxLen / d; dy *= m.maxLen / d; }
  let ex = snap(x0 + dx), ey = snap(y0 + dy);
  for (let k = 0; k < 4 && Math.hypot(ex - x0, ey - y0) > m.maxLen + 1e-6; k++) { ex = snap(x0 + dx * (0.9 - k * 0.1)); ey = snap(y0 + dy * (0.9 - k * 0.1)); }
  return [ex, ey];
}
function setDesign(d, keepUndo) { game.hl = null; if (!keepUndo) game.undo.push(game.design.slice()); game.design = d; if (LI < 0) S.sandbox.design = d; else S.designs[LI] = d; save(); drawDesign(d); hud(); }
function addBeam(b) {
  const why = canPlace(L, game.design, b); if (why) { say(why); sfx.no(); return false; }
  const add = [b]; if (game.mirror) { const m = mirrorBeam(b); if (!sameBeam(m, b) && !canPlace(L, game.design.concat([b]), m)) add.push(m); }
  setDesign(game.design.concat(add)); sfx.place(b[4]); return true;
}

/* ----------------------------- input ----------------------------- */
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), ndc = new THREE.Vector2();
function toWorld(cx, cy) { ndc.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); const p = new THREE.Vector3(); return ray.ray.intersectPlane(plane, p) ? [p.x, p.y] : null; }
// one finger builds; two fingers pinch to zoom and slide to look around (on a computer, the mouse wheel zooms)
const touches = new Map(); let pinch = null;
const VIEW = { zoom: 1, px: 0, py: 0 };
function pinchInfo() { const p = [...touches.values()]; return { d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1, mx: (p[0].x + p[1].x) / 2, my: (p[0].y + p[1].y) / 2 }; }
function worldPerPixel() { return 2 * camNow.pos.distanceTo(camNow.look) * Math.tan(camera.fov * Math.PI / 360) / innerHeight; }
function setView(z, px, py) {
  const span = L ? (L.ground[L.ground.length - 1][0] - L.ground[0][1]) / 2 + 6 : 10;
  VIEW.zoom = Math.max(0.3, Math.min(1.5, z)); VIEW.px = Math.max(-span, Math.min(span, px)); VIEW.py = Math.max(-6, Math.min(8, py));
  $('bFit').classList.toggle('hide', Math.abs(VIEW.zoom - 1) < 0.02 && Math.abs(VIEW.px) < 0.05 && Math.abs(VIEW.py) < 0.05);
}
// erasing happens when the finger lifts, so the first finger of a pinch never erases anything
function eraseAt(w) { const i = nearestBeam(w[0], w[1]); if (i < 0) return; const d = game.design.slice(), gone = d.splice(i, 1)[0]; if (game.mirror) { const m = mirrorBeam(gone), k = d.findIndex(b => sameBeam(b, m)); if (k >= 0) d.splice(k, 1); } setDesign(d); sfx.erase(); }
function cancelOneFinger() { game.eraseTap = null; if (game.drag) game.drag = null; if (game.moving) { game.moving = null; drawDesign(game.design); } }
canvas.addEventListener('pointerdown', (e) => {
  audio();
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  try { canvas.setPointerCapture(e.pointerId); } catch (x) {}
  if (touches.size >= 2) { cancelOneFinger(); if (game.state !== 'title') { const p = pinchInfo(); pinch = { d0: p.d, mx: p.mx, my: p.my, z0: VIEW.zoom, px0: VIEW.px, py0: VIEW.py, wpp: worldPerPixel() / VIEW.zoom }; } return; }
  if (game.state !== 'build') return;
  const w = toWorld(e.clientX, e.clientY); if (!w) return;
  if (game.tool === 'erase') { game.eraseTap = { id: e.pointerId, w }; return; }
  if (game.tool === 'move') { 
    const j = nearestJoint(w[0], w[1], 0.7, true);
    if (!j) { say('Touch the end of a beam to move it. Red bolts stay put.'); return; }
    game.moving = { id: e.pointerId, from: j, to: j.slice() }; return;
  }
  const j = nearestJoint(w[0], w[1], 0.7);
  if (!j) { say('Start at a red bolt or at the end of a beam.'); return; }
  game.drag = { id: e.pointerId, from: j, to: j.slice() };
});
canvas.addEventListener('pointermove', (e) => {
  if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && touches.size >= 2) { const p = pinchInfo(), z = pinch.z0 * pinch.d0 / p.d, wpp = pinch.wpp * z; setView(z, pinch.px0 - (p.mx - pinch.mx) * wpp, pinch.py0 + (p.my - pinch.my) * wpp); return; }
  if (game.moving && e.pointerId === game.moving.id) { const w = toWorld(e.clientX, e.clientY); if (w) { const j = nearestJoint(w[0], w[1], 0.35); const to = j && (j[0] !== game.moving.from[0] || j[1] !== game.moving.from[1]) ? j : [snap(w[0]), snap(w[1])]; if (to[0] !== game.moving.to[0] || to[1] !== game.moving.to[1]) { game.moving.to = to; drawDesign(movedDesign(game.moving.from, to)); } } return; }
  if (!game.drag || e.pointerId !== game.drag.id) return;
  const w = toWorld(e.clientX, e.clientY); if (w) game.drag.to = endPoint(game.drag.from[0], game.drag.from[1], w[0], w[1]);
});
function release(e) {
  touches.delete(e.pointerId);
  if (pinch) { if (touches.size < 2) pinch = null; return; }
  if (game.eraseTap && e.pointerId === game.eraseTap.id) { const w = game.eraseTap.w; game.eraseTap = null; if (game.state === 'build' && game.tool === 'erase') eraseAt(w); return; }
  if (game.moving && e.pointerId === game.moving.id) { const { from, to } = game.moving; game.moving = null; finishMove(from, to); return; }
  if (!game.drag || e.pointerId !== game.drag.id) return;
  const { from, to } = game.drag; game.drag = null;
  if (Math.hypot(to[0] - from[0], to[1] - from[1]) < GRID * 0.9) return;
  addBeam([from[0], from[1], to[0], to[1], game.mat]);
}
canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (game.state === 'title') return; setView(VIEW.zoom * Math.exp(e.deltaY * 0.0012), VIEW.px, VIEW.py); }, { passive: false });

/* ----------------------------- the Mirror and Move tools -----------------------------
   Most bridges are the same on both sides. That is called symmetry. With the
   Mirror on, every beam you build or erase on one side happens on the other
   side too. The Move tool slides a joint, and every beam on it follows. */
const mirrorX = () => (L.ground[0][1] + L.ground[L.ground.length - 1][0]) / 2;
const mirrorBeam = (b) => { const c = mirrorX(); return [2 * c - b[0], b[1], 2 * c - b[2], b[3], b[4]]; };
const sameXY = (p, q) => Math.abs(p[0] - q[0]) < 1e-6 && Math.abs(p[1] - q[1]) < 1e-6;
const sameBeam = (a, b) => (sameXY([a[0], a[1]], [b[0], b[1]]) && sameXY([a[2], a[3]], [b[2], b[3]])) || (sameXY([a[0], a[1]], [b[2], b[3]]) && sameXY([a[2], a[3]], [b[0], b[1]]));
function movedDesign(from, to) {
  const moves = [[from, to]];
  if (game.mirror) { const c = mirrorX(), mf = [2 * c - from[0], from[1]]; if (!sameXY(mf, from)) moves.push([mf, [2 * c - to[0], to[1]]]); }
  return game.design.map(b => { let p = [b[0], b[1]], q = [b[2], b[3]]; moves.forEach(([f, t]) => { if (sameXY(p, f)) p = t; else if (sameXY(q, f)) q = t; }); return [p[0], p[1], q[0], q[1], b[4]]; });
}
function finishMove(from, to) {
  if (sameXY(from, to)) { drawDesign(game.design); return; }
  const d = movedDesign(from, to);
  for (let k = 0; k < d.length; k++) { if (sameBeam(d[k], game.design[k])) continue; const why = canPlace(L, d.filter((_, i) => i !== k), d[k]); if (why) { say(why); sfx.no(); drawDesign(game.design); return; } }
  setDesign(d); sfx.place('steel');
}

/* ----------------------------- the tool bar ----------------------------- */
function drawTools() {
  const t = $('tools'); t.innerHTML = '';
  const add = (id, html, fn, cls) => { const b = document.createElement('button'); b.className = 'tool' + (cls ? ' ' + cls : ''); b.id = id; b.innerHTML = html; b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); audio(); fn(); }); t.appendChild(b); return b; };
  if (game.state === 'build') {
    L.mats.forEach(m => add('m-' + m, '<b>' + MATERIALS[m].icon + '</b>' + MATERIALS[m].name, () => { game.mat = m; game.tool = 'build'; drawTools(); say(MATERIALS[m].name + ': up to ' + MATERIALS[m].maxLen + ' m, ' + MATERIALS[m].cost + ' coins a meter.' + (m === 'cable' ? ' Cables can only pull.' : m === 'road' ? ' Cars drive on road.' : m === 'track' ? ' Trains run on track.' : m === 'concrete' ? ' Strong in a squeeze, weak in a pull.' : m === 'rcc' ? ' Steel bars inside: strong in a squeeze and a pull.' : m === 'piston' ? ' It grows longer to lift the bridge, then shorter to let it down.' : '')); }, game.mat === m && game.tool === 'build' ? 'on' : ''));
    add('bErase', '<b>🧽</b>Erase', () => { game.tool = game.tool === 'erase' ? 'build' : 'erase'; drawTools(); if (game.tool === 'erase') say('Tap a beam to take it away.'); }, game.tool === 'erase' ? 'on' : '');
    add('bMove', '<b>✋</b>Move', () => { game.tool = game.tool === 'move' ? 'build' : 'move'; drawTools(); if (game.tool === 'move') say('Drag the end of a beam to move it. All its beams come along.'); }, game.tool === 'move' ? 'on' : '');
    add('bMirror', '<b>🦋</b>Mirror', () => { game.mirror = !game.mirror; S.mirror = game.mirror; save(); drawTools(); say(game.mirror ? 'Mirror on! What you build on one side appears on the other side too. That is called symmetry.' : 'Mirror off.', 5000); }, game.mirror ? 'on' : '');
    add('bUndo', '<b>↩️</b>Undo', () => { if (game.undo.length) { const d = game.undo.pop(); setDesign(d, true); sfx.erase(); } });
    add('bClear', '<b>🗑️</b>Clear', () => { if (game.design.length) { setDesign([]); sfx.erase(); } });
    add('bLoad', '<b>🛑</b>Load test', () => { game.load = !game.load; drawTools(); say(game.load ? 'Load test on! The ' + VEHICLES[L.vehicle].name.toLowerCase() + ' will stop in the middle and wait. Real engineers test new bridges this way.' : 'Load test off.', 5000); }, game.load ? 'on' : '');
    add('bHint', '<b>🦫</b>Hint', hint);
    if (L.sandbox) add('bCanyon', '<b>⚙️</b>Canyon', () => { const el = $('canyon'); el.classList.toggle('hide'); drawCanyon(); });
    add('bKeep', '<b>📸</b>Keep', keepAsk);
    if (!L.sandbox) add('bIdea', '<b>💡</b>Idea', () => { setDesign(L.idea.map(b => b.slice())); say('Here is one bridge that works. Can you make one that costs less?'); sfx.place('steel'); });
    add('bTest', '<b>▶</b>TEST', test);
  } else if (game.state === 'test') {
    add('bXray', '<b>🩻</b>X-ray', () => { setXray(!game.xray); if (game.xray) say('Blue beams are pulled, like a rope in a tug of war. Orange beams are pushed, like a spring you squeeze.', 6000); }, game.xray ? 'on' : '');
    add('bFollow', '<b>🎥</b>Follow', () => { S.follow = !S.follow; save(); drawTools(); say(S.follow ? 'The camera rides along with the ' + VEHICLES[L.vehicle].name.toLowerCase() + '.' : 'The camera shows the whole bridge.'); }, S.follow ? 'on' : '');
    add('bStop', '<b>⏹</b>Build', stopTest);
  } else if (game.state === 'replay') {
    add('bStop', '<b>⏹</b>Build', stopTest);
  }
}

/* ----------------------------- levels and screens ----------------------------- */
function startLevel(i) {
  audio(); LI = i; L = i < 0 ? makeCanyon(S.sandbox.cfg) : LEVELS[i]; if (i >= 0) S.last = i; save();
  buildLand(); buildVehicle();
  game.state = 'build'; game.hl = null; game.undo = []; game.tool = 'build'; game.mirror = !!S.mirror; game.moving = null; setView(1, 0, 0); game.mat = L.mats[0]; game.sim = null;
  game.design = ((i < 0 ? S.sandbox.design : S.designs[i]) || []).filter(b => !canPlace(L, [], b));
  drawDesign(game.design); resetVehicle();
  ['title', 'result'].forEach(id => $(id).classList.add('hide')); ['hud', 'tools'].forEach(id => $(id).classList.remove('hide')); $('legend').classList.add('hide');
  lvlTitle(); $('canyon').classList.add('hide');
  drawTools(); hud(); fitCamera(); say(L.teach, 6000);
}
function lvlTitle() { $('lvlName').innerHTML = L.icon + ' ' + L.name + '<small>' + (LI < 0 ? 'Free build · ' + L.cfg.gap + ' m gap' : 'Level ' + (LI + 1) + ' of ' + LEVELS.length) + ' · ' + VEHICLES[L.vehicle].name + '</small>'; }
function resetVehicle() { let x = L.ground[0][1] - 5; (L.train || [L.vehicle]).forEach((k, i) => { const V = VEHICLES[k]; placeVehicle(i, { x: x - V.len, y: V.r, spin: 0 }, { x, y: V.r, spin: 0 }); x -= V.len + COUPLER; }); }
function hud() {
  const c = cost(game.design); $('money').innerHTML = '🪙 ' + c.toLocaleString() + (L.budget ? ' / ' + L.budget.toLocaleString() : '') + '<small>coins spent</small>';
  $('money').classList.toggle('over', !!L.budget && c > L.budget);
}
function test() {
  if (!game.design.length) { say('Build something first! Drag from a red bolt.'); sfx.no(); return; }
  game.sim = makeSim(L, game.design, { stopMid: game.load }); game.loadSaid = false; game.state = 'test'; game.acc = 0; game.resultT = 0; game.shown = false; game.rec = []; game.evI = 0; clearStubs();
  game.sim.beams.forEach((b, i) => { b.mesh = beamMeshes[i]; });
  if (L.lane) boatG.userData.z = -30;
  game.phase = 0;                       // the boat sails under while the vehicle crosses
  boltMeshes.forEach(bm => { const [x, y] = bm.userData.xy, nd = game.sim.nodes.find(q => Math.abs(q.x0 - x) < 1e-6 && Math.abs(q.y0 - y) < 1e-6); bm.userData.node = nd ? nd.i : -1; });
  setXray(!!S.xray);
  $('legend').classList.remove('hide'); drawTools(); if (L.draw) say('The car waits at the red light. Watch the bridge!', 2600); else { say('Here comes the ' + VEHICLES[L.vehicle].name.toLowerCase() + '!', 2000); sfx.engine(true); } if (L.train) sfx.horn();
}
function stopTest() { lightsFor(false); game.state = 'build'; game.sim = null; game.rec = []; sfx.engine(false); clearStubs(); drawDesign(game.design); resetVehicle(); $('legend').classList.add('hide'); $('result').classList.add('hide'); $('slowmo').classList.add('hide'); drawTools(); snapCamera(); }
/* ----------------------------- Rivet the beaver and the engineer's report -----------------------------
   Beavers really are builders: they cut trees with their teeth and build dams
   from sticks and mud. Rivet looks at a test and tells you about it. */
function hardest(sim) {
  let pull = null, push = null, first = null;
  sim.beams.forEach(b => {
    if (b.pullMax > (pull ? pull.pullMax : 0.02)) pull = b;
    if (!b.mat.cable && b.pushMax > (push ? push.pushMax : 0.02)) push = b;
    if (b.broken && (!first || b.brokeAt < first.brokeAt)) first = b;
  });
  const peak = sim.beams.reduce((m, b) => Math.max(m, Math.min(1.2, b.pullMax), Math.min(1.2, b.pushMax)), 0);
  const weight = sim.beams.reduce((m, b) => m + b.mat.density * b.L, 0);
  return { pull, push, first, peak, weight, sf: peak > 0 ? 1 / peak : 9 };
}
const pct = (v) => Math.min(100, Math.round(v * 100)) + '%';
function bar(v, col) { return '<i class="bar" style="width:' + Math.round(Math.min(1, v) * 70 + 4) + 'px;background:' + col + '"></i>'; }
function reportHTML(sim, state) {
  const h = hardest(sim), V = VEHICLES[L.vehicle], nm = (b) => MATERIALS[b.m].icon + ' ' + MATERIALS[b.m].name;
  const rows = [];
  if (h.pull) rows.push(['🔵', 'Pulled the hardest: ' + nm(h.pull), pct(h.pull.pullMax) + ' of its strength' + bar(h.pull.pullMax, '#2a8cff')]);
  if (h.push) rows.push(['🟠', 'Pushed the hardest: ' + nm(h.push), pct(h.push.pushMax) + ' of its strength' + bar(h.push.pushMax, '#ff8a1a')]);
  const parts = L.train || [L.vehicle], tm = parts.reduce((m, k) => m + VEHICLES[k].mass, 0), w = h.weight / tm;
  if (L.maxSag) rows.push(['📏', sim.sag > L.maxSag ? 'Track sag: past the ' + (L.maxSag * 100).toFixed(1) + ' cm limit' : 'Track sag: ' + (sim.sag * 100).toFixed(1) + ' cm (the limit is ' + (L.maxSag * 100).toFixed(1) + ' cm)', sim.sag > L.maxSag ? 'Too bendy for a train. Make it stiffer.' : 'Stiff enough for a train!']);
  if (!h.pull && !h.push) rows.push(['🔩', 'Every beam was bolted at both ends', 'So the bolts held up all the weight.']);
  const n = Math.round(w * 2) / 2, vn = L.train ? 'whole train' : V.name.toLowerCase(), many = vn + (vn.endsWith('s') ? 'es' : 's');
  rows.push(['⚖️', 'Bridge weight: ' + (w < 0.95 ? 'less than one ' + vn : n === 1 ? 'about one ' + vn : 'about ' + n + ' ' + many), 'Every beam has to hold up its own weight too.']);
  rows.push(['🪙', 'Cost: ' + cost(game.design).toLocaleString() + ' coins', game.design.length + (game.design.length === 1 ? ' beam' : ' beams')]);
  const sf = h.sf;
  if (state === 'blocked' && !h.first) rows.push(['⛵', 'The boat could not pass', 'A drawbridge has to lift all the way out of the boat lane.']);
  else if (state === 'bent' && !h.first) rows.push(['🛡️', 'Strong enough, but too bendy', 'A bridge must be strong AND stiff.']);
  else if (h.first || state === 'fell') rows.push(['🛡️', 'Safety factor: less than 1', h.first ? 'A beam snapped, so the load was more than it could hold.' : 'The bridge did not hold the road up.']);
  else if (!h.pull && !h.push) rows.push(['🛡️', 'Safety factor: very high', 'The bolts in the rock did all the work.']);
  else rows.push(['🛡️', 'Safety factor: ' + (sf >= 9 ? 'more than 9' : sf.toFixed(1)), 'It could hold about ' + (sf >= 9 ? '9' : sf.toFixed(1)) + ' times this much before a beam snaps. ' + (sf < 1.5 ? 'Just barely! Real engineers add extra strength, just in case.' : sf > 4 ? 'Very safe! Maybe it could use fewer beams.' : 'Strong and safe!')]);
  game.report = { pull: h.pull ? h.pull.i : -1, push: h.push ? h.push.i : -1, first: h.first ? h.first.i : -1, firstPull: h.first ? h.first.force >= 0 : false, firstM: h.first ? h.first.m : '' };
  return '<h3>📋 Engineer\'s report</h3>' + rows.map(r => '<div class="r"><b>' + r[0] + '</b><span>' + r[1] + '<small>' + r[2] + '</small></span></div>').join('');
}
// back to building, with Rivet pointing at one beam
function showBeam(i, pull, msg) { stopTest(); if (i >= 0 && game.design[i]) { game.hl = { i, pull }; drawDesign(game.design); } say(msg, 7000); sfx.place('wood'); }
function advice(pull, m) {
  if (pull && m === 'concrete') return 'Concrete cracks when it is pulled. Use reinforced concrete here' + (L.mats.includes('wood') ? ', or wood' : '') + '.';
  const strong = L.mats.includes('steel') ? ', or use steel' : '';
  return 'This beam was ' + (pull ? 'pulled' : 'pushed') + ' too hard. Add a triangle here to share the ' + (pull ? 'pull' : 'push') + strong + '.';
}
// the 🦫 hint: Rivet runs a quiet test of your bridge and points at the beam that needs help
function hint() {
  if (!game.design.length) { say('Start at a red bolt and drag to lay a beam. Road is what the wheels drive on.', 5000); return; }
  const r = runTest(L, game.design), h = hardest(r.sim);
  if (h.first) { game.hl = { i: h.first.i, pull: h.first.force >= 0 }; drawDesign(game.design); say(advice(game.hl.pull, h.first.m), 7000); }
  else if (r.state === 'won') { const b = h.pull && (!h.push || h.pull.pullMax >= h.push.pushMax) ? h.pull : h.push; if (b) { game.hl = { i: b.i, pull: b === h.pull }; drawDesign(game.design); } say(L.budget && cost(game.design) > L.budget * 0.8 ? 'It will make it! This beam works the hardest. To save coins, take away beams that only glow green.' : 'It will make it! Tap Test and watch.', 7000); }
  else if (r.state === 'blocked') say('The bridge will not lift out of the boat lane. Leave a gap at the far side, and add a piston from the low bolt.', 7000);
  else if (r.state === 'bent') say('Strong, but too bendy for a train. Make it stiffer: taller triangles, or steel.', 7000);
  else if (r.state === 'fell') say('The road has a gap or it droops down. Make the road go all the way across, and hold it up.', 7000);
  else say('The road is too bumpy or too steep. Make it smooth and flat from side to side.', 7000);
  game.hints = (game.hints || 0) + 1; award('hint');
}

function finish(state) {
  sfx.engine(false);
  const c = cost(game.design), won = state === 'won';
  const stars = won && !L.sandbox ? starsFor(c) : 0;
  if (won) { sfx.win(); confetti(); }
  const finale = won && LI === LEVELS.length - 1;
  if (finale) { [0, 500, 1000, 1500].forEach(d => setTimeout(confetti, d)); [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, k) => tone(f, 0.35, 0.1, 'triangle', 0.6 + k * 0.16)); }
  $('resT').textContent = won ? (LI === LEVELS.length - 1 ? 'You are a real engineer!' : 'It made it across!') : state === 'fell' ? 'Splash! The bridge broke.' : state === 'bent' ? 'The track bent too much!' : state === 'blocked' ? 'The boat could not get through!' : 'The ' + VEHICLES[L.vehicle].name.toLowerCase() + ' got stuck.';
  $('resS').textContent = won ? (L.sandbox ? '🏆' : '⭐'.repeat(stars) + '☆'.repeat(3 - stars)) : '🔧';
  $('resF').innerHTML = finale ? certificate() + '💡 ' + L.fact : won ? '💡 ' + L.fact + (!L.sandbox && stars < 3 ? '<br><br>🪙 ' + (stars < 2 ? 'It cost ' + c.toLocaleString() + ' coins. Under ' + L.budget.toLocaleString() + ' gets 2 stars.' : 'Make it cost ' + Math.floor(L.budget * 0.8).toLocaleString() + ' coins or less for 3 stars!') : '') :
    state === 'fell' ? 'Look at the beams that turned red and snapped. Add triangles there, or use a stronger material.' :
    state === 'blocked' ? 'The bridge did not lift out of the blue boat lane, so the boat waited. Leave a gap at the far side so it can lift, and push it up with a piston from the low bolt.' :
    state === 'bent' ? 'The train stopped to stay safe. Make the bridge stiffer: taller triangles, or steel instead of wood. Steel bends much less than wood.' : 'Make the road smooth from one side to the other, with no big bumps or gaps.';
  $('report').innerHTML = (game.sim ? reportHTML(game.sim, state) : '') + (LI >= 0 ? challengesHTML(won) : '');
  const B = $('resB'); B.innerHTML = '';
  const btn = (t, cls, fn) => { const b = document.createElement('button'); b.className = 'btn ' + cls; b.innerHTML = t; b.addEventListener('click', fn); B.appendChild(b); };
  btn('🔧 Build', 'alt', stopTest);
  const R = game.report;
  if (game.sim && game.sim.broke && game.rec.length > 10) btn('🎬 Slow motion', 'alt', startReplay);
  if (R && R.first >= 0) btn('👀 Show me', 'alt', () => showBeam(R.first, R.firstPull, advice(R.firstPull, R.firstM)));
  else if (R && (R.pull >= 0 || R.push >= 0)) { const ps = game.sim.beams[R.pull], pp = game.sim.beams[R.push], usePull = ps && (!pp || ps.pullMax >= pp.pushMax); btn('👀 Hardest beam', 'alt', () => showBeam(usePull ? R.pull : R.push, usePull, 'This beam worked the hardest. It was ' + (usePull ? 'pulled' : 'pushed') + '.')); }
  if (won) btn('📸 Keep it', 'alt', () => { $('result').classList.add('hide'); keepAsk(); });
  if (won && L.sandbox) btn('🔧 Build more', 'big go', stopTest);
  else if (won) btn(LI < LEVELS.length - 1 ? 'Next ▶' : '🏠 Menu', 'big go', () => { if (LI < LEVELS.length - 1) startLevel(LI + 1); else home(); });
  else btn('🔧 Fix it', 'big go', stopTest);
  $('result').classList.remove('hide');
}
function challengesHTML(won) {
  const B = S.best[LI] || {}, st = S.stars[LI] || 0, n = game.design.length, idea = L.idea.length;
  const row = (done, icon, text) => '<div class="r"><b>' + (done ? '✅' : '⬜') + '</b><span>' + icon + ' ' + text + '</span></div>';
  return '<h3 style="margin-top:8px">🎯 Challenges</h3>' +
    row(st === 3, '⭐⭐⭐', 'Build it for ' + Math.floor(L.budget * 0.8).toLocaleString() + ' coins or less') +
    row(B.beams < idea, '🔢', 'Use fewer beams than the 💡 idea (' + idea + ')' + (won ? '. This one has ' + n + '.' : '')) +
    row(!!B.load, '🛑', 'Pass a load test (turn on 🛑 before you test)');
}
// the grand finale: a certificate for finishing the last level
function certificate() {
  const n = Object.keys(S.stars).filter(k => S.stars[k] > 0).length, b = Object.keys(S.badges).filter(k => BADGES.some(x => x[0] === k)).length;
  return '<div class="cert"><b>🎓 Little Engineer Certificate</b>You built bridges over rivers, valleys and harbors: trusses, arches, cables, train bridges, concrete and drawbridges.<br><span>' + n + ' of ' + LEVELS.length + ' levels with stars · ' + b + ' badges</span></div>';
}
function starsFor(c) { return c <= L.budget * 0.8 ? 3 : c <= L.budget ? 2 : 1; }
// the stars are saved the moment the vehicle crosses, even if the player leaves before the card shows
function recordWin() {
  award('cross');
  if (game.mirror) award('mirror');
  if (game.load) award('load');
  if (triangles(game.design) >= 10) award('triangles');
  if (L.train) award('train'); if (L.lane) award('boat'); if (game.design.some(b => b[4] === 'rcc')) award('concrete');
  if (LI < 0) { award('canyon'); return; }
  const st = starsFor(cost(game.design)); if (st > (S.stars[LI] || 0)) { S.stars[LI] = st; }
  if (st === 3) award('coins');
  const B = S.best[LI] || {}; B.beams = Math.min(B.beams || 9999, game.design.length); if (game.load) B.load = true; S.best[LI] = B; save();
  if (B.beams < L.idea.length) award('fewer');
  if (L.draw) award('draw');
  if (LEVELS.every((lv, i) => S.stars[i])) award('grand');
  Object.keys(WORLDS).forEach(w => { if (LEVELS.every((lv, i) => (lv.world || 'river') !== w || S.stars[i])) award('world-' + w); });
}
// how many triangles are in a bridge: three joints that are all joined to each other
function triangles(d) {
  const k = (x, y) => x.toFixed(2) + ',' + y.toFixed(2), adj = new Map(), add = (a, b) => { if (!adj.has(a)) adj.set(a, new Set()); adj.get(a).add(b); };
  d.forEach(b => { const p = k(b[0], b[1]), q = k(b[2], b[3]); add(p, q); add(q, p); });
  let n = 0; const keys = [...adj.keys()];
  keys.forEach(a => adj.get(a).forEach(b => { if (b <= a) return; adj.get(b).forEach(c => { if (c <= b) return; if (adj.get(a).has(c)) n++; }); }));
  return n;
}

/* ----------------------------- badges -----------------------------
   Little rewards for trying things, saved in this browser (badges). */
const BADGES = [
  ['cross', '🌉', 'First Crossing', 'Get across on any bridge.'],
  ['snap', '💥', 'Snap!', 'Break a bridge. Engineers learn from every test!'],
  ['xray', '🩻', 'X-ray Eyes', 'Use the Force X-ray in a test.'],
  ['replay', '🎬', 'Slow Motion', 'Watch a break in slow motion.'],
  ['hint', '🦫', 'Ask Rivet', 'Ask Rivet the beaver for a hint.'],
  ['mirror', '🦋', 'Symmetry', 'Cross with the Mirror on.'],
  ['triangles', '🔺', 'Triangle Fan', 'Cross on a bridge with 10 or more triangles.'],
  ['coins', '🪙', 'Money Saver', 'Get 3 stars on a level.'],
  ['fewer', '🔢', 'Fewer Beams', 'Cross with fewer beams than the 💡 idea bridge.'],
  ['load', '🛑', 'Load Tester', 'Pass a load test.'],
  ['train', '🚂', 'All Aboard', 'Get a train across.'],
  ['concrete', '🔗', 'Steel Inside', 'Cross on a bridge with reinforced concrete.'],
  ['boat', '⛵', 'Clearance', 'Cross while a boat sails under.'],
  ['draw', '🏰', 'Up and Down', 'Get across a drawbridge after the boat.'],
  ['canyon', '🏜️', 'My Own Canyon', 'Cross a canyon you made.'],
  ['album', '📸', 'Collector', 'Keep 3 bridges in My Bridges.'],
  ['world-river', '🌊', 'River Master', 'Earn stars on every River Canyon level.'],
  ['world-rail', '🚃', 'Rail Master', 'Earn stars on every Rail Valley level.'],
  ['world-stone', '🏛️', 'Concrete Master', 'Earn stars on every Concrete Hills level.'],
  ['world-harbor', '🌉', 'Harbor Master', 'Earn stars on every Boat Harbor level.'],
  ['world-moving', '🔧', 'Moving Master', 'Earn stars on every Moving Bridges level.'],
  ['grand', '🎓', 'Real Engineer', 'Earn stars on every level.']
];
const badgeQ = [];
function award(id) {
  if (S.badges[id]) return; const b = BADGES.find(x => x[0] === id); if (!b) return;
  S.badges[id] = Date.now(); save(); badgeQ.push(b); if (badgeQ.length === 1) showBadge();
}
function showBadge() {
  const b = badgeQ[0]; if (!b) return;
  const el = $('badgePop'); el.innerHTML = '<b>' + b[1] + '</b><span>New badge!<br>' + b[2] + '</span>'; el.classList.add('show');
  tone(880, 0.2, 0.1, 'triangle'); tone(1320, 0.3, 0.1, 'triangle', 0.12);
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => { badgeQ.shift(); showBadge(); }, 400); }, 2600);
}
function showBadges() {
  const box = $('badgeList'); box.innerHTML = '';
  BADGES.forEach(([id, icon, name, how]) => { const d = document.createElement('div'); d.className = 'bg' + (S.badges[id] ? ' got' : ''); d.innerHTML = '<b>' + icon + '</b><strong></strong><small></small>'; d.querySelector('strong').textContent = name; d.querySelector('small').textContent = how; box.appendChild(d); });
  $('badgeCount').textContent = Object.keys(S.badges).filter(k => BADGES.some(b => b[0] === k)).length + ' of ' + BADGES.length;
  $('badges').classList.remove('hide');
}
$('badgesBack').addEventListener('click', () => $('badges').classList.add('hide'));
function home() { lightsFor(false); clearStubs(); $('slowmo').classList.add('hide'); game.state = 'title'; sfx.engine(false); ['hud', 'tools', 'legend', 'say', 'result', 'canyon', 'keep', 'album', 'badges'].forEach(id => $(id).classList.add('hide')); $('title').classList.remove('hide'); drawLevels(); }
function unlocked(i) { const u = LEVELS[i].unlock; return i === 0 || (S.stars[u != null ? u : i - 1] || 0) > 0 || (S.stars[i] || 0) > 0; }
function drawLevels() {
  const box = $('levels'); box.innerHTML = '';
  let world = null;
  LEVELS.forEach((lv, i) => {
    const wk = lv.world || 'river';
    if (wk !== world) { world = wk; const h = document.createElement('div'); h.className = 'wh'; h.textContent = WORLDS[wk].icon + ' ' + WORLDS[wk].name + (!unlocked(i) && lv.unlock != null ? ' · win level ' + (lv.unlock + 1) + ' to open' : ''); box.appendChild(h); }
    const b = document.createElement('button'), st = S.stars[i] || 0, open = unlocked(i);
    b.className = 'lv' + (open ? '' : ' locked'); b.dataset.i = i;
    b.innerHTML = '<b>' + (open ? lv.icon : '🔒') + '</b>' + (i + 1) + '. ' + lv.name + '<span class="st">' + (st ? '⭐'.repeat(st) + '☆'.repeat(3 - st) : open ? 'Ready!' : '') + '</span>' + (S.best[i] && (S.best[i].beams < lv.idea.length || S.best[i].load) ? '<span class="ch">' + (S.best[i].beams < lv.idea.length ? '🔢' : '') + (S.best[i].load ? '🛑' : '') + '</span>' : '');
    b.addEventListener('click', () => { if (open) startLevel(i); });
    box.appendChild(b);
  });
  let next = 0; while (next < LEVELS.length - 1 && (S.stars[next] || !unlocked(next))) next++; if (!unlocked(next)) next = 0;
  $('bPlay').textContent = S.stars[0] ? '🔧 BUILD Level ' + (next + 1) : '🔧 BUILD';
  $('bPlay').onclick = () => startLevel(next);
  $('bSand').onclick = () => startLevel(-1);
  $('bAlbum').innerHTML = '📸 My Bridges' + (S.album.length ? ' (' + S.album.length + ')' : '');
  $('bAlbum').onclick = showAlbum;
  $('bBadges').innerHTML = '🏅 Badges (' + Object.keys(S.badges).filter(k => BADGES.some(b => b[0] === k)).length + '/' + BADGES.length + ')';
  $('bBadges').onclick = showBadges;
}

/* ----------------------------- My Canyon: change the canyon while you build ----------------------------- */
function drawCanyon() {
  const c = S.sandbox.cfg, el = $('canyon');
  const tog = (k, icon, name) => '<button class="cb' + (c[k] ? ' on' : '') + '" data-k="' + k + '">' + icon + ' ' + name + '</button>';
  el.innerHTML = '<div class="ch">⚙️ My Canyon</div>' +
    '<div class="crow"><button class="cb sq" data-gap="-1">−</button><b id="gapV">' + c.gap + ' m gap</b><button class="cb sq" data-gap="1">+</button></div>' +
    '<div class="crow">' + tog('pier', '🪨', 'Pier') + tog('towers', '🗼', 'Towers') + tog('low', '⬇️', 'Low bolts') + tog('boat', '⛵', 'Boats') + '</div>' +
    '<div class="crow">' + SKIES.map(k => '<button class="cb' + (c.sky === k ? ' on' : '') + '" data-sky="' + k + '">' + { day: '☀️ Day', sunset: '🌅 Sunset', rain: '🌧️ Rain', dusk: '🌙 Evening' }[k] + '</button>').join('') + '</div>' +
    '<div class="crow">' + Object.keys(VEHICLES).filter(k => !VEHICLES[k].part || k === 'loco').map(k => '<button class="cb' + (c.vehicle === k ? ' on' : '') + '" data-v="' + k + '">' + VEHICLES[k].name + '</button>').join('') + '</div>';
  el.querySelectorAll('button').forEach(b => b.addEventListener('click', (e) => {
    e.stopPropagation(); audio();
    if (b.dataset.gap) c.gap = Math.max(4, Math.min(20, c.gap + +b.dataset.gap));
    if (b.dataset.k) c[b.dataset.k] = !c[b.dataset.k];
    if (b.dataset.v) c.vehicle = b.dataset.v;
    if (b.dataset.sky) c.sky = b.dataset.sky;
    save(); remakeCanyon(); drawCanyon(); sfx.place('wood');
  }));
}
function remakeCanyon() {
  L = makeCanyon(S.sandbox.cfg);
  if (L.lane) { const keep = game.design.filter(b => !canPlace(L, [], b)); if (keep.length !== game.design.length) { setDesign(keep); say('Beams in the boat lane were moved out of the way. Undo brings them back.'); } } buildLand(); buildVehicle(); drawDesign(game.design); resetVehicle(); lvlTitle(); hud(); fitCamera(); setView(VIEW.zoom, VIEW.px, VIEW.py);
}

/* ----------------------------- My Bridges: keep a bridge with a little picture of it ----------------------------- */
const NAME_WORDS = ['Mighty', 'Super', 'Tough', 'Happy', 'Speedy', 'Giant', 'Brave', 'Sunny', 'Clever', 'Strong', 'Zippy', 'Grand'];
function bridgeName() {
  const n = {}; game.design.forEach(b => { if (b[4] !== 'road') n[b[4]] = (n[b[4]] || 0) + beamLen(b); });
  const m = Object.keys(n).sort((a, b) => n[b] - n[a])[0];
  return NAME_WORDS[Math.floor(Math.random() * NAME_WORDS.length)] + ' ' + (m ? MATERIALS[m].name + ' ' : '') + 'Bridge';
}
function thumbnail() {
  try {
    renderer.render(scene, camera);
    const c = document.createElement('canvas'), w = 192, h = 120; c.width = w; c.height = h; const g = c.getContext('2d');
    const sw = canvas.width, sh = canvas.height, r = Math.min(sw / w, sh / h), cw = w * r * 0.8, ch = h * r * 0.8;
    g.drawImage(canvas, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, w, h);
    return c.toDataURL('image/jpeg', 0.72);
  } catch (e) { return ''; }
}
let keepPic = '';
function keepAsk() {
  if (!game.design.length) { say('Build a bridge first, then keep it.'); sfx.no(); return; }
  if (S.album.length >= 40) { say('My Bridges is full. Take one out to make room.', 5000); return; }
  if (game.state === 'build') snapCamera();
  keepPic = thumbnail();
  $('keepPic').src = keepPic || ''; $('keepPic').classList.toggle('hide', !keepPic);
  $('keepName').value = bridgeName(); $('keep').classList.remove('hide');
}
function keepIt() {
  const name = ($('keepName').value || '').trim().slice(0, 40) || bridgeName();
  S.album.unshift({ name, lv: LI, cfg: LI < 0 ? Object.assign({}, S.sandbox.cfg) : undefined, design: game.design.map(b => b.slice()), cost: cost(game.design), when: Date.now(), thumb: keepPic });
  save(); $('keep').classList.add('hide'); sfx.win(); toast('📸 Kept!'); if (S.album.length >= 3) award('album'); say('"' + name + '" is in My Bridges now.');
}
$('keepGo').addEventListener('click', keepIt);
$('keepNo').addEventListener('click', () => $('keep').classList.add('hide'));
$('keepName').addEventListener('keydown', (e) => { if (e.key === 'Enter') keepIt(); });
function showAlbum() {
  const box = $('albumList'); box.innerHTML = '';
  if (!S.album.length) box.innerHTML = '<div class="fact">No bridges yet. Build one, then tap 📸 Keep.</div>';
  S.album.forEach((it, k) => {
    const lvName = it.lv < 0 ? '🏜️ My Canyon' : (LEVELS[it.lv] ? LEVELS[it.lv].icon + ' ' + LEVELS[it.lv].name : '');
    const d = document.createElement('div'); d.className = 'ab';
    d.innerHTML = (it.thumb ? '<img src="' + it.thumb + '" alt="">' : '<div class="noimg">🌉</div>') + '<b></b><small>' + lvName + ' · 🪙 ' + (it.cost || 0).toLocaleString() + '</small><button class="del" aria-label="Take out">🗑️</button>';
    d.querySelector('b').textContent = it.name;
    d.addEventListener('click', () => openKept(it));
    const del = d.querySelector('.del');
    del.addEventListener('click', (e) => { e.stopPropagation(); if (del.dataset.sure) { S.album.splice(k, 1); save(); showAlbum(); } else { del.dataset.sure = 1; del.textContent = 'Take out?'; del.classList.add('sure'); } });
    box.appendChild(d);
  });
  $('album').classList.remove('hide');
}
function openKept(it) {
  $('album').classList.add('hide');
  if (it.lv < 0) { S.sandbox.cfg = Object.assign({}, CANYON, it.cfg || {}); startLevel(-1); }
  else if (LEVELS[it.lv]) startLevel(it.lv); else return;
  setDesign(it.design.filter(b => !canPlace(L, [], b)).map(b => b.slice())); say('Here is "' + it.name + '". Tap Test to drive across!', 4000);
}
$('albumBack').addEventListener('click', () => $('album').classList.add('hide'));
let sayT = null;
function say(t, ms) { const el = $('say'); $('sayT').textContent = t; el.classList.remove('hide'); el.style.opacity = 1; clearTimeout(sayT); sayT = setTimeout(() => { el.style.opacity = 0; }, ms || 3200); }
let toastT = null;
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 1400); }
$('bFit').addEventListener('click', (e) => { e.stopPropagation(); setView(1, 0, 0); });
$('bHome').addEventListener('click', (e) => { e.stopPropagation(); home(); });
$('bSnd').addEventListener('click', (e) => { e.stopPropagation(); S.sound = !S.sound; save(); $('bSnd').textContent = S.sound ? '🔊' : '🔇'; audio(); });
$('bSnd').textContent = S.sound ? '🔊' : '🔇';

/* ----------------------------- sound ----------------------------- */
const AC = window.AudioContext || window.webkitAudioContext;
let ac = null, motor = null;
function audio() {
  if (!AC) return;
  if (!ac) { ac = new AC(); const m = ac.createGain(); m.gain.value = 0.8; m.connect(ac.destination); ac.master = m; const len = ac.sampleRate, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; ac.noise = buf; }
  if (ac.state === 'suspended') ac.resume();
}
function tone(f, dur, vol, type, delay, f2) {
  if (!ac || !S.sound) return;
  const t = ac.currentTime + (delay || 0); let o;
  if (type === 'noise') { o = ac.createBufferSource(); o.buffer = ac.noise; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(f, t); bp.frequency.exponentialRampToValueAtTime(f2 || f, t + dur); bp.Q.value = 2; o.connect(bp); o.out = bp; }
  else { o = ac.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); o.out = o; }
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  o.out.connect(g); g.connect(ac.master); o.start(t); o.stop(t + dur + 0.05);
}
const sfx = {
  place: (m) => m === 'steel' ? (tone(900, 0.25, 0.12, 'triangle'), tone(1400, 0.2, 0.06, 'square', 0.02)) : m === 'cable' ? tone(500, 0.2, 0.1, 'sawtooth', 0, 900) : (tone(220, 0.12, 0.25, 'triangle'), tone(700, 0.06, 0.12, 'noise')),
  erase: () => tone(600, 0.15, 0.1, 'sine', 0, 300),
  no: () => tone(180, 0.2, 0.15, 'square'),
  snap: () => { tone(1800, 0.15, 0.3, 'noise', 0, 300); tone(120, 0.3, 0.25, 'sine', 0, 50); },
  splash: () => tone(900, 1.0, 0.3, 'noise', 0, 150),
  horn: () => { tone(311, 0.7, 0.09, 'sawtooth'); tone(370, 0.7, 0.07, 'sawtooth'); },
  plop: () => { tone(500 + Math.random() * 300, 0.12, 0.12, 'sine', 0, 180); tone(1200, 0.25, 0.05, 'noise', 0.02, 400); },
  creak: () => tone(140 + Math.random() * 60, 0.35, 0.06, 'sawtooth', 0, 90),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.5, 0.12, 'triangle', i * 0.1)),
  engine: (on) => {
    if (!ac) return;
    if (on && S.sound && !motor) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 60; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300; const g = ac.createGain(); g.gain.value = 0.05; o.connect(lp); lp.connect(g); g.connect(ac.master); o.start(); motor = { o, g }; }
    if (!on && motor) { motor.g.gain.setTargetAtTime(0, ac.currentTime, 0.05); const m = motor; setTimeout(() => m.o.stop(), 300); motor = null; }
  }
};

/* ----------------------------- splashes and confetti ----------------------------- */
const NP = 400, pPos = new Float32Array(NP * 3), pVel = [], pLife = new Float32Array(NP), pCol = new Float32Array(NP * 3);
for (let i = 0; i < NP; i++) { pVel.push(new THREE.Vector3()); pPos[i * 3 + 1] = -999; }
const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
const parts = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.25, vertexColors: true })); parts.frustumCulled = false; scene.add(parts);
let pNext = 0;
function burst(x, y, z, n, col, sp, up) { for (let k = 0; k < n; k++) { const i = pNext; pNext = (pNext + 1) % NP; pPos.set([x, y, z], i * 3); pVel[i].set(rnd(-1, 1) * sp, rnd(0.3, 1) * (up || sp), rnd(-1, 1) * sp); pLife[i] = rnd(0.8, 1.6); const c = new THREE.Color(Array.isArray(col) ? col[Math.floor(Math.random() * col.length)] : col); pCol.set([c.r, c.g, c.b], i * 3); } }
function confetti() { for (let k = 0; k < 6; k++) burst(game.sim ? game.sim.finishX + rnd(-2, 2) : 0, 2 + rnd(0, 2), rnd(-1, 1), 30, [0xe0402a, 0xffc21a, 0x2fb04a, 0x1e6ad8, 0xff6ad0], 3, 7); }

/* ----------------------------- camera ----------------------------- */
const camBase = { pos: new THREE.Vector3(4, 4, 30), look: new THREE.Vector3(4, 0, 0) }, camNow = { pos: new THREE.Vector3(4, 4, 30), look: new THREE.Vector3(4, 0, 0) }, camT = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
function snapCamera() { const T = camGoal(); camNow.pos.copy(T.pos); camNow.look.copy(T.look); camera.position.copy(camNow.pos); camera.lookAt(camNow.look); }
// where the camera wants to be: riding along with the vehicle, close to the break in a replay, or showing the whole bridge
function camGoal() {
  const s = game.sim;
  if (game.state === 'replay' && game.replay) { const f = game.replay.focus; camT.pos.set(f[0] + 1.5, f[1] + 1.3, 12); camT.look.set(f[0], f[1] - 0.5, 0); return camT; }
  if (game.state === 'test' && s && S.follow) { const c = s.car, x = (c.rear.x + c.front.x) / 2, y = Math.max(-2.5, (c.rear.y + c.front.y) / 2); camT.pos.set(x - 2.5, y + 3.6, 14); camT.look.set(x + 1.2, y + 0.2, 0); return camT; }
  camT.look.set(camBase.look.x + VIEW.px, camBase.look.y + VIEW.py, camBase.look.z);
  camT.pos.copy(camBase.pos).sub(camBase.look).multiplyScalar(VIEW.zoom).add(camT.look);
  return camT;
}
function fitCamera() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h;
  if (!L) { camera.updateProjectionMatrix(); snapCamera(); return; }
  // frame the gap(s), the towers and a little land on each side
  const x0 = L.ground[0][1] - 4, x1 = L.ground[L.ground.length - 1][0] + 4;
  const ys = anchorList(L).map(a => a[1]).concat([0, -3.6], L.lane ? [L.lane[2] + 2] : [], L.draw ? [5] : []), y0 = Math.min(...ys) - 1, y1 = Math.max(...ys, 2) + 2.2;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, halfW = (x1 - x0) / 2, halfH = (y1 - y0) / 2, fov = camera.fov * Math.PI / 180;
  const extra = w < h ? 1.1 : 1.0;
  const dist = Math.max(halfH * 1.35, halfW / camera.aspect * 1.08) / Math.tan(fov / 2) * extra;
  camBase.pos.set(cx, cy + dist * 0.18, dist); camBase.look.set(cx, cy - 0.4, 0); camera.updateProjectionMatrix();
  if (game.state !== 'test' && game.state !== 'replay') snapCamera();
  sun.target.position.set(cx, 0, 0); sun.position.set(cx + SKY.sunPos[0], SKY.sunPos[1], SKY.sunPos[2]);
}
addEventListener('resize', fitCamera);

/* ----------------------------- each frame ----------------------------- */
let last = performance.now(), creakT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(1 / 20, (now - last) / 1000); last = now;
  water.material.uniforms.t.value = now * 0.001;
  stepRain(dt); stepBoat(dt, now);
  clouds.forEach((c, i) => { c.position.x += dt * (0.4 + i * 0.05); if (c.position.x > 110) c.position.x = -90; });
  if (land.userData.flag) land.userData.flag.rotation.y = Math.sin(now * 0.004) * 0.25;
  // building: show the beam being dragged
  if (game.state === 'build' && game.drag) {
    const { from, to } = game.drag, b = [from[0], from[1], to[0], to[1], game.mat], ok = !canPlace(L, game.design, b) && beamLen(b) > GRID * 0.9;
    Object.entries(ghosts).forEach(([m, g]) => { g.visible = m === game.mat; });
    const ghost = ghosts[game.mat]; ghost.children.forEach(c => { c.material = ok ? ghostOk : ghostBad; c.castShadow = false; }); placeBeam(ghost, from[0], from[1], to[0], to[1]);
    const len = Math.hypot(to[0] - from[0], to[1] - from[1]), sp = new THREE.Vector3((from[0] + to[0]) / 2, Math.max(from[1], to[1]) + 0.5, 0).project(camera);
    lenTag.style.display = 'block'; lenTag.style.left = ((sp.x + 1) / 2 * innerWidth) + 'px'; lenTag.style.top = ((1 - sp.y) / 2 * innerHeight) + 'px'; lenTag.style.background = ok ? '#23963a' : '#c8321e';
    lenTag.textContent = len.toFixed(1) + ' m · 🪙 ' + Math.round(len * MATERIALS[game.mat].cost);
  } else { Object.values(ghosts).forEach(g => { g.visible = false; }); lenTag.style.display = 'none'; }
  // gently pulse the joints you can build from
  if (game.state === 'build') boltMeshes.forEach(b => b.scale.setScalar(1 + 0.08 * Math.sin(now * 0.006)));
  mirrorLine.visible = game.state === 'build' && game.mirror; if (mirrorLine.visible) mirrorLine.position.x = mirrorX();
  if (hlMesh) { hlMesh.visible = game.state === 'build'; hlMat.opacity = 0.25 + 0.2 * Math.sin(now * 0.008); }
  // testing: step the physics, record a snapshot (for the replay), and draw it
  if (game.state === 'test' && game.sim) {
    const s = game.sim; game.acc += dt;
    let n = 0;
    while (game.acc >= STEP && n < 40) { game.acc -= STEP; s.step(); n++; }
    const snap = snapshot(s); if (game.rec.length < 4000) game.rec.push(snap);
    drawSnap(s, snap, now);
    while (game.evI < s.events.length) playEvent(s, s.events[game.evI++]);
    if (L.draw) { const D = L.draw, ph = s.t >= D.go ? 4 : s.t >= D.down[0] ? 3 : s.t >= D.boat - 1.5 ? 2 : s.t >= D.up[0] ? 1 : 0;
      if (ph > game.phase && s.state === 'running') { game.phase = ph; say(['', '⬆️ Up it goes! The piston pushes the bridge up.', '⛵ Here comes the tall boat!', '⬇️ Now the bridge comes back down.', '🚦 Green light. Go!'][ph], 2600); if (ph === 2) { tone(196, 0.6, 0.1, 'sawtooth'); tone(247, 0.6, 0.08, 'sawtooth'); } if (ph === 4) sfx.engine(true); } }
    if (s.hold > 0 && !game.loadSaid) { game.loadSaid = true; say('🛑 Load test: waiting in the middle for ' + LOAD_WAIT + ' seconds...', LOAD_WAIT * 1000); }
    creakT -= dt; if (s.state === 'running' && s.maxStress > 0.7 && creakT <= 0) { sfx.creak(); creakT = 0.6; }
    if (s.state !== 'running') {
      if (!game.resultT) { game.resultT = now; sfx.engine(false); if (s.state === 'won') recordWin(); else if (s.broke) award('snap'); }
      if (now - game.resultT > (s.state === 'won' ? 900 : 1800) && $('result').classList.contains('hide') && !game.shown) { game.shown = true; finish(s.state); }
    }
  }
  // the slow-motion replay of the moment it broke
  if (game.state === 'replay' && game.sim) {
    const s = game.sim, R = game.replay, t0 = R.t; R.t += dt * R.speed;
    while (R.k < game.rec.length - 1 && game.rec[R.k + 1].t <= R.t) R.k++;
    drawSnap(s, game.rec[R.k], now);
    s.events.forEach(e => { if (e.t > t0 && e.t <= R.t) playEvent(s, e); });
    if (R.t >= R.end || R.k >= game.rec.length - 1) endReplay();
  }
  // the camera glides to where the action is
  { const T = camGoal(); const k = game.state === 'build' || game.state === 'title' ? 1 : 1 - Math.exp(-dt * (game.state === 'replay' ? 2.5 : 3)); camNow.pos.lerp(T.pos, k); camNow.look.lerp(T.look, k); camera.position.copy(camNow.pos); camera.lookAt(camNow.look); }
  for (let i = 0; i < NP; i++) { if (pLife[i] <= 0) continue; pLife[i] -= dt; pVel[i].y -= 9 * dt; pPos[i * 3] += pVel[i].x * dt; pPos[i * 3 + 1] += pVel[i].y * dt; pPos[i * 3 + 2] += pVel[i].z * dt; if (pLife[i] <= 0) pPos[i * 3 + 1] = -999; }
  rings.forEach(r => { if (r.life <= 0) return; r.life -= dt * 0.8; const k = 1 - r.life; r.m.scale.setScalar(0.5 + k * 3); r.m.material.opacity = Math.max(0, r.life) * 0.7; if (r.life <= 0) r.m.position.y = -999; });
  pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
  renderer.render(scene, camera);
}

{ const el = document.getElementById('build'); if (el) el.textContent = 'Build ' + BUILD.n + ' · ' + BUILD.date; }
L = LEVELS[Math.min(S.last || 0, LEVELS.length - 1)]; LI = S.last || 0;
buildLand(); buildVehicle(); drawDesign(S.designs[LI] || L.idea); resetVehicle(); fitCamera(); drawLevels();
window.BRIDGE = { ok: true, BUILD, BADGES, game, S, VIEW, finish, showAlbum, keepIt, get boat() { return { on: boatG.visible, z: boatG.userData.z, top: boatG.visible ? new THREE.Box3().setFromObject(boatG).max.y : 0 }; }, get weather() { return { rain: rain.visible, lamps: lamps.filter(l => l.visible).length, sky: SKY === SKY_PRESETS.day ? 'day' : Object.keys(SKY_PRESETS).find(k => SKY_PRESETS[k] === SKY) }; }, LEVELS, startLevel, test, stopTest, addBeam, setDesign, home, get level() { return L; },
  _cam() { return { x: +camera.position.x.toFixed(2), y: +camera.position.y.toFixed(2), z: +camera.position.z.toFixed(2) }; },
  _project(x, y) { const v = new THREE.Vector3(x, y, 0).project(camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; } };
requestAnimationFrame((t) => { last = t; frame(t); });
