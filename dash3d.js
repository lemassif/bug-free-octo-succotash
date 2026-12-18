/* ================================================================
   CHANCE DASH: Chance running at super speed in a snowy world, with
   his own face.

   - Chance is one smooth body on a skeleton (a skinned mesh): his
     jacket, sleeves and pants bend at the shoulders, elbows, hips and
     knees like real clothes, and he moves like a person (hips twist,
     arms pump, he leans and banks into turns, breathes when he stands).
   - He runs at cartoon-speedster speed from the first step, with his
     legs whirling into a blurred wheel, and keeps getting faster.
   - Missions: find Christmas presents and bring them to the tree, find
     Easter eggs for the basket, collect coins and diamonds, catch the
     Gingerbread Man and a runaway reindeer, escape the giant snowman.
     An arrow points the way. Coins, gems and diamonds are everywhere.

   His face: picked from a photo on the iPad, cut into a circle, and
   kept in this browser only (localStorage). It is never uploaded.
   ================================================================ */
import * as THREE from './three.module.min.js';

const $ = (id) => document.getElementById(id);
const canvas = $('c');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { renderer = null; }
if (!renderer) { $('msg').textContent = 'Chance Dash needs a browser with 3D graphics (WebGL). Try Safari or Chrome.'; $('msg').classList.remove('hide'); throw new Error('no webgl'); }
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

/* ----------------------------- save ----------------------------- */
const KEY = 'arcade.dash.v1', FACEKEY = 'arcade.dash.face';
const S = Object.assign({ bestMph: 0, runs: 0, total: 0, sound: true, coins: 0, gems: 0, diamonds: 0, presents: 0, eggs: 0, missions: 0, mission: 0 }, (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } })());
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

/* ----------------------------- scene ----------------------------- */
const SKY = new THREE.Color(0xc4d2e2);
const scene = new THREE.Scene();
scene.background = SKY.clone();
scene.fog = new THREE.Fog(SKY.clone(), 50, 240);
const camera = new THREE.PerspectiveCamera(55, 1, 0.05, 700);
scene.add(new THREE.HemisphereLight(0xe8f0ff, 0x9aa3ad, 1.25));
const sun = new THREE.DirectionalLight(0xfff4e6, 1.7);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 80 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
// a soft sky for shiny things (coins, gems, diamonds) to reflect
(() => {
  const env = new THREE.Scene();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: {},
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 p; void main(){ float h = normalize(p).y; vec3 top = vec3(0.55, 0.68, 0.9), mid = vec3(1.4, 1.4, 1.45), low = vec3(0.75, 0.78, 0.8); gl_FragColor = vec4(h > 0.0 ? mix(mid, top, h) : mix(mid, low, -h), 1.0); }'
  }));
  env.add(sky);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, 0.04).texture; scene.environmentIntensity = 0.55; pm.dispose();
})();

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
function canvasTex(w, h, draw, rx, ry) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (rx) t.repeat.set(rx, ry);
  return t;
}
function speckle(g, w, h, n, colors, rmax) {
  for (let i = 0; i < n; i++) { g.fillStyle = colors[i % colors.length]; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, Math.random() * rmax, 0, 7); g.fill(); }
}
// the yard: snow with patches of green grass showing through, like his photo
const groundTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#f3f6fa'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * w, y = Math.random() * h, r = 18 + Math.random() * 60;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(92,128,62,.75)'); gr.addColorStop(.6, 'rgba(110,140,80,.45)'); gr.addColorStop(1, 'rgba(110,140,80,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r * 1.6, r * 0.7, Math.random() * 3, 0, 7); g.fill();
  }
  speckle(g, w, h, 1400, ['rgba(200,214,232,.5)', 'rgba(255,255,255,.9)', 'rgba(120,150,90,.25)'], 2.2);
  for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(170,182,200,.3)'; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 5, 9, Math.random() * 3, 0, 7); g.fill(); }
}, 40, 40);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

/* ---------------------------- scenery ---------------------------- */
const M = {
  pine: new THREE.MeshStandardMaterial({ color: 0x2b4a33, roughness: 0.9, flatShading: true }),
  snow: new THREE.MeshStandardMaterial({ color: 0xf6f8fc, roughness: 0.85, flatShading: true }),
  bark: new THREE.MeshStandardMaterial({ color: 0x4a3d34, roughness: 1 }),
  grayBark: new THREE.MeshStandardMaterial({ color: 0x5d5853, roughness: 1 }),
  wall: new THREE.MeshStandardMaterial({ color: 0xe9e6e0, roughness: 0.9 }),
  roof: new THREE.MeshStandardMaterial({ color: 0x33363c, roughness: 0.8 }),
  win: new THREE.MeshStandardMaterial({ color: 0x24303e, roughness: 0.3, emissive: 0x332a10, emissiveIntensity: 0.5 })
};
function inst(geo, mat, n) { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; }
const NP = 160, NB = 70;
const pineGeos = [
  [new THREE.CylinderGeometry(0.16, 0.22, 1.4, 7), 'bark', 0.7],
  [new THREE.ConeGeometry(1.6, 2.4, 8), 'pine', 2.0],
  [new THREE.ConeGeometry(1.25, 2.1, 8), 'pine', 3.1],
  [new THREE.ConeGeometry(0.85, 1.8, 8), 'pine', 4.1],
  [new THREE.ConeGeometry(0.5, 0.75, 8), 'snow', 4.75],
  [new THREE.CylinderGeometry(1.1, 1.58, 0.35, 8, 1, true), 'snow', 1.0]
].map(([g, m, y]) => [g.translate(0, y, 0), M[m]]);
const pineParts = pineGeos.map(([g, m]) => inst(g, m, NP));
const bareParts = [
  new THREE.CylinderGeometry(0.1, 0.22, 9, 6).translate(0, 4.5, 0),
  new THREE.CylinderGeometry(0.04, 0.08, 3, 5).translate(0, 1.5, 0).rotateZ(0.7).translate(0, 4.5, 0),
  new THREE.CylinderGeometry(0.04, 0.07, 2.4, 5).translate(0, 1.2, 0).rotateZ(-0.8).translate(0, 6, 0)
].map(g => inst(g, M.grayBark, NB));
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
const trees = [];
for (let i = 0; i < NP; i++) trees.push({ kind: 'pine', i, x: 0, z: 0, s: 1 });
for (let i = 0; i < NB; i++) trees.push({ kind: 'bare', i, x: 0, z: 0, s: 1 });
function setTree(t, x, z) {
  if (typeof buildings !== 'undefined') buildings.forEach(b => { const [lx, lz] = local(b, x, z); if (inside(b, lx, lz, 2)) { x += b.w + 4; } });
  t.x = x; t.z = z; t.s = rnd(0.7, 1.6); t.rot = rnd(0, 6.28);
  tmpQ.setFromAxisAngle(Y, t.rot); tmpS.setScalar(t.s); tmpP.set(x, 0, z);
  tmpM.compose(tmpP, tmpQ, tmpS);
  (t.kind === 'pine' ? pineParts : bareParts).forEach(m => { m.setMatrixAt(t.i, tmpM); m.instanceMatrix.needsUpdate = true; });
}
/* Buildings he can jump onto and run across: houses with a sloped
   roof, flat-roofed garages and shops, and tall towers with a ladder.
   Each one knows how high its roof is at any spot, so he can land on
   it, run over it and fall off the edge. */
const BMAT = {
  walls: [0xe9e6e0, 0xd9c8b0, 0xc8d4e0, 0xe0c8c0, 0xd0d8c8].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 })),
  trim: new THREE.MeshStandardMaterial({ color: 0x6a6f78, roughness: 0.8 }),
  door: new THREE.MeshStandardMaterial({ color: 0x7a3a22, roughness: 0.7 }),
  rail: new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 0.7, roughness: 0.4 })
};
function windowsOn(g, w, h, d, floors) {
  for (let f = 0; f < floors; f++) for (let k = 0; k < Math.max(1, Math.floor(w / 2.6)); k++) {
    const n = Math.max(1, Math.floor(w / 2.6)), x = (k - (n - 1) / 2) * (w / n), y = 1.6 + f * 3;
    [-1, 1].forEach(sd => { const wi = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.2, 0.1), M.win); wi.position.set(x, y, sd * (d / 2 + 0.02)); g.add(wi); });
  }
}
function building(kind) {
  const g = new THREE.Group(), wall = pick(BMAT.walls);
  let w, d, h, roofAt, ladder = null;
  if (kind === 'house') {
    w = rnd(7, 10); d = rnd(6, 8); h = rnd(3.2, 4.2);
    const rh = d * 0.36, hd = d / 2 + 0.35;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wall); body.position.y = h / 2; body.castShadow = body.receiveShadow = true; g.add(body);
    // the gable ends
    const gs = new THREE.Shape(); gs.moveTo(-d / 2, 0); gs.lineTo(d / 2, 0); gs.lineTo(0, rh); gs.lineTo(-d / 2, 0);
    const gg = new THREE.ExtrudeGeometry(gs, { depth: w, bevelEnabled: false }); gg.translate(0, 0, -w / 2); gg.rotateY(Math.PI / 2);
    const gable = new THREE.Mesh(gg, wall); gable.position.y = h; gable.castShadow = true; g.add(gable);
    // the roof: dark, with snow on top
    const rs = new THREE.Shape(); rs.moveTo(-hd, -0.15); rs.lineTo(hd, -0.15); rs.lineTo(0, rh + 0.12); rs.lineTo(-hd, -0.15);
    const rg = new THREE.ExtrudeGeometry(rs, { depth: w + 0.6, bevelEnabled: false }); rg.translate(0, 0, -(w + 0.6) / 2); rg.rotateY(Math.PI / 2);
    const roof = new THREE.Mesh(rg, M.roof); roof.position.y = h; roof.castShadow = true; g.add(roof);
    const snowRoof = new THREE.Mesh(rg, M.snow); snowRoof.scale.set(0.97, 1, 0.9); snowRoof.position.y = h + 0.1; g.add(snowRoof);
    roofAt = (lx, lz) => h + Math.max(0, rh * (1 - Math.abs(lz) / hd)) + 0.1;
    windowsOn(g, w, h, d, 1);
  } else if (kind === 'flat') {
    w = rnd(8, 12); d = rnd(6, 9); h = rnd(3, 4.2);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wall); body.position.y = h / 2; body.castShadow = body.receiveShadow = true; g.add(body);
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), M.snow); top.position.y = h + 0.06; top.receiveShadow = true; g.add(top);
    [[w, 0.35, 0.25, 0, d / 2], [w, 0.35, 0.25, 0, -d / 2], [0.25, 0.35, d, w / 2, 0], [0.25, 0.35, d, -w / 2, 0]].forEach(([a, b, c, x, z]) => { const r = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), BMAT.trim); r.position.set(x, h + 0.17, z); r.castShadow = true; g.add(r); });
    const door = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 0.1), BMAT.door); door.position.set(0, 1.2, d / 2 + 0.03); g.add(door);
    roofAt = () => h + 0.12;
  } else {
    // a tall tower with a ladder up the front, a flag and a water tank on top
    w = rnd(5, 6.5); d = rnd(5, 6.5); h = rnd(10, 13);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wall); body.position.y = h / 2; body.castShadow = body.receiveShadow = true; g.add(body);
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), M.snow); top.position.y = h + 0.06; g.add(top);
    [[w, 0.5, 0.2, 0, d / 2], [w, 0.5, 0.2, 0, -d / 2], [0.2, 0.5, d, w / 2, 0], [0.2, 0.5, d, -w / 2, 0]].forEach(([a, b, c, x, z]) => { const r = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), BMAT.trim); r.position.set(x, h + 0.25, z); g.add(r); });
    windowsOn(g, w, h, d, Math.floor(h / 3));
    const lad = new THREE.Group(); lad.position.set(0, 0, d / 2 + 0.18); g.add(lad);
    [-0.28, 0.28].forEach(x => { const r = new THREE.Mesh(new THREE.BoxGeometry(0.06, h + 1, 0.06), BMAT.rail); r.position.set(x, (h + 1) / 2, 0); lad.add(r); });
    for (let y = 0.3; y < h + 0.8; y += 0.35) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.56, 6), BMAT.rail); r.rotation.z = Math.PI / 2; r.position.y = y; lad.add(r); }
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1.6, 20), BMAT.trim); tank.position.set(-w / 4, h + 1.4, -d / 4); tank.castShadow = true; g.add(tank);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 6), BMAT.rail); l.position.set(-w / 4 + a * 0.6, h + 0.3, -d / 4 + b * 0.6); g.add(l); });
    const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3, 8), BMAT.rail); fp.position.set(w / 4, h + 1.5, d / 4); g.add(fp);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.6), new THREE.MeshStandardMaterial({ color: 0xd8262e, side: THREE.DoubleSide })); flag.position.set(w / 4 + 0.52, h + 2.6, d / 4); g.add(flag);
    roofAt = () => h + 0.12;
    ladder = { lx: 0, lz: d / 2 + 0.18 };
  }
  scene.add(g);
  return { g, kind, w, d, h, roofAt, ladder, rot: 0 };
}
const buildings = ['house', 'house', 'house', 'house', 'flat', 'flat', 'flat', 'tower', 'tower'].map(building);
const houses = buildings;              // older code calls them houses
// where a point is in a building's own frame
function local(b, x, z) { const c = Math.cos(b.rot), sn = Math.sin(b.rot), dx = x - b.g.position.x, dz = z - b.g.position.z; return [dx * c - dz * sn, dx * sn + dz * c]; }
function world(b, lx, lz) { const c = Math.cos(b.rot), sn = Math.sin(b.rot); return [b.g.position.x + lx * c + lz * sn, b.g.position.z - lx * sn + lz * c]; }
const inside = (b, lx, lz, m) => Math.abs(lx) < b.w / 2 + (m || 0) && Math.abs(lz) < b.d / 2 + (m || 0);
// the highest roof (or the ground) under a spot, no higher than he could step onto
function groundAt(x, z, y) {
  let best = 0;
  buildings.forEach(b => { const [lx, lz] = local(b, x, z); if (inside(b, lx, lz, 0.1)) { const r = b.roofAt(lx, lz); if (r <= y + 0.6 && r > best) best = r; } });
  return best;
}
// walls: if he is lower than the roof, he can't go through
function pushOutOfBuildings(o, y, pad) {
  buildings.forEach(b => {
    const [lx, lz] = local(b, o.x, o.z), hw = b.w / 2 + (pad || 0.25), hd = b.d / 2 + (pad || 0.25);
    if (Math.abs(lx) >= hw || Math.abs(lz) >= hd) return;
    if (y > b.roofAt(Math.max(-b.w / 2, Math.min(b.w / 2, lx)), Math.max(-b.d / 2, Math.min(b.d / 2, lz))) - 0.45) return;
    let nx = lx, nz = lz;
    if (hw - Math.abs(lx) < hd - Math.abs(lz)) nx = Math.sign(lx || 1) * hw; else nz = Math.sign(lz || 1) * hd;
    const [wx, wz] = world(b, nx, nz); o.x = wx; o.z = wz;
  });
}

/* Poles to climb: tall flagpoles and wooden utility poles. */
const PMAT = {
  white: new THREE.MeshStandardMaterial({ color: 0xf0f2f5, metalness: 0.4, roughness: 0.35 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: 1, roughness: 0.25 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x6a4a30, roughness: 0.95 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x9fd8ff, roughness: 0.2 })
};
const FLAGS = [0xd8262e, 0x2a6ad8, 0x1e8a3e, 0xffd34d];
function makePole(kind) {
  const g = new THREE.Group();
  let top, r, flag = null;
  if (kind === 'flag') {
    top = 12; r = 0.08;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, top, 12), PMAT.white); p.position.y = top / 2; p.castShadow = true; g.add(p);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), PMAT.gold); ball.position.y = top + 0.1; g.add(ball);
    flag = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.1, 8, 1), new THREE.MeshStandardMaterial({ color: pick(FLAGS), side: THREE.DoubleSide, roughness: 0.7 }));
    flag.geometry.translate(0.9, 0, 0); flag.position.set(0.06, top - 0.75, 0); flag.castShadow = true; g.add(flag);
  } else {
    top = 9; r = 0.13;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, top, 10), PMAT.wood); p.position.y = top / 2; p.castShadow = true; g.add(p);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.14), PMAT.wood); bar.position.y = top - 0.6; g.add(bar);
    [-0.9, 0, 0.9].forEach(x => { const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.2, 8), PMAT.glass); ins.position.set(x, top - 0.43, 0); g.add(ins); });
  }
  scene.add(g);
  return { g, kind, top, r, flag, x: 0, z: 0 };
}
const poles = [];
for (let i = 0; i < 9; i++) poles.push(makePole('flag'));
for (let i = 0; i < 8; i++) poles.push(makePole('utility'));
function placePole(pl, x, z) {
  for (let k = 0; k < 4; k++) { const t = trees.find(t => Math.hypot(t.x - x, t.z - z) < 2.6 * t.s); if (!t) break; x += 3.2 * t.s; }       // not inside a tree
  if (typeof buildings !== 'undefined') buildings.forEach(b => { const [lx, lz] = local(b, x, z); if (inside(b, lx, lz, 2.5)) x += b.w + 5; });   // or a house
  pl.x = x; pl.z = z; pl.g.position.set(x, 0, z); pl.g.rotation.y = rnd(0, 6.28); }
const hills = [];
for (let i = 0; i < 12; i++) { const h = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), M.snow); h.receiveShadow = true; scene.add(h); hills.push(h); }

/* Everything lives in a ring around him. Things that fall too far
   behind come back somewhere ahead, so the world never ends. */
const FAR = 230;
function spot(px, pz, dirx, dirz, near, far, spread) {
  const moving = dirx * dirx + dirz * dirz > 0.01;
  const base = moving ? Math.atan2(dirx, dirz) : rnd(0, 6.28);
  const a = base + (moving ? rnd(-(spread || 1.3), spread || 1.3) : 0), d = rnd(near, far);
  return [px + Math.sin(a) * d, pz + Math.cos(a) * d];
}
function placeHouse(hs, x, z) {
  hs.rot = rnd(0, 6.28); hs.g.position.set(x, 0, z); hs.g.rotation.y = hs.rot;
  if (typeof loose !== 'undefined') roofTreasure(hs);
}
// treasure on the roofs of the flat buildings and towers: a reason to climb up
function roofTreasure(hs) {
  if (hs.kind !== 'house') {
    const coins = loose.filter(it => it.userData.type === 'coin').sort(() => Math.random() - 0.5).slice(0, hs.kind === 'tower' ? 5 : 3);
    coins.forEach((it, k) => { const [wx, wz] = world(hs, (k - (coins.length - 1) / 2) * 0.9, -hs.d / 4); it.position.set(wx, hs.h + 1.1, wz); });
    if (hs.kind === 'tower') { const dm = loose.filter(it => it.userData.type === 'diamond')[Math.floor(Math.random() * 3)]; if (dm) { const [wx, wz] = world(hs, 0, 0); dm.position.set(wx, hs.h + 1.2, wz); } }
  }
}
function placeHill(h, x, z) { h.position.set(x, -rnd(4, 9), z); h.scale.set(rnd(14, 30), rnd(8, 14), rnd(14, 30)); }
function scatterAll(px, pz) {
  trees.forEach(t => { let x, z; do { x = px + rnd(-FAR, FAR); z = pz + rnd(-FAR, FAR); } while (Math.hypot(x - px, z - pz) < 9); setTree(t, x, z); });
  // two houses, a flat roof and a tower start close by; the rest farther off
  houses.forEach((hs, k) => { const near = k < 2 || k === 4 || k === 7; const [x, z] = spot(px, pz, 0, 0, near ? 22 : 40, near ? 65 : 200); placeHouse(hs, x, z); });
  poles.forEach((pl, k) => { const [x, z] = spot(px, pz, 0, 0, k < 4 ? 12 : 30, k < 4 ? 40 : 200); placePole(pl, x, z); });
  hills.forEach(h => { const [x, z] = spot(px, pz, 0, 0, 60, 220); placeHill(h, x, z); });
}
function recycle(px, pz, vx, vz) {
  const far2 = FAR * FAR;
  trees.forEach(t => { const dx = t.x - px, dz = t.z - pz; if (dx * dx + dz * dz > far2) { const [x, z] = spot(px, pz, vx, vz, 150, FAR - 5); setTree(t, x, z); } });
  houses.forEach(hs => { if (Math.hypot(hs.g.position.x - px, hs.g.position.z - pz) > FAR + 20) { const [x, z] = spot(px, pz, vx, vz, 150, 220); placeHouse(hs, x, z); } });
  poles.forEach(pl => { if (Math.hypot(pl.x - px, pl.z - pz) > FAR) { const [x, z] = spot(px, pz, vx, vz, 140, 220); placePole(pl, x, z); } });
  hills.forEach(h => { if (Math.hypot(h.position.x - px, h.position.z - pz) > FAR + 40) { const [x, z] = spot(px, pz, vx, vz, 160, 240); placeHill(h, x, z); } });
}

// falling snow, kept around the camera
const NF = 1400, flakePos = new Float32Array(NF * 3);
for (let i = 0; i < NF; i++) { flakePos[i * 3] = rnd(-40, 40); flakePos[i * 3 + 1] = rnd(-2, 22); flakePos[i * 3 + 2] = rnd(-40, 40); }
const flakeGeo = new THREE.BufferGeometry(); flakeGeo.setAttribute('position', new THREE.BufferAttribute(flakePos, 3));
const dotTex = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
const flakes = new THREE.Points(flakeGeo, new THREE.PointsMaterial({ size: 0.12, map: dotTex, transparent: true, depthWrite: false, opacity: 0.9 }));
flakes.frustumCulled = false; scene.add(flakes);

