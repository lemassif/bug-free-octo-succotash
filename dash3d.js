/* ================================================================
   CHANCE DASH: Chance running free in a snowy field, with his own face.

   No obstacles: he runs forward, backward and sideways (the left side
   of the screen is a joystick), and the longer he keeps running the
   faster he gets, from a snail to faster than light. At top speeds
   his legs blur into a spinning wheel, like a cartoon speedster.
   Swipe up (or tap JUMP) to jump; draw a circle (or tap SPIN) to spin.

   His face: picked from a photo on the iPad, cut into a circle, and
   kept in this browser only (localStorage). It is never uploaded.
   It is wrapped onto the front of a real 3D head, so from behind you
   see the back of his head and his beanie, not his face.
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
const S = Object.assign({ best: 0, bestMph: 0, runs: 0, bolts: 0, total: 0, sound: true }, (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } })());
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

/* ----------------------------- scene ----------------------------- */
const SKY = new THREE.Color(0xc4d2e2);
const scene = new THREE.Scene();
scene.background = SKY.clone();
scene.fog = new THREE.Fog(SKY.clone(), 45, 230);
const camera = new THREE.PerspectiveCamera(55, 1, 0.05, 600);
scene.add(new THREE.HemisphereLight(0xe8f0ff, 0x9aa3ad, 1.25));
const sun = new THREE.DirectionalLight(0xfff4e6, 1.7);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 80 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);

const rnd = (a, b) => a + Math.random() * (b - a);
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
  win: new THREE.MeshStandardMaterial({ color: 0x24303e, roughness: 0.3, emissive: 0x332a10, emissiveIntensity: 0.5 }),
  bolt: new THREE.MeshStandardMaterial({ color: 0xffe14a, emissive: 0xffc400, emissiveIntensity: 1.2, roughness: 0.3, metalness: 0.2 })
};
function inst(geo, mat, n) { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; }
const NP = 170, NB = 80;
const pineParts = [
  [new THREE.CylinderGeometry(0.16, 0.22, 1.4, 7), M.bark, 0.7],
  [new THREE.ConeGeometry(1.6, 2.4, 8), M.pine, 2.0],
  [new THREE.ConeGeometry(1.25, 2.1, 8), M.pine, 3.1],
  [new THREE.ConeGeometry(0.85, 1.8, 8), M.pine, 4.1],
  [new THREE.ConeGeometry(0.5, 0.75, 8), M.snow, 4.75],
  [new THREE.CylinderGeometry(1.1, 1.58, 0.35, 8, 1, true), M.snow, 1.0]
].map(([g, m, y]) => { g.translate(0, y, 0); return inst(g, m, NP); });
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
  t.x = x; t.z = z; t.s = rnd(0.7, 1.6);
  tmpQ.setFromAxisAngle(Y, rnd(0, 6.28)); tmpS.setScalar(t.s); tmpP.set(x, 0, z);
  tmpM.compose(tmpP, tmpQ, tmpS);
  (t.kind === 'pine' ? pineParts : bareParts).forEach(m => { m.setMatrixAt(t.i, tmpM); m.instanceMatrix.needsUpdate = true; });
}
// houses on the hill, like the one behind him in his photo
const houses = [];
function house() {
  const g = new THREE.Group();
  const w = rnd(7, 11), d = rnd(6, 9), h = rnd(3.2, 4.5);
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M.wall); body.position.y = h / 2; body.castShadow = true; g.add(body);
  const roofG = new THREE.CylinderGeometry(0.01, d * 0.62, w + 0.6, 4, 1); roofG.rotateZ(Math.PI / 2); roofG.rotateX(Math.PI / 4); roofG.scale(1, 0.55, 1);
  const roof = new THREE.Mesh(roofG, M.roof); roof.position.y = h + d * 0.2; roof.castShadow = true; g.add(roof);
  const snowRoof = new THREE.Mesh(roofG, M.snow); snowRoof.scale.set(0.98, 0.35, 0.9); snowRoof.position.y = h + d * 0.28; g.add(snowRoof);
  for (let k = -1; k <= 1; k++) { const wi = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.2, 0.1), M.win); wi.position.set(k * w / 3.2, h * 0.55, d / 2 + 0.02); g.add(wi); }
  scene.add(g); return { g, r: Math.max(w, d) * 0.62 };
}
for (let i = 0; i < 7; i++) houses.push(house());
const hills = [];
for (let i = 0; i < 12; i++) { const h = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), M.snow); h.receiveShadow = true; scene.add(h); hills.push(h); }
// lightning bolts to collect, scattered around the field
function boltShape() {
  const s = new THREE.Shape(); s.moveTo(0.05, 0.5); s.lineTo(-0.22, -0.02); s.lineTo(-0.02, -0.02); s.lineTo(-0.1, -0.5); s.lineTo(0.22, 0.08); s.lineTo(0.02, 0.08); s.lineTo(0.12, 0.5);
  return new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 });
}
const BOLT = boltShape(), bolts = [];
for (let i = 0; i < 45; i++) { const m = new THREE.Mesh(BOLT, M.bolt); m.castShadow = true; scene.add(m); bolts.push(m); }

/* Everything lives in a ring around him. Things that fall too far
   behind come back somewhere ahead, so the field never ends. */
const FAR = 230;
function spot(px, pz, dirx, dirz, near, far) {
  const moving = dirx * dirx + dirz * dirz > 0.01;
  const base = moving ? Math.atan2(dirx, dirz) : rnd(0, 6.28);
  const a = base + (moving ? rnd(-1.3, 1.3) : 0), d = rnd(near, far);
  return [px + Math.sin(a) * d, pz + Math.cos(a) * d];
}
function placeHouse(hs, x, z) { hs.g.position.set(x, 0, z); hs.g.rotation.y = rnd(0, 6.28); }
function placeHill(h, x, z) { h.position.set(x, -rnd(4, 9), z); h.scale.set(rnd(14, 30), rnd(8, 14), rnd(14, 30)); }
function scatterAll(px, pz) {
  trees.forEach(t => { let x, z; do { x = px + rnd(-FAR, FAR); z = pz + rnd(-FAR, FAR); } while (Math.hypot(x - px, z - pz) < 9); setTree(t, x, z); });
  houses.forEach(hs => { const [x, z] = spot(px, pz, 0, 0, 40, 200); placeHouse(hs, x, z); });
  hills.forEach(h => { const [x, z] = spot(px, pz, 0, 0, 60, 220); placeHill(h, x, z); });
  bolts.forEach(b => { const [x, z] = spot(px, pz, 0, 0, 8, 120); b.position.set(x, 1.0, z); });
}
function recycle(px, pz, vx, vz) {
  const far2 = FAR * FAR;
  trees.forEach(t => { const dx = t.x - px, dz = t.z - pz; if (dx * dx + dz * dz > far2) { const [x, z] = spot(px, pz, vx, vz, 150, FAR - 5); setTree(t, x, z); } });
  houses.forEach(hs => { if (Math.hypot(hs.g.position.x - px, hs.g.position.z - pz) > FAR + 20) { const [x, z] = spot(px, pz, vx, vz, 150, 220); placeHouse(hs, x, z); } });
  hills.forEach(h => { if (Math.hypot(h.position.x - px, h.position.z - pz) > FAR + 40) { const [x, z] = spot(px, pz, vx, vz, 160, 240); placeHill(h, x, z); } });
  bolts.forEach(b => { if (Math.hypot(b.position.x - px, b.position.z - pz) > 140) { const [x, z] = spot(px, pz, vx, vz, 60, 130); b.position.set(x, 1.0, z); } });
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
/* The texture for the 3D head: skin all over, his face photo in the
   middle with soft edges that fade into the skin, and a patch of hair
   color in one corner that the back of the head uses. */
const faceCanvas = document.createElement('canvas'); faceCanvas.width = faceCanvas.height = 512;
const faceTex = new THREE.CanvasTexture(faceCanvas); faceTex.colorSpace = THREE.SRGBColorSpace; faceTex.anisotropy = 8;
function drawFaceTexture() {
  const g = faceCanvas.getContext('2d');
  g.fillStyle = SKIN; g.fillRect(0, 0, 512, 512);
  g.fillStyle = HAIR; g.fillRect(0, 512 - 40, 40, 40);
  const tmp = document.createElement('canvas'); tmp.width = tmp.height = 512;
  const t = tmp.getContext('2d');
  if (faceImg) t.drawImage(faceImg, 46, 46, 420, 420); else cartoonFace(t, 256, 256, 210);
  // soften the edge so the photo melts into the skin of the head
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
   Chance in his snow gear: blue and black jacket with neon stripes,
   bright yellow snow pants, black gloves and boots, a real round head
   with his face on the front, and his white beanie. He faces the way
   he runs (forward is -z on the model). */
const MAT = {
  blue: new THREE.MeshStandardMaterial({ color: 0x1e5fd6, roughness: 0.5 }),
  black: new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.55 }),
  neon: new THREE.MeshStandardMaterial({ color: 0xc8ef10, roughness: 0.5, emissive: 0x2a3300, emissiveIntensity: 0.4 }),
  boot: new THREE.MeshStandardMaterial({ color: 0x26282d, roughness: 0.7 }),
  skin: new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.65 }),
  face: new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.62 })
};
const knitTex = canvasTex(512, 256, (g, w, h) => {
  g.fillStyle = '#f7f8fa'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(150,160,180,.45)'; g.lineWidth = 3;
  for (let x = 0; x < w; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  // the red and green band at the crown, like his real beanie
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
const ghostMat = new THREE.MeshBasicMaterial({ color: 0xc8ef10, transparent: true, opacity: 0, depthWrite: false });
const ghostBoot = new THREE.MeshBasicMaterial({ color: 0x26282d, transparent: true, opacity: 0, depthWrite: false });
function capsule(r, len, mat, y) { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 8, 16), mat); m.position.y = y; m.castShadow = true; return m; }
function lathe(pts, seg) { return new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg || 32); }
function wheelTexture() {
  // a cartoon "wheel" of blurred legs: yellow smears with dark boot rings at the rim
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
  const P = new THREE.Group(), body = new THREE.Group(); P.add(body);
  body.position.y = 0.62;
  // the jacket: a rounded torso, black across the shoulders, a neon stripe across the chest
  const torso = new THREE.Mesh(lathe([[0, -0.02], [0.15, -0.02], [0.175, 0.04], [0.185, 0.18], [0.19, 0.3], [0.18, 0.4], [0.14, 0.47], [0.07, 0.5], [0, 0.5]], 28), MAT.blue);
  torso.scale.set(1.15, 1, 0.8); torso.castShadow = true; body.add(torso);
  const yoke = new THREE.Mesh(lathe([[0.186, 0.33], [0.19, 0.38], [0.15, 0.465], [0.075, 0.505], [0.02, 0.51]], 28), MAT.black);
  yoke.scale.set(1.16, 1, 0.82); body.add(yoke);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.193, 0.193, 0.03, 28, 1, true), MAT.neon); stripe.scale.set(1.15, 1, 0.8); stripe.position.y = 0.3; body.add(stripe);
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 8, 24), MAT.black); hem.rotation.x = Math.PI / 2; hem.scale.set(1.15, 0.8, 1); body.add(hem);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.035, 8, 20), MAT.black); collar.rotation.x = Math.PI / 2; collar.position.y = 0.5; body.add(collar);
  const zip = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.46, 0.015), MAT.black); zip.position.set(0, 0.25, -0.152); body.add(zip);
  const arms = [], legs = [];
  [-1, 1].forEach(sd => {
    const sh = new THREE.Group(); sh.position.set(sd * 0.235, 0.42, 0); body.add(sh);
    sh.add(new THREE.Mesh(new THREE.SphereGeometry(0.066, 14, 10), MAT.blue));
    sh.add(capsule(0.062, 0.15, MAT.blue, -0.11));
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.012, 6, 16), MAT.neon); band.rotation.x = Math.PI / 2; band.position.y = -0.17; sh.add(band);
    const el = new THREE.Group(); el.position.y = -0.24; sh.add(el);
    el.add(capsule(0.057, 0.13, MAT.blue, -0.09));
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.04, 14), MAT.black); cuff.position.y = -0.18; el.add(cuff);
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), MAT.black); glove.scale.set(0.9, 1.15, 1); glove.position.y = -0.24; glove.castShadow = true; el.add(glove);
    arms.push({ sh, el, sd });
    const hip = new THREE.Group(); hip.position.set(sd * 0.095, 0, 0); body.add(hip);
    hip.add(capsule(0.088, 0.17, MAT.neon, -0.14));
    const kn = new THREE.Group(); kn.position.y = -0.29; hip.add(kn);
    kn.add(capsule(0.08, 0.16, MAT.neon, -0.12));
    const reflect = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.02, 14), new THREE.MeshStandardMaterial({ color: 0xd8dde6, roughness: 0.3, metalness: 0.4 })); reflect.position.y = -0.17; kn.add(reflect);
    const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.12, 6, 12), MAT.boot); boot.rotation.x = Math.PI / 2; boot.position.set(0, -0.29, -0.04); boot.castShadow = true; kn.add(boot);
    legs.push({ hip, kn, sd });
  });
  // ghost legs and a blur wheel: at top speed his legs spin like a cartoon speedster's
  const ghosts = [];
  for (let k = 1; k < 7; k++) [-1, 1].forEach(sd => {
    const hip = new THREE.Group(); hip.position.set(sd * 0.095, 0, 0); body.add(hip);
    const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.17, 4, 8), ghostMat); th.position.y = -0.14; hip.add(th);
    const kn = new THREE.Group(); kn.position.y = -0.29; hip.add(kn);
    const sn = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.16, 4, 8), ghostMat); sn.position.y = -0.12; kn.add(sn);
    const bt = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.11, 0.24), ghostBoot); bt.position.set(0, -0.29, -0.04); kn.add(bt);
    hip.visible = false; ghosts.push({ hip, kn, sd, off: k * Math.PI * 2 / 7 });
  });
  const wheelMat = new THREE.MeshBasicMaterial({ map: wheelTexture(), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const wheels = [-1, 1].map(sd => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.52, 40), wheelMat); m.rotation.order = 'YXZ'; m.position.set(sd * 0.1, -0.3, 0); m.visible = false; body.add(m); return m;
  });
  // the head: a real round head with his face on the front, ears, a neck, and the beanie
  const head = new THREE.Group(); head.position.y = 0.66; body.add(head);
  const HR = 0.165;
  const hg = new THREE.SphereGeometry(HR, 48, 36);
  const p = hg.attributes.position, uv = hg.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    // seen from the front (he faces -z), the photo is laid straight on; the back of the head is hair
    if (z < HR * 0.2) uv.setXY(i, 0.5 - x / (2 * HR) * 0.98, 0.5 + y / (2 * HR) * 0.98);
    else uv.setXY(i, 0.03, 0.03);
  }
  const skull = new THREE.Mesh(hg, MAT.face); skull.scale.set(0.95, 1.06, 0.98); skull.castShadow = true; head.add(skull);
  [-1, 1].forEach(sd => { const e = new THREE.Mesh(new THREE.SphereGeometry(HR * 0.24, 12, 10), MAT.skin); e.scale.set(0.45, 1, 0.75); e.position.set(sd * HR * 0.95, -HR * 0.05, HR * 0.05); head.add(e); });
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.12, 14), MAT.skin); neck.position.y = -0.17; head.add(neck);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(HR * 1.08, 40, 18, 0, Math.PI * 2, 0, Math.PI * 0.5), new THREE.MeshStandardMaterial({ map: knitTex, roughness: 0.95 }));
  cap.position.y = HR * 0.36; cap.scale.set(0.97, 1.0, 1.02); cap.rotation.x = 0.1; cap.castShadow = true; head.add(cap);
  const cuffM = new THREE.Mesh(new THREE.CylinderGeometry(HR * 1.1, HR * 1.12, HR * 0.5, 48, 1, true), new THREE.MeshStandardMaterial({ map: cuffTex, roughness: 0.9, side: THREE.DoubleSide }));
  cuffM.position.y = HR * 0.48; cuffM.rotation.x = 0.1; cuffM.scale.set(0.97, 1, 1.02); head.add(cuffM);
  scene.add(P);
  return { P, body, arms, legs, ghosts, wheels, wheelMat, head };
}
const R = buildRunner();