/* ---------------------------- his face ---------------------------- */
let faceImg = null;
const SKIN = '#e7b08a', HAIR = '#4a2e1c';
// the round portrait (start screen, top corner, and the hat preview in the face picker)
function drawHead(g, img, S2) {
  const k = S2 / 512, cx = 256 * k, cy = 292 * k, r = 196 * k;
  g.clearRect(0, 0, S2, S2);
  g.fillStyle = '#e2a982'; [-1, 1].forEach(sd => { g.beginPath(); g.ellipse(cx + sd * r * 0.98, cy + r * 0.12, r * 0.14, r * 0.2, 0, 0, 7); g.fill(); });
  g.save(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
  if (img) g.drawImage(img, cx - r, cy - r, r * 2, r * 2);
  else cartoonFace(g, cx, cy, r);
  const sh = g.createLinearGradient(0, cy - r * 0.36, 0, cy - r * 0.16); sh.addColorStop(0, 'rgba(0,0,0,.28)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sh; g.fillRect(cx - r, cy - r * 0.36, r * 2, r * 0.2);
  g.restore();
  g.lineWidth = 5 * k; g.strokeStyle = 'rgba(70,40,25,.35)'; g.beginPath(); g.arc(cx, cy, r, 0.15, Math.PI - 0.15); g.stroke();
  const top = cy - r * 1.18, cuffTop = cy - r * 0.68, cuffBot = cy - r * 0.34;
  g.save();
  g.beginPath(); g.moveTo(cx - r * 1.05, cuffTop + 4 * k); g.bezierCurveTo(cx - r * 1.08, top, cx + r * 1.08, top, cx + r * 1.05, cuffTop + 4 * k); g.closePath();
  const dg = g.createLinearGradient(cx - r, 0, cx + r, 0); dg.addColorStop(0, '#dfe3ea'); dg.addColorStop(0.45, '#ffffff'); dg.addColorStop(1, '#d4d9e2');
  g.fillStyle = dg; g.fill(); g.clip();
  g.strokeStyle = 'rgba(150,160,180,.35)'; g.lineWidth = 3 * k;
  for (let x = -12; x <= 12; x++) { g.beginPath(); g.moveTo(cx + x * r * 0.09, cuffTop + 6 * k); g.quadraticCurveTo(cx + x * r * 0.07, top + r * 0.25, cx + x * r * 0.02, top); g.stroke(); }
  for (let i = -5; i <= 5; i++) { g.fillStyle = i % 2 ? '#d32a2a' : '#1e8a3e'; g.beginPath(); g.ellipse(cx + i * r * 0.14, top + r * 0.17 + Math.abs(i) * r * 0.035, r * 0.08, r * 0.06, 0, 0, 7); g.fill(); }
  g.restore();
  const cg = g.createLinearGradient(0, cuffTop, 0, cuffBot); cg.addColorStop(0, '#ffffff'); cg.addColorStop(1, '#d9dee6');
  g.fillStyle = cg; g.beginPath(); g.roundRect ? g.roundRect(cx - r * 1.1, cuffTop, r * 2.2, cuffBot - cuffTop, 18 * k) : g.rect(cx - r * 1.1, cuffTop, r * 2.2, cuffBot - cuffTop); g.fill();
  g.strokeStyle = 'rgba(150,160,180,.4)'; g.lineWidth = 3 * k;
  for (let x = -14; x <= 14; x++) { g.beginPath(); g.moveTo(cx + x * r * 0.075, cuffTop + 5 * k); g.lineTo(cx + x * r * 0.075, cuffBot - 5 * k); g.stroke(); }
  g.fillStyle = '#d32a2a'; g.font = '900 ' + Math.round(r * 0.2) + 'px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('CHANCE', cx, (cuffTop + cuffBot) / 2 + 2 * k);
}
function cartoonFace(g, cx, cy, r) {
  g.fillStyle = SKIN; g.fillRect(cx - r, cy - r, r * 2, r * 2);
  g.fillStyle = '#ffffff'; [-1, 1].forEach(sd => { g.beginPath(); g.ellipse(cx + sd * r * 0.32, cy + r * 0.05, r * 0.16, r * 0.2, 0, 0, 7); g.fill(); });
  g.fillStyle = '#4a2c1a'; [-1, 1].forEach(sd => { g.beginPath(); g.arc(cx + sd * r * 0.3, cy + r * 0.09, r * 0.09, 0, 7); g.fill(); });
  g.fillStyle = 'rgba(240,120,110,.35)'; [-1, 1].forEach(sd => { g.beginPath(); g.arc(cx + sd * r * 0.55, cy + r * 0.38, r * 0.13, 0, 7); g.fill(); });
  g.strokeStyle = '#7a3a2a'; g.lineWidth = r * 0.07; g.lineCap = 'round'; g.beginPath(); g.arc(cx, cy + r * 0.3, r * 0.36, 0.2, Math.PI - 0.2); g.stroke();
}
// the texture for the 3D head: his face in the middle, fading softly into skin; hair color in one corner for the back
const faceCanvas = document.createElement('canvas'); faceCanvas.width = faceCanvas.height = 512;
const faceTex = new THREE.CanvasTexture(faceCanvas); faceTex.colorSpace = THREE.SRGBColorSpace; faceTex.anisotropy = 8;
function drawFaceTexture() {
  const g = faceCanvas.getContext('2d');
  g.fillStyle = SKIN; g.fillRect(0, 0, 512, 512);
  g.fillStyle = HAIR; g.fillRect(0, 512 - 40, 40, 40);
  const tmp = document.createElement('canvas'); tmp.width = tmp.height = 512;
  const t = tmp.getContext('2d');
  if (faceImg) t.drawImage(faceImg, 46, 46, 420, 420); else cartoonFace(t, 256, 256, 210);
  t.globalCompositeOperation = 'destination-in';
  const gr = t.createRadialGradient(256, 256, 150, 256, 256, 214); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  t.fillStyle = gr; t.fillRect(0, 0, 512, 512);
  g.drawImage(tmp, 0, 0);
  faceTex.needsUpdate = true;
}
function refreshHead() {
  drawFaceTexture();
  drawHead($('faceBig').getContext('2d'), faceImg, 300);
  const c = document.createElement('canvas'); c.width = c.height = 160; drawHead(c.getContext('2d'), faceImg, 160);
  $('meImg').src = c.toDataURL('image/png');
}
function loadFace() {
  let url = null; try { url = localStorage.getItem(FACEKEY); } catch (e) {}
  if (!url) { faceImg = null; refreshHead(); return; }
  const im = new Image(); im.onload = () => { faceImg = im; refreshHead(); }; im.onerror = () => { faceImg = null; refreshHead(); }; im.src = url;
}

/* --------------------------- the runner ---------------------------
   One body on one skeleton. Each piece of clothing is a smooth tube
   that follows the bones, blending between two bones at every joint,
   so his elbows and knees bend instead of coming apart. The colors
   (blue jacket, black shoulders and cuffs, neon stripes, the
   reflective band on his snow pants) are painted on the tubes. He
   faces -z on the model. */
const BLUE = 0x1e5fd6, BLACK = 0x15171c, NEON = 0xc8ef10, GREY = 0xc9ced6;
const bone = (parent, x, y, z) => { const b = new THREE.Bone(); b.position.set(x, y, z); if (parent) parent.add(b); return b; };
function tube(cps, bones, opts) {
  // cps: { p: [x,y,z] in the bind pose, r: [width, depth], w: { boneName: weight }, c: color }
  const SEG = opts.seg || 18, SUB = opts.sub || 3, ref = new THREE.Vector3(...(opts.ref || [1, 0, 0]));
  const names = Object.keys(bones), idx = (n) => names.indexOf(n);
  const rings = [];
  const mk = (a, b, t) => {
    const w = {}; new Set([...Object.keys(a.w), ...Object.keys(b.w)]).forEach(k => { w[k] = (a.w[k] || 0) * (1 - t) + (b.w[k] || 0) * t; });
    const ca = new THREE.Color(a.c == null ? 0xffffff : a.c), cb = new THREE.Color(b.c == null ? 0xffffff : b.c);
    return { p: new THREE.Vector3(...a.p).lerp(new THREE.Vector3(...b.p), t), rw: a.r[0] + (b.r[0] - a.r[0]) * t, rd: a.r[1] + (b.r[1] - a.r[1]) * t, w, c: ca.lerp(cb, t) };
  };
  for (let i = 0; i < cps.length - 1; i++) for (let k = 0; k < SUB; k++) rings.push(mk(cps[i], cps[i + 1], k / SUB));
  rings.push(mk(cps[cps.length - 1], cps[cps.length - 1], 0));
  // round the ends off with little domes
  const dome = (end) => {
    const r0 = end ? rings[rings.length - 1] : rings[0], r1 = end ? rings[rings.length - 2] : rings[1];
    const dir = r0.p.clone().sub(r1.p).normalize(), out = [];
    [[0.45, 0.88], [0.78, 0.6], [0.95, 0.3], [1.0, 0.02]].forEach(([d, s]) => out.push({ p: r0.p.clone().addScaledVector(dir, Math.max(r0.rw, r0.rd) * d * 0.9), rw: r0.rw * s, rd: r0.rd * s, w: r0.w, c: r0.c }));
    return out;
  };
  const all = dome(false).reverse().concat(rings, dome(true));
  const pos = [], nrmIdx = [], col = [], si = [], sw = [];
  all.forEach((r, i) => {
    const a = all[Math.max(0, i - 1)].p, b = all[Math.min(all.length - 1, i + 1)].p;
    const T = b.clone().sub(a); if (T.lengthSq() < 1e-10) T.set(0, 1, 0); T.normalize();
    const B = new THREE.Vector3().crossVectors(T, ref); if (B.lengthSq() < 1e-6) B.set(0, 0, 1); B.normalize();
    const N = new THREE.Vector3().crossVectors(B, T).normalize();
    const ws = Object.entries(r.w).filter(e => e[1] > 0.001).sort((x, y) => y[1] - x[1]).slice(0, 4);
    const tot = ws.reduce((s2, e) => s2 + e[1], 0) || 1;
    for (let j = 0; j < SEG; j++) {
      const th = j / SEG * Math.PI * 2, cs = Math.cos(th), sn = Math.sin(th);
      pos.push(r.p.x + N.x * r.rw * cs + B.x * r.rd * sn, r.p.y + N.y * r.rw * cs + B.y * r.rd * sn, r.p.z + N.z * r.rw * cs + B.z * r.rd * sn);
      col.push(r.c.r, r.c.g, r.c.b);
      for (let q = 0; q < 4; q++) { si.push(ws[q] ? idx(ws[q][0]) : 0); sw.push(ws[q] ? ws[q][1] / tot : 0); }
    }
  });
  for (let i = 0; i < all.length - 1; i++) for (let j = 0; j < SEG; j++) {
    const j1 = (j + 1) % SEG, a = i * SEG + j, b = (i + 1) * SEG + j, c = (i + 1) * SEG + j1, d = i * SEG + j1;
    nrmIdx.push(a, d, b, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(nrmIdx); g.computeVertexNormals();
  return g;
}
const MAT = {
  cloth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }),
  pants: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, emissive: 0x1a2200, emissiveIntensity: 0.4 }),
  skin: new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.65 }),
  face: new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.62 }),
  glove: new THREE.MeshStandardMaterial({ color: BLACK, roughness: 0.5 }),
  boot: new THREE.MeshStandardMaterial({ color: 0x26282d, roughness: 0.7 }),
  sole: new THREE.MeshStandardMaterial({ color: 0x0e0f12, roughness: 0.9 })
};
const knitTex = canvasTex(512, 256, (g, w, h) => {
  g.fillStyle = '#f7f8fa'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(150,160,180,.45)'; g.lineWidth = 3;
  for (let x = 0; x < w; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let x = 0; x < w; x += 32) { g.fillStyle = (x / 32) % 2 ? '#d32a2a' : '#1e8a3e'; g.beginPath(); g.ellipse(x + 16, 26, 12, 9, 0, 0, 7); g.fill(); }
});
knitTex.wrapT = THREE.ClampToEdgeWrapping;
const cuffTex = canvasTex(1024, 128, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(150,160,180,.5)'; g.lineWidth = 4;
  for (let x = 0; x < w; x += 10) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  g.fillStyle = '#d32a2a'; g.font = '900 74px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('CHANCE', w / 2, h / 2 + 4);
});
cuffTex.wrapT = THREE.ClampToEdgeWrapping;
const ghostMat = new THREE.MeshBasicMaterial({ color: NEON, transparent: true, opacity: 0, depthWrite: false });
const ghostBoot = new THREE.MeshBasicMaterial({ color: 0x26282d, transparent: true, opacity: 0, depthWrite: false });
function wheelTexture() {
  return canvasTex(256, 256, (g) => {
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(200,239,16,0)'); gr.addColorStop(0.25, 'rgba(200,239,16,.25)'); gr.addColorStop(0.62, 'rgba(200,239,16,.55)');
    gr.addColorStop(0.72, 'rgba(38,40,45,.75)'); gr.addColorStop(0.9, 'rgba(38,40,45,.5)'); gr.addColorStop(1, 'rgba(38,40,45,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 3;
    for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(128, 128, 40 + i * 9, i, i + 1.6); g.stroke(); }
  });
}
function buildRunner() {
  const P = new THREE.Group();
  // the skeleton, in a relaxed standing pose
  const hips = bone(null, 0, 0.66, 0); P.add(hips);
  const spine = bone(hips, 0, 0.12, 0), chest = bone(spine, 0, 0.14, 0), neck = bone(chest, 0, 0.12, 0), head = bone(neck, 0, 0.08, 0);
  const B = { hips, spine, chest, neck, head };
  const arms = {}, legs = {};
  [-1, 1].forEach(sd => {
    const sh = bone(chest, sd * 0.155, 0.07, 0), ua = bone(sh, sd * 0.045, -0.015, 0), fa = bone(ua, sd * 0.015, -0.215, 0), hand = bone(fa, sd * 0.006, -0.205, 0);
    const th = bone(hips, sd * 0.09, -0.02, 0), shin = bone(th, sd * 0.002, -0.29, 0), foot = bone(shin, 0, -0.27, 0);
    arms[sd] = { sh, ua, fa, hand, sd }; legs[sd] = { th, shin, foot, sd };
    Object.assign(B, { ['sh' + sd]: sh, ['ua' + sd]: ua, ['fa' + sd]: fa, ['hand' + sd]: hand, ['th' + sd]: th, ['shin' + sd]: shin, ['foot' + sd]: foot });
  });
  const list = Object.values(B);
  P.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(list);
  const parts = [];
  const skinned = (geo, mat) => { const m = new THREE.SkinnedMesh(geo, mat); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; P.add(m); m.bind(skeleton); parts.push(m); return m; };
  // the jacket
  skinned(tube([
    { p: [0, 0.585, 0], r: [0.15, 0.118], w: { hips: 1 }, c: NEON },
    { p: [0, 0.592, 0], r: [0.152, 0.119], w: { hips: 1 }, c: BLACK },
    { p: [0, 0.605, 0], r: [0.154, 0.12], w: { hips: 1 }, c: BLACK },
    { p: [0, 0.615, 0], r: [0.155, 0.12], w: { hips: 1 }, c: BLUE },
    { p: [0, 0.70, 0], r: [0.158, 0.122], w: { hips: 0.6, spine: 0.4 }, c: BLUE },
    { p: [0, 0.79, 0], r: [0.161, 0.125], w: { spine: 1 }, c: BLUE },
    { p: [0, 0.845, 0], r: [0.165, 0.127], w: { spine: 0.5, chest: 0.5 }, c: BLUE },
    { p: [0, 0.855, 0], r: [0.166, 0.128], w: { spine: 0.4, chest: 0.6 }, c: NEON },
    { p: [0, 0.885, 0], r: [0.168, 0.129], w: { chest: 1 }, c: NEON },
    { p: [0, 0.895, 0], r: [0.169, 0.13], w: { chest: 1 }, c: BLUE },
    { p: [0, 0.94, 0], r: [0.172, 0.13], w: { chest: 1 }, c: BLUE },
    { p: [0, 0.955, 0], r: [0.172, 0.128], w: { chest: 1 }, c: BLACK },
    { p: [0, 1.0, 0], r: [0.163, 0.12], w: { chest: 1 }, c: BLACK },
    { p: [0, 1.035, 0], r: [0.12, 0.1], w: { chest: 1 }, c: BLACK },
    { p: [0, 1.065, 0], r: [0.078, 0.072], w: { chest: 0.5, neck: 0.5 }, c: BLACK },
    { p: [0, 1.085, 0], r: [0.068, 0.066], w: { neck: 1 }, c: BLACK }
  ], B, { ref: [1, 0, 0], seg: 22 }), MAT.cloth);
  // the seat of his snow pants, so the jacket's hem never shows a gap between his legs
  const seat = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshStandardMaterial({ color: NEON, roughness: 0.5, emissive: 0x1a2200, emissiveIntensity: 0.4 }));
  seat.scale.set(0.138, 0.1, 0.108); seat.position.y = -0.085; seat.castShadow = true; hips.add(seat); MAT.seat = seat.material;
  // the zipper and the neck
  const zip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.42, 0.012), MAT.glove); zip.position.set(0, 0.11, -0.124); spine.add(zip);
  skinned(tube([{ p: [0, 1.04, 0], r: [0.05, 0.048], w: { neck: 1 } }, { p: [0, 1.17, 0], r: [0.047, 0.045], w: { head: 1 } }], B, { seg: 14 }), MAT.skin);
  [-1, 1].forEach(sd => {
    const s = (n) => n + sd;
    // a sleeve, from inside the jacket to the wrist: black at the shoulder, a neon band above the elbow, a black cuff
    skinned(tube([
      { p: [sd * 0.10, 0.995, 0], r: [0.058, 0.058], w: { chest: 1 }, c: BLACK },
      { p: [sd * 0.165, 0.995, 0], r: [0.064, 0.064], w: { [s('sh')]: 1 }, c: BLACK },
      { p: [sd * 0.2, 0.965, 0], r: [0.064, 0.062], w: { [s('sh')]: 0.3, [s('ua')]: 0.7 }, c: BLACK },
      { p: [sd * 0.207, 0.925, 0], r: [0.06, 0.058], w: { [s('ua')]: 1 }, c: BLACK },
      { p: [sd * 0.208, 0.915, 0], r: [0.06, 0.058], w: { [s('ua')]: 1 }, c: BLUE },
      { p: [sd * 0.211, 0.815, 0], r: [0.055, 0.053], w: { [s('ua')]: 1 }, c: BLUE },
      { p: [sd * 0.212, 0.805, 0], r: [0.055, 0.053], w: { [s('ua')]: 1 }, c: NEON },
      { p: [sd * 0.213, 0.785, 0], r: [0.054, 0.052], w: { [s('ua')]: 1 }, c: NEON },
      { p: [sd * 0.214, 0.775, 0], r: [0.054, 0.052], w: { [s('ua')]: 0.8, [s('fa')]: 0.2 }, c: BLUE },
      { p: [sd * 0.215, 0.76, 0], r: [0.053, 0.051], w: { [s('ua')]: 0.5, [s('fa')]: 0.5 }, c: BLUE },
      { p: [sd * 0.217, 0.72, 0], r: [0.05, 0.049], w: { [s('fa')]: 1 }, c: BLUE },
      { p: [sd * 0.22, 0.60, 0], r: [0.046, 0.045], w: { [s('fa')]: 1 }, c: BLUE },
      { p: [sd * 0.22, 0.585, 0], r: [0.049, 0.048], w: { [s('fa')]: 1 }, c: BLACK },
      { p: [sd * 0.221, 0.56, 0], r: [0.047, 0.046], w: { [s('fa')]: 0.6, [s('hand')]: 0.4 }, c: BLACK }
    ], B, { ref: [0, 0, 1], seg: 16 }), MAT.cloth);
    // snow pants, roomy, with the reflective band below the knee
    skinned(tube([
      { p: [sd * 0.075, 0.70, 0], r: [0.08, 0.08], w: { hips: 1 }, c: NEON },
      { p: [sd * 0.09, 0.63, 0], r: [0.09, 0.088], w: { hips: 0.5, [s('th')]: 0.5 }, c: NEON },
      { p: [sd * 0.092, 0.55, 0], r: [0.086, 0.084], w: { [s('th')]: 1 }, c: NEON },
      { p: [sd * 0.092, 0.40, 0], r: [0.074, 0.074], w: { [s('th')]: 0.85, [s('shin')]: 0.15 }, c: NEON },
      { p: [sd * 0.092, 0.35, 0], r: [0.071, 0.071], w: { [s('th')]: 0.5, [s('shin')]: 0.5 }, c: NEON },
      { p: [sd * 0.092, 0.31, 0], r: [0.07, 0.07], w: { [s('shin')]: 1 }, c: NEON },
      { p: [sd * 0.092, 0.30, 0], r: [0.071, 0.071], w: { [s('shin')]: 1 }, c: GREY },
      { p: [sd * 0.092, 0.28, 0], r: [0.071, 0.071], w: { [s('shin')]: 1 }, c: GREY },
      { p: [sd * 0.092, 0.27, 0], r: [0.07, 0.07], w: { [s('shin')]: 1 }, c: NEON },
      { p: [sd * 0.092, 0.14, 0], r: [0.073, 0.073], w: { [s('shin')]: 1 }, c: NEON },
      { p: [sd * 0.092, 0.115, 0], r: [0.07, 0.07], w: { [s('shin')]: 0.6, [s('foot')]: 0.4 }, c: NEON }
    ], B, { ref: [1, 0, 0], seg: 16 }), MAT.pants);
    // a glove and a boot ride on the hand and foot bones
    const hand = B[s('hand')], foot = B[s('foot')];
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), MAT.glove); glove.scale.set(0.85, 1.2, 1); glove.position.y = -0.045; glove.castShadow = true; hand.add(glove);
    const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), MAT.glove); thumb.position.set(-sd * 0.02, -0.03, -0.03); hand.add(thumb);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.064, 0.1, 16), MAT.boot); shaft.position.y = 0.035; shaft.castShadow = true; foot.add(shaft);
    const toe = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.11, 6, 14), MAT.boot); toe.rotation.x = Math.PI / 2; toe.position.set(0, -0.025, -0.05); toe.castShadow = true; foot.add(toe);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.022, 0.25), MAT.sole); sole.position.set(0, -0.07, -0.045); foot.add(sole);
  });
  // ghost legs and a blur wheel: at super speed his legs whirl like a cartoon speedster's
  const ghosts = [];
  for (let k = 1; k < 7; k++) [-1, 1].forEach(sd => {
    const hip = new THREE.Group(); hip.position.set(sd * 0.09, -0.02, 0); hips.add(hip);
    const t1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.17, 4, 8), ghostMat); t1.position.y = -0.14; hip.add(t1);
    const kn = new THREE.Group(); kn.position.y = -0.29; hip.add(kn);
    const t2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.16, 4, 8), ghostMat); t2.position.y = -0.12; kn.add(t2);
    const bt = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.24), ghostBoot); bt.position.set(0, -0.28, -0.04); kn.add(bt);
    hip.visible = false; ghosts.push({ hip, kn, sd, off: k * Math.PI * 2 / 7 });
  });
  const wheelMat = new THREE.MeshBasicMaterial({ map: wheelTexture(), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const wheels = [-1, 1].map(sd => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.5, 40), wheelMat); m.rotation.order = 'YXZ'; m.position.set(sd * 0.1, -0.3, 0); m.visible = false; hips.add(m); return m; });
  // the head: round, his face on the front, hair at the back, ears, and the beanie
  const hd = new THREE.Group(); hd.position.y = 0.075; head.add(hd);
  const HR = 0.128;
  const hg = new THREE.SphereGeometry(HR, 48, 36);
  const p = hg.attributes.position, uv = hg.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (z < HR * 0.2) uv.setXY(i, 0.5 - x / (2 * HR) * 0.98, 0.5 + y / (2 * HR) * 0.98);
    else uv.setXY(i, 0.03, 0.03);
  }
  const skull = new THREE.Mesh(hg, MAT.face); skull.scale.set(0.95, 1.06, 0.98); skull.castShadow = true; hd.add(skull);
  [-1, 1].forEach(sd => { const e = new THREE.Mesh(new THREE.SphereGeometry(HR * 0.24, 12, 10), MAT.skin); e.scale.set(0.45, 1, 0.75); e.position.set(sd * HR * 0.95, -HR * 0.05, HR * 0.05); hd.add(e); });
  const cap = new THREE.Mesh(new THREE.SphereGeometry(HR * 1.08, 40, 18, 0, Math.PI * 2, 0, Math.PI * 0.5), new THREE.MeshStandardMaterial({ map: knitTex, roughness: 0.95 }));
  cap.position.y = HR * 0.36; cap.scale.set(0.97, 1.0, 1.02); cap.rotation.x = 0.1; cap.castShadow = true; hd.add(cap);
  const cuffM = new THREE.Mesh(new THREE.CylinderGeometry(HR * 1.1, HR * 1.12, HR * 0.5, 48, 1, true), new THREE.MeshStandardMaterial({ map: cuffTex, roughness: 0.9, side: THREE.DoubleSide }));
  cuffM.position.y = HR * 0.48; cuffM.rotation.x = 0.1; cuffM.scale.set(0.97, 1, 1.02); hd.add(cuffM);
  scene.add(P);
  return { P, B, arms, legs, ghosts, wheels, wheelMat, parts };
}
const R = buildRunner();

/* ---------------------------- treasure ---------------------------- */
const TM = {
  gold: new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: 1, roughness: 0.22, emissive: 0x5a3a00, emissiveIntensity: 0.5 }),
  diamond: new THREE.MeshPhysicalMaterial({ color: 0xe6f8ff, metalness: 0.1, roughness: 0.02, clearcoat: 1, iridescence: 1, emissive: 0x6aa8c8, emissiveIntensity: 0.35, flatShading: true }),
  gems: [0xe0115f, 0x1fbf5f, 0x2a5fe0, 0x9b45e0].map(c => new THREE.MeshPhysicalMaterial({ color: c, metalness: 0.1, roughness: 0.05, clearcoat: 1, emissive: c, emissiveIntensity: 0.35, flatShading: true })),
  beam: new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide })
};
const TG = {
  coin: new THREE.CylinderGeometry(0.32, 0.32, 0.07, 28).rotateX(Math.PI / 2),
  coinRim: new THREE.TorusGeometry(0.3, 0.035, 8, 28),
  gem: new THREE.OctahedronGeometry(0.3).scale(1, 1.3, 1),
  diamond: new THREE.LatheGeometry([[0.001, -0.4], [0.38, 0.06], [0.31, 0.18], [0.001, 0.2]].map(q => new THREE.Vector2(q[0], q[1])), 8),
  beam: new THREE.CylinderGeometry(0.5, 0.5, 60, 12, 1, true).translate(0, 30, 0)
};
function eggTexture() {
  const pals = [['#ff6fa8', '#ffd34d', '#5ac8ff'], ['#7ee081', '#b06aff', '#fff27a'], ['#ff8a3d', '#5a8aff', '#ffffff'], ['#ff5a6a', '#5affc8', '#ffe07a']];
  const pal = pick(pals);
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = pal[0]; g.fillRect(0, 0, w, h);
    g.fillStyle = pal[1]; g.fillRect(0, 70, w, 34); g.fillRect(0, 160, w, 30);
    g.strokeStyle = pal[2]; g.lineWidth = 8; g.beginPath(); for (let x = 0; x <= w; x += 32) g.lineTo(x, x % 64 ? 125 : 145); g.stroke();
    g.fillStyle = pal[2]; for (let x = 16; x < w; x += 42) { g.beginPath(); g.arc(x, 40, 9, 0, 7); g.fill(); g.beginPath(); g.arc(x + 20, 215, 9, 0, 7); g.fill(); }
  });
}
function makeItem(type) {
  const g = new THREE.Group(), m = new THREE.Group(); g.add(m);
  if (type === 'coin') { m.add(new THREE.Mesh(TG.coin, TM.gold)); m.add(new THREE.Mesh(TG.coinRim, TM.gold)); }
  else if (type === 'gem') m.add(new THREE.Mesh(TG.gem, pick(TM.gems)));
  else if (type === 'diamond') { const d = new THREE.Mesh(TG.diamond, TM.diamond); d.scale.setScalar(1.2); m.add(d); }
  else if (type === 'present') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.55, 0.6), new THREE.MeshStandardMaterial({ color: pick([0xd8262e, 0x1e8a3e, 0x2a6ad8, 0xe0a91a, 0x9b45e0]), roughness: 0.5 }));
    const rib = new THREE.MeshStandardMaterial({ color: pick([0xffffff, 0xffd34d, 0xff6f8a]), roughness: 0.35, metalness: 0.2 });
    m.add(box, new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.57, 0.1), rib), new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.57, 0.62), rib));
    [-1, 1].forEach(sd => { const bw = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.035, 8, 16), rib); bw.position.set(sd * 0.09, 0.32, 0); bw.rotation.y = Math.PI / 2; bw.rotation.x = sd * 0.5; m.add(bw); });
  } else if (type === 'egg') {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 18), new THREE.MeshStandardMaterial({ map: eggTexture(), roughness: 0.35 })); e.scale.set(1, 1.32, 1); m.add(e);
  }
  m.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.userData = { type };
  scene.add(g);
  return g;
}
// loose treasure everywhere: coins, gems and a few diamonds
const loose = [];
for (let i = 0; i < 55; i++) loose.push(makeItem('coin'));
for (let i = 0; i < 9; i++) loose.push(makeItem('gem'));
for (let i = 0; i < 3; i++) loose.push(makeItem('diamond'));
function placeLoose(it, px, pz, vx, vz, near, far) {
  const [x, z] = spot(px, pz, vx, vz, near, far);
  it.position.set(x, 1.0 + groundAt(x, z, 99), z); it.userData.base = rnd(0, 6.28);
}
function scatterLoose(px, pz) { loose.forEach(it => placeLoose(it, px, pz, 0, 0, it.userData.type === 'coin' ? 10 : 40, it.userData.type === 'coin' ? 150 : 170)); }
// coins in a little trail are more fun to grab: some coins come in lines
function coinTrail(px, pz, vx, vz) {
  const free = loose.filter(it => it.userData.type === 'coin').sort(() => Math.random() - 0.5).slice(0, 8);
  const [x0, z0] = spot(px, pz, vx, vz, 40, 80, 0.6), a = rnd(0, 6.28);
  free.forEach((it, i) => { it.position.set(x0 + Math.sin(a) * i * 3, 1.0, z0 + Math.cos(a) * i * 3); });
}

/* ---------------------------- characters ----------------------------
   The Gingerbread Man and a reindeer run away from him; a giant (and
   friendly) snowman chases him. */
const CM = {
  ginger: new THREE.MeshStandardMaterial({ color: 0xa8662e, roughness: 0.8 }),
  icing: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }),
  candy: new THREE.MeshStandardMaterial({ color: 0xe3263a, roughness: 0.4 }),
  fur: new THREE.MeshStandardMaterial({ color: 0x8a5a36, roughness: 0.9 }),
  furLight: new THREE.MeshStandardMaterial({ color: 0xd9b48a, roughness: 0.9 }),
  antler: new THREE.MeshStandardMaterial({ color: 0xcfb08a, roughness: 0.7 }),
  hoof: new THREE.MeshStandardMaterial({ color: 0x2a1e16, roughness: 0.7 }),
  nose: new THREE.MeshStandardMaterial({ color: 0xff2a2a, emissive: 0xff1a1a, emissiveIntensity: 0.8, roughness: 0.3 }),
  snow: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }),
  coal: new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.6 }),
  carrot: new THREE.MeshStandardMaterial({ color: 0xf07a1a, roughness: 0.6 }),
  hat: new THREE.MeshStandardMaterial({ color: 0x18181c, roughness: 0.5 }),
  scarf: new THREE.MeshStandardMaterial({ color: 0xd8262e, roughness: 0.8 }),
  stick: new THREE.MeshStandardMaterial({ color: 0x5a3d26, roughness: 0.9 })
};
const sm = (g, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
function makeGinger() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const s = new THREE.Shape();
  s.moveTo(0, 1.3); s.absarc(0, 1.12, 0.2, Math.PI / 2, Math.PI * 2.5 - 0.0001, false);
  const shape = new THREE.Shape();
  // a gingerbread person: head, arms out, legs apart
  shape.moveTo(-0.08, 0.95); shape.lineTo(-0.36, 0.9); shape.quadraticCurveTo(-0.46, 0.84, -0.38, 0.74); shape.lineTo(-0.16, 0.74);
  shape.lineTo(-0.18, 0.45); shape.lineTo(-0.3, 0.05); shape.quadraticCurveTo(-0.24, -0.04, -0.14, 0.02); shape.lineTo(0, 0.36);
  shape.lineTo(0.14, 0.02); shape.quadraticCurveTo(0.24, -0.04, 0.3, 0.05); shape.lineTo(0.18, 0.45); shape.lineTo(0.16, 0.74);
  shape.lineTo(0.38, 0.74); shape.quadraticCurveTo(0.46, 0.84, 0.36, 0.9); shape.lineTo(0.08, 0.95); shape.lineTo(-0.08, 0.95);
  const opt = { depth: 0.12, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 4, curveSegments: 16 };
  const bodyG = new THREE.ExtrudeGeometry(shape, opt); bodyG.translate(0, 0, -0.06);
  const headG = new THREE.ExtrudeGeometry(s, opt); headG.translate(0, 0, -0.06);
  sm(body, bodyG, CM.ginger, 0, 0, 0); sm(body, headG, CM.ginger, 0, 0, 0);
  // icing face and buttons on the front (+z)
  [-0.07, 0.07].forEach(x => sm(body, new THREE.SphereGeometry(0.03, 10, 8), CM.icing, x, 1.16, 0.11));
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 6, 16, Math.PI), CM.icing); smile.rotation.z = Math.PI; smile.position.set(0, 1.08, 0.11); body.add(smile);
  [0.78, 0.64, 0.5].forEach(y => sm(body, new THREE.SphereGeometry(0.04, 10, 8), CM.candy, 0, y, 0.11));
  [[-0.32, 0.83], [0.32, 0.83], [-0.22, 0.1], [0.22, 0.1]].forEach(([x, y]) => { const z = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 14), CM.icing); z.position.set(x, y, 0.11); body.add(z); });
  g.scale.setScalar(1.25);
  scene.add(g);
  return { g, body, kind: 'ginger', say: 'Run, run, as fast as you can! You can\'t catch me, I\'m the Gingerbread Man!', caught: 'You caught me! 🍪', h: 1.9 };
}
function makeReindeer() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const torso = sm(body, new THREE.CapsuleGeometry(0.3, 0.7, 8, 16), CM.fur, 0, 1.05, 0); torso.rotation.x = Math.PI / 2;
  const belly = sm(body, new THREE.CapsuleGeometry(0.22, 0.5, 6, 12), CM.furLight, 0, 0.95, 0); belly.rotation.x = Math.PI / 2;
  const neck = sm(body, new THREE.CylinderGeometry(0.11, 0.15, 0.5, 12), CM.fur, 0, 1.4, -0.5); neck.rotation.x = 0.6;
  const head = sm(body, new THREE.SphereGeometry(0.17, 16, 12), CM.fur, 0, 1.62, -0.66); head.scale.set(0.9, 0.9, 1.3);
  sm(body, new THREE.SphereGeometry(0.06, 12, 10), CM.nose, 0, 1.6, -0.86);
  [-0.08, 0.08].forEach(x => sm(body, new THREE.SphereGeometry(0.025, 8, 6), CM.coal, x, 1.68, -0.8));
  [-1, 1].forEach(sd => {
    const a = new THREE.Group(); a.position.set(sd * 0.09, 1.76, -0.62); a.rotation.z = sd * 0.4; body.add(a);
    sm(a, new THREE.CylinderGeometry(0.018, 0.024, 0.38, 6), CM.antler, 0, 0.19, 0);
    const b1 = sm(a, new THREE.CylinderGeometry(0.014, 0.018, 0.2, 6), CM.antler, sd * 0.06, 0.28, -0.02); b1.rotation.z = -sd * 0.9;
    const b2 = sm(a, new THREE.CylinderGeometry(0.012, 0.016, 0.16, 6), CM.antler, -sd * 0.04, 0.32, 0.04); b2.rotation.z = sd * 0.8;
    const ear = sm(body, new THREE.SphereGeometry(0.06, 8, 6), CM.fur, sd * 0.15, 1.7, -0.6); ear.scale.set(0.5, 1, 0.3);
  });
  sm(body, new THREE.SphereGeometry(0.08, 8, 6), CM.snow, 0, 1.15, 0.5);
  const legs = [];
  [[-0.17, -0.35], [0.17, -0.35], [-0.17, 0.35], [0.17, 0.35]].forEach(([x, z]) => {
    const hip = new THREE.Group(); hip.position.set(x, 0.95, z); body.add(hip);
    sm(hip, new THREE.CylinderGeometry(0.05, 0.04, 0.9, 8), CM.fur, 0, -0.45, 0);
    sm(hip, new THREE.CylinderGeometry(0.05, 0.05, 0.08, 8), CM.hoof, 0, -0.92, 0);
    legs.push(hip);
  });
  scene.add(g);
  return { g, body, legs, kind: 'reindeer', say: 'Catch me if you can!', caught: 'Okay, okay, you win! 🦌', h: 2.3 };
}
function makeSnowman() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  sm(body, new THREE.SphereGeometry(0.9, 24, 18), CM.snow, 0, 0.85, 0);
  sm(body, new THREE.SphereGeometry(0.65, 24, 18), CM.snow, 0, 2.1, 0);
  sm(body, new THREE.SphereGeometry(0.46, 24, 18), CM.snow, 0, 3.0, 0);
  const sc = sm(body, new THREE.TorusGeometry(0.42, 0.1, 10, 24), CM.scarf, 0, 2.62, 0); sc.rotation.x = Math.PI / 2;
  sm(body, new THREE.BoxGeometry(0.18, 0.5, 0.06), CM.scarf, 0.25, 2.35, -0.45).rotation.z = 0.2;
  sm(body, new THREE.CylinderGeometry(0.5, 0.5, 0.06, 24), CM.hat, 0, 3.38, 0);
  sm(body, new THREE.CylinderGeometry(0.32, 0.32, 0.55, 24), CM.hat, 0, 3.66, 0);
  sm(body, new THREE.CylinderGeometry(0.33, 0.33, 0.1, 24), CM.scarf, 0, 3.45, 0);
  [-0.15, 0.15].forEach(x => sm(body, new THREE.SphereGeometry(0.06, 10, 8), CM.coal, x, 3.1, -0.4));
  const n = sm(body, new THREE.ConeGeometry(0.07, 0.4, 10), CM.carrot, 0, 3.0, -0.62); n.rotation.x = -Math.PI / 2;
  for (let i = -3; i <= 3; i++) sm(body, new THREE.SphereGeometry(0.035, 8, 6), CM.coal, i * 0.07, 2.84 - (3 - Math.abs(i)) * 0.02, -0.4);
  [2.3, 2.0, 1.7].forEach(y => sm(body, new THREE.SphereGeometry(0.06, 10, 8), CM.coal, 0, y, -0.62));
  const arms = [-1, 1].map(sd => {
    const a = new THREE.Group(); a.position.set(sd * 0.6, 2.25, 0); body.add(a);
    const st = sm(a, new THREE.CylinderGeometry(0.035, 0.05, 1.1, 6), CM.stick, sd * 0.45, 0.3, 0); st.rotation.z = -sd * 1.0;
    return a;
  });
  scene.add(g);
  return { g, body, arms, kind: 'snowman', say: 'Come back! I want to give you a big snowy hug!', caught: 'Got you! A big snowy hug! ⛄', h: 4.3 };
}
// the goals: a big Christmas tree and a giant Easter basket, each with a beam of light over it
function makeTree() {
  const g = new THREE.Group();
  pineGeos.forEach(([geo, mat]) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; g.add(m); });
  const cols = [0xd8262e, 0xffd34d, 0x2a6ad8, 0xff6fd8, 0xffffff];
  for (let i = 0; i < 40; i++) {
    const y = rnd(1.0, 4.4), r = (1 - (y - 0.8) / 4.4) * 1.55 + 0.05, a = rnd(0, 6.28);
    const c = pick(cols), o = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.5, roughness: 0.3, metalness: 0.3 }));
    o.position.set(Math.cos(a) * r, y, Math.sin(a) * r); g.add(o);
  }
  const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.16 : 0.38, a = i / 10 * Math.PI * 2 + Math.PI / 2; i ? st.lineTo(Math.cos(a) * r, Math.sin(a) * r) : st.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const star = new THREE.Mesh(new THREE.ExtrudeGeometry(st, { depth: 0.08, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: 0xffd34d, emissive: 0xffb400, emissiveIntensity: 1.2 }));
  star.position.y = 5.25; g.add(star); g.userData.spin = star;
  // presents under the tree
  for (let i = 0; i < 4; i++) { const p = makeItem('present'); scene.remove(p); p.position.set(Math.cos(i * 1.6) * 2.1, 0.3, Math.sin(i * 1.6) * 2.1); g.add(p); }
  g.scale.setScalar(1.8);
  const beam = new THREE.Mesh(TG.beam, TM.beam); beam.scale.set(1.1, 1, 1.1); beam.position.y = 3; g.add(beam);
  scene.add(g); return g;
}
function makeBasket() {
  const g = new THREE.Group();
  const wicker = new THREE.MeshStandardMaterial({ map: canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#b07a3a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#7a4f22'; c.lineWidth = 6; for (let y = 0; y < h; y += 16) { c.beginPath(); for (let x = 0; x <= w; x += 16) c.lineTo(x, y + ((x / 16) % 2 ? 6 : 0)); c.stroke(); } }, 4, 2), roughness: 0.9, side: THREE.DoubleSide });
  const bowl = new THREE.Mesh(new THREE.LatheGeometry([[1.1, 0], [1.6, 0.4], [1.9, 1.2], [2.0, 1.5]].map(q => new THREE.Vector2(q[0], q[1])), 32), wicker); bowl.castShadow = true; g.add(bowl);
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(1.1, 32), wicker); bottom.rotation.x = -Math.PI / 2; bottom.position.y = 0.02; g.add(bottom);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.12, 8, 40), new THREE.MeshStandardMaterial({ color: 0x8a5a2a, roughness: 0.9 })); rim.rotation.x = Math.PI / 2; rim.position.y = 1.5; g.add(rim);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.1, 8, 40, Math.PI), rim.material); handle.position.y = 1.5; g.add(handle);
  const grass = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.85, 0.1, 32), new THREE.MeshStandardMaterial({ color: 0x7ee081, roughness: 1 })); grass.position.y = 1.3; g.add(grass);
  for (let i = 0; i < 9; i++) { const e = makeItem('egg'); scene.remove(e); e.position.set(Math.cos(i * 0.7) * rnd(0.3, 1.3), 1.55, Math.sin(i * 0.7) * rnd(0.3, 1.3)); e.rotation.z = rnd(-0.5, 0.5); g.add(e); }
  const beam = new THREE.Mesh(TG.beam, TM.beam); beam.scale.set(1.1, 1, 1.1); beam.position.y = 3; g.add(beam);
  scene.add(g); return g;
}