/* ---------------------------- speed tiers ---------------------------- */
const TIERS = [
  [0, '🐌', 'Snail'], [3, '🚶', 'Walking'], [8, '🏃', 'Jogging'], [15, '💨', 'Running'], [30, '🐎', 'Racehorse'], [60, '🐆', 'Cheetah'],
  [150, '🏎️', 'Race car'], [400, '✈️', 'Jet plane'], [767, '💥', 'SONIC BOOM'], [4000, '🚀', 'Rocket'], [60000, '☄️', 'Meteor'], [670616629, '⚡', 'FASTER THAN LIGHT']
];
// game speed (meters per second on screen) to the speed he is "really" going
const MAP = [[1.5, 1.5], [4, 4], [8, 10], [12, 20], [16, 35], [20, 62], [25, 155], [30, 410], [34, 770], [38, 4100], [43, 61000], [48, 670616629]];
const V_MAX = 48, WHEEL_V = 15;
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
    // the whirr of spinning feet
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
  step: () => { tone(0.06, 140, 70, 0.2, 'sine'); tone(0.04, 1800, 900, 0.06, 'noise'); },
  jump: () => tone(0.25, 400, 1600, 0.25, 'noise'),
  land: () => tone(0.1, 160, 60, 0.3, 'sine'),
  spin: () => { tone(0.5, 220, 900, 0.14, 'triangle'); tone(0.5, 600, 3000, 0.16, 'noise'); },
  skid: () => tone(0.3, 2400, 600, 0.2, 'noise'),
  bolt: () => { tone(0.08, 1320, 1320, 0.1, 'square'); tone(0.18, 1980, 1980, 0.08, 'square', 0.06); },
  tier: () => { tone(0.4, 660, 660, 0.12, 'triangle'); tone(0.5, 990, 990, 0.12, 'triangle', 0.1); },
  boom: () => { tone(1.2, 70, 28, 0.6, 'sine'); tone(0.9, 300, 60, 0.5, 'noise'); },
  bump: () => tone(0.12, 200, 120, 0.2, 'sine')
};