/* ---------------------------- missions ---------------------------- */
const MISSIONS = [
  { id: 'presents', icon: '🎁', text: 'Find the Christmas presents', item: 'present', count: 5, goal: 'tree', goalText: 'Bring them to the big Christmas tree!' },
  { id: 'ginger', icon: '🍪', text: 'Catch the Gingerbread Man!', npc: 'ginger' },
  { id: 'coins', icon: '🪙', text: 'Collect coins', item: 'coin', count: 30 },
  { id: 'eggs', icon: '🥚', text: 'Find the Easter eggs', item: 'egg', count: 5, goal: 'basket', goalText: 'Bring them to the Easter basket!' },
  { id: 'snowman', icon: '⛄', text: 'Get away from the giant snowman!', npc: 'snowman', time: 30 },
  { id: 'diamonds', icon: '💎', text: 'Grab the diamonds', item: 'diamond', count: 3 },
  { id: 'reindeer', icon: '🦌', text: 'Catch the runaway reindeer!', npc: 'reindeer' }
];
const ms = { m: null, got: 0, phase: '', items: [], goal: null, npc: null, t: 0, done: false, next: 0, round: 0 };
function clearMission() {
  ms.items.forEach(it => scene.remove(it)); ms.items = [];
  if (ms.goal) { scene.remove(ms.goal); ms.goal = null; }
  if (ms.npc) { scene.remove(ms.npc.g); ms.npc = null; }
  $('bubble').classList.add('hide');
}
function startMission(i) {
  clearMission();
  const m = MISSIONS[i % MISSIONS.length]; ms.m = m; ms.got = 0; ms.t = 0; ms.done = false; ms.next = 0; ms.round = Math.floor(i / MISSIONS.length);
  ms.count = m.count ? m.count + ms.round * (m.item === 'coin' ? 10 : 2) : 0;
  ms.phase = m.npc ? (m.npc === 'snowman' ? 'escape' : 'chase') : 'collect';
  if (m.item && m.item !== 'coin') {
    // the mission's own things, scattered around, each with a beam of light so he can spot them
    for (let k = 0; k < ms.count + 1; k++) {
      const it = makeItem(m.item); const [x, z] = spot(run.x, run.z, run.dx, run.dz, 35 + k * 12, 70 + k * 20); it.position.set(x, 1.0 + groundAt(x, z, 99), z);
      const beam = new THREE.Mesh(TG.beam, TM.beam); beam.scale.set(0.18, 0.5, 0.18); beam.position.y = 0.4; it.add(beam);
      ms.items.push(it);
    }
  }
  if (m.npc) {
    const npc = m.npc === 'ginger' ? makeGinger() : m.npc === 'reindeer' ? makeReindeer() : makeSnowman();
    const behind = m.npc === 'snowman';
    const [x, z] = behind ? [run.x - run.dx * 45, run.z - run.dz * 45] : spot(run.x, run.z, run.dx, run.dz, 40, 55, 0.5);
    npc.x = x; npc.z = z; npc.dir = rnd(0, 6.28); npc.ph = 0; npc.g.position.set(x, 0, z);
    ms.npc = npc;
  }
  if (m.item === 'coin') coinTrail(run.x, run.z, run.dx, run.dz);
  showMission();
  tip('<i>' + m.icon + '</i>' + m.text + (/!$/.test(m.text) ? '' : '!'), 3000);
}
function showMission() {
  const m = ms.m; if (!m) return;
  document.querySelector('#mission .mi').textContent = m.icon;
  let text = m.text, prog = '';
  if (ms.phase === 'collect') prog = ms.got + ' / ' + ms.count;
  else if (ms.phase === 'deliver') text = m.goalText;
  else if (ms.phase === 'escape') prog = Math.max(0, Math.ceil(m.time - ms.t)) + ' s';
  $('mText').textContent = text; $('mProg').textContent = prog;
}
function missionDone() {
  if (ms.done) return;
  ms.done = true; S.missions++; S.mission++; S.coins += 25; save();
  toast('🏆 Mission complete! +25 🪙'); sfx.win(); confetti();
  if (ms.npc && ms.phase !== 'escape') say(ms.npc, ms.npc.caught, 2.2);
  ms.next = 2.6;
}
function missionFail(msg) {
  toast(msg); sfx.hug();
  ms.next = -2.2;                    // try the same mission again in a moment
}
function nearestMissionTarget() {
  if (ms.phase === 'deliver' && ms.goal) return ms.goal.position;
  if (ms.npc) return ms.npc.g.position;
  let best = null, bd = 1e9;
  const list = ms.m && ms.m.item === 'coin' ? loose.filter(it => it.userData.type === 'coin') : ms.items;
  list.forEach(it => { const d = Math.hypot(it.position.x - run.x, it.position.z - run.z); if (d < bd) { bd = d; best = it.position; } });
  return best;
}
function updateMission(dt) {
  if (!ms.m) return;
  if (ms.next > 0) { ms.next -= dt; if (ms.next <= 0) { ms.next = 0; startMission(S.mission); } return; }
  if (ms.next < 0) { ms.next += dt; if (ms.next >= 0) { ms.next = 0; startMission(S.mission); } return; }
  if (ms.done) return;
  const m = ms.m;
  if (ms.phase === 'collect' && ms.got >= ms.count) {
    if (m.goal) {
      ms.phase = 'deliver';
      ms.goal = m.goal === 'tree' ? makeTree() : makeBasket();
      const [x, z] = spot(run.x, run.z, run.dx, run.dz, 90, 130, 0.9); ms.goal.position.set(x, 0, z); clearSpot(ms.goal.position, 7);
      ms.items.forEach(it => scene.remove(it)); ms.items = [];
      tip('<i>' + (m.goal === 'tree' ? '🎄' : '🧺') + '</i>' + m.goalText, 3000); sfx.tier();
      showMission();
    } else missionDone();
  }
  if (ms.phase === 'deliver' && ms.goal && Math.hypot(ms.goal.position.x - run.x, ms.goal.position.z - run.z) < 5.5) missionDone();
  if (ms.phase === 'escape') { ms.t += dt; showMission(); if (ms.t >= m.time) { missionDone(); if (ms.npc) say(ms.npc, 'Whew, you are too fast for me!', 2.4); } }
  if (ms.goal && ms.goal.userData.spin) ms.goal.userData.spin.rotation.y += dt * 1.5;
}
// the characters move and talk
function updateNpc(dt) {
  const n = ms.npc; if (!n) return;
  if (window.DASH && DASH.freeze) { n.g.position.set(n.x, 0, n.z); return; }     // tests only
  const dx = run.x - n.x, dz = run.z - n.z, d = Math.hypot(dx, dz) || 1;
  let speed = 0, want = n.dir;
  if (ms.done) { speed = 0; }
  else if (ms.phase === 'escape') {
    // the snowman hops after him, a little slower than super speed
    speed = 13 + ms.round * 1.5 + Math.min(4, ms.t * 0.12);
    want = Math.atan2(dx, dz);
    if (d < 2.2) { missionFail('⛄ Snowy hug! Try again!'); say(n, n.caught, 2); return; }
  } else {
    // running away: away from him, with zigzags, and turning back around if it gets too far
    speed = (d < 20 ? 15 : 12) + ms.round;
    const away = Math.atan2(-dx, -dz) + Math.sin(n.ph * 0.35) * 0.8;
    want = d > 95 ? Math.atan2(dx, dz) + 1.2 : away;
    if (d < 1.9) { missionDone(); return; }
  }
  n.dir += Math.atan2(Math.sin(want - n.dir), Math.cos(want - n.dir)) * Math.min(1, dt * 3);
  n.x += Math.sin(n.dir) * speed * dt; n.z += Math.cos(n.dir) * speed * dt;
  n.ph += dt * (speed > 0 ? 6 + speed * 0.4 : 2);
  // trees are in their way too
  trees.forEach(t => { const rr = (t.kind === 'pine' ? 1.2 : 0.4) * t.s + 0.3, ex = n.x - t.x, ez = n.z - t.z, e2 = ex * ex + ez * ez; if (e2 < rr * rr && e2 > 1e-6) { const e = Math.sqrt(e2); n.x = t.x + ex / e * rr; n.z = t.z + ez / e * rr; } });
  pushOutOfBuildings(n, 0, 0.8);
  n.g.position.set(n.x, 0, n.z);
  const face = n.kind === 'ginger' ? Math.atan2(dx, dz) : n.dir;      // the Gingerbread Man looks back at him while he runs
  if (n.kind === 'ginger') {
    n.g.rotation.y = face; n.body.position.y = Math.abs(Math.sin(n.ph)) * 0.35; n.body.rotation.z = Math.sin(n.ph) * 0.25;
  } else if (n.kind === 'reindeer') {
    n.g.rotation.y = n.dir + Math.PI; n.body.position.y = Math.abs(Math.sin(n.ph)) * 0.2;
    n.legs.forEach((l, i) => { l.rotation.x = Math.sin(n.ph + (i % 2 ? Math.PI : 0) + (i > 1 ? 0.6 : 0)) * 0.7; });
  } else {
    n.g.rotation.y = n.dir + Math.PI; const hop = Math.abs(Math.sin(n.ph * 0.6)); n.body.position.y = hop * 0.7; n.body.scale.set(1 + (1 - hop) * 0.06, 1 - (1 - hop) * 0.06, 1 + (1 - hop) * 0.06);
    n.arms.forEach((a, i) => { a.rotation.z = Math.sin(n.ph * 0.6 + i) * 0.3; });
  }
  if (!n.sayT) n.sayT = 0;
  n.sayT -= dt; if (n.sayT < -6 && d < 70) say(n, n.say, 3);
}
// move a spot clear of buildings (for the Christmas tree and the Easter basket)
function clearSpot(p, pad) {
  for (let k = 0; k < 6; k++) { let hit = false; buildings.forEach(b => { const [lx, lz] = local(b, p.x, p.z); if (inside(b, lx, lz, pad)) { hit = true; p.x += b.w + pad * 2; } }); if (!hit) return; }
}
function say(n, text, secs) { n.saying = text; n.sayT = secs; }
function updateBubble() {
  const n = ms.npc, b = $('bubble');
  if (!n || !n.saying || n.sayT <= 0 || run.state !== 'run') { b.classList.add('hide'); return; }
  const v = new THREE.Vector3(n.x, n.h * (n.kind === 'ginger' ? 1.25 : 1) + 0.3, n.z).project(camera);
  if (v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) { b.classList.add('hide'); return; }
  b.textContent = n.saying; b.classList.remove('hide');
  b.style.left = ((v.x + 1) / 2 * innerWidth) + 'px'; b.style.top = ((1 - v.y) / 2 * innerHeight) + 'px';
}

/* ---------------------------- climbing ----------------------------
   Pine trees (up the outside of the branches to the very tip), bare
   trees (up the trunk), flagpoles, utility poles, and the ladders on
   the towers (which lead onto the roof). */
const PINE = [[0.8, 3.2, 1.6], [2.05, 4.15, 1.25], [3.2, 5.0, 0.85], [4.75, 5.12, 0.5]];       // [bottom, top, radius] of each layer
function pineR(y) { let r = 0.22; PINE.forEach(([b0, t0, r0]) => { if (y >= b0 && y <= t0) r = Math.max(r, r0 * (t0 - y) / (t0 - b0)); }); return r; }
function climbables() {
  const out = [];
  // r: how close he must be to grab it; sr: where his hands and feet really touch (the bark, the branches, the pole)
  trees.forEach(t => out.push(t.kind === 'pine'
    ? { kind: 'pine', t, x: t.x, z: t.z, top: 5.1 * t.s, r: (y) => pineR(y / t.s) * t.s + 0.12, sr: (y) => Math.max(0.05, 0.2 - 0.15 * y / (5.1 * t.s)) * t.s }
    : { kind: 'bare', x: t.x, z: t.z, top: 8.6 * t.s, r: (y) => (0.22 - 0.12 * Math.min(1, y / (9 * t.s))) * t.s + 0.2, sr: (y) => (0.22 - 0.12 * Math.min(1, y / (9 * t.s))) * t.s }));
  poles.forEach(pl => out.push({ kind: pl.kind === 'flag' ? 'flagpole' : 'pole', x: pl.x, z: pl.z, top: pl.top, r: () => pl.r + 0.22, sr: () => pl.r }));
  buildings.forEach(b => { if (!b.ladder) return; const [x, z] = world(b, b.ladder.lx, b.ladder.lz); out.push({ kind: 'ladder', x, z, top: b.h + 0.1, r: () => 0.3, sr: () => 0, ang: b.rot, b }); });
  return out;
}
// the nearest thing he could grab right now (within reach of his body at his height)
function nearClimbable() {
  let best = null, bd = 1e9;
  climbables().forEach(c => {
    if (run.y > c.top - 0.3) return;
    const d = Math.hypot(run.x - c.x, run.z - c.z) - c.r(Math.max(0, run.y + 0.8));
    if (d < 1.6 && d < bd) { bd = d; best = c; }
  });
  return best;
}
const TOPS = { pine: '🌲 Top of the tree!', bare: '🌳 Top of the tree!', flagpole: '🚩 Top of the flagpole!', pole: '⚡ Top of the pole!', ladder: '🏢 On the roof!' };
/* He climbs hand over hand. Each hand and foot grips a real spot on the
   bark, the branches, the pole or a ladder rung and stays put there while
   his body moves; when a hand gets too low it lets go and reaches up for
   a new grip (the other hand holds on meanwhile), and his feet step up
   the same way. His arms and legs bend to reach each grip (see ik()). */
const SH_Y = 0.93, HIP_Y = 0.58, CLIMB_V = 1.4, CLIMB_DOWN = 2.0;
const RANGE = { h: [-0.17, 0.32], f: [-0.52, -0.1] };       // where each grip may be, from his shoulders (h) or hips (f)
const rungUp = (y) => 0.3 + 0.35 * Math.floor((y - 0.3) / 0.35), rungDown = (y) => 0.3 + 0.35 * Math.ceil((y - 0.3) / 0.35);
function limbIdeal(cl, type, sd) {
  const c = cl.c;
  if (c.kind === 'ladder') return sd * (type === 'h' ? 0.27 : 0.13);
  const rad = c.sr(cl.y + (type === 'h' ? 1.1 : 0.3));
  return cl.ang + sd * Math.asin(Math.min(0.9, (type === 'h' ? 0.13 : 0.12) / Math.max(0.02, rad)));
}
// a grip { y, a } as a point in the world (a is the angle round a trunk, or the distance along a ladder rung)
function gripAt(c, y, a, lift, out) {
  if (c.kind === 'ladder') { const ca = Math.cos(c.ang), sa = Math.sin(c.ang); return out.set(c.x + ca * a + sa * lift, y, c.z - sa * a + ca * lift); }
  const r = c.sr(y) + lift;
  return out.set(c.x + Math.sin(a) * r, y, c.z + Math.cos(a) * r);
}
function limbPos(cl, L, out) {
  const e = L.t < 1 ? L.t * L.t * (3 - 2 * L.t) : 1;
  const y = L.from.y + (L.y - L.from.y) * e, a = cl.c.kind === 'ladder' ? L.from.a + (L.a - L.from.a) * e : L.from.a + angDiff(L.a, L.from.a) * e;
  gripAt(cl.c, y, a, (L.type === 'h' ? 0.05 : 0.09) + (L.t < 1 ? Math.sin(Math.PI * e) * 0.13 : 0), out);
  if (L.type === 'f') out.y += 0.07;
  return out;
}
function setLimb(cl, L, y, a, dur) {
  L.from = { y: L.t < 1 ? L.from.y + (L.y - L.from.y) * L.t : L.y, a: L.t < 1 ? L.from.a : L.a };
  L.y = y; L.a = a; L.t = 0; L.dur = dur;
}
function newLimbs(cl) {
  const c = cl.c; cl.limbs = {};
  [['h', SH_Y, [0.2, 0.0]], ['f', HIP_Y, [-0.24, -0.44]]].forEach(([type, base, ys]) => [-1, 1].forEach((sd, i) => {
    let y = Math.max(type === 'h' ? 0.5 : 0.06, cl.y + base + ys[i]);
    if (c.kind === 'ladder') y = type === 'h' ? rungUp(y) : rungUp(y) + 0.0;
    if (c.kind !== 'ladder' && type === 'h') y = Math.min(y, c.top - 0.1);
    const L = { type, sd, y, a: limbIdeal(cl, type, sd), t: 1, dur: 0.12 }; L.from = { y: L.y, a: L.a };
    cl.limbs[type + sd] = L;
  }));
}
function planLimbs(cl, dt, dir, side) {
  const c = cl.c;
  ['h', 'f'].forEach(type => {
    const base = cl.y + (type === 'h' ? SH_Y : HIP_Y), [lo, hi] = RANGE[type];
    const pair = [cl.limbs[type + -1], cl.limbs[type + 1]];
    pair.forEach(L => { if (L.t < 1) L.t = Math.min(1, L.t + dt / L.dur); });
    const busy = pair.some(L => L.t < 1);
    let best = null, worst = 0;
    pair.forEach(L => {
      if (L.t < 1) return;
      const rel = L.y - base; let need = 0;
      if (dir > 0 && rel < lo) need = lo - rel;
      if (dir < 0 && rel > hi + 0.04) need = rel - hi;
      if (c.kind !== 'ladder') { const da = Math.abs(angDiff(L.a, limbIdeal(cl, type, L.sd))) * Math.max(0.05, c.sr(L.y)); if (da > 0.16) need = Math.max(need, da); }
      if (rel < lo - 0.22 || rel > hi + 0.3) need += 1;                 // out of reach: it has to move now
      if (need > worst) { worst = need; best = L; }
    });
    if (!best || (busy && worst < 1)) return;
    let ny = dir > 0 ? base + hi : dir < 0 ? base + lo + 0.05 : Math.max(base + lo, Math.min(base + hi, best.y));
    if (c.kind === 'ladder') ny = dir < 0 ? rungDown(ny) : rungUp(ny);
    ny = Math.max(type === 'h' ? 0.5 : 0.06, ny);
    if (type === 'h') ny = Math.min(ny, c.kind === 'ladder' ? c.top + 0.8 : c.top - 0.1);
    let na = limbIdeal(cl, type, best.sd);
    if (c.kind !== 'ladder' && side) na += side * 0.12 / Math.max(0.05, c.sr(ny));
    setLimb(cl, best, ny, na, type === 'h' ? 0.2 : 0.16);
  });
}
/* A pine is climbed up its trunk, in among the branches. While he is in
   there, that one tree is swapped for a copy with see-through branches so
   he can still be seen. */