/* ---------------------------- the run ---------------------------- */
const run = { state: 'title', x: 0, z: 0, y: 0, vy: 0, v: 0, dx: 0, dz: -1, heading: Math.PI, spin: 0, spins: 0, phase: 0, bolts: 0, top: 0, tier: 0, dist: 0, intro: 0, camYaw: 0, camYawT: 0, view: 0, bumped: 0 };
const input = { x: 0, y: 0, keys: {} };
function startRun() {
  audio();
  Object.assign(run, { state: 'run', y: 0, vy: 0, v: 0, spin: 0, phase: 0, bolts: 0, top: 0, tier: 0, dist: 0, intro: 1.4 });
  $('title').classList.add('hide');
  ['hud', 'pad', 'acts'].forEach(id => $(id).classList.remove('hide'));
  S.runs++; save();
  tip('<i>🕹️</i>Drag on the left side to run!', 3400);
}
function jump() { if (run.state !== 'run' || run.y > 0.05) return; run.vy = 9.6; sfx.jump(); }
function spin() { if (run.state !== 'run') return; run.spin = 0.65; run.spins++; sfx.spin(); }
function turnView() { run.view = (run.view + 1) % 4; run.camYawT += Math.PI / 2; toast('🎥 ' + ['Behind', 'Side', 'Front', 'Other side'][run.view]); }