const glassPine = new THREE.Group();
{
  const see = (m) => { const c = m.clone(); c.transparent = true; c.opacity = 1; return c; };
  const seeM = { pine: see(M.pine), snow: see(M.snow) }; glassPine.userData.mats = [seeM.pine, seeM.snow];
  pineGeos.forEach(([g, m], i) => { if (i === 0) return; const mesh = new THREE.Mesh(g, m === M.pine ? seeM.pine : seeM.snow); mesh.renderOrder = 2; glassPine.add(mesh); });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.2, 5.0, 8).translate(0, 2.5, 0), M.bark); trunk.castShadow = true; glassPine.add(trunk);
  // stubby branches to hold on to
  for (let i = 0; i < 14; i++) { const y = 0.9 + i * 0.28, br = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.045, 0.7 * (1 - y / 5.2) + 0.25, 5).translate(0, 0.35, 0), M.bark); br.position.y = y; br.rotation.order = "YXZ"; br.rotation.set(1.25, i * 2.4, 0); glassPine.add(br); }
  glassPine.visible = false; scene.add(glassPine);
}
let seeThrough = null;
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
let seeFade = 1;
function showPine(t) { tmpQ.setFromAxisAngle(Y, t.rot || 0); tmpS.setScalar(t.s); tmpP.set(t.x, 0, t.z); tmpM.compose(tmpP, tmpQ, tmpS); pineParts.forEach(m => { m.setMatrixAt(t.i, tmpM); m.instanceMatrix.needsUpdate = true; }); }
function pineView(dt) {
  const want = run.climb && run.climb.c.kind === 'pine' && !run.climb.top ? run.climb.c.t : null;
  if (want && want !== seeThrough) {
    if (seeThrough) showPine(seeThrough);
    seeThrough = want; seeFade = 1; glassPine.visible = true;
    pineParts.forEach(m => { m.setMatrixAt(want.i, ZERO); m.instanceMatrix.needsUpdate = true; });
    glassPine.position.set(want.x, 0, want.z); glassPine.rotation.y = want.rot || 0; glassPine.scale.setScalar(want.s);
  }
  // the branches fade to see-through (and back) instead of popping
  seeFade = Math.max(0, Math.min(1, seeFade + (want ? -dt : dt) * 2.5));
  glassPine.userData.mats.forEach(m => { m.opacity = 0.3 + 0.7 * seeFade; m.depthWrite = seeFade > 0.95; });
  if (!want && seeThrough && seeFade >= 1) { showPine(seeThrough); seeThrough = null; glassPine.visible = false; }
}
function startClimb(c) {
  if (!c || run.climb) return;
  const ang = c.kind === 'ladder' ? c.ang : Math.atan2(run.x - c.x, run.z - c.z);
  const y = Math.max(0, Math.min(c.top - 1.0, run.y));
  const cl = run.climb = { c, ang, y, vy: 0, ph: 0, top: false, m: null, rr: Math.hypot(run.x - c.x, run.z - c.z), snap: { x: 0, y: run.y - y, z: 0 } };
  if (c.kind === 'ladder') { const px = c.x + Math.sin(ang) * 0.3, pz = c.z + Math.cos(ang) * 0.3; cl.snap.x = run.x - px; cl.snap.z = run.z - pz; cl.rr = 0.3; }
  newLimbs(cl);
  run.v = 0; run.vy = 0; run.jumps = 0; run.lookHold = 0;
  sfx.grab(); S.climbs = (S.climbs || 0) + 1;
  tip('<i>🧗</i>Push up to climb! Jump to leap off.', 2400);
}
function letGo() {
  if (!run.climb) return;
  const cl = run.climb;
  if (cl.top) { run.x += Math.sin(cl.ang) * 0.7; run.z += Math.cos(cl.ang) * 0.7; }        // step off the very top
  run.lastGrab = cl.c; run.climb = null; run.vy = 0; run.grabCD = 1.2;
}
// pulling himself up over the top (onto the tip, or over the edge of the roof), or back down onto the trunk
function startMantle(down) {
  const cl = run.climb, c = cl.c, from = { x: run.x, y: run.y, z: run.z };
  let to;
  if (down) {
    cl.ang = run.camYaw; cl.y = c.top - 1.0; cl.rr = c.sr(cl.y + 0.9) + 0.2; cl.top = false;
    to = { x: c.x + Math.sin(cl.ang) * cl.rr, y: cl.y, z: c.z + Math.cos(cl.ang) * cl.rr };
    newLimbs(cl);
  } else if (c.kind === 'ladder') {
    const b = c.b, [wx, wz] = world(b, 0, b.d / 2 - 1.1); to = { x: wx, y: b.roofAt(0, b.d / 2 - 1.1), z: wz };
    ['h-1', 'h1'].forEach(k => setLimb(cl, cl.limbs[k], c.top + 0.82, cl.limbs[k].sd * 0.27, 0.22));
  } else {
    to = { x: c.x, y: c.top, z: c.z };
    ['h-1', 'h1'].forEach(k => setLimb(cl, cl.limbs[k], c.top - 0.15, limbIdeal(cl, 'h', cl.limbs[k].sd), 0.22));
  }
  cl.m = { t: 0, dur: down ? 0.4 : 0.6, from, to, down };
  cl.snap = { x: 0, y: 0, z: 0 };
}
function mantleStep(dt) {
  const cl = run.climb, c = cl.c, m = cl.m;
  m.t = Math.min(1, m.t + dt / m.dur);
  ['h-1', 'h1'].forEach(k => { const L = cl.limbs[k]; if (L.t < 1) L.t = Math.min(1, L.t + dt / L.dur); });
  const e = m.t, ev = m.down ? e * e : 1 - (1 - e) * (1 - e), eh = m.down ? 1 - (1 - e) * (1 - e) : e * e;   // up first, then over (or out first, then down)
  run.x = m.from.x + (m.to.x - m.from.x) * eh; run.z = m.from.z + (m.to.z - m.from.z) * eh; run.y = m.from.y + (m.to.y - m.from.y) * ev;
  if (m.t < 1) return;
  cl.m = null;
  if (m.down) return;
  if (c.kind === 'ladder') {
    run.climb = null; run.vy = 0;
    if (!run.tops.ladder) { run.tops.ladder = 1; toast(TOPS.ladder); sfx.tier(); }
    S.roofs = (S.roofs || 0) + 1; return;
  }
  cl.top = true; cl.ang = run.camYaw + Math.PI;
  if (!run.tops[c.kind]) { run.tops[c.kind] = 1; toast(TOPS[c.kind]); sfx.tier(); }
  S.tops = (S.tops || 0) + 1;
  if (!run.tips.look) { run.tips.look = 1; setTimeout(() => { if (run.climb && run.climb.top) tip('<i>👀</i>Push left or right to look around.<br>Drag the screen to look down.', 3400); }, 1600); }
}
function climbStep(dt, s) {
  const cl = run.climb, c = cl.c;
  if (cl.m) { mantleStep(dt); return; }
  if (cl.top) {
    // standing on the very top: the joystick turns him (and the view) all the way round; pull down to climb back down
    if (Math.abs(s.x) > 0.25 && Math.abs(s.x) > Math.abs(s.y)) { run.camYaw -= s.x * 1.5 * dt; run.camYawT = run.camYaw; }
    cl.ang = run.camYaw + Math.PI;
    run.x = c.x; run.z = c.z; run.y = c.top;
    if (s.y > 0.7 && s.y > Math.abs(s.x) * 1.5) startMantle(true);
    return;
  }
  // the joystick only does one thing at a time: up or down, or round the trunk (whichever way it is pushed most)
  const sideways = Math.abs(s.x) > 0.45 && Math.abs(s.x) > Math.abs(s.y) * 1.3;
  const want = !sideways && Math.abs(s.y) > 0.25 ? -Math.sign(s.y) * Math.min(1, (Math.abs(s.y) - 0.25) / 0.5) : 0;
  const reaching = cl.limbs['h-1'].t < 1 || cl.limbs.h1.t < 1;
  // he pulls up while both hands hold on and slows while one hand reaches: a steady climbing rhythm
  const tv = want > 0 ? want * CLIMB_V * (reaching ? 0.7 : 1.25) : want * CLIMB_DOWN;
  cl.vy += (tv - cl.vy) * Math.min(1, dt * 6);
  const maxY = c.top - 1.0;
  cl.y = Math.max(0, Math.min(maxY, cl.y + cl.vy * dt));
  if (cl.y <= 0 && want < 0) { letGo(); return; }
  let side = 0;
  if (c.kind !== 'ladder' && sideways) { side = Math.sign(s.x); cl.ang += side * Math.min(1.6, 0.9 / (c.sr(cl.y + 0.9) + 0.2)) * dt; }   // round the trunk
  planLimbs(cl, dt, want > 0.05 ? 1 : want < -0.05 ? -1 : 0, side);
  cl.ph += dt;
  const rr = c.kind === 'ladder' ? 0.3 : c.sr(cl.y + 0.9) + 0.17;
  cl.rr += (rr - cl.rr) * Math.min(1, dt * 8);
  const dk = Math.exp(-dt * 9); cl.snap.x *= dk; cl.snap.y *= dk; cl.snap.z *= dk;
  run.x = c.x + Math.sin(cl.ang) * cl.rr + cl.snap.x; run.z = c.z + Math.cos(cl.ang) * cl.rr + cl.snap.z; run.y = cl.y + cl.snap.y;
  run.dx = -Math.sin(cl.ang); run.dz = -Math.cos(cl.ang);
  if (cl.y >= maxY - 0.001 && want > 0.2) startMantle(false);
}
function leap(s, fx, fz, rx, rz) {
  const cl = run.climb; if (cl.m) return;
  run.climb = null; run.lastGrab = cl.c; run.grabCD = 0.8;
  let wx = Math.sin(cl.ang), wz = Math.cos(cl.ang);                 // away from the tree (or straight ahead from the top)...
  if (s.m > 0.2) { wx = fx * -s.y + rx * s.x; wz = fz * -s.y + rz * s.x; const l = Math.hypot(wx, wz) || 1; wx /= l; wz /= l; }   // ...or where the joystick points
  run.dx = wx; run.dz = wz; run.v = 14; run.vy = 12; run.jumps = 1; sfx.jump();
}

/* ---------------------------- zip lines ----------------------------
   Steel cables strung downhill: from a tower or flat roof, the top of a
   flagpole, a pole or a tree, down to another one lower down. He earns
   his zip line handle by collecting coins (it costs ZIP_PRICE), then
   climbs up to the high end, jumps up to grab the handle and rides it
   down. At the low end he lands on the roof, grabs the trunk or pole,
   or stands on top of the pine. The lines are picked fresh from what is
   around him, so there are always some nearby. */
const ZIP_PRICE = 150, ZN = 6, BAR = 0.32, HANG = 1.36;
const ZMAT = {
  cable: new THREE.MeshStandardMaterial({ color: 0x30343c, metalness: 0.85, roughness: 0.3 }),
  post: new THREE.MeshStandardMaterial({ color: 0x8a9099, metalness: 0.7, roughness: 0.4 }),
  handle: new THREE.MeshStandardMaterial({ color: 0xff7a1a, roughness: 0.4 }),
  wheel: new THREE.MeshStandardMaterial({ color: 0xffd34d, metalness: 0.6, roughness: 0.3 }),
  flag: new THREE.MeshStandardMaterial({ color: 0xff7a1a, side: THREE.DoubleSide, roughness: 0.6 })
};
const UPV = new THREE.Vector3(0, 1, 0);
function makeZip() {
  const g = new THREE.Group(); g.visible = false; scene.add(g);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 6), ZMAT.cable); cable.castShadow = true; g.add(cable);
  const posts = [0, 1].map(() => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1, 8).translate(0, 0.5, 0), ZMAT.post); p.castShadow = true; g.add(p); return p; });
  const pennant = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.42).translate(0.35, -0.21, 0), ZMAT.flag); g.add(pennant);
  // the handle: a yellow pulley on the cable, two straps and an orange bar to hold
  const trolley = new THREE.Group(); g.add(trolley);
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 16), ZMAT.wheel); wheel.rotation.z = Math.PI / 2; trolley.add(wheel);
  [-1, 1].forEach(sd => { const st = new THREE.Mesh(new THREE.BoxGeometry(0.03, BAR, 0.03), ZMAT.cable); st.position.set(sd * 0.1, -BAR / 2, 0); st.rotation.z = sd * 0.5; trolley.add(st); });
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 10), ZMAT.handle); bar.rotation.z = Math.PI / 2; bar.position.y = -BAR; bar.castShadow = true; trolley.add(bar);
  return { g, cable, posts, pennant, trolley, wheel, on: false, ts: 0.6 };
}
const zips = Array.from({ length: ZN }, makeZip);
const posOf = (o) => o.g && o.g.isGroup && o.h ? [o.g.position.x, o.g.position.z] : [o.x, o.z];
// the spot on a roof toward (tx, tz), a little in from the edge
function roofPoint(b, tx, tz, inset) {
  const [lx, lz] = local(b, tx, tz), hw = b.w / 2 - inset, hd = b.d / 2 - inset;
  const k = Math.min(1, hw / Math.max(1e-3, Math.abs(lx)), hd / Math.max(1e-3, Math.abs(lz)));
  return world(b, lx * k, lz * k);
}
function zipAnchors(px, pz) {
  const out = [], near = (x, z) => Math.hypot(x - px, z - pz) < 100;
  poles.forEach(pl => { if (near(pl.x, pl.z)) out.push({ kind: pl.kind === 'flag' ? 'flagpole' : 'pole', obj: pl, x: pl.x, z: pl.z, top: pl.top }); });
  trees.forEach(t => { if (near(t.x, t.z)) out.push({ kind: t.kind, obj: t, x: t.x, z: t.z, top: (t.kind === 'pine' ? 5.1 : 8.6) * t.s }); });
  buildings.forEach(b => { if (b.kind !== 'house' && near(b.g.position.x, b.g.position.z)) out.push({ kind: b.kind, obj: b, x: b.g.position.x, z: b.g.position.z, top: b.h + 0.12, roof: true }); });
  return out;
}
// where the cable is tied at each end (or null if these two can't be joined)
function zipEnds(A, B) {
  let ax = A.x, az = A.z, bx = B.x, bz = B.z;
  if (A.roof) [ax, az] = roofPoint(A.obj, B.x, B.z, 0.7);
  if (B.roof) [bx, bz] = roofPoint(B.obj, ax, az, 0.9);
  const dist = Math.hypot(bx - ax, bz - az);
  if (dist < 14 || dist > 46) return null;
  const ay = A.top + (A.roof ? 2.4 : 2.0);                       // a post above the roof or the top of the pole or tree
  let by, bBase = null;
  if (B.roof) { by = B.top + 2.4; bBase = B.top; }
  else if (B.kind === 'pine') { by = B.top + 2.0; bBase = B.top; }
  else { by = Math.min(B.top - 0.3, ay - Math.max(3, dist * 0.16)); if (by < 3.4) return null; }   // tied partway up a trunk or pole
  const drop = ay - by;
  if (drop < 3 || drop > dist * 0.5) return null;
  return { a: new THREE.Vector3(ax, ay, az), b: new THREE.Vector3(bx, by, bz), aBase: A.top, bBase, dist };
}
// nothing in the way of him hanging under the cable all the way down
function zipClear(e, A, B) {
  const n = Math.ceil(e.dist / 1.5);
  for (let i = 1; i < n; i++) {
    const t = i / n, x = e.a.x + (e.b.x - e.a.x) * t, z = e.a.z + (e.b.z - e.a.z) * t, cy = e.a.y + (e.b.y - e.a.y) * t, feet = cy - BAR - HANG;
    const nearEnd = Math.min(t * e.dist, (1 - t) * e.dist) < 1.6;
    if (!nearEnd && groundAt(x, z, 99) > feet - 0.3) return false;
    if (feet < 0.8) return false;
    for (const tr of trees) {
      if (tr === A.obj || tr === B.obj) continue;
      const r = (tr.kind === 'pine' ? 1.7 : 1.3) * tr.s + 0.4, d2 = (tr.x - x) ** 2 + (tr.z - z) ** 2;
      if (d2 < r * r && feet < (tr.kind === 'pine' ? 5.3 : 9.1) * tr.s) return false;
    }
    for (const pl of poles) { if (pl === A.obj || pl === B.obj) continue; if (Math.hypot(pl.x - x, pl.z - z) < 1.4 && feet < pl.top + 0.3) return false; }
  }
  return true;
}
function setZip(z, A, B, e) {
  Object.assign(z, { A, B, a: e.a, b: e.b, on: true, ts: 0.6, ax: posOf(A.obj), bx: posOf(B.obj) });
  const d = e.b.clone().sub(e.a); z.len = d.length(); z.dir = d.divideScalar(z.len);
  z.h = Math.hypot(z.dir.x, z.dir.z); z.hd = [z.dir.x / z.h, z.dir.z / z.h]; z.yaw = Math.atan2(z.dir.x, z.dir.z);
  z.cable.position.copy(e.a).add(e.b).multiplyScalar(0.5); z.cable.quaternion.setFromUnitVectors(UPV, z.dir); z.cable.scale.set(1, z.len, 1);
  const [pa, pb] = z.posts;
  pa.position.set(e.a.x, e.aBase, e.a.z); pa.scale.set(1, e.a.y - e.aBase + 0.15, 1);
  pb.visible = e.bBase != null; if (pb.visible) { pb.position.set(e.b.x, e.bBase, e.b.z); pb.scale.set(1, e.b.y - e.bBase + 0.15, 1); }
  z.pennant.position.set(e.a.x, e.a.y + 0.12, e.a.z); z.pennant.rotation.y = z.yaw + Math.PI / 2;
  z.trolley.rotation.y = z.yaw;
  z.g.visible = true;
  // a few coins to grab on the way down
  loose.filter(it => it.userData.type === 'coin' && Math.hypot(it.position.x - run.x, it.position.z - run.z) > 70).slice(0, 3).forEach((it, k) => {
    const t = 0.3 + k * 0.2; it.position.set(e.a.x + (e.b.x - e.a.x) * t, e.a.y + (e.b.y - e.a.y) * t - BAR - 0.9, e.a.z + (e.b.z - e.a.z) * t);
  });
}
function refreshZips(px, pz) {
  const used = new Set();
  zips.forEach(z => {
    if (!z.on) return;
    const [ax, az] = posOf(z.A.obj), [bx, bz] = posOf(z.B.obj), riding = run.zip && run.zip.z === z;
    const moved = ax !== z.ax[0] || az !== z.ax[1] || bx !== z.bx[0] || bz !== z.bx[1];
    if (!riding && (moved || Math.hypot((z.a.x + z.b.x) / 2 - px, (z.a.z + z.b.z) / 2 - pz) > 150)) { z.on = false; z.g.visible = false; return; }
    used.add(z.A.obj); used.add(z.B.obj);
  });
  const free = zips.filter(z => !z.on);
  if (!free.length) return;
  const an = zipAnchors(px, pz).filter(a => !used.has(a.obj));
  const starts = an.filter(a => Math.hypot(a.x - px, a.z - pz) < 90).sort(() => Math.random() - 0.5);
  // a good mix: roofs first, and no more than 2 lines starting from each kind of thing
  const cat = (a) => a.roof ? 'roof' : a.kind === 'pine' || a.kind === 'bare' ? 'tree' : a.kind;
  const count = {}; zips.forEach(z => { if (z.on) count[cat(z.A)] = (count[cat(z.A)] || 0) + 1; });
  starts.sort((p, q) => (q.roof ? 1 : 0) - (p.roof ? 1 : 0));
  for (const A of starts) {
    if (!free.length) break;
    if (used.has(A.obj) || (count[cat(A)] || 0) >= 2) continue;
    const ends = an.filter(B => B !== A && !used.has(B.obj)).sort(() => Math.random() - 0.5);
    for (const B of ends) {
      const e = zipEnds(A, B);
      if (!e || !zipClear(e, A, B)) continue;
      setZip(free.shift(), A, B, e); used.add(A.obj); used.add(B.obj); count[cat(A)] = (count[cat(A)] || 0) + 1;
      break;
    }
  }
}
// the zip line whose high end he is at right now (standing on the roof by its post, or on top of its pole or tree)
function nearZipStart() {
  for (const z of zips) {
    if (!z.on) continue;
    if (z.A.roof) { if (!run.climb && !run.zip && Math.abs(run.y - z.A.top) < 0.4 && Math.hypot(run.x - z.a.x, run.z - z.a.z) < 2.6) return z; }
    else if (run.climb && run.climb.top && Math.hypot(run.x - z.a.x, run.z - z.a.z) < 0.6) return z;
  }
  return null;
}
function buyZip() {
  if (S.zipOwned || S.coins < ZIP_PRICE) return;
  S.coins -= ZIP_PRICE; S.zipOwned = true; save();
  sfx.win(); confetti(); toast('🪢 Your own zip line handle!');
  tip('<i>🪢</i>Tap ZIP to ride the zip line!', 2600);
}
function zipStart(z) {
  if (!S.zipOwned || run.zip) return;
  run.climb = null;
  run.zip = { z, s: 0.6, v: 2, t: 0, from: { x: run.x, y: run.y, z: run.z }, sw: 0, swv: 0, bar: [0, 0, 0] };
  run.vy = 0; run.jumps = 0; run.lookHold = 0; run.pitch = Math.min(run.pitch, 0.2);
  S.zips = (S.zips || 0) + 1; save(); sfx.zip();
  if (!run.tips.zip) { run.tips.zip = 1; tip('<i>🪢</i>Wheee! Tap JUMP to let go early.', 2400); }
}
function zipLetGo(hop) {
  const zr = run.zip; if (!zr || zr.t < 0.35) return;
  const z = zr.z; run.zip = null;
  run.dx = z.hd[0]; run.dz = z.hd[1]; run.v = zr.v * z.h; run.vy = zr.v * z.dir.y + (hop ? 5 : 0); run.jumps = 1; run.grabCD = 0.6;
}
function zipStep(dt) {
  const zr = run.zip, z = zr.z;
  zr.t += dt;
  const grabbing = zr.t < 0.35, left = z.len - zr.s;
  // speed: gravity down the slope, a little air, and a gentle brake before the end
  let acc = grabbing ? 0 : 3 + 14 * -z.dir.y - 0.01 * zr.v * zr.v;           // a zippy ride even on a gentle line
  const v0 = zr.v;
  zr.v = Math.max(1.5, Math.min(24, zr.v + acc * dt));
  if (left < 10) zr.v = Math.min(zr.v, 2.5 + left * 1.8);
  acc = (zr.v - v0) / Math.max(dt, 1e-3);
  if (!grabbing) zr.s = Math.min(z.len - 0.5, zr.s + zr.v * dt);
  // he swings under the handle: back as he speeds up, forward as he slows down
  zr.swv += ((-acc * 0.025 - zr.sw) * 28 - zr.swv * 3.5) * dt; zr.sw = Math.max(-0.5, Math.min(0.5, zr.sw + zr.swv * dt));
  z.ts = zr.s;
  const hx = z.a.x + z.dir.x * zr.s, hy = z.a.y + z.dir.y * zr.s - BAR, hz = z.a.z + z.dir.z * zr.s;
  zr.bar = [hx, hy, hz];
  const bx = hx + z.hd[0] * Math.sin(zr.sw) * HANG, by = hy - Math.cos(zr.sw) * HANG, bz = hz + z.hd[1] * Math.sin(zr.sw) * HANG;
  if (grabbing) {
    // a little jump up to catch hold of the bar
    const k = zr.t / 0.35, e = k * k * (3 - 2 * k), f = zr.from;
    run.x = f.x + (bx - f.x) * e; run.y = f.y + (by - f.y) * e + Math.sin(Math.PI * k) * 0.25; run.z = f.z + (bz - f.z) * e;
  } else { run.x = bx; run.y = by; run.z = bz; }
  run.dx = z.hd[0]; run.dz = z.hd[1]; run.v = zr.v; run.vy = 0; run.gh = 0;
  if (zr.s >= z.len - 0.5 - 1e-6) zipArrive();
}
function zipArrive() {
  const zr = run.zip, z = zr.z, B = z.B; run.zip = null;
  run.vy = 0; run.v = 0; S.zipRides = (S.zipRides || 0) + 1;
  if (B.roof) { run.v = 2; return; }                                   // drops onto the roof
  const c = climbables().find(c => c.kind === B.kind && Math.abs(c.x - B.x) < 0.01 && Math.abs(c.z - B.z) < 0.01);
  if (!c) return;
  if (B.kind === 'pine') { startClimb(c); const cl = run.climb; if (cl) { cl.top = true; cl.ang = run.camYaw + Math.PI; run.x = c.x; run.z = c.z; run.y = c.top; } return; }
  startClimb(c);                                                        // grabs the pole or trunk
}
function zipFrame(dt) {
  zips.forEach(z => {
    if (!z.on) return;
    const ridden = run.zip && run.zip.z === z;
    if (!ridden && z.ts > 0.6) z.ts = Math.max(0.6, z.ts - dt * 6);   // the handle rolls back up to the top
    z.trolley.position.set(z.a.x + z.dir.x * z.ts, z.a.y + z.dir.y * z.ts, z.a.z + z.dir.z * z.ts);
    z.wheel.rotation.x += (ridden ? run.zip.v : 4) * dt * 3;
  });
}