/* ---------------------------- controls ----------------------------
   Left half of the screen: a joystick. Put a finger down anywhere on
   the left and drag the way you want to run: up is away from the
   camera, down is toward it (you see his face), left and right are
   sideways. Right half: swipe up or tap to jump, draw a circle to spin. */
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
  gest = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, len: 0, turn: 0, ang: null, fired: false };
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
  if (seg < 5) return;
  const a = Math.atan2(dy, dx);
  if (gest.ang != null) { let da = a - gest.ang; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; gest.turn += da; }
  gest.ang = a; gest.len += seg; gest.x = e.clientX; gest.y = e.clientY;
  if (!gest.fired && Math.abs(gest.turn) > 5.0 && gest.len > 140) { gest.fired = true; spin(); return; }
  const nx = gest.x - gest.x0, ny = gest.y - gest.y0, net = Math.hypot(nx, ny);
  if (!gest.fired && ny < -55 && Math.abs(ny) > Math.abs(nx) && Math.abs(gest.turn) < 0.35 && net / gest.len > 0.92) { gest.fired = true; jump(); }
});
function endPtr(e) {
  if (e.pointerId === pad.id) { pad.id = null; padReset(); return; }
  if (!gest || e.pointerId !== gest.id) return;
  const g = gest; gest = null;
  if (g.fired) return;
  const nx = g.x - g.x0, ny = g.y - g.y0;
  if (Math.abs(g.turn) > 4.4 && g.len > 120) spin();
  else if (ny < -28 && Math.abs(ny) > Math.abs(nx)) jump();
  else if (Math.hypot(nx, ny) < 12) jump();          // a tap on the right side jumps too
}
canvas.addEventListener('pointerup', endPtr);
canvas.addEventListener('pointercancel', endPtr);
addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'].indexOf(e.key) >= 0) { input.keys[e.key] = 1; e.preventDefault(); audio(); }
  if (e.key === ' ') { e.preventDefault(); jump(); }
  if (e.key === 'Shift' || e.key === 'e') spin();
  if (e.key === 'c') turnView();
  if (e.key === 'Enter' && run.state !== 'run') startRun();
});
addEventListener('keyup', (e) => { delete input.keys[e.key]; });
const press = (id, fn) => $(id).addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); audio(); fn(); });
press('bJump', jump); press('bSpin', spin); press('bView', turnView);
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
// snow kicked up by his boots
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

/* ---------------------------- HUD ---------------------------- */
let toastT = null, tipT = null;
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 1600); }
function tip(html, ms) { const el = $('tip'); el.innerHTML = html; el.classList.remove('hide'); clearTimeout(tipT); tipT = setTimeout(() => el.classList.add('hide'), ms || 2600); }
function hud() {
  const mph = mphOf(run.v);
  $('mphN').innerHTML = fmtMph(mph) + '<small>mph</small>';
  const t = TIERS[run.tier]; $('tier').textContent = t[1] + ' ' + t[2];
  $('dist').textContent = Math.floor(run.dist).toLocaleString() + ' m';
  $('bolts').textContent = '⚡ ' + run.bolts + '  ·  best ' + TIERS[tierOf(S.bestMph)][1];
}
$('bSnd').addEventListener('click', () => { S.sound = !S.sound; save(); $('bSnd').textContent = S.sound ? '🔊' : '🔇'; audio(); });
$('bSnd').textContent = S.sound ? '🔊' : '🔇';
$('bGo').addEventListener('click', startRun);
$('bFace').addEventListener('click', () => { run.state = 'title'; run.v = 0; pad.id = null; padReset(); ['hud', 'pad', 'acts'].forEach(id => $(id).classList.add('hide')); $('title').classList.remove('hide'); save(); });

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
  // the hat, drawn at the same size as the circle so it sits exactly where it will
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

/* ---------------------------- the loop ---------------------------- */
function fit() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', fit); fit();

// the camera's offset from him is smoothed, but it moves with him exactly, so he never slides off the screen
const camOff = new THREE.Vector3(0.35, 1.45, 2.1), lookOff = new THREE.Vector3(0, 1.22, 0);
let last = performance.now(), stepAcc = 0, hudT = 0;
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(1 / 20, (now - last) / 1000); last = now;
  const st = run.state;
  run.camYaw += angDiff(run.camYawT, run.camYaw) * Math.min(1, dt * 4);
  const cy = run.camYaw;
  // camera-relative directions: forward is away from the camera
  const fx = -Math.sin(cy), fz = -Math.cos(cy), rx = Math.cos(cy), rz = -Math.sin(cy);

  if (st === 'run') {
    if (run.intro > 0) run.intro -= dt;
    const s = stick();
    if (s.m > 0.18 && run.intro < 0.6) {
      // the way the joystick points, turned into the world
      let wx = fx * -s.y + rx * s.x, wz = fz * -s.y + rz * s.x; const wl = Math.hypot(wx, wz) || 1; wx /= wl; wz /= wl;
      // turning all the way around costs some speed, like a real skid
      const dot = wx * run.dx + wz * run.dz;
      if (dot < -0.5 && run.v > 6) { run.v *= 0.45; sfx.skid(); kick(run.x, 0.05, run.z, 14, -3, 2.5); }
      if (run.v < 0.5) { run.dx = wx; run.dz = wz; }
      const turn = Math.min(1, dt * (run.v > 25 ? 7 : 12));
      run.dx += (wx - run.dx) * turn; run.dz += (wz - run.dz) * turn;
      const dl = Math.hypot(run.dx, run.dz) || 1; run.dx /= dl; run.dz /= dl;
      // the longer he keeps running, the faster he gets
      const cap = V_MAX * Math.min(1, 0.25 + s.m);
      if (run.v < cap) run.v = Math.min(cap, run.v + (0.4 + run.v * 0.022) * dt * (0.5 + 0.5 * s.m));
      else run.v += (cap - run.v) * dt;
    } else {
      run.v *= Math.exp(-2.6 * dt);
      if (run.v < 0.25) run.v = 0;
    }
    if (run.v < 1.2) run.tier = 0;            // stopped: the next dash counts the levels again
    const step = run.v * dt;
    run.x += run.dx * step; run.z += run.dz * step; run.dist += step; S.total += step;
    // he can't run through trees or houses: he slides around them
    trees.forEach(t => {
      const rr = (t.kind === 'pine' ? 1.15 : 0.35) * t.s + 0.25, dx = run.x - t.x, dz = run.z - t.z, d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2); run.x = t.x + dx / d * rr; run.z = t.z + dz / d * rr; if (run.v > 10 && !run.bumped) { sfx.bump(); run.bumped = 0.3; } }
    });
    houses.forEach(hs => { const dx = run.x - hs.g.position.x, dz = run.z - hs.g.position.z, d = Math.hypot(dx, dz); if (d < hs.r && d > 0.01) { run.x = hs.g.position.x + dx / d * hs.r; run.z = hs.g.position.z + dz / d * hs.r; } });
    if (run.bumped) { run.bumped -= dt; if (run.bumped <= 0) run.bumped = 0; }
    if (run.y > 0 || run.vy > 0) {
      run.vy -= 30 * dt; run.y += run.vy * dt;
      if (run.y <= 0) { run.y = 0; run.vy = 0; sfx.land(); kick(run.x, 0.05, run.z, 10, 0, 2); }
    }
    if (run.spin > 0) run.spin -= dt;
    bolts.forEach(b => {
      if (Math.abs(b.position.x - run.x) < 1.3 && Math.abs(b.position.z - run.z) < 1.3 && run.y < 2) {
        run.bolts++; S.bolts++; sfx.bolt();
        const [x, z] = spot(run.x, run.z, run.dx, run.dz, 60, 130); b.position.set(x, 1, z);
      }
    });
    // speed levels
    const mph = mphOf(run.v); run.top = Math.max(run.top, mph);
    if (mph > S.bestMph) S.bestMph = mph;
    const t = tierOf(mph);
    if (t > run.tier) {
      run.tier = t; const T = TIERS[t];
      if (t >= 2) toast(T[1] + ' ' + T[2] + '!');
      if (T[2] === 'SONIC BOOM') { sfx.boom(); boomT = 0; flash(0.8); }
      else if (t >= 2) sfx.tier();
      if (T[2] === 'FASTER THAN LIGHT') flash(0.9);
    }
    // footsteps and snow kicked up
    const freq = Math.min(5.5, 1.2 + run.v * 0.22);
    run.phase += dt * (run.v > WHEEL_V ? Math.min(40, 6 + run.v * 0.9) : freq * Math.PI * 2);
    if (run.v > 0.3 && run.y === 0) {
      stepAcc += dt * freq * 2;
      if (stepAcc >= 1) { stepAcc -= 1; if (run.v < WHEEL_V) sfx.step(); kick(run.x, 0.05, run.z, run.v > 10 ? 5 : 2, 0.5 + run.v * 0.04, 0.8 + run.v * 0.05); }
    }
    recycle(run.x, run.z, run.dx, run.dz);
    if (Math.random() < dt * 0.5) save();
  }

  /* ---- his pose ---- */
  const P = R.P, B = R.body, v = run.v;
  P.position.set(run.x, run.y, run.z);
  // he faces the way he runs; on the start screen he faces the camera
  const want = st === 'title' ? Math.PI : (run.v > 0.3 ? Math.atan2(-run.dx, -run.dz) : run.heading);
  run.heading += angDiff(want, run.heading) * Math.min(1, dt * 10);
  P.rotation.y = run.heading + (run.spin > 0 ? (1 - run.spin / 0.65) * Math.PI * 4 : 0);
  const wheel = v > WHEEL_V && run.y < 0.05 && st === 'run';
  const w01 = Math.max(0, Math.min(1, (v - WHEEL_V) / 6));
  const sp = Math.sin(run.phase), A = Math.min(1.05, 0.3 + v * 0.035);
  const air = run.y > 0.05;
  B.position.y += (0.62 + (wheel ? 0.04 : Math.abs(sp) * 0.04 * Math.min(1, v / 3)) - B.position.y) * Math.min(1, dt * 18);
  B.rotation.x += (-(wheel ? 0.5 : Math.min(0.38, 0.02 + v * 0.02)) - B.rotation.x) * Math.min(1, dt * 10);
  R.legs.forEach((l, i) => {
    if (wheel) {
      // the cartoon speedster run: legs whirl all the way round, like a wheel
      const ph = run.phase + (i ? Math.PI : 0);
      l.hip.rotation.x = ph; l.kn.rotation.x = -0.9 - Math.max(0, Math.sin(ph)) * 0.6;
    } else if (air) { l.hip.rotation.x = i ? 0.9 : -0.2; l.kn.rotation.x = -1.1; }
    else if (v < 0.3) { l.hip.rotation.x = angDiff(l.hip.rotation.x, 0) * 0.8; l.kn.rotation.x *= 0.8; }
    else {
      const s2 = i ? -sp : sp;
      l.hip.rotation.x = s2 * A;
      l.kn.rotation.x = -Math.max(0, Math.sin(run.phase + (i ? Math.PI : 0) - 0.9)) * (0.6 + A);
    }
  });
  R.arms.forEach((a, i) => {
    if (wheel) { a.sh.rotation.x += (-1.1 - a.sh.rotation.x) * Math.min(1, dt * 10); a.sh.rotation.z = a.sd * 0.25; a.el.rotation.x = 0.3; }      // arms swept back
    else if (air) { a.sh.rotation.x = -2.4; a.sh.rotation.z = 0; a.el.rotation.x = 0.2; }
    else { const s2 = i ? sp : -sp; a.sh.rotation.x = v < 0.3 ? a.sh.rotation.x * 0.8 : s2 * A * 0.9; a.sh.rotation.z = a.sd * 0.06; a.el.rotation.x = 0.5 + Math.min(0.5, v * 0.04) + Math.max(0, s2) * 0.3; }
  });
  ghostMat.opacity = wheel ? 0.2 * w01 : 0; ghostBoot.opacity = wheel ? 0.28 * w01 : 0;
  R.ghosts.forEach(gl => {
    gl.hip.visible = wheel;
    if (!wheel) return;
    const ph = run.phase + gl.off + (gl.sd > 0 ? Math.PI : 0);
    gl.hip.rotation.x = ph; gl.kn.rotation.x = -0.9 - Math.max(0, Math.sin(ph)) * 0.6;
  });
  R.wheelMat.opacity = wheel ? 0.62 * w01 : 0;
  R.wheels.forEach(m => { m.visible = wheel; m.rotation.set(0, Math.PI / 2, -run.phase); });     // spins in the plane his legs swing in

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
    const near = Math.abs(s.z) < 1.0 && s.y < 2.0 ? (1.0 - Math.abs(s.z)) * 0.5 : 0;    // the air bends around his body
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
  bolts.forEach(b => { b.rotation.y += dt * 3; });
  // falling snow, kept around the camera, rushing past when he is fast
  flakes.position.copy(camera.position);
  const fvx = -run.dx * v * dt, fvz = -run.dz * v * dt;
  for (let i = 0; i < NF; i++) {
    let x = flakePos[i * 3] + fvx + Math.sin(now * 0.001 + i) * dt * 0.3, yy = flakePos[i * 3 + 1] - dt * 1.4, z = flakePos[i * 3 + 2] + fvz;
    if (x < -40) x += 80; if (x > 40) x -= 80; if (z < -40) z += 80; if (z > 40) z -= 80; if (yy < -3) yy += 25;
    flakePos[i * 3] = x; flakePos[i * 3 + 1] = yy; flakePos[i * 3 + 2] = z;
  }
  flakeGeo.attributes.position.needsUpdate = true;
  $('lines').style.opacity = st === 'run' ? Math.max(0, Math.min(0.8, (v - 10) / 30)) : 0;
  $('lines').style.transform = 'rotate(' + Math.random() * 6 + 'deg)';
  if (wind) {
    const t = ac.currentTime;
    wind.g.gain.setTargetAtTime(S.sound && st === 'run' ? Math.min(0.32, v * 0.007) : 0, t, 0.1);
    wind.bp.frequency.setTargetAtTime(220 + v * 38, t, 0.1);
    wind.wg.gain.setTargetAtTime(S.sound && wheel ? 0.05 * w01 : 0, t, 0.08);
    wind.wo.frequency.setTargetAtTime(60 + v * 4, t, 0.08);
  }
  scene.fog.color.lerpColors(SKY, new THREE.Color(0x6a7fd8), light && st === 'run' ? 0.6 : 0); scene.background.copy(scene.fog.color);

  /* ---- the camera: in front of him on the start screen, then behind (turn it with 🎥) ---- */
  const fov = st === 'title' ? 45 : 55 + Math.min(24, v * 0.5);
  camera.fov += (fov - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix();
  let cw, cl;
  if (st === 'title') {
    cw = new THREE.Vector3(0.35, 1.45, 2.1); cl = new THREE.Vector3(0, 1.22, 0);
  } else {
    const back = 3.6 + Math.min(1.6, v * 0.035), up = 1.6 + Math.min(1.0, v * 0.02);
    cw = new THREE.Vector3(-fx * back, up + run.y * 0.5, -fz * back);
    cl = new THREE.Vector3(fx * 5, 1.0 + run.y * 0.6, fz * 5);
    if (run.intro > 0) { const s = Math.sin(Math.min(1, run.intro / 1.4) * Math.PI); cw.x += rx * s * 3.5; cw.z += rz * s * 3.5; }
  }
  const k = st === 'title' ? Math.min(1, dt * 4) : Math.min(1, dt * (run.intro > 0 ? 2.4 : 8));
  camOff.lerp(cw, k); lookOff.lerp(cl, k);
  camera.position.set(run.x + camOff.x, camOff.y, run.z + camOff.z);
  if (st === 'run' && v > 25) camera.position.add(new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(Math.min(0.06, (v - 25) * 0.003)));
  camera.lookAt(run.x + lookOff.x, lookOff.y, run.z + lookOff.z);
  const snap = (z, s) => Math.round(z / s) * s;
  ground.position.set(snap(run.x, 10), 0, snap(run.z, 10));
  sun.position.set(run.x + 12, 22, run.z + 10); sun.target.position.set(run.x, 0, run.z);

  hudT += dt; if (hudT > 0.08) { hudT = 0; if (st === 'run') hud(); }
  renderer.render(scene, camera);
}
function flash(o) { const f = $('flash'); f.style.transition = 'none'; f.style.opacity = o; requestAnimationFrame(() => { f.style.transition = 'opacity .6s'; f.style.opacity = 0; }); }

loadFace();
scatterAll(0, 0);
window.DASH = { ok: true, run, S, input, startRun, jump, spin, turnView, mphOf, tierOf, TIERS, crop, drawCrop, camera, R, get face() { return !!faceImg; } };
requestAnimationFrame((t) => { last = t; frame(t); });