/* Two-bone reach (inverse kinematics): turn the upper arm (or thigh) and
   bend the elbow (or knee) so the hand (or foot) lands right on a target.
   pole says which way the elbow or knee should point. Bones hang down
   their -y axis; elbows bend forward (+x turn), knees bend back. */
const _ik = { t: new THREE.Vector3(), d: new THREE.Vector3(), p: new THREE.Vector3(), a: new THREE.Vector3(), x: new THREE.Vector3(), y: new THREE.Vector3(), z: new THREE.Vector3(), q: new THREE.Quaternion(), m: new THREE.Matrix4() };
function ik(upper, lower, target, L1, L2, poleWorld, knee) {
  const parent = upper.parent, o = _ik;
  o.t.copy(target); parent.worldToLocal(o.t); o.d.copy(o.t).sub(upper.position);
  let D = o.d.length(); if (D < 1e-5) return;
  o.d.divideScalar(D);
  D = Math.max(Math.abs(L1 - L2) + 0.002, Math.min(L1 + L2 - 0.002, D));
  const al = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D))));
  const beta = Math.PI - Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2))));
  parent.getWorldQuaternion(o.q).invert(); o.p.copy(poleWorld).applyQuaternion(o.q);
  o.p.addScaledVector(o.d, -o.p.dot(o.d)); if (o.p.lengthSq() < 1e-8) o.p.set(0, 0, 1); o.p.normalize();
  o.a.copy(o.d).multiplyScalar(Math.cos(al)).addScaledVector(o.p, Math.sin(al)).normalize();   // the upper bone's direction
  o.y.copy(o.a).negate();
  o.z.copy(o.p).addScaledVector(o.a, -o.p.dot(o.a)).normalize(); if (knee) o.z.negate();
  o.x.crossVectors(o.y, o.z);
  o.m.makeBasis(o.x, o.y, o.z); upper.quaternion.setFromRotationMatrix(o.m);
  lower.rotation.set(knee ? -beta : beta, 0, 0);
}

/* ---------------------------- speed tiers ---------------------------- */
const TIERS = [
  [0, '🐌', 'Snail'], [3, '🚶', 'Walking'], [8, '🏃', 'Jogging'], [15, '💨', 'Running'], [30, '🐎', 'Racehorse'], [60, '🐆', 'Cheetah'],
  [150, '🏎️', 'Race car'], [400, '✈️', 'Jet plane'], [767, '💥', 'SONIC BOOM'], [4000, '🚀', 'Rocket'], [60000, '☄️', 'Meteor'], [670616629, '⚡', 'FASTER THAN LIGHT']
];
const MAP = [[1.5, 1.5], [4, 4], [8, 10], [12, 20], [16, 35], [20, 62], [25, 155], [30, 410], [34, 770], [38, 4100], [43, 61000], [48, 670616629]];
const V_MAX = 48, WHEEL_V = 12, START_V = 7;
function mphOf(v) {
  if (v <= MAP[0][0]) return v;
  for (let i = 1; i < MAP.length; i++) {
    if (v <= MAP[i][0]) { const [a, ma] = MAP[i - 1], [b, mb] = MAP[i], k = (v - a) / (b - a); return Math.exp(Math.log(ma) + k * (Math.log(mb) - Math.log(ma))); }
  }
  return MAP[MAP.length - 1][1];
}
const tierOf = (mph) => { let t = 0; TIERS.forEach((x, i) => { if (mph >= x[0] * 0.999) t = i; }); return t; };
const fmtMph = (m) => (m >= 670616629 ? '670,616,629+' : Math.round(m).toLocaleString());

/* ---------------------------- sound ---------------------------- */
const AC = window.AudioContext || window.webkitAudioContext;
let ac = null, wind = null;
function audio() {
  if (!AC) return;
  if (!ac) {
    ac = new AC();
    const master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination); ac.master = master;
    const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    ac.noise = buf;
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.7; bp.frequency.value = 300;
    const g = ac.createGain(); g.gain.value = 0;
    src.connect(bp); bp.connect(g); g.connect(master); src.start();
    const wo = ac.createOscillator(); wo.type = 'sawtooth'; const wl = ac.createBiquadFilter(); wl.type = 'lowpass'; wl.frequency.value = 700;
    const wg = ac.createGain(); wg.gain.value = 0; wo.connect(wl); wl.connect(wg); wg.connect(master); wo.start();
    wind = { bp, g, wo, wg };
  }
  if (ac.state === 'suspended') ac.resume();
}
function tone(dur, f0, f1, vol, type, delay) {
  if (!S.sound || !ac) return;
  const t = ac.currentTime + (delay || 0);
  if (type === 'noise') {
    const s = ac.createBufferSource(); s.buffer = ac.noise;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); f.Q.value = 0.8;
    const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f); f.connect(g); g.connect(ac.master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  } else {
    const o = ac.createOscillator(); o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(ac.master); o.start(t); o.stop(t + dur + 0.05);
  }
}
const sfx = {
  jump: () => tone(0.25, 400, 1600, 0.25, 'noise'),
  land: () => tone(0.1, 160, 60, 0.3, 'sine'),
  spin: () => { tone(0.5, 220, 900, 0.14, 'triangle'); tone(0.5, 600, 3000, 0.16, 'noise'); },
  skid: () => tone(0.3, 2400, 600, 0.2, 'noise'),
  coin: () => { tone(0.07, 1320, 1320, 0.09, 'square'); tone(0.16, 1980, 1980, 0.07, 'square', 0.05); },
  gem: () => [0, 0.05, 0.1, 0.15].forEach((d, i) => tone(0.18, 1400 + i * 300, 1400 + i * 300, 0.07, 'triangle', d)),
  diamond: () => [0, 0.06, 0.12, 0.18, 0.24].forEach((d, i) => tone(0.25, 1800 + i * 400, 1800 + i * 400, 0.07, 'sine', d)),
  present: () => [0, 0.08, 0.16].forEach((d, i) => tone(0.2, [1568, 1568, 2093][i], [1568, 1568, 2093][i], 0.08, 'sine', d)),
  egg: () => { tone(0.15, 500, 900, 0.15, 'triangle'); tone(0.12, 900, 1200, 0.08, 'sine', 0.08); },
  tier: () => { tone(0.4, 660, 660, 0.12, 'triangle'); tone(0.5, 990, 990, 0.12, 'triangle', 0.1); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(0.35, f, f, 0.12, 'triangle', i * 0.12)),
  hug: () => { tone(0.4, 300, 120, 0.25, 'sine'); tone(0.4, 800, 200, 0.2, 'noise'); },
  boom: () => { tone(1.2, 70, 28, 0.6, 'sine'); tone(0.9, 300, 60, 0.5, 'noise'); },
  bump: () => tone(0.12, 200, 120, 0.2, 'sine'),
  grab: () => { tone(0.08, 300, 200, 0.2, 'sine'); tone(0.06, 1200, 700, 0.1, 'noise'); },
  zip: () => { tone(0.12, 500, 900, 0.15, 'triangle'); tone(1.4, 900, 2600, 0.12, 'noise', 0.1); }
};

/* ---------------------------- the run ---------------------------- */
const run = { state: 'title', climb: null, zip: null, tops: {}, tips: {}, jumps: 0, gh: 0, x: 0, z: 0, y: 0, vy: 0, v: 0, dx: 0, dz: -1, heading: Math.PI, prevHeading: Math.PI, bank: 0, spin: 0, spins: 0, phase: 0, top: 0, tier: 0, dist: 0, intro: 0, camYaw: 0, camYawT: 0, pitch: 0, lookHold: 0, view: 0, bumped: 0, breathe: 0 };
const input = { x: 0, y: 0, keys: {} };
function startRun() {
  audio();
  Object.assign(run, { state: 'run', y: 0, vy: 0, v: 0, spin: 0, phase: 0, top: 0, tier: 0, dist: 0, intro: 1.4, climb: null, zip: null, tops: {}, jumps: 0 });
  $('title').classList.add('hide');
  ['hud', 'pad', 'acts'].forEach(id => $(id).classList.remove('hide'));
  S.runs++; save();
  scatterLoose(run.x, run.z);
  buildings.forEach(roofTreasure);
  refreshZips(run.x, run.z);
  startMission(S.mission);
  tip('<i>🕹️</i>Drag on the left side to run!', 3400);
}
// a super jump: the faster he runs, the higher he goes; and one more jump in the air
let jumpReq = false;
function jump() { if (run.state === 'run') jumpReq = true; }
function doJump(s, fx, fz, rx, rz) {
  jumpReq = false;
  if (run.zip) { zipLetGo(true); return; }
  if (run.climb) { leap(s, fx, fz, rx, rz); return; }
  const onGround = run.y <= run.gh + 0.05;
  if (onGround) { run.vy = 9.6 + Math.min(9, run.v * 0.32); run.jumps = 1; sfx.jump(); }
  else if (run.jumps < 2) { run.vy = Math.max(run.vy, 12.5); run.jumps = 2; run.spin = 0.65; sfx.spin(); }
}
function spin() { if (run.state !== 'run') return; run.spin = 0.65; run.spins++; sfx.spin(); }
// turn the camera round him (dx) and tilt it to look down or out (dy), in screen pixels
function look(dx, dy) {
  run.camYaw -= dx * 0.0065; run.camYawT = run.camYaw;
  run.pitch = Math.max(-0.5, Math.min(1.1, run.pitch + dy * 0.0045));
  run.lookHold = 3;
  if (!run.tips.dragged) run.tips.dragged = 1;
}
function turnView() { run.view = (run.view + 1) % 4; run.camYawT += Math.PI / 2; toast('🎥 ' + ['Behind', 'Side', 'Front', 'Other side'][run.view]); }

/* ---------------------------- controls ----------------------------
   Left half of the screen: a joystick (drag the way to run: up is away
   from the camera, down is toward it, left and right are sideways).
   Right half: tap or swipe up to jump, draw a circle to spin. */
const pad = { id: null, x0: 0, y0: 0 };
let gest = null;
const KNOB = 70;
function padShow(x, y, kx, ky) {
  const b = $('pad'); b.style.left = (x - 80) + 'px'; b.style.top = (y - 80) + 'px'; b.style.bottom = 'auto'; b.classList.add('live');
  $('knob').style.transform = 'translate(' + kx + 'px,' + ky + 'px)';
}
function padReset() {
  const b = $('pad'); b.classList.remove('live'); b.style.left = ''; b.style.top = ''; b.style.bottom = ''; $('knob').style.transform = 'translate(0,0)';
  input.x = 0; input.y = 0;
}
canvas.addEventListener('pointerdown', (e) => {
  audio();
  if (run.state !== 'run') return;
  if (e.clientX < innerWidth * 0.5 && pad.id === null) {
    pad.id = e.pointerId; pad.x0 = e.clientX; pad.y0 = e.clientY;
    try { canvas.setPointerCapture(e.pointerId); } catch (x) {}
    padShow(pad.x0, pad.y0, 0, 0);
    return;
  }
  gest = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, len: 0, turn: 0, ang: null, fired: false, look: false, t0: performance.now() };
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId === pad.id) {
    let dx = e.clientX - pad.x0, dy = e.clientY - pad.y0; const d = Math.hypot(dx, dy);
    if (d > KNOB) { dx *= KNOB / d; dy *= KNOB / d; }
    input.x = dx / KNOB; input.y = dy / KNOB;
    padShow(pad.x0, pad.y0, dx, dy);
    return;
  }
  if (!gest || e.pointerId !== gest.id) return;
  const dx = e.clientX - gest.x, dy = e.clientY - gest.y, seg = Math.hypot(dx, dy);
  if (gest.look) { look(dx, dy); gest.x = e.clientX; gest.y = e.clientY; return; }
  if (seg < 5) return;
  const a = Math.atan2(dy, dx);
  if (gest.ang != null) { let da = a - gest.ang; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; gest.turn += da; }
  gest.ang = a; gest.len += seg; gest.x = e.clientX; gest.y = e.clientY;
  if (!gest.fired && Math.abs(gest.turn) > 5.0 && gest.len > 140) { gest.fired = true; spin(); return; }
  const nx = gest.x - gest.x0, ny = gest.y - gest.y0, net = Math.hypot(nx, ny);
  // a slow or sideways drag (or a drag down) looks around instead: it turns the camera
  if (!gest.fired && Math.abs(gest.turn) < 0.45 && net / gest.len > 0.9 &&
      ((Math.abs(nx) > 40 && Math.abs(nx) > Math.abs(ny) * 1.2) || (ny > 34 && ny > Math.abs(nx)) || (performance.now() - gest.t0 > 320 && net > 24 && ny > -15))) {
    gest.look = true; look(nx, ny); return;
  }
  if (!gest.fired && ny < -55 && Math.abs(ny) > Math.abs(nx) && Math.abs(gest.turn) < 0.35 && net / gest.len > 0.92) { gest.fired = true; jump(); }
});
function endPtr(e) {
  if (e.pointerId === pad.id) { pad.id = null; padReset(); return; }
  if (!gest || e.pointerId !== gest.id) return;
  const g = gest; gest = null;
  if (g.fired || g.look) return;
  const nx = g.x - g.x0, ny = g.y - g.y0;
  if (Math.abs(g.turn) > 4.4 && g.len > 120) spin();
  else if (ny < -28 && Math.abs(ny) > Math.abs(nx)) jump();
  else if (Math.hypot(nx, ny) < 12) jump();
}
canvas.addEventListener('pointerup', endPtr);
canvas.addEventListener('pointercancel', endPtr);
addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'].indexOf(e.key) >= 0) { input.keys[e.key] = 1; e.preventDefault(); audio(); }
  if (e.key === ' ') { e.preventDefault(); jump(); }
  if (e.key === 'Shift' || e.key === 'e') spin();
  if (e.key === 'c') turnView();
  if (e.key === 'j') look(-40, 0); if (e.key === 'l') look(40, 0); if (e.key === 'i') look(0, -30); if (e.key === 'k') look(0, 30);
  if (e.key === 'Enter' && run.state !== 'run') startRun();
});
addEventListener('keyup', (e) => { delete input.keys[e.key]; });
const press = (id, fn) => $(id).addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); audio(); fn(); });
press('bJump', jump); press('bSpin', spin); press('bView', turnView);
press('bClimb', () => { if (run.zip) zipLetGo(false); else if (run.climb) letGo(); else startClimb(nearClimbable()); });
press('bZip', () => {
  const z = nearZipStart(); if (!z) return;
  if (S.zipOwned) zipStart(z);
  else if (S.coins >= ZIP_PRICE) buyZip();
  else tip('<i>🪙</i>Collect ' + (ZIP_PRICE - S.coins) + ' more coins<br>to buy a zip line handle!', 2800);
});
function stick() {
  let x = input.x, y = input.y;
  const k = input.keys;
  if (k.ArrowLeft || k.a) x = -1; if (k.ArrowRight || k.d) x = 1;
  if (k.ArrowUp || k.w) y = -1; if (k.ArrowDown || k.s) y = 1;
  return { x, y, m: Math.min(1, Math.hypot(x, y)) };
}

/* ------------------------- air, wind and lightning ------------------------- */
const NS = 200, sPos = new Float32Array(NS * 6), streak = [];
for (let i = 0; i < NS; i++) streak.push({ r: 0, a: 0, y: 0, z: 0 });
function resetStreak(s, far) { s.a = rnd(0, Math.PI * 2); s.r = rnd(0.45, 2.6); s.y = rnd(0.1, 2.3); s.z = far ? rnd(-14, 6) : rnd(-16, -9); }
streak.forEach(s => resetStreak(s, true));
const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
const sMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
const streaks = new THREE.LineSegments(sGeo, sMat); streaks.frustumCulled = false; scene.add(streaks);
const NL = 30, lPos = new Float32Array(NL * 6);
const lGeo = new THREE.BufferGeometry(); lGeo.setAttribute('position', new THREE.BufferAttribute(lPos, 3));
const lMat = new THREE.LineBasicMaterial({ color: 0xffc800, transparent: true, opacity: 0, depthWrite: false });
const lightning = new THREE.LineSegments(lGeo, lMat); lightning.frustumCulled = false; scene.add(lightning);
const coneMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
const airCone = new THREE.Mesh(new THREE.ConeGeometry(1.3, 3.2, 32, 1, true), coneMat); airCone.rotation.order = 'YXZ'; scene.add(airCone);
const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
const boomRing = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 8, 48), ringMat); scene.add(boomRing);
let boomT = -1;
const swirlMat = new THREE.MeshBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
const swirl = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.45, 2.0, 24, 1, true), swirlMat); scene.add(swirl);
const NK = 220, kPos = new Float32Array(NK * 3), kVel = [], kLife = new Float32Array(NK);
for (let i = 0; i < NK; i++) { kVel.push(new THREE.Vector3()); kPos[i * 3 + 1] = -99; }
const kGeo = new THREE.BufferGeometry(); kGeo.setAttribute('position', new THREE.BufferAttribute(kPos, 3));
const kicks = new THREE.Points(kGeo, new THREE.PointsMaterial({ size: 0.16, map: dotTex, transparent: true, depthWrite: false, color: 0xffffff }));
kicks.frustumCulled = false; scene.add(kicks);
let kNext = 0;
function kick(x, y, z, n, back, up) {
  for (let i = 0; i < n; i++) {
    const k = kNext = (kNext + 1) % NK;
    kPos[k * 3] = x + rnd(-0.12, 0.12); kPos[k * 3 + 1] = y; kPos[k * 3 + 2] = z + rnd(-0.12, 0.12);
    kVel[k].set(-run.dx * back + rnd(-0.8, 0.8), rnd(up * 0.5, up), -run.dz * back + rnd(-0.8, 0.8)); kLife[k] = rnd(0.3, 0.7);
  }
}
// sparkles when he grabs something
const NSP = 120, spPos = new Float32Array(NSP * 3), spVel = [], spLife = new Float32Array(NSP);
for (let i = 0; i < NSP; i++) { spVel.push(new THREE.Vector3()); spPos[i * 3 + 1] = -99; }
const spGeo = new THREE.BufferGeometry(); spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
const sparkMat = new THREE.PointsMaterial({ size: 0.22, map: dotTex, transparent: true, depthWrite: false, color: 0xffe27a, blending: THREE.AdditiveBlending });
const sparks = new THREE.Points(spGeo, sparkMat); sparks.frustumCulled = false; scene.add(sparks);
let spNext = 0;
function sparkle(p, n) {
  for (let i = 0; i < n; i++) {
    const k = spNext = (spNext + 1) % NSP;
    spPos[k * 3] = p.x; spPos[k * 3 + 1] = p.y; spPos[k * 3 + 2] = p.z;
    spVel[k].set(rnd(-3, 3), rnd(1, 5), rnd(-3, 3)); spLife[k] = rnd(0.4, 0.8);
  }
}
// confetti on the screen when a mission is done
const cf = { parts: [], t: 0 };
function confetti() {
  const c = $('confetti'); c.width = innerWidth; c.height = innerHeight;
  cf.parts = []; for (let i = 0; i < 160; i++) cf.parts.push({ x: rnd(0, innerWidth), y: rnd(-innerHeight * 0.5, 0), vx: rnd(-60, 60), vy: rnd(120, 320), r: rnd(0, 6), vr: rnd(-8, 8), c: pick(['#ff5a6a', '#ffd34d', '#5ac8ff', '#7ee081', '#d8ff1e', '#ff8ad8']) });
  cf.t = 3;
}
function drawConfetti(dt) {
  const c = $('confetti'), g = c.getContext('2d');
  if (cf.t <= 0) { if (cf.parts.length) { g.clearRect(0, 0, c.width, c.height); cf.parts = []; } return; }
  cf.t -= dt; g.clearRect(0, 0, c.width, c.height);
  cf.parts.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-6, -3, 12, 6); g.restore(); });
}

/* ---------------------------- HUD ---------------------------- */
let toastT = null, tipT = null;
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 1700); }
function tip(html, ms2) { const el = $('tip'); el.innerHTML = html; el.classList.remove('hide'); clearTimeout(tipT); tipT = setTimeout(() => el.classList.add('hide'), ms2 || 2600); }
function hud() {
  const mph = mphOf(run.v);
  $('mphN').innerHTML = fmtMph(mph) + '<small>mph</small>';
  const t = TIERS[run.tier]; $('tier').textContent = t[1] + ' ' + t[2];
  $('treasure').textContent = '🪙 ' + S.coins.toLocaleString() + '   💎 ' + (S.gems + S.diamonds);
  $('bolts').textContent = (run.y > 1.5 ? '⬆ ' + Math.round(run.y) + ' m up · ' : Math.floor(run.dist).toLocaleString() + ' m · ') + '🏆 ' + S.missions;
  const nc = run.climb || run.zip ? null : nearClimbable(), bc = $('bClimb');
  bc.classList.toggle('hide', !run.climb && !run.zip && !nc);
  bc.innerHTML = run.climb || run.zip ? '<b>✋</b>LET GO' : '<b>🧗</b>CLIMB';
  // the zip line button: buy the handle once, then ride
  const zs = run.zip ? null : nearZipStart(), bz = $('bZip');
  bz.classList.toggle('hide', !zs);
  if (zs) {
    bz.innerHTML = S.zipOwned ? '<b>🪢</b>ZIP!' : S.coins >= ZIP_PRICE ? '<b>🛒</b>BUY 🪙' + ZIP_PRICE : '<b>🔒</b>🪙' + S.coins + '/' + ZIP_PRICE;
    bz.classList.toggle('locked', !S.zipOwned && S.coins < ZIP_PRICE);
    if (!run.tips.zipHere) { run.tips.zipHere = 1; tip(S.zipOwned ? '<i>🪢</i>Tap ZIP to ride the zip line!' : S.coins >= ZIP_PRICE ? '<i>🛒</i>You have enough coins!<br>Buy a zip line handle.' : '<i>🔒</i>A zip line! Collect ' + ZIP_PRICE + ' coins<br>to buy a handle for it.', 3000); }
  }
  if (!run.tips.zipSeen && zips.some(z => z.on && Math.hypot(z.a.x - run.x, z.a.z - run.z) < 30)) {
    run.tips.zipSeen = 1;
    tip(S.zipOwned ? '<i>🪢</i>A zip line! Climb up to the high end to ride it.' : '<i>🪢</i>A zip line! Collect ' + ZIP_PRICE + ' coins<br>to buy a handle and ride it.', 3200);
  }
  if (!S.zipOwned && S.coins >= ZIP_PRICE && !run.tips.canBuy) { run.tips.canBuy = 1; tip('<i>🪙</i>' + ZIP_PRICE + ' coins! Climb to the top of a zip line<br>to buy your handle.', 3400); }
  if (nc && !run.tips.climb) { run.tips.climb = 1; tip('<i>🧗</i>Tap CLIMB to climb ' + (nc.kind === 'ladder' ? 'the ladder' : nc.kind === 'flagpole' || nc.kind === 'pole' ? 'the pole' : 'the tree') + '!', 2600); }
  // the arrow points to the mission (relative to the way the camera looks)
  const tgt = nearestMissionTarget(), cp = $('compass');
  if (tgt && !ms.done && ms.next === 0) {
    cp.classList.remove('hide');
    const dx = tgt.x - run.x, dz = tgt.z - run.z, d = Math.hypot(dx, dz);
    const ang = Math.atan2(dx, -dz) + run.camYaw;           // 0 = straight ahead on screen
    $('arrow').style.transform = 'rotate(' + (ang * 180 / Math.PI - 90) + 'deg)';
    $('cDist').textContent = ms.phase === 'escape' ? '⛄ ' + Math.round(d) + ' m behind you' : Math.round(d) + ' m';
    cp.classList.toggle('danger', ms.phase === 'escape' && d < 20);
  } else cp.classList.add('hide');
}
$('bSnd').addEventListener('click', () => { S.sound = !S.sound; save(); $('bSnd').textContent = S.sound ? '🔊' : '🔇'; audio(); });
$('bSnd').textContent = S.sound ? '🔊' : '🔇';
$('bGo').addEventListener('click', startRun);
$('bFace').addEventListener('click', () => { run.state = 'title'; run.v = 0; pad.id = null; padReset(); clearMission(); ms.m = null; ['hud', 'pad', 'acts'].forEach(id => $(id).classList.add('hide')); $('title').classList.remove('hide'); save(); });

/* ---------------------------- the face picker ---------------------------- */
const crop = { img: null, z: 1.5, x: 0, y: 0, base: 1 };
$('bCam').addEventListener('click', () => $('fCam').click());
$('bLib').addEventListener('click', () => $('fLib').click());
['fCam', 'fLib'].forEach(id => $(id).addEventListener('change', (e) => {
  const f = e.target.files && e.target.files[0]; e.target.value = '';
  if (!f) return;
  const url = URL.createObjectURL(f), im = new Image();
  im.onload = () => {
    crop.img = im; crop.base = 600 / Math.min(im.width, im.height); crop.z = 1.5; crop.x = 0; crop.y = -im.height * crop.base * 0.12;
    $('zoom').value = crop.z; $('crop').classList.remove('hide'); drawCrop();
  };
  im.src = url;
}));
const cropCv = $('cropCv');
function cropSource() {
  const sc = crop.base * crop.z, size = 2 * 200 / sc;
  const cx = crop.img.width / 2 - crop.x / sc, cy = crop.img.height / 2 - crop.y / sc;
  return [cx - size / 2, cy - size / 2, size, size];
}
function drawCrop() {
  const g = cropCv.getContext('2d'), sc = crop.base * crop.z;
  g.fillStyle = '#111'; g.fillRect(0, 0, 600, 600);
  g.drawImage(crop.img, 300 + crop.x - crop.img.width * sc / 2, 300 + crop.y - crop.img.height * sc / 2, crop.img.width * sc, crop.img.height * sc);
  g.save(); g.fillStyle = 'rgba(0,0,0,.6)'; g.beginPath(); g.rect(0, 0, 600, 600); g.arc(300, 300, 200, 0, 7, true); g.fill(); g.restore();
  const S2 = Math.round(512 * 200 / 196), k = S2 / 512, tmp = document.createElement('canvas'); tmp.width = tmp.height = S2;
  drawHead(tmp.getContext('2d'), null, S2);
  g.save(); g.beginPath(); g.rect(0, 0, 600, 300 - 200 * 0.34); g.clip();
  g.drawImage(tmp, 300 - 256 * k, 300 - 292 * k);
  g.restore();
  g.strokeStyle = '#d8ff1e'; g.lineWidth = 4; g.setLineDash([12, 10]); g.beginPath(); g.arc(300, 300, 200, 0, 7); g.stroke(); g.setLineDash([]);
}
let drag = null;
$('cropBox').addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; try { $('cropBox').setPointerCapture(e.pointerId); } catch (x) {} });
$('cropBox').addEventListener('pointermove', (e) => { if (!drag) return; crop.x += (e.clientX - drag.x) * 2; crop.y += (e.clientY - drag.y) * 2; drag = { x: e.clientX, y: e.clientY }; drawCrop(); });
['pointerup', 'pointercancel'].forEach(k => $('cropBox').addEventListener(k, () => { drag = null; }));
$('zoom').addEventListener('input', () => { crop.z = +$('zoom').value; drawCrop(); });
$('bCancel').addEventListener('click', () => $('crop').classList.add('hide'));
$('bUse').addEventListener('click', () => {
  const out = document.createElement('canvas'); out.width = out.height = 320;
  const [sx, sy, sw, sh] = cropSource();
  const g = out.getContext('2d'); g.fillStyle = SKIN; g.fillRect(0, 0, 320, 320);
  g.drawImage(crop.img, sx, sy, sw, sh, 0, 0, 320, 320);
  try { localStorage.setItem(FACEKEY, out.toDataURL('image/jpeg', 0.9)); } catch (e) {}
  $('crop').classList.add('hide');
  loadFace();
});

/* ---------------------------- how he moves ----------------------------
   Every bone is turned a little each frame from a few simple rhythms,
   so he looks alive: a sprint with pumping arms and twisting hips at
   normal speed, arms swept back and legs whirling at super speed, a
   tuck in the air, and breathing and small shifts when he stands. */
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const ease = (cur, want, k) => cur + (want - cur) * k;
const BONES = Object.values(R.B), prevQ = BONES.map(bn => bn.quaternion.clone()), _q2 = new THREE.Quaternion();
const _tgt = new THREE.Vector3(), _v3 = new THREE.Vector3(), _pole = new THREE.Vector3();
let poseMode = '', blendT = 0;
const _oq = new THREE.Quaternion(), _oe = new THREE.Euler();
// point a hand or foot a set way relative to his whole body, whatever the arm or leg above it is doing
function orient(bone, parent, x, y, z) {
  parent.updateMatrixWorld(true);
  parent.getWorldQuaternion(_oq).invert();
  bone.quaternion.copy(_oq).multiply(R.P.quaternion).multiply(_q2.setFromEuler(_oe.set(x, y, z)));
}
function pose(dt) {
  const { P, B, arms, legs } = R, v = run.v, st = run.state, k = Math.min(1, dt * 14);
  const air = run.y > run.gh + 0.05 && !run.climb && !run.zip, wheel = st === 'run' && v > WHEEL_V && !air && !run.climb && !run.zip;
  const ph = run.phase, sp = Math.sin(ph);
  run.breathe += dt * 1.6;
  // banking into turns
  const turnRate = angDiff(run.heading, run.prevHeading) / Math.max(dt, 1e-3);
  run.bank = ease(run.bank, Math.max(-0.45, Math.min(0.45, turnRate * 0.06 * Math.min(1, v / 10))), Math.min(1, dt * 6));
  BONES.forEach((bn, i) => prevQ[i].copy(bn.quaternion));
  [-1, 1].forEach(sd => arms[sd].sh.rotation.set(0, 0, 0));
  const mode = run.zip ? 'zip' : run.climb ? (run.climb.top ? 'top' : 'climb') : st === 'title' || (v < 0.4 && !air) ? 'stand' : air ? 'air' : wheel ? 'wheel' : 'run';
  if (mode !== poseMode) { poseMode = mode; blendT = 0.3; }
  if (run.zip) {
    // hanging from the zip line handle: both hands on the bar, legs swinging out in front as he speeds up
    const zr = run.zip, z = zr.z, sw = zr.sw, kick = Math.min(0.7, zr.v * 0.035);
    B.hips.position.y = ease(B.hips.position.y, 0.62, k);
    B.hips.rotation.set(-sw * 0.5, 0, 0); B.spine.rotation.set(0.08, 0, 0); B.chest.rotation.set(0.05, 0, 0);
    B.neck.rotation.set(-0.15, 0, 0); B.head.rotation.set(-0.05, 0, 0);
    P.updateMatrixWorld(true);
    [-1, 1].forEach(sd => {
      const a = arms[sd], l = legs[sd];
      _tgt.set(zr.bar[0] - z.hd[1] * sd * 0.16, zr.bar[1] + 0.02, zr.bar[2] + z.hd[0] * sd * 0.16);
      a.sh.rotation.set(-0.1, 0, sd * 0.22); a.sh.updateMatrixWorld(true);
      _pole.set(sd, -0.3, 0.5).applyQuaternion(P.quaternion);
      ik(a.ua, a.fa, _tgt, 0.2155, 0.205, _pole, false);
      orient(a.hand, a.fa, Math.PI, 0, 0);
      const wig = Math.sin(run.breathe * 5 + sd) * 0.12;
      l.th.rotation.set(0.25 + kick + sw * 0.6 + wig, 0, sd * 0.08); l.shin.rotation.set(-0.35 - kick * 0.4 - wig, 0, 0); l.foot.rotation.set(0.3, 0, 0);
    });
  } else if (run.climb && run.climb.top) {
    // standing on the very top: arms out, wobbling a little to keep his balance, looking all around
    const w = Math.sin(run.breathe * 3) * 0.05;
    B.hips.position.y = ease(B.hips.position.y, 0.66, k); B.hips.rotation.set(0, 0, w);
    B.spine.rotation.set(0.04, 0, -w * 1.5); B.chest.rotation.set(0, 0, 0); B.neck.rotation.set(-0.1 - Math.max(0, run.pitch) * 0.35, 0, 0); B.head.rotation.set(-0.05, 0, 0);
    [-1, 1].forEach(sd => {
      const a = arms[sd], l = legs[sd];
      a.ua.rotation.set(0.15, 0, sd * (1.05 + w * sd * 2.5)); a.fa.rotation.set(0.45, 0, -sd * 0.15); a.hand.rotation.set(0.1, 0, sd * 0.2);
      l.th.rotation.set(0.05, 0, -sd * 0.06); l.shin.rotation.set(-0.12, 0, 0); l.foot.rotation.set(0.07, 0, 0);
    });
  } else if (run.climb) {
    // climbing: every hand and foot holds its own grip, and his arms and legs bend to reach them
    const cl = run.climb, man = cl.m && !cl.m.down, hl = cl.limbs['h-1'], hr = cl.limbs.h1;
    const tilt = Math.max(-0.22, Math.min(0.22, (hr.y - hl.y) * 0.55)), pull = man ? Math.sin(Math.PI * Math.min(1, cl.m.t * 1.4)) : 0;
    B.hips.position.y = ease(B.hips.position.y, 0.6, k);
    B.hips.rotation.set(0.06 - pull * 0.25, 0, -tilt * 0.35);
    B.spine.rotation.set(0.02 - pull * 0.35, tilt * 0.15, tilt * 0.45); B.chest.rotation.set(-pull * 0.15, 0, tilt * 0.3);
    B.neck.rotation.set(man ? -0.25 : 0.32, -tilt * 0.4, 0); B.head.rotation.set(0.08, 0, 0);
    P.updateMatrixWorld(true);
    [-1, 1].forEach(sd => {
      const a = arms[sd], l = legs[sd];
      limbPos(cl, cl.limbs['h' + sd], _tgt);
      a.sh.getWorldPosition(_v3);
      const raise = Math.max(0, Math.min(1, (_tgt.y - _v3.y) / 0.35));
      a.sh.rotation.set(-0.12 * raise, 0, sd * 0.24 * raise); a.sh.updateMatrixWorld(true);       // the shoulder lifts with a reach
      _pole.set(sd * 0.9, -1, 0.35).applyQuaternion(P.quaternion);
      ik(a.ua, a.fa, _tgt, 0.2155, 0.205, _pole, false);
      orient(a.hand, a.fa, 2.3, 0, -sd * 0.35);              // fingers wrapped over the grip

      if (man) {
        // pulling up over the top: knees tucked under him
        l.th.rotation.set(1.1 + sd * 0.15, 0, sd * 0.15); l.shin.rotation.set(-1.7, 0, 0); l.foot.rotation.set(0.4, 0, 0);
      } else {
        limbPos(cl, cl.limbs['f' + sd], _tgt);
        _pole.set(sd * 0.75, 0.1, -1).applyQuaternion(P.quaternion);
        ik(l.th, l.shin, _tgt, 0.29, 0.27, _pole, true);
        orient(l.foot, l.shin, -0.25, sd * 0.35, 0);           // toes into the bark (or on the rung)

      }
    });
  } else if (st === 'title' || (v < 0.4 && !air)) {
    // standing: breathing, a slow weight shift, relaxed arms
    const b = Math.sin(run.breathe), sw = Math.sin(run.breathe * 0.37);
    B.hips.position.y = ease(B.hips.position.y, 0.66 - Math.abs(sw) * 0.005, k);
    B.hips.rotation.set(0, sw * 0.04, sw * 0.03);
    B.spine.rotation.set(ease(B.spine.rotation.x, 0.02 + b * 0.015, k), -sw * 0.04, -sw * 0.02);
    B.chest.rotation.set(b * 0.02, 0, 0); B.neck.rotation.set(-0.02, sw * 0.12, 0); B.head.rotation.set(0, sw * 0.08, 0);
    [-1, 1].forEach(sd => {
      const a = arms[sd], l = legs[sd];
      a.ua.rotation.set(ease(a.ua.rotation.x, 0.06 + b * 0.02, k), 0, ease(a.ua.rotation.z, sd * 0.1, k));
      a.fa.rotation.set(ease(a.fa.rotation.x, 0.35, k), 0, 0); a.hand.rotation.set(0.1, 0, 0);
      l.th.rotation.set(ease(l.th.rotation.x, 0, k), 0, ease(l.th.rotation.z, -sd * 0.03, k)); l.shin.rotation.set(ease(l.shin.rotation.x, -0.02, k), 0, 0); l.foot.rotation.set(ease(l.foot.rotation.x, 0.02, k), 0, 0);
    });
  } else if (air) {
    // in the air: knees tucked, arms up and out
    B.hips.position.y = ease(B.hips.position.y, 0.62, k);
    B.spine.rotation.x = ease(B.spine.rotation.x, -0.15, k); B.chest.rotation.x = ease(B.chest.rotation.x, 0, k);
    [-1, 1].forEach(sd => {
      const a = arms[sd], l = legs[sd];
      a.ua.rotation.x = ease(a.ua.rotation.x, sd > 0 ? -2.0 : 0.6, k); a.ua.rotation.z = ease(a.ua.rotation.z, sd * 0.5, k); a.fa.rotation.x = ease(a.fa.rotation.x, 0.5, k);
      l.th.rotation.x = ease(l.th.rotation.x, sd > 0 ? 1.2 : 0.2, k); l.shin.rotation.x = ease(l.shin.rotation.x, sd > 0 ? -1.6 : -1.0, k); l.foot.rotation.x = ease(l.foot.rotation.x, 0.3, k);
    });
  } else if (!wheel) {
    // a real sprint: pumping arms, knees high, hips and shoulders twisting against each other
    const A = Math.min(1.0, 0.45 + v * 0.05), lean = Math.min(0.35, 0.06 + v * 0.025);
    B.hips.position.y = 0.64 + Math.abs(Math.cos(ph)) * 0.035;
    B.hips.rotation.set(0, sp * 0.14, run.bank);
    B.spine.rotation.set(-lean, -sp * 0.2, -run.bank * 0.3);
    B.chest.rotation.set(-0.05, -sp * 0.1, 0); B.neck.rotation.set(lean * 0.6, sp * 0.12, 0); B.head.rotation.set(0.05, sp * 0.06, 0);
    [-1, 1].forEach(sd => {
      const a = arms[sd], l = legs[sd], s = sd < 0 ? sp : -sp, legPh = ph + (sd < 0 ? 0 : Math.PI);
      l.th.rotation.set(s * A, 0, 0);
      l.shin.rotation.set(-(0.15 + Math.max(0, Math.sin(legPh - 1.0)) * (0.7 + A)), 0, 0);
      l.foot.rotation.set(Math.max(-0.4, -s * 0.35), 0, 0);
      a.ua.rotation.set(-s * A * 0.95, 0, sd * 0.12); a.fa.rotation.set(1.25 + Math.max(0, -s) * 0.35, 0, 0); a.hand.rotation.set(0.2, 0, 0);
    });
  } else {
    // super speed: leaning hard, arms swept back, legs a blur (the ghost legs and the wheel do the rest)
    const lean = 0.5;
    B.hips.position.y = 0.63 + Math.sin(ph * 2) * 0.01;
    B.hips.rotation.set(0, sp * 0.06, run.bank);
    B.spine.rotation.set(-lean, 0, -run.bank * 0.3); B.chest.rotation.set(-0.1, 0, 0);
    B.neck.rotation.set(lean * 0.75, 0, 0); B.head.rotation.set(0.1, 0, 0);
    [-1, 1].forEach(sd => {
      const a = arms[sd], l = legs[sd], legPh = ph + (sd < 0 ? 0 : Math.PI);
      a.ua.rotation.set(ease(a.ua.rotation.x, -1.05, k), 0, ease(a.ua.rotation.z, sd * 0.3, k)); a.fa.rotation.set(0.35, 0, 0); a.hand.rotation.set(-0.3, 0, 0);
      l.th.rotation.set(Math.sin(legPh) * 1.0, 0, 0);
      l.shin.rotation.set(-(0.4 + Math.max(0, Math.sin(legPh - 0.9)) * 1.4), 0, 0); l.foot.rotation.set(0.2, 0, 0);
    });
  }
  // the blur wheel and ghost legs fade in at super speed, and the real legs fade back
  const w01 = wheel ? Math.max(0, Math.min(1, (v - WHEEL_V) / 5)) : 0;
  ghostMat.opacity = 0.2 * w01; ghostBoot.opacity = 0.13 * w01;
  R.ghosts.forEach(gl => {
    gl.hip.visible = w01 > 0;
    if (!gl.hip.visible) return;
    const p2 = ph * 1.0 + gl.off + (gl.sd > 0 ? Math.PI : 0);
    gl.hip.rotation.x = p2; gl.kn.rotation.x = -0.9 - Math.max(0, Math.sin(p2)) * 0.6;
  });
  R.wheelMat.opacity = 0.6 * w01;
  R.wheels.forEach(m => { m.visible = w01 > 0; m.rotation.set(0, Math.PI / 2, -ph); });
  // switching from one way of moving to another (grabbing a tree, letting go, landing) blends over instead of snapping
  if (blendT > 0) { blendT -= dt; const f = Math.min(1, dt * 11); BONES.forEach((bn, i) => { _q2.copy(bn.quaternion); bn.quaternion.copy(prevQ[i]).slerp(_q2, f); }); }
  MAT.pants.transparent = w01 > 0; MAT.pants.opacity = 1 - 0.55 * w01; if (MAT.seat) { MAT.seat.transparent = w01 > 0; MAT.seat.opacity = 1 - 0.4 * w01; } MAT.boot.transparent = w01 > 0; MAT.boot.opacity = 1 - 0.5 * w01;
  return w01;
}

/* ---------------------------- the loop ---------------------------- */
function fit() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', fit); fit();

const camOff = new THREE.Vector3(0.35, 1.45, 2.1), lookOff = new THREE.Vector3(0, 1.22, 0);
let last = performance.now(), hudT = 0, zipT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(1 / 20, (now - last) / 1000); last = now;
  const st = run.state;
  if (run.lookHold > 0) run.lookHold -= dt;
  // while he climbs, the camera swings round behind him (unless someone is looking around)
  if (st === 'run' && run.climb && !run.climb.top && !(run.lookHold > 0)) run.camYawT = run.camYaw + angDiff(run.climb.ang, run.camYaw);
  // on a zip line it looks the way he is going
  if (st === 'run' && run.zip && !(run.lookHold > 0)) run.camYawT = run.camYaw + angDiff(Math.atan2(-run.zip.z.hd[0], -run.zip.z.hd[1]), run.camYaw);
  zipT -= dt; if (zipT < 0) { zipT = 1.2; refreshZips(run.x, run.z); }
  zipFrame(dt);
  // once he runs off again, the view tilts back to normal
  if (st === 'run' && !run.climb && run.v > 3 && !(run.lookHold > 0)) run.pitch += (0 - run.pitch) * Math.min(1, dt * 1.5);
  run.camYaw += angDiff(run.camYawT, run.camYaw) * Math.min(1, dt * (run.climb && !run.climb.top ? 2.2 : 4));
  const cy = run.camYaw;
  const fx = -Math.sin(cy), fz = -Math.cos(cy), rx = Math.cos(cy), rz = -Math.sin(cy);

  if (st === 'run') {
    if (run.intro > 0) run.intro -= dt;
    const s = stick();
    if (jumpReq) doJump(s, fx, fz, rx, rz);
    if (run.grabCD > 0) run.grabCD -= dt;
    if (run.zip) zipStep(dt);
    else if (run.climb) { climbStep(dt, s); run.gh = 0; }
    else {
    if (s.m > 0.18 && run.intro < 0.6) {
      let wx = fx * -s.y + rx * s.x, wz = fz * -s.y + rz * s.x; const wl = Math.hypot(wx, wz) || 1; wx /= wl; wz /= wl;
      const dot = wx * run.dx + wz * run.dz;
      if (dot < -0.5 && run.v > 25) { run.v *= 0.7; sfx.skid(); kick(run.x, 0.05, run.z, 14, -3, 2.5); }
      if (run.v < 0.5) { run.dx = wx; run.dz = wz; }
      // swing his direction round toward the joystick (by angle, so a full turnaround works too)
      const cur = Math.atan2(run.dx, run.dz), tgt = Math.atan2(wx, wz);
      const na = cur + angDiff(tgt, cur) * Math.min(1, dt * (run.v > 30 ? 6 : 9));
      run.dx = Math.sin(na); run.dz = Math.cos(na);
      // he starts at an easy run he can steer (a small push just jogs), then gets faster and faster the longer he keeps going
      const cap = s.m < 0.65 ? 3 + 7 * s.m : V_MAX, first = Math.min(START_V, cap);
      if (run.v < first) run.v = Math.min(first, run.v + 18 * dt);
      else if (run.v < cap) run.v = Math.min(cap, run.v + (run.v < 16 ? 1.5 : 0.35 + run.v * 0.02) * dt);
      else run.v += (cap - run.v) * dt * 2;
    } else {
      run.v *= Math.exp(-3 * dt);
      if (run.v < 0.25) run.v = 0;
    }
    if (run.v < 1.2) run.tier = 0;
    const step = run.v * dt;
    run.x += run.dx * step; run.z += run.dz * step; run.dist += step; S.total += step;
    trees.forEach(t => {
      if (run.y > (t.kind === 'pine' ? 4.6 : 8) * t.s) return;          // flying over the top of it
      const rr = (t.kind === 'pine' ? Math.max(0.35, pineR(run.y + 0.8 / t.s) * 0.9) : 0.35) * t.s + 0.25, dx = run.x - t.x, dz = run.z - t.z, d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2); run.x = t.x + dx / d * rr; run.z = t.z + dz / d * rr; if (run.v > 10 && !run.bumped) { sfx.bump(); run.bumped = 0.3; } }
    });
    pushOutOfBuildings(run, run.y);
    poles.forEach(pl => { const dx = run.x - pl.x, dz = run.z - pl.z, d = Math.hypot(dx, dz), rr = pl.r + 0.3; if (d < rr && d > 1e-6 && run.y < pl.top) { run.x = pl.x + dx / d * rr; run.z = pl.z + dz / d * rr; } });
    if (run.bumped) { run.bumped -= dt; if (run.bumped <= 0) run.bumped = 0; }
    // the ground under him might be a roof; he can land on it, run on it, and fall off the edge
    run.gh = groundAt(run.x, run.z, run.y);
    if (run.y > run.gh + 0.001 || run.vy > 0) {
      run.vy -= 30 * dt; run.y += run.vy * dt;
      if (run.y <= run.gh) { if (run.vy < -4) { sfx.land(); kick(run.x, run.gh + 0.05, run.z, 10, 0, 2); } run.y = run.gh; run.vy = 0; run.jumps = 0; if (run.gh > 2 && !run.tops.roof) { run.tops.roof = 1; toast('🏠 On the roof!'); } }
      // jumping at a tree or a pole grabs it
      else if (run.vy < 6 && !(run.grabCD > 0)) { const c = nearClimbable(); if (c && Math.hypot(run.x - c.x, run.z - c.z) - c.r(run.y + 0.8) < 0.35 && ((c.x - run.x) * run.dx + (c.z - run.z) * run.dz) > 0) startClimb(c); }
    } else run.y = run.gh;
    }
    if (run.spin > 0) run.spin -= dt;
    // grabbing treasure (a little magnet pulls it in when he is close)
    const grab = (it) => {
      const dx = it.position.x - run.x, dz = it.position.z - run.z, d = Math.hypot(dx, dz);
      if (d < 3.2 && d > 1.5 && Math.abs(it.position.y - 1 - run.y) < 1.7) { it.position.x -= dx / d * dt * 14; it.position.z -= dz / d * dt * 14; }
      return d < 1.5 && Math.abs(it.position.y - 1 - run.y) < 1.7;
    };
    loose.forEach(it => {
      if (!grab(it)) return;
      const ty = it.userData.type; sparkle(it.position, ty === 'coin' ? 8 : 18);
      if (ty === 'coin') { S.coins++; sfx.coin(); if (ms.m && ms.m.item === 'coin' && ms.phase === 'collect') { ms.got++; showMission(); } }
      else if (ty === 'gem') { S.gems++; S.coins += 5; sfx.gem(); toast('💎 Gem! +5'); }
      else { S.diamonds++; S.coins += 10; sfx.diamond(); toast('💎 Diamond! +10'); }
      placeLoose(it, run.x, run.z, run.dx, run.dz, ty === 'coin' ? 60 : 90, ty === 'coin' ? 150 : 170);
    });
    ms.items.slice().forEach(it => {
      if (!grab(it)) return;
      const ty = it.userData.type; sparkle(it.position, 24);
      ms.items.splice(ms.items.indexOf(it), 1); scene.remove(it);
      if (ty === 'present') { S.presents++; sfx.present(); } else if (ty === 'egg') { S.eggs++; sfx.egg(); } else { S.diamonds++; sfx.diamond(); }
      ms.got++; showMission();
    });
    // mission things that drift too far away come back closer
    ms.items.forEach(it => { if (Math.hypot(it.position.x - run.x, it.position.z - run.z) > 200) { const [x, z] = spot(run.x, run.z, run.dx, run.dz, 60, 120); it.position.set(x, 1, z); } });
    if (ms.goal && Math.hypot(ms.goal.position.x - run.x, ms.goal.position.z - run.z) > 220) { const [x, z] = spot(run.x, run.z, run.dx, run.dz, 90, 130, 0.9); ms.goal.position.set(x, 0, z); }
    loose.forEach(it => { if (Math.hypot(it.position.x - run.x, it.position.z - run.z) > 175) placeLoose(it, run.x, run.z, run.dx, run.dz, 80, 160); });
    updateNpc(dt);
    updateMission(dt);
    // speed levels
    const mph = mphOf(run.v); run.top = Math.max(run.top, mph);
    if (mph > S.bestMph) S.bestMph = mph;
    const t = tierOf(mph);
    if (t > run.tier) {
      const jumped = t - run.tier; run.tier = t; const T = TIERS[t];
      if (t >= 5 && jumped < 4) toast(T[1] + ' ' + T[2] + '!');
      if (T[2] === 'SONIC BOOM') { sfx.boom(); boomT = 0; flash(0.8); }
      else if (t >= 5 && jumped < 4) sfx.tier();
      if (T[2] === 'FASTER THAN LIGHT') flash(0.9);
    }
    run.phase += dt * (run.v > WHEEL_V ? Math.min(42, 14 + run.v * 0.6) : Math.min(5.5, 1.2 + run.v * 0.25) * Math.PI * 2);
    if (run.v > 0.3 && !run.climb && !run.zip && run.y <= run.gh + 0.01 && Math.random() < dt * (4 + run.v * 0.3)) kick(run.x, run.gh + 0.05, run.z, run.v > 10 ? 4 : 2, 0.5 + run.v * 0.04, 0.8 + run.v * 0.05);
    recycle(run.x, run.z, run.dx, run.dz);
    if (Math.random() < dt * 0.5) save();
  }

  /* ---- his pose ---- */
  const P = R.P, v = run.v;
  P.position.set(run.x, run.y, run.z);
  run.prevHeading = run.heading;
  const want = st === 'title' ? Math.PI : run.climb ? run.climb.ang + (run.climb.top ? Math.PI : 0) : (run.v > 0.3 ? Math.atan2(-run.dx, -run.dz) : (run.intro > 0 || run.heading === Math.PI ? Math.atan2(-fx, -fz) : run.heading));
  run.heading += angDiff(want, run.heading) * Math.min(1, dt * 10);
  P.rotation.y = run.heading + (run.spin > 0 ? (1 - run.spin / 0.65) * Math.PI * 4 : 0);
  const w01 = pose(dt);

  /* ---- effects that grow with speed ---- */
  const hv = Math.atan2(-run.dx, -run.dz), ch = Math.cos(hv), shh = Math.sin(hv);
  const toWorld = (lx, lz) => [run.x + lx * ch + lz * shh, run.z - lx * shh + lz * ch];
  const light = run.tier >= TIERS.length - 1;
  sMat.opacity = st === 'run' ? Math.max(0, Math.min(0.85, (v - 3) / 14)) : 0;
  sMat.color.set(light ? 0xbfe2ff : 0xffffff);
  const slen = Math.min(4.5, 0.15 + v * 0.08);
  streak.forEach((s, i) => {
    s.z += v * 1.05 * dt;
    if (s.z > 7) resetStreak(s, false);
    const near = Math.abs(s.z) < 1.0 && s.y < 2.0 ? (1.0 - Math.abs(s.z)) * 0.5 : 0;
    const rr = (s.r + near) * (light ? 3 : 1), lx = Math.cos(s.a) * rr, y = Math.max(0.05, run.y + s.y + Math.sin(s.a) * 0.15);
    const [ax, az] = toWorld(lx, s.z), [bx, bz] = toWorld(lx, s.z - slen);
    sPos[i * 6] = ax; sPos[i * 6 + 1] = y; sPos[i * 6 + 2] = az; sPos[i * 6 + 3] = bx; sPos[i * 6 + 4] = y; sPos[i * 6 + 5] = bz;
  });
  sGeo.attributes.position.needsUpdate = true;
  const lOn = st === 'run' && run.tier >= 9 && v > 30;
  lMat.opacity = lOn ? 0.95 : 0;
  if (lOn) {
    let lx = 0, ly = run.y + 0.9, lz = 0.3;
    for (let i = 0; i < NL; i++) {
      const nlx = rnd(-0.35, 0.35), nly = run.y + 0.3 + rnd(0, 1.2), nlz = lz + rnd(0.25, 0.5);
      const [ax, az] = toWorld(lx, lz), [bx, bz] = toWorld(nlx, nlz);
      lPos[i * 6] = ax; lPos[i * 6 + 1] = ly; lPos[i * 6 + 2] = az; lPos[i * 6 + 3] = bx; lPos[i * 6 + 4] = nly; lPos[i * 6 + 5] = bz;
      lx = nlx; ly = nly; lz = nlz;
    }
    lGeo.attributes.position.needsUpdate = true;
  }
  coneMat.opacity = st === 'run' ? Math.max(0, Math.min(0.22, (v - 30) * 0.02)) : 0;
  { const [ax, az] = toWorld(0, -0.6); airCone.position.set(ax, run.y + 0.95, az); airCone.rotation.set(-Math.PI / 2, hv, 0); airCone.scale.set(1, 1 + Math.max(0, v - 30) * 0.02, 1); }
  if (boomT >= 0) {
    boomT += dt; ringMat.opacity = Math.max(0, 0.9 - boomT * 1.1);
    const [ax, az] = toWorld(0, boomT * 4); boomRing.position.set(ax, run.y + 1.0, az); boomRing.rotation.set(0, hv, 0); boomRing.scale.setScalar(1 + boomT * 9);
    if (boomT > 1) { boomT = -1; ringMat.opacity = 0; }
  }
  swirlMat.opacity = run.spin > 0 ? 0.35 * Math.sin(Math.PI * run.spin / 0.65) : 0;
  swirl.position.set(run.x, run.y + 1.0, run.z); swirl.rotation.y += dt * 25;
  for (let i = 0; i < NK; i++) {
    if (kLife[i] <= 0) continue;
    kLife[i] -= dt; kVel[i].y -= 9 * dt;
    kPos[i * 3] += kVel[i].x * dt; kPos[i * 3 + 1] += kVel[i].y * dt; kPos[i * 3 + 2] += kVel[i].z * dt;
    if (kLife[i] <= 0 || kPos[i * 3 + 1] < 0) { kLife[i] = 0; kPos[i * 3 + 1] = -99; }
  }
  kGeo.attributes.position.needsUpdate = true;
  for (let i = 0; i < NSP; i++) {
    if (spLife[i] <= 0) continue;
    spLife[i] -= dt; spVel[i].y -= 6 * dt;
    spPos[i * 3] += spVel[i].x * dt; spPos[i * 3 + 1] += spVel[i].y * dt; spPos[i * 3 + 2] += spVel[i].z * dt;
    if (spLife[i] <= 0) spPos[i * 3 + 1] = -99;
  }
  spGeo.attributes.position.needsUpdate = true;
  // treasure spins and bobs
  const tt = now * 0.001;
  loose.concat(ms.items).forEach(it => { it.children[0].rotation.y += dt * 2.5; it.children[0].position.y = Math.sin(tt * 2 + (it.userData.base || 0)) * 0.12; });
  flakes.position.copy(camera.position);
  const fvx = -run.dx * v * dt, fvz = -run.dz * v * dt;
  for (let i = 0; i < NF; i++) {
    let x = flakePos[i * 3] + fvx + Math.sin(now * 0.001 + i) * dt * 0.3, yy = flakePos[i * 3 + 1] - dt * 1.4, z = flakePos[i * 3 + 2] + fvz;
    if (x < -40) x += 80; if (x > 40) x -= 80; if (z < -40) z += 80; if (z > 40) z -= 80; if (yy < -3) yy += 25;
    flakePos[i * 3] = x; flakePos[i * 3 + 1] = yy; flakePos[i * 3 + 2] = z;
  }
  flakeGeo.attributes.position.needsUpdate = true;
  $('lines').style.opacity = st === 'run' ? Math.max(0, Math.min(0.7, (v - 14) / 34)) : 0;
  $('lines').style.transform = 'rotate(' + Math.random() * 6 + 'deg)';
  if (wind) {
    const t = ac.currentTime;
    wind.g.gain.setTargetAtTime(S.sound && st === 'run' ? Math.min(0.32, v * 0.007) : 0, t, 0.1);
    wind.bp.frequency.setTargetAtTime(220 + v * 38, t, 0.1);
    wind.wg.gain.setTargetAtTime(S.sound && w01 > 0 ? 0.045 * w01 : 0, t, 0.08);
    wind.wo.frequency.setTargetAtTime(60 + v * 4, t, 0.08);
  }
  scene.fog.color.lerpColors(SKY, new THREE.Color(0x6a7fd8), light && st === 'run' ? 0.6 : 0); scene.background.copy(scene.fog.color);
  scene.fog.near = 50 + run.y * 3; scene.fog.far = 240 + run.y * 6;          // from up high he can see farther

  /* ---- the camera: in front of him on the start screen, then behind (turn it with 🎥) ---- */
  const fov = st === 'title' ? 42 : 55 + Math.min(24, v * 0.5);
  camera.fov += (fov - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix();
  let cw, cl;
  if (st === 'title') { cw = new THREE.Vector3(0.3, run.y + 1.25, 2.4); cl = new THREE.Vector3(0, run.y + 0.95, 0); }
  else {
    const climbing = run.climb && !run.climb.top, pt = run.pitch;
    const hi = climbing ? 0 : Math.min(14, run.y), back = (climbing ? 3.8 : 3.4 + Math.min(1.6, v * 0.035) + hi * 0.45) * (1 - Math.max(0, pt) * 0.2);
    let up = climbing ? 1.0 + Math.min(1.5, run.y * 0.12) : 1.5 + Math.min(1.0, v * 0.02) + hi * 0.35;
    up += Math.max(0, pt) * (2.2 + hi * 0.25) - Math.max(0, -pt) * 1.6;
    const ahead = climbing ? 0.5 : 5 + hi * 0.8;
    cw = new THREE.Vector3(-fx * back, run.y + up, -fz * back);
    cl = new THREE.Vector3(fx * ahead, run.y + (climbing ? 1.0 : 0.95 - hi * 0.55) - Math.max(0, pt) * (2.5 + hi * 0.7) + Math.max(0, -pt) * 4.5, fz * ahead);
    if (run.intro > 0) { const s = Math.sin(Math.min(1, run.intro / 1.4) * Math.PI); cw.x += rx * s * 3.5; cw.z += rz * s * 3.5; }
  }
  const k = st === 'title' ? Math.min(1, dt * 4) : Math.min(1, dt * (run.intro > 0 ? 2.4 : 8));
  camOff.lerp(cw, k); lookOff.lerp(cl, k);
  camera.position.set(run.x + camOff.x, Math.max(0.4, camOff.y), run.z + camOff.z);
  if (st === 'run' && v > 25) camera.position.add(new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(Math.min(0.05, (v - 25) * 0.0025)));
  camera.lookAt(run.x + lookOff.x, lookOff.y, run.z + lookOff.z);
  const snap = (z, s) => Math.round(z / s) * s;
  ground.position.set(snap(run.x, 10), 0, snap(run.z, 10));
  sun.position.set(run.x + 12, 22, run.z + 10); sun.target.position.set(run.x, 0, run.z);

  pineView(dt);
  hudT += dt; if (hudT > 0.08) { hudT = 0; if (st === 'run') hud(); }
  updateBubble();
  drawConfetti(dt);
  renderer.render(scene, camera);
}
function flash(o) { const f = $('flash'); f.style.transition = 'none'; f.style.opacity = o; requestAnimationFrame(() => { f.style.transition = 'opacity .6s'; f.style.opacity = 0; }); }

loadFace();
scatterAll(0, 0);
scatterLoose(0, 0);
buildings.forEach(roofTreasure);
refreshZips(0, 0);
window.DASH = { ok: true, scatterAll, look, limbPos, THREE, zips, refreshZips, nearZipStart, zipStart, buyZip, ZIP_PRICE, get pose() { return poseMode; }, buildings, poles, climbables, nearClimbable, startClimb, letGo, groundAt, run, S, ms, MISSIONS, input, startRun, startMission, jump, spin, turnView, mphOf, tierOf, TIERS, crop, drawCrop, camera, R, loose, get face() { return !!faceImg; } };
requestAnimationFrame((t) => { last = t; frame(t); });
