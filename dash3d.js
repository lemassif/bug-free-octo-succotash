/* ================================================================
   CHANCE DASH: a 3D running game starring Chance (with his own face).

   He starts barely moving and speeds up, tier by tier, from a snail
   to faster than light. Swipe left and right to switch lanes, up to
   jump, down to crawl, and draw a circle to spin. Any crash sends him
   back to the start line.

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
const S = Object.assign({ best: 0, bestMph: 0, runs: 0, bolts: 0, sound: true }, (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } })());
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

/* ----------------------------- scene ----------------------------- */
const SKY = new THREE.Color(0xc4d2e2);
const scene = new THREE.Scene();
scene.background = SKY.clone();
scene.fog = new THREE.Fog(SKY.clone(), 45, 250);
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 600);
scene.add(new THREE.HemisphereLight(0xe8f0ff, 0x9aa3ad, 1.25));
const sun = new THREE.DirectionalLight(0xfff4e6, 1.7);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 80 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);

const LANE = 2.3;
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
}, 40, 40);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
// the running track: packed snow with lane lines
const trackTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#e2e8f0'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 1600, ['rgba(180,192,210,.55)', 'rgba(255,255,255,.8)', 'rgba(150,160,175,.3)'], 2.5);
  for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(170,182,200,.35)'; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 6, 11, 0, 0, 7); g.fill(); }   // footprints
  g.fillStyle = 'rgba(40,90,190,.55)';
  [w / 3, 2 * w / 3].forEach(x => { for (let y = 0; y < h; y += 64) g.fillRect(x - 3, y, 6, 36); });
  g.fillStyle = 'rgba(40,90,190,.75)'; g.fillRect(0, 0, 8, h); g.fillRect(w - 8, 0, 8, h);
}, 1, 30);
const track = new THREE.Mesh(new THREE.PlaneGeometry(LANE * 3 + 0.6, 300), new THREE.MeshStandardMaterial({ map: trackTex, roughness: 0.95 }));
track.rotation.x = -Math.PI / 2; track.position.y = 0.01; track.receiveShadow = true; scene.add(track);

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
const NP = 150, NB = 70;
const pineParts = [
  [new THREE.CylinderGeometry(0.16, 0.22, 1.4, 7), M.bark, 0.7],
  [new THREE.ConeGeometry(1.6, 2.4, 8), M.pine, 2.0],
  [new THREE.ConeGeometry(1.25, 2.1, 8), M.pine, 3.1],
  [new THREE.ConeGeometry(0.85, 1.8, 8), M.pine, 4.1],
  [new THREE.ConeGeometry(0.5, 0.75, 8), M.snow, 4.75],
  [new THREE.CylinderGeometry(1.1, 1.58, 0.35, 8, 1, true), M.snow, 1.0]
].map(([g, m, y]) => { g.translate(0, y, 0); return inst(g, m, NP); });
const bareTrunk = inst(new THREE.CylinderGeometry(0.1, 0.22, 9, 6).translate(0, 4.5, 0), M.grayBark, NB);
const bareBranch = inst(new THREE.CylinderGeometry(0.04, 0.08, 3, 5).translate(0, 1.5, 0).rotateZ(0.7).translate(0, 4.5, 0), M.grayBark, NB);
const bareBranch2 = inst(new THREE.CylinderGeometry(0.04, 0.07, 2.4, 5).translate(0, 1.2, 0).rotateZ(-0.8).translate(0, 6, 0), M.grayBark, NB);
const trees = [];
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
function placeTree(t, z) {
  const side = Math.random() < 0.5 ? -1 : 1;
  t.x = side * rnd(6.5, 48); t.z = z; t.s = rnd(0.7, 1.6); t.r = rnd(0, 6.28);
  tmpQ.setFromAxisAngle(Y, t.r); tmpS.setScalar(t.s); tmpP.set(t.x, 0, t.z);
  tmpM.compose(tmpP, tmpQ, tmpS);
  if (t.kind === 'pine') pineParts.forEach(m => { m.setMatrixAt(t.i, tmpM); m.instanceMatrix.needsUpdate = true; });
  else [bareTrunk, bareBranch, bareBranch2].forEach(m => { m.setMatrixAt(t.i, tmpM); m.instanceMatrix.needsUpdate = true; });
}
for (let i = 0; i < NP; i++) trees.push({ kind: 'pine', i });
for (let i = 0; i < NB; i++) trees.push({ kind: 'bare', i });
// houses on the hill, like the one behind him
const houses = [];
function house() {
  const g = new THREE.Group();
  const w = rnd(7, 11), d = rnd(6, 9), h = rnd(3.2, 4.5);
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M.wall); body.position.y = h / 2; body.castShadow = true; g.add(body);
  const roofG = new THREE.CylinderGeometry(0.01, d * 0.62, w + 0.6, 4, 1); roofG.rotateZ(Math.PI / 2); roofG.rotateX(Math.PI / 4); roofG.scale(1, 0.55, 1);
  const roof = new THREE.Mesh(roofG, M.roof); roof.position.y = h + d * 0.2; roof.castShadow = true; g.add(roof);
  const snowRoof = new THREE.Mesh(roofG, M.snow); snowRoof.scale.set(0.98, 0.35, 0.9); snowRoof.position.y = h + d * 0.28; g.add(snowRoof);
  for (let k = -1; k <= 1; k++) { const wi = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.2, 0.1), M.win); wi.position.set(k * w / 3.2, h * 0.55, d / 2 + 0.02); g.add(wi); }
  scene.add(g); return { g };
}
for (let i = 0; i < 6; i++) houses.push(house());
function placeHouse(hs, z) { const side = Math.random() < 0.5 ? -1 : 1; hs.g.position.set(side * rnd(22, 55), 0, z); hs.g.rotation.y = side > 0 ? -Math.PI / 2 + rnd(-0.4, 0.4) : Math.PI / 2 + rnd(-0.4, 0.4); hs.z = z; }
// snowy hills
const hills = [];
for (let i = 0; i < 10; i++) {
  const h = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), M.snow); h.receiveShadow = true; scene.add(h); hills.push(h);
}
function placeHill(h, z) { const side = Math.random() < 0.5 ? -1 : 1; h.position.set(side * rnd(25, 70), -rnd(4, 9), z); h.scale.set(rnd(14, 30), rnd(8, 14), rnd(14, 30)); h.z = z; }
function resetScenery(z0) {
  trees.forEach(t => placeTree(t, z0 + 20 - Math.random() * 320));
  houses.forEach(h => placeHouse(h, z0 - Math.random() * 320));
  hills.forEach(h => placeHill(h, z0 - Math.random() * 320));
}

// falling snow, kept around the camera
const NF = 1400, flakePos = new Float32Array(NF * 3);
for (let i = 0; i < NF; i++) { flakePos[i * 3] = rnd(-30, 30); flakePos[i * 3 + 1] = rnd(-2, 22); flakePos[i * 3 + 2] = rnd(-90, 10); }
const flakeGeo = new THREE.BufferGeometry(); flakeGeo.setAttribute('position', new THREE.BufferAttribute(flakePos, 3));
const dotTex = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
const flakes = new THREE.Points(flakeGeo, new THREE.PointsMaterial({ size: 0.12, map: dotTex, transparent: true, depthWrite: false, opacity: 0.9 }));
flakes.frustumCulled = false; scene.add(flakes);

/* ---------------------------- his face ---------------------------- */
let faceImg = null;
function drawHead(g, img, S2) {
  // S2: size of the square canvas. The face is a circle with a white beanie on top, like his photo.
  const k = S2 / 512, cx = 256 * k, cy = 292 * k, r = 196 * k;
  g.clearRect(0, 0, S2, S2);
  // ears
  g.fillStyle = '#e2a982'; [-1, 1].forEach(sd => { g.beginPath(); g.ellipse(cx + sd * r * 0.98, cy + r * 0.12, r * 0.14, r * 0.2, 0, 0, 7); g.fill(); });
  g.save(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
  if (img) g.drawImage(img, cx - r, cy - r, r * 2, r * 2);
  else {
    // a cartoon face until a photo is added
    g.fillStyle = '#eab48c'; g.fillRect(cx - r, cy - r, r * 2, r * 2);
    g.fillStyle = '#ffffff'; [-1, 1].forEach(sd => { g.beginPath(); g.ellipse(cx + sd * r * 0.32, cy + r * 0.05, r * 0.16, r * 0.2, 0, 0, 7); g.fill(); });
    g.fillStyle = '#4a2c1a'; [-1, 1].forEach(sd => { g.beginPath(); g.arc(cx + sd * r * 0.3, cy + r * 0.09, r * 0.09, 0, 7); g.fill(); });
    g.fillStyle = 'rgba(240,120,110,.35)'; [-1, 1].forEach(sd => { g.beginPath(); g.arc(cx + sd * r * 0.55, cy + r * 0.38, r * 0.13, 0, 7); g.fill(); });
    g.strokeStyle = '#7a3a2a'; g.lineWidth = r * 0.07; g.lineCap = 'round'; g.beginPath(); g.arc(cx, cy + r * 0.3, r * 0.36, 0.2, Math.PI - 0.2); g.stroke();
  }
  // a soft shadow under the hat brim
  const sh = g.createLinearGradient(0, cy - r * 0.36, 0, cy - r * 0.16); sh.addColorStop(0, 'rgba(0,0,0,.28)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sh; g.fillRect(cx - r, cy - r * 0.36, r * 2, r * 0.2);
  g.restore();
  g.lineWidth = 5 * k; g.strokeStyle = 'rgba(70,40,25,.35)'; g.beginPath(); g.arc(cx, cy, r, 0.15, Math.PI - 0.15); g.stroke();
  // the beanie: a knit dome, a folded cuff with his name, and a red and green top
  const top = cy - r * 1.18, cuffTop = cy - r * 0.68, cuffBot = cy - r * 0.34;
  g.save();
  g.beginPath(); g.moveTo(cx - r * 1.05, cuffTop + 4 * k); g.bezierCurveTo(cx - r * 1.08, top, cx + r * 1.08, top, cx + r * 1.05, cuffTop + 4 * k); g.closePath();
  const dg = g.createLinearGradient(cx - r, 0, cx + r, 0); dg.addColorStop(0, '#dfe3ea'); dg.addColorStop(0.45, '#ffffff'); dg.addColorStop(1, '#d4d9e2');
  g.fillStyle = dg; g.fill(); g.clip();
  g.strokeStyle = 'rgba(150,160,180,.35)'; g.lineWidth = 3 * k;
  for (let x = -12; x <= 12; x++) { g.beginPath(); g.moveTo(cx + x * r * 0.09, cuffTop + 6 * k); g.quadraticCurveTo(cx + x * r * 0.07, top + r * 0.25, cx + x * r * 0.02, top); g.stroke(); }
  // the red and green pattern at the crown
  for (let i = -5; i <= 5; i++) { g.fillStyle = i % 2 ? '#d32a2a' : '#1e8a3e'; g.beginPath(); g.ellipse(cx + i * r * 0.14, top + r * 0.17 + Math.abs(i) * r * 0.035, r * 0.08, r * 0.06, 0, 0, 7); g.fill(); }
  g.restore();
  const cg = g.createLinearGradient(0, cuffTop, 0, cuffBot); cg.addColorStop(0, '#ffffff'); cg.addColorStop(1, '#d9dee6');
  g.fillStyle = cg; g.beginPath(); g.roundRect ? g.roundRect(cx - r * 1.1, cuffTop, r * 2.2, cuffBot - cuffTop, 18 * k) : g.rect(cx - r * 1.1, cuffTop, r * 2.2, cuffBot - cuffTop); g.fill();
  g.strokeStyle = 'rgba(150,160,180,.4)'; g.lineWidth = 3 * k;
  for (let x = -14; x <= 14; x++) { g.beginPath(); g.moveTo(cx + x * r * 0.075, cuffTop + 5 * k); g.lineTo(cx + x * r * 0.075, cuffBot - 5 * k); g.stroke(); }
  g.fillStyle = '#d32a2a'; g.font = '900 ' + Math.round(r * 0.2) + 'px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('CHANCE', cx, (cuffTop + cuffBot) / 2 + 2 * k);
}
const headCanvas = document.createElement('canvas'); headCanvas.width = headCanvas.height = 512;
const headTex = new THREE.CanvasTexture(headCanvas); headTex.colorSpace = THREE.SRGBColorSpace;
function refreshHead() {
  drawHead(headCanvas.getContext('2d'), faceImg, 512); headTex.needsUpdate = true;
  drawHead($('faceBig').getContext('2d'), faceImg, 300);
  $('meImg').src = headCanvas.toDataURL('image/png');
}
function loadFace() {
  let url = null; try { url = localStorage.getItem(FACEKEY); } catch (e) {}
  if (!url) { faceImg = null; refreshHead(); return; }
  const im = new Image(); im.onload = () => { faceImg = im; refreshHead(); }; im.onerror = () => { faceImg = null; refreshHead(); }; im.src = url;
}

/* --------------------------- the runner ---------------------------
   Chance in his snow gear: blue and black jacket with neon stripes,
   bright yellow snow pants, black gloves and boots, and a big head
   (his face) that always turns toward the camera. */
const MAT = {
  blue: new THREE.MeshStandardMaterial({ color: 0x1e5fd6, roughness: 0.55 }),
  black: new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.6 }),
  neon: new THREE.MeshStandardMaterial({ color: 0xc8ef10, roughness: 0.5, emissive: 0x2a3300, emissiveIntensity: 0.4 }),
  boot: new THREE.MeshStandardMaterial({ color: 0x26282d, roughness: 0.7 })
};
const ghostMat = new THREE.MeshBasicMaterial({ color: 0xc8ef10, transparent: true, opacity: 0.28, depthWrite: false });
function capsule(r, len, mat, y) { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 14), mat); m.position.y = y; m.castShadow = true; return m; }
function buildRunner() {
  const P = new THREE.Group(), body = new THREE.Group(); P.add(body);
  body.position.y = 0.62;
  const torso = capsule(0.17, 0.3, MAT.blue, 0.27); torso.scale.set(1.18, 1, 0.82); body.add(torso);
  const yoke = capsule(0.178, 0.1, MAT.black, 0.42); yoke.scale.set(1.2, 1, 0.86); body.add(yoke);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.035, 20), MAT.neon); stripe.scale.set(1, 1, 0.85); stripe.position.y = 0.34; body.add(stripe);
  const zip = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.4, 0.02), MAT.black); zip.position.set(0, 0.28, -0.16); body.add(zip);
  const arms = [], legs = [];
  [-1, 1].forEach(sd => {
    const sh = new THREE.Group(); sh.position.set(sd * 0.25, 0.46, 0); body.add(sh);
    sh.add(capsule(0.065, 0.16, MAT.blue, -0.12));
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.014, 6, 16), MAT.neon); band.rotation.x = Math.PI / 2; band.position.y = -0.2; sh.add(band);
    const el = new THREE.Group(); el.position.y = -0.25; sh.add(el);
    el.add(capsule(0.06, 0.14, MAT.blue, -0.1));
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), MAT.black); glove.position.y = -0.22; glove.castShadow = true; el.add(glove);
    arms.push({ sh, el, sd });
    const hip = new THREE.Group(); hip.position.set(sd * 0.1, 0, 0); body.add(hip);
    hip.add(capsule(0.085, 0.18, MAT.neon, -0.14));
    const kn = new THREE.Group(); kn.position.y = -0.29; hip.add(kn);
    kn.add(capsule(0.075, 0.17, MAT.neon, -0.13));
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.25), MAT.boot); boot.position.set(0, -0.29, -0.04); boot.castShadow = true; kn.add(boot);
    legs.push({ hip, kn, sd });
  });
  // ghost legs: when he is really fast, his legs blur into a wheel
  const ghosts = [];
  [-0.9, 0.9, 1.8].forEach(off => [-1, 1].forEach(sd => {
    const hip = new THREE.Group(); hip.position.set(sd * 0.1, 0, 0); body.add(hip);
    hip.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.18, 4, 8), ghostMat)).children[0].position.y = -0.14;
    const kn = new THREE.Group(); kn.position.y = -0.29; hip.add(kn);
    kn.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.17, 4, 8), ghostMat)).children[0].position.y = -0.13;
    hip.visible = false; ghosts.push({ hip, kn, sd, off });
  }));
  const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: headTex, transparent: true }));
  head.scale.set(0.86, 0.86, 1); head.position.y = 0.88; body.add(head);
  // an invisible ball so the big head still casts a shadow
  const headShadow = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  headShadow.castShadow = true; headShadow.position.y = 0.86; body.add(headShadow);
  scene.add(P);
  return { P, body, arms, legs, ghosts, head };
}
const R = buildRunner();

/* ---------------------------- obstacles ----------------------------
   Every obstacle needs one move:
   hurdle, log, snowman   jump (swipe up)
   fence                  crawl under (swipe down)
   big snowball           switch lanes
   tunnel                 be in the tunnel's lane
   ice wall               spin (draw a circle)          */
const O = {
  red: new THREE.MeshStandardMaterial({ color: 0xd8262e, roughness: 0.5 }),
  white: new THREE.MeshStandardMaterial({ color: 0xf8f8f8, roughness: 0.5 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x8a5a32, roughness: 0.85 }),
  log: new THREE.MeshStandardMaterial({ color: 0x5e3f26, roughness: 0.95 }),
  dirtySnow: new THREE.MeshStandardMaterial({ color: 0xe9e4dc, roughness: 0.9 }),
  coal: new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 }),
  carrot: new THREE.MeshStandardMaterial({ color: 0xf07a1a, roughness: 0.6 }),
  ice: new THREE.MeshStandardMaterial({ color: 0x9fdcff, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.72, emissive: 0x2a6a9a, emissiveIntensity: 0.25 }),
  rock: new THREE.MeshStandardMaterial({ color: 0xe8ecf2, roughness: 0.95, flatShading: true }),
  cave: new THREE.MeshStandardMaterial({ color: 0x3a3e46, roughness: 1, side: THREE.BackSide }),
  lamp: new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffb43a, emissiveIntensity: 2 }),
  bolt: new THREE.MeshStandardMaterial({ color: 0xffe14a, emissive: 0xffc400, emissiveIntensity: 1.2, roughness: 0.3, metalness: 0.2 })
};
const laneX = (l) => (l - 1) * LANE;
function mk(geo, mat, x, y, z) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; }
const G = {
  post: new THREE.CylinderGeometry(0.05, 0.05, 0.8, 8),
  barSeg: new THREE.BoxGeometry(0.4, 0.12, 0.06),
  log: new THREE.CylinderGeometry(0.3, 0.32, 2.0, 14).rotateZ(Math.PI / 2),
  logEnd: new THREE.CircleGeometry(0.3, 14),
  ball: new THREE.SphereGeometry(1, 20, 14),
  fencePost: new THREE.BoxGeometry(0.14, 2.4, 0.14),
  plank: new THREE.BoxGeometry(LANE, 0.22, 0.06),
  iceSlab: new THREE.BoxGeometry(LANE - 0.08, 2.6, 0.38)
};
function hurdle(x) {
  const g = new THREE.Group();
  [-0.95, 0.95].forEach(s => g.add(mk(G.post, O.white, x + s, 0.4, 0)));
  for (let i = 0; i < 5; i++) g.add(mk(G.barSeg, i % 2 ? O.white : O.red, x - 0.8 + i * 0.4, 0.75, 0));
  return g;
}
function logOb(x) { const g = new THREE.Group(); g.add(mk(G.log, O.log, x, 0.3, 0)); return g; }
function snowman(x) {
  const g = new THREE.Group();
  const a = mk(G.ball, O.white, x, 0.42, 0); a.scale.setScalar(0.45); g.add(a);
  const b = mk(G.ball, O.white, x, 0.95, 0); b.scale.setScalar(0.32); g.add(b);
  const c = mk(G.ball, O.white, x, 1.35, 0); c.scale.setScalar(0.22); g.add(c);
  [-0.08, 0.08].forEach(s => { const e = mk(G.ball, O.coal, x + s, 1.4, 0.19); e.scale.setScalar(0.03); g.add(e); });
  const n = mk(new THREE.ConeGeometry(0.04, 0.22, 8).rotateX(Math.PI / 2), O.carrot, x, 1.34, 0.28); g.add(n);
  return g;
}
function fence(lanes) {
  const g = new THREE.Group();
  lanes.forEach(l => {
    const x = laneX(l);
    [-LANE / 2, LANE / 2].forEach(s => g.add(mk(G.fencePost, O.wood, x + s, 1.2, 0)));
    for (let i = 0; i < 5; i++) g.add(mk(new THREE.BoxGeometry(LANE / 5, 0.16, 0.07), i % 2 ? O.white : O.red, x - LANE / 2 + LANE / 10 + i * LANE / 5, 1.05, 0));
    [1.4, 1.75, 2.1].forEach(y => g.add(mk(G.plank, O.wood, x, y, 0)));
  });
  return g;
}
function boulder(x) { const m = mk(G.ball, O.dirtySnow, x, 0.95, 0); m.scale.set(1.0, 0.95, 1.0); const g = new THREE.Group(); g.add(m); return g; }
function iceWall(lanes) { const g = new THREE.Group(); lanes.forEach(l => g.add(mk(G.iceSlab, O.ice, laneX(l), 1.3, 0))); return g; }
const TUN = 26, HIDE = new THREE.MeshBasicMaterial({ visible: false });
function tunnel(open) {
  const g = new THREE.Group(), W = LANE * 3 / 2 + 2.6, H = 5.2;
  const sh = new THREE.Shape();
  sh.moveTo(-W, 0); sh.lineTo(-W, H * 0.45); sh.quadraticCurveTo(-W, H, 0, H); sh.quadraticCurveTo(W, H, W, H * 0.45); sh.lineTo(W, 0); sh.lineTo(-W, 0);
  const x = laneX(open), hw = 1.05, ah = 1.9;
  const hole = new THREE.Path(); hole.moveTo(x - hw, 0); hole.lineTo(x - hw, ah); hole.absarc(x, ah, hw, Math.PI, 0, true); hole.lineTo(x + hw, 0); hole.lineTo(x - hw, 0);
  sh.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: TUN, bevelEnabled: false, curveSegments: 16 }); geo.translate(0, 0, -TUN);
  g.add(mk(geo, O.rock, 0, 0, 0));
  // the dark inside, with little lights along the roof
  const inner = new THREE.Shape(); inner.moveTo(x - hw + 0.02, 0); inner.lineTo(x - hw + 0.02, ah); inner.absarc(x, ah, hw - 0.02, Math.PI, 0, true); inner.lineTo(x + hw - 0.02, 0);
  const ig = new THREE.ExtrudeGeometry(inner, { depth: TUN - 0.05, bevelEnabled: false, curveSegments: 16 }); ig.translate(0, 0, -TUN + 0.02);
  g.add(new THREE.Mesh(ig, [HIDE, O.cave]));      // no end caps: you can see light at the far end
  for (let z = -2; z > -TUN; z -= 4) g.add(mk(new THREE.BoxGeometry(0.5, 0.06, 0.12), O.lamp, x, ah + hw - 0.12, z));
  // a snowy cap and a few rocks on top
  const cap = mk(new THREE.BoxGeometry(W * 1.6, 0.5, TUN), O.rock, 0, H - 0.2, -TUN / 2); cap.scale.set(1, 1, 1); g.add(cap);
  return g;
}
function boltShape() {
  const s = new THREE.Shape(); s.moveTo(0.05, 0.5); s.lineTo(-0.22, -0.02); s.lineTo(-0.02, -0.02); s.lineTo(-0.1, -0.5); s.lineTo(0.22, 0.08); s.lineTo(0.02, 0.08); s.lineTo(0.12, 0.5);
  return new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 });
}
const BOLT = boltShape();

const obs = [];
let nextD = 0, rowsMade = 0;
const firsts = {};
function add(type, d, lanes, mesh, extra) {
  mesh.position.z = -d; scene.add(mesh);
  const o = Object.assign({ type, d, lanes, mesh, done: false }, extra || {});
  obs.push(o); return o;
}
const pick = (a) => a[Math.floor(Math.random() * a.length)];
function lanesBut(n) { const all = [0, 1, 2]; for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; } return all.slice(0, n); }
// the first five rows teach each move, then it mixes them up
const LESSONS = ['jumpAll', 'boulders', 'fenceAll', 'tunnel', 'iceAll'];
function makeRow(d) {
  const kind = rowsMade < LESSONS.length ? LESSONS[rowsMade] : pick(['jump', 'jump', 'jumpAll', 'boulders', 'fence', 'fenceAll', 'tunnel', 'ice', 'iceAll', 'mix', 'mix', 'snowman']);
  rowsMade++;
  let len = 0;
  if (kind === 'jumpAll') { const g = new THREE.Group(); [0, 1, 2].forEach(l => g.add(hurdle(laneX(l)))); add('hurdle', d, [0, 1, 2], g); }
  else if (kind === 'jump') { lanesBut(Math.random() < 0.5 ? 2 : 3).forEach(l => { const h = Math.random() < 0.5; add(h ? 'hurdle' : 'log', d, [l], h ? hurdle(laneX(l)) : logOb(laneX(l))); }); }
  else if (kind === 'snowman') { lanesBut(2).forEach(l => add('snowman', d, [l], snowman(laneX(l)))); }
  else if (kind === 'boulders') { const free = Math.floor(Math.random() * 3); [0, 1, 2].filter(l => l !== free).forEach(l => add('boulder', d, [l], boulder(laneX(l)))); boltLine(free, d - 8, 4); }
  else if (kind === 'fenceAll') add('fence', d, [0, 1, 2], fence([0, 1, 2]));
  else if (kind === 'fence') { const ls = lanesBut(2); add('fence', d, ls, fence(ls)); [0, 1, 2].filter(l => ls.indexOf(l) < 0).forEach(l => add('boulder', d, [l], boulder(laneX(l)))); }
  else if (kind === 'tunnel') { const open = Math.floor(Math.random() * 3); add('tunnel', d, [0, 1, 2], tunnel(open), { open, len: TUN }); boltLine(open, d + 4, 5); len = TUN; }
  else if (kind === 'iceAll') add('ice', d, [0, 1, 2], iceWall([0, 1, 2]));
  else if (kind === 'ice') { const ls = lanesBut(2); add('ice', d, ls, iceWall(ls)); }
  else {
    // a mix: something different in each lane
    const types = ['hurdle', 'boulder', 'fence', 'ice', 'log'];
    const ls = [0, 1, 2], free = Math.floor(Math.random() * 3);
    ls.forEach(l => {
      if (l === free && Math.random() < 0.6) { boltLine(l, d - 2, 3); return; }
      // the free lane never gets a snowball, so there is always a way through
      const t = pick(l === free ? types.filter(x => x !== 'boulder') : types);
      add(t, d, [l], t === 'hurdle' ? hurdle(laneX(l)) : t === 'log' ? logOb(laneX(l)) : t === 'boulder' ? boulder(laneX(l)) : t === 'fence' ? fence([l]) : iceWall([l]));
    });
  }
  return len;
}
function boltLine(l, d, n) { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(BOLT, O.bolt); m.position.set(laneX(l), 1.0, 0); const g = new THREE.Group(); g.add(m); add('bolt', d + i * 3, [l], g); } }
function spawnAhead() {
  while (nextD < run.d + 260) {
    const len = makeRow(nextD);
    // rows spread out as he gets faster, so there is always time to react
    const v = Math.max(run.v, 6);
    nextD += len + Math.max(16, 10 + v * 1.05) + rnd(0, 8);
  }
}
function clearObs() { obs.forEach(o => scene.remove(o.mesh)); obs.length = 0; }

/* ---------------------------- speed tiers ---------------------------- */
const TIERS = [
  [0, '🐌', 'Snail'], [3, '🚶', 'Walking'], [8, '🏃', 'Jogging'], [15, '💨', 'Running'], [30, '🐎', 'Racehorse'], [60, '🐆', 'Cheetah'],
  [150, '🏎️', 'Race car'], [400, '✈️', 'Jet plane'], [767, '💥', 'SONIC BOOM'], [4000, '🚀', 'Rocket'], [60000, '☄️', 'Meteor'], [670616629, '⚡', 'FASTER THAN LIGHT']
];
// game speed (meters per second on screen) to the speed he is "really" going
const MAP = [[1.5, 1.5], [4, 4], [8, 10], [12, 20], [16, 35], [20, 62], [25, 155], [30, 410], [34, 770], [38, 4100], [43, 61000], [48, 670616629]];
const V_MAX = 48;
function mphOf(v) {
  if (v <= MAP[0][0]) return v;
  for (let i = 1; i < MAP.length; i++) {
    if (v <= MAP[i][0]) { const [a, ma] = MAP[i - 1], [b, mb] = MAP[i], k = (v - a) / (b - a); return Math.exp(Math.log(ma) + k * (Math.log(mb) - Math.log(ma))); }
  }
  return MAP[MAP.length - 1][1];
}
const tierOf = (mph) => { let t = 0; TIERS.forEach((x, i) => { if (mph >= x[0] * 0.999) t = i; }); return t; };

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
    wind = { bp, g };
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
  crawl: () => tone(0.3, 900, 300, 0.18, 'noise'),
  lane: () => tone(0.12, 1400, 600, 0.12, 'noise'),
  spin: () => { tone(0.5, 220, 900, 0.14, 'triangle'); tone(0.5, 600, 3000, 0.16, 'noise'); },
  smash: () => { tone(0.35, 4000, 1500, 0.4, 'noise'); [0, 0.05, 0.11, 0.17].forEach(dl => tone(0.25, 2400 + Math.random() * 1600, 1800, 0.08, 'sine', dl)); },
  crash: () => { tone(0.45, 200, 40, 0.5, 'sine'); tone(0.4, 900, 120, 0.4, 'noise'); tone(0.5, 320, 120, 0.14, 'triangle', 0.25); },
  bolt: () => { tone(0.08, 1320, 1320, 0.1, 'square'); tone(0.18, 1980, 1980, 0.08, 'square', 0.06); },
  tier: () => { tone(0.4, 660, 660, 0.12, 'triangle'); tone(0.5, 990, 990, 0.12, 'triangle', 0.1); },
  boom: () => { tone(1.2, 70, 28, 0.6, 'sine'); tone(0.9, 300, 60, 0.5, 'noise'); },
  bonk: () => tone(0.1, 220, 160, 0.15, 'square')
};

/* ---------------------------- the run ---------------------------- */
const run = { state: 'title', d: 0, v: 1.5, lane: 1, x: 0, y: 0, vy: 0, crawl: 0, spin: 0, phase: 0, stepSide: 0, bolts: 0, top: 0, tier: 0, crashT: 0, why: '', boomed: false, intro: 0, tipT: 0 };
function startRun() {
  audio();
  clearObs(); rowsMade = 0; nextD = 26;
  Object.assign(run, { state: 'run', d: 0, v: 1.5, lane: 1, x: 0, y: 0, vy: 0, crawl: 0, spin: 0, phase: 0, bolts: 0, top: 0, tier: 0, crashT: 0, boomed: false, intro: 1.4 });
  for (const k in firsts) delete firsts[k];
  R.P.rotation.set(0, 0, 0); R.head.material.rotation = 0;
  resetScenery(0);
  spawnAhead();
  ['title', 'crash'].forEach(id => $(id).classList.add('hide'));
  $('hud').classList.remove('hide');
  S.runs++; save();
}
function crash(why) {
  if (run.state !== 'run') return;
  run.state = 'crash'; run.crashT = 0; run.why = why; run.crashD = run.d;
  sfx.crash();
  $('tip').classList.add('hide');
  const mph = Math.round(run.top);
  if (run.d > S.best) S.best = run.d;
  if (mph > S.bestMph) S.bestMph = mph;
  save();
  setTimeout(() => {
    $('crashH').textContent = pick(['💥 Ouch!', '💥 Bonk!', '💥 Whoa!', '💥 Oof!']);
    $('crashWhy').textContent = why;
    $('sDist').textContent = Math.floor(run.crashD).toLocaleString() + ' m';
    $('sTop').textContent = fmtMph(run.top);
    $('sBest').textContent = Math.floor(S.best).toLocaleString() + ' m';
    const bt = TIERS[tierOf(S.bestMph)]; $('sBestTop').textContent = bt[1] + ' ' + bt[2];
    $('crash').classList.remove('hide');
  }, 1300);
}
const fmtMph = (m) => (m >= 670616629 ? '670,616,629+' : Math.round(m).toLocaleString()) + ' mph';

// moves
const inTunnel = () => obs.some(o => o.type === 'tunnel' && run.d > o.d + 0.3 && run.d < o.d + o.len);
function move(dir) {
  if (run.state !== 'run' || run.intro > 0.4) return;
  if (dir === 'left' || dir === 'right') {
    const nl = run.lane + (dir === 'left' ? -1 : 1);
    if (nl < 0 || nl > 2) { sfx.bonk(); return; }
    if (inTunnel()) { sfx.bonk(); return; }
    run.lane = nl; sfx.lane();
  } else if (dir === 'up') {
    if (run.y > 0.05) return;
    run.vy = 9.6; run.crawl = 0; sfx.jump();
  } else if (dir === 'down') {
    if (run.y > 0.05) run.vy = Math.min(run.vy, -14);      // drop fast, then crawl
    run.crawl = 0.85; sfx.crawl();
  } else if (dir === 'spin') {
    run.spin = 0.65; run.spins = (run.spins || 0) + 1; sfx.spin();
  }
}

/* ---------------------------- gestures ----------------------------
   Swipe left, right, up or down; draw a circle to spin. A quick
   straight swipe counts the moment it is clear; anything else is
   decided when the finger lifts. */
let gest = null;
canvas.addEventListener('pointerdown', (e) => {
  audio();
  gest = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: e.timeStamp, len: 0, turn: 0, ang: null, fired: false };
});
canvas.addEventListener('pointermove', (e) => {
  if (!gest) return;
  const dx = e.clientX - gest.x, dy = e.clientY - gest.y, seg = Math.hypot(dx, dy);
  if (seg < 5) return;
  const a = Math.atan2(dy, dx);
  if (gest.ang != null) { let da = a - gest.ang; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; gest.turn += da; }
  gest.ang = a; gest.len += seg; gest.x = e.clientX; gest.y = e.clientY;
  const nx = gest.x - gest.x0, ny = gest.y - gest.y0, net = Math.hypot(nx, ny);
  if (!gest.fired && Math.abs(gest.turn) > 5.0 && gest.len > 140) { gest.fired = true; move('spin'); return; }
  if (!gest.fired && net > 60 && Math.abs(gest.turn) < 0.35 && net / gest.len > 0.92 && e.timeStamp - gest.t0 < 320) { gest.fired = true; move(dirOf(nx, ny)); }
});
const dirOf = (nx, ny) => Math.abs(nx) > Math.abs(ny) ? (nx > 0 ? 'right' : 'left') : (ny > 0 ? 'down' : 'up');
function endGest(e) {
  if (!gest) return;
  const g = gest; gest = null;
  if (g.fired) return;
  const nx = g.x - g.x0, ny = g.y - g.y0, net = Math.hypot(nx, ny);
  if (Math.abs(g.turn) > 4.4 && g.len > 120) move('spin');
  else if (net > 28) move(dirOf(nx, ny));
}
canvas.addEventListener('pointerup', endGest);
canvas.addEventListener('pointercancel', endGest);
addEventListener('keydown', (e) => {
  const k = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', ' ': 'spin', a: 'left', d: 'right', w: 'up', s: 'down' }[e.key];
  if (k) { e.preventDefault(); audio(); if (run.state === 'run') move(k); }
  if (e.key === 'Enter' && run.state !== 'run') startRun();
});

/* ------------------------- air, wind and lightning ------------------------- */
const NS = 200, sPos = new Float32Array(NS * 6), streak = [];
for (let i = 0; i < NS; i++) streak.push({ r: 0, a: 0, y: 0, z: 0 });
function resetStreak(s, far) {
  s.a = rnd(0, Math.PI * 2); s.r = rnd(0.45, 2.6); s.y = rnd(0.1, 2.3); s.z = far ? rnd(-14, 6) : rnd(-16, -9);
}
streak.forEach(s => resetStreak(s, true));
const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
const sMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
const streaks = new THREE.LineSegments(sGeo, sMat); streaks.frustumCulled = false; scene.add(streaks);
const NL = 30, lPos = new Float32Array(NL * 6);
const lGeo = new THREE.BufferGeometry(); lGeo.setAttribute('position', new THREE.BufferAttribute(lPos, 3));
const lMat = new THREE.LineBasicMaterial({ color: 0xffc800, transparent: true, opacity: 0, depthWrite: false });
const lightning = new THREE.LineSegments(lGeo, lMat); lightning.frustumCulled = false; scene.add(lightning);
// a cone of air in front of him at very high speed, and the sonic boom ring
const coneMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
const airCone = new THREE.Mesh(new THREE.ConeGeometry(1.3, 3.2, 32, 1, true), coneMat); airCone.rotation.x = -Math.PI / 2; scene.add(airCone);
const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
const boomRing = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 8, 48), ringMat); scene.add(boomRing);
let boomT = -1;
// the spin: a swirl around him
const swirlMat = new THREE.MeshBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
const swirl = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.45, 2.0, 24, 1, true), swirlMat); scene.add(swirl);
// snow kicked up by his boots, and ice shards
const NK = 160, kPos = new Float32Array(NK * 3), kVel = [], kLife = new Float32Array(NK);
for (let i = 0; i < NK; i++) { kVel.push(new THREE.Vector3()); kLife[i] = 0; kPos[i * 3 + 1] = -99; }
const kGeo = new THREE.BufferGeometry(); kGeo.setAttribute('position', new THREE.BufferAttribute(kPos, 3));
const kicks = new THREE.Points(kGeo, new THREE.PointsMaterial({ size: 0.16, map: dotTex, transparent: true, depthWrite: false, color: 0xffffff }));
kicks.frustumCulled = false; scene.add(kicks);
let kNext = 0;
function kick(x, y, z, n, spread, up) {
  for (let i = 0; i < n; i++) {
    const k = kNext = (kNext + 1) % NK;
    kPos[k * 3] = x + rnd(-0.1, 0.1); kPos[k * 3 + 1] = y; kPos[k * 3 + 2] = z;
    kVel[k].set(rnd(-spread, spread), rnd(up * 0.5, up), rnd(0, spread * 1.5)); kLife[k] = rnd(0.3, 0.7);
  }
}
const shards = [];
const shardGeo = new THREE.TetrahedronGeometry(0.22);
function shatter(o) {
  o.mesh.children.forEach(slab => {
    if (o.type !== 'ice') return;
    const p = slab.getWorldPosition(new THREE.Vector3());
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(shardGeo, O.ice); m.position.set(p.x + rnd(-1, 1), rnd(0.2, 2.4), p.z); m.scale.setScalar(rnd(0.6, 1.6));
      scene.add(m); shards.push({ m, v: new THREE.Vector3(rnd(-4, 4), rnd(2, 7), rnd(-run.v * 0.6, -run.v * 0.2) - 2), r: new THREE.Vector3(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8)), t: 1.2 });
    }
  });
  scene.remove(o.mesh);
}

/* ---------------------------- HUD ---------------------------- */
let toastT = null;
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 1600); }
function tip(html) { const el = $('tip'); el.innerHTML = html; el.classList.remove('hide'); clearTimeout(run.tipTimer); run.tipTimer = setTimeout(() => el.classList.add('hide'), 2600); }
const TIPS = {
  hurdle: '<i>⬆</i>Swipe UP to jump!', log: '<i>⬆</i>Swipe UP to jump!', snowman: '<i>⬆</i>Jump the snowman!',
  boulder: '<i>⬅ ➡</i>Swipe to switch lanes!', fence: '<i>⬇</i>Swipe DOWN to crawl under!',
  tunnel: '<i>🕳️</i>Get in the tunnel\'s lane!', ice: '<i>↻</i>Draw a circle to SPIN through!'
};
let hudT = 0;
function hud() {
  const mph = mphOf(run.v);
  $('mphN').innerHTML = (mph >= 670616629 ? '670,616,629+' : Math.round(mph).toLocaleString()) + '<small>mph</small>';
  const t = TIERS[run.tier]; $('tier').textContent = t[1] + ' ' + t[2];
  $('dist').textContent = Math.floor(run.d).toLocaleString() + ' m';
  $('bolts').textContent = '⚡ ' + run.bolts + '   best ' + Math.floor(S.best).toLocaleString() + ' m';
}
$('bSnd').addEventListener('click', () => { S.sound = !S.sound; save(); $('bSnd').textContent = S.sound ? '🔊' : '🔇'; audio(); });
$('bSnd').textContent = S.sound ? '🔊' : '🔇';
$('bGo').addEventListener('click', startRun);
$('bAgain').addEventListener('click', startRun);
$('bMenu').addEventListener('click', () => { $('crash').classList.add('hide'); $('title').classList.remove('hide'); $('hud').classList.add('hide'); run.state = 'title'; });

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
function cropSource() {     // the square of the photo inside the circle
  const sc = crop.base * crop.z, size = 2 * 200 / sc;
  const cx = crop.img.width / 2 - crop.x / sc, cy = crop.img.height / 2 - crop.y / sc;
  return [cx - size / 2, cy - size / 2, size, size];
}
function drawCrop() {
  const g = cropCv.getContext('2d'), sc = crop.base * crop.z;
  g.fillStyle = '#111'; g.fillRect(0, 0, 600, 600);
  g.drawImage(crop.img, 300 + crop.x - crop.img.width * sc / 2, 300 + crop.y - crop.img.height * sc / 2, crop.img.width * sc, crop.img.height * sc);
  // darken outside the circle, then preview the hat on top
  g.save(); g.fillStyle = 'rgba(0,0,0,.6)'; g.beginPath(); g.rect(0, 0, 600, 600); g.arc(300, 300, 200, 0, 7, true); g.fill(); g.restore();
  // the hat, drawn at the same size as the circle so it sits exactly where it will in the game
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
  const g = out.getContext('2d'); g.fillStyle = '#eab48c'; g.fillRect(0, 0, 320, 320);
  g.drawImage(crop.img, sx, sy, sw, sh, 0, 0, 320, 320);
  const url = out.toDataURL('image/jpeg', 0.9);
  try { localStorage.setItem(FACEKEY, url); } catch (e) {}
  $('crop').classList.add('hide');
  loadFace();
});

/* ---------------------------- the loop ---------------------------- */
function fit() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', fit); fit();

const camPos = new THREE.Vector3(0, 1.6, -3.4), camLook = new THREE.Vector3(0, 1.3, 0);
let last = performance.now(), stepAcc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(1 / 20, (now - last) / 1000); last = now;
  const st = run.state;

  if (st === 'run') {
    if (run.intro > 0) run.intro -= dt;
    // he speeds up the whole time: slowly at first, then faster and faster
    run.v = Math.min(V_MAX, run.v + (0.35 + run.v * 0.022) * dt);
    const prevD = run.d;
    run.d += run.v * dt;
    run.x += (laneX(run.lane) - run.x) * Math.min(1, dt * 14);
    // jumping and crawling
    if (run.y > 0 || run.vy > 0) {
      run.vy -= 30 * dt; run.y += run.vy * dt;
      if (run.y <= 0) { run.y = 0; run.vy = 0; sfx.land(); kick(run.x, 0.05, -run.d, 10, 1.2, 2); }
    }
    if (run.crawl > 0) run.crawl -= dt;
    if (run.spin > 0) run.spin -= dt;
    // what is he crossing right now?
    const myLane = Math.round(run.x / LANE) + 1;
    for (const o of obs) {
      if (o.done || o.d > run.d + 1 || o.d + (o.len || 0) < prevD - 1) continue;
      if (o.type === 'tunnel') {
        if (prevD <= o.d && run.d > o.d) {
          o.done = true;
          if (myLane !== o.open) return crash('You ran into the hill. Get in the tunnel\'s lane!');
        }
        continue;
      }
      if (!(prevD <= o.d && run.d > o.d)) continue;
      o.done = true;
      if (o.lanes.indexOf(myLane) < 0) continue;
      if (o.type === 'bolt') { run.bolts++; S.bolts++; scene.remove(o.mesh); sfx.bolt(); continue; }
      if (o.type === 'hurdle' && run.y < 0.62) return crash('Swipe UP to jump the hurdles!');
      if (o.type === 'log' && run.y < 0.5) return crash('Swipe UP to jump the logs!');
      if (o.type === 'snowman' && run.y < 0.85) return crash('Jump higher over the snowman: swipe UP a little sooner!');
      if (o.type === 'boulder') return crash('Swipe left or right to go around the big snowballs!');
      if (o.type === 'fence' && run.crawl <= 0) return crash('Swipe DOWN to crawl under the fences!');
      if (o.type === 'ice') { if (run.spin > 0) { shatter(o); sfx.smash(); } else return crash('Draw a circle to SPIN through the ice!'); }
    }
    // tips the first time each thing comes up in a run
    for (const o of obs) {
      if (o.type === 'bolt' || firsts[o.type] || o.d < run.d) continue;
      const ahead = o.d - run.d;
      if (ahead < Math.max(9, run.v * 1.6) && TIPS[o.type]) { firsts[o.type] = 1; if (o.type === 'hurdle' || o.type === 'log') firsts.hurdle = firsts.log = 1; tip(TIPS[o.type]); }
    }
    // speed tiers
    const mph = mphOf(run.v); run.top = Math.max(run.top, mph);
    const t = tierOf(mph);
    if (t > run.tier) {
      run.tier = t; const T = TIERS[t];
      toast(T[1] + ' ' + T[2] + '!');
      if (T[2] === 'SONIC BOOM') { sfx.boom(); boomT = 0; flash(0.8); }
      else sfx.tier();
      if (T[2] === 'FASTER THAN LIGHT') flash(0.9);
    }
    // footsteps
    const freq = Math.min(5.2, 1.1 + run.v * 0.2);
    run.phase += dt * freq * Math.PI * 2;
    stepAcc += dt * freq * 2;
    if (stepAcc >= 1 && run.y === 0 && run.crawl <= 0) { stepAcc -= 1; if (run.v < 30) sfx.step(); kick(run.x, 0.05, -run.d + 0.1, run.v > 10 ? 4 : 2, 0.4 + run.v * 0.02, 0.8 + run.v * 0.05); }
    else if (stepAcc >= 1) stepAcc -= 1;
    // recycle the scenery and the obstacles behind him
    trees.forEach(tr => { if (tr.z > -run.d + 12) placeTree(tr, -run.d - 300 - rnd(0, 30)); });
    houses.forEach(hs => { if (hs.z > -run.d + 30) placeHouse(hs, -run.d - 300 - rnd(0, 60)); });
    hills.forEach(hl => { if (hl.z > -run.d + 60) placeHill(hl, -run.d - 300 - rnd(0, 60)); });
    for (let i = obs.length - 1; i >= 0; i--) { const o = obs[i]; if (o.d + (o.len || 0) < run.d - 25) { scene.remove(o.mesh); obs.splice(i, 1); } }
    spawnAhead();
  } else if (st === 'crash') {
    run.crashT += dt;
    run.v *= Math.exp(-6 * dt);
    run.d += run.v * dt;
  }

  // the runner's pose
  const P = R.P, B = R.body;
  P.position.set(run.x, run.y, -run.d);
  const crawling = st === 'run' && run.crawl > 0 && run.y < 0.3;
  const sp = Math.sin(run.phase), A = Math.min(1.05, 0.35 + run.v * 0.03);
  if (st === 'crash') {
    P.rotation.x -= dt * 7; P.position.y = Math.max(0, Math.sin(Math.min(1, run.crashT * 2) * Math.PI) * 1.2);
    R.head.material.rotation += dt * 6;
  } else if (crawling) {
    B.position.y += (0.36 - B.position.y) * Math.min(1, dt * 18);
    B.rotation.x += (-1.32 - B.rotation.x) * Math.min(1, dt * 18);
    const c = Math.sin(run.phase * 0.8);
    R.legs.forEach((l, i) => { l.hip.rotation.x = 1.32 + (i ? c : -c) * 0.25; l.kn.rotation.x = -1.55; });
    R.arms.forEach((a, i) => { a.sh.rotation.x = 1.32 + (i ? -c : c) * 0.3; a.el.rotation.x = 0.1; });
  } else {
    B.position.y += (0.62 + Math.abs(sp) * 0.05 - B.position.y) * Math.min(1, dt * 18);
    B.rotation.x += (-Math.min(0.42, 0.06 + run.v * 0.012) - B.rotation.x) * Math.min(1, dt * 12);
    const air = run.y > 0.05;
    R.legs.forEach((l, i) => {
      const s = i ? -sp : sp;
      l.hip.rotation.x = air ? (i ? 0.9 : -0.2) : s * A;
      l.kn.rotation.x = air ? -1.1 : -Math.max(0, Math.sin(run.phase + (i ? Math.PI : 0) - 0.9)) * (0.6 + A);
    });
    R.arms.forEach((a, i) => { const s = i ? sp : -sp; a.sh.rotation.x = air ? -2.4 : s * A * 0.9; a.el.rotation.x = air ? 0.2 : 0.9 + Math.max(0, s) * 0.4; });
  }
  if (st !== 'crash') {
    P.rotation.y = run.spin > 0 ? (1 - run.spin / 0.65) * Math.PI * 4 : 0;
    P.rotation.x = 0;
  }
  // ghost legs blur into a wheel at high speed
  const ghostOn = st === 'run' && !crawling && run.y < 0.05 && run.v > 14;
  ghostMat.opacity = Math.min(0.3, (run.v - 14) * 0.02);
  R.ghosts.forEach((gl, i) => {
    gl.hip.visible = ghostOn;
    if (!ghostOn) return;
    const s = Math.sin(run.phase + gl.off) * (gl.sd > 0 ? -1 : 1);
    gl.hip.rotation.x = s * A; gl.kn.rotation.x = -Math.max(0, Math.sin(run.phase + gl.off + (gl.sd > 0 ? Math.PI : 0) - 0.9)) * (0.6 + A);
  });

  // effects that grow with speed
  const pz = -run.d, v = run.v;
  const sOp = Math.max(0, Math.min(0.85, (v - 3) / 14));
  sMat.opacity = st === 'title' ? 0 : sOp;
  const slen = Math.min(4.5, 0.15 + v * 0.08), light = run.tier >= TIERS.length - 1;
  sMat.color.set(light ? 0xbfe2ff : 0xffffff);
  streak.forEach((s, i) => {
    s.z += v * 1.05 * dt;
    if (s.z > 7) resetStreak(s, false);
    // the air bends around his body
    const near = Math.abs(s.z) < 1.0 && s.y < 2.0 ? (1.0 - Math.abs(s.z)) * 0.5 : 0;
    const rr = s.r + near * (light ? 3 : 1);
    const x = run.x + Math.cos(s.a) * rr * (light ? 3 : 1), y = Math.max(0.05, run.y + s.y + Math.sin(s.a) * 0.15);
    sPos[i * 6] = x; sPos[i * 6 + 1] = y; sPos[i * 6 + 2] = pz + s.z;
    sPos[i * 6 + 3] = x; sPos[i * 6 + 4] = y; sPos[i * 6 + 5] = pz + s.z - slen;
  });
  sGeo.attributes.position.needsUpdate = true;
  // lightning trail behind him from Rocket speed up
  const lOn = st === 'run' && run.tier >= 9;
  lMat.opacity = lOn ? 0.95 : 0;
  if (lOn) {
    let px = run.x, py = run.y + 0.9, zz = pz + 0.3;
    for (let i = 0; i < NL; i++) {
      const nx = run.x + rnd(-0.35, 0.35), ny = run.y + 0.3 + rnd(0, 1.2), nz = zz + rnd(0.25, 0.5);
      lPos[i * 6] = px; lPos[i * 6 + 1] = py; lPos[i * 6 + 2] = zz; lPos[i * 6 + 3] = nx; lPos[i * 6 + 4] = ny; lPos[i * 6 + 5] = nz;
      px = nx; py = ny; zz = nz;
    }
    lGeo.attributes.position.needsUpdate = true;
  }
  coneMat.opacity = st === 'run' ? Math.max(0, Math.min(0.22, (v - 30) * 0.02)) : 0;
  airCone.position.set(run.x, run.y + 0.95, pz - 0.6); airCone.scale.set(1, 1 + (v - 30) * 0.02, 1);
  if (boomT >= 0) {
    boomT += dt; ringMat.opacity = Math.max(0, 0.9 - boomT * 1.1);
    boomRing.position.set(run.x, run.y + 1.0, pz + boomT * 4); boomRing.scale.setScalar(1 + boomT * 9);
    if (boomT > 1) { boomT = -1; ringMat.opacity = 0; }
  }
  swirlMat.opacity = run.spin > 0 ? 0.35 * Math.sin(Math.PI * run.spin / 0.65) : 0;
  swirl.position.set(run.x, run.y + 1.0, pz); swirl.rotation.y += dt * 25;
  for (let i = 0; i < NK; i++) {
    if (kLife[i] <= 0) continue;
    kLife[i] -= dt; kVel[i].y -= 9 * dt;
    kPos[i * 3] += kVel[i].x * dt; kPos[i * 3 + 1] += kVel[i].y * dt; kPos[i * 3 + 2] += kVel[i].z * dt;
    if (kLife[i] <= 0 || kPos[i * 3 + 1] < 0) { kLife[i] = 0; kPos[i * 3 + 1] = -99; }
  }
  kGeo.attributes.position.needsUpdate = true;
  for (let i = shards.length - 1; i >= 0; i--) {
    const s = shards[i]; s.t -= dt; s.v.y -= 14 * dt; s.m.position.addScaledVector(s.v, dt);
    s.m.rotation.x += s.r.x * dt; s.m.rotation.y += s.r.y * dt;
    if (s.t <= 0 || s.m.position.y < -1) { scene.remove(s.m); shards.splice(i, 1); }
  }
  obs.forEach(o => { if (o.type === 'bolt' && o.mesh.children[0]) o.mesh.children[0].rotation.y += dt * 4; });
  // falling snow streaks past at speed
  flakes.position.copy(camera.position);
  for (let i = 0; i < NF; i++) {
    flakePos[i * 3 + 1] -= dt * 1.4; flakePos[i * 3 + 2] += v * dt; flakePos[i * 3] += Math.sin(now * 0.001 + i) * dt * 0.3;
    if (flakePos[i * 3 + 1] < -3 || flakePos[i * 3 + 2] > 10) { flakePos[i * 3] = rnd(-30, 30); flakePos[i * 3 + 1] = rnd(0, 22); flakePos[i * 3 + 2] = rnd(-90, -40); }
  }
  flakeGeo.attributes.position.needsUpdate = true;
  // the screen's speed lines, the wind sound
  $('lines').style.opacity = st === 'run' ? Math.max(0, Math.min(0.8, (v - 10) / 30)) : 0;
  $('lines').style.transform = 'rotate(' + Math.random() * 6 + 'deg)';
  if (wind) {
    const t = ac.currentTime;
    wind.g.gain.setTargetAtTime(S.sound && st === 'run' ? Math.min(0.32, 0.02 + v * 0.007) : 0, t, 0.1);
    wind.bp.frequency.setTargetAtTime(220 + v * 38, t, 0.1);
  }
  // at light speed the world turns blue
  const tint = light && st === 'run' ? 1 : 0;
  scene.fog.color.lerpColors(SKY, new THREE.Color(0x6a7fd8), tint * 0.6); scene.background.copy(scene.fog.color);

  // the camera: in front of him on the start screen, then behind him and pulling back as he speeds up
  const fov = st === 'title' ? 50 : 58 + Math.min(26, v * 0.55);
  camera.fov += (fov - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix();
  let want, look;
  if (st === 'title') { want = new THREE.Vector3(run.x + 0.6, 1.5, pz - 3.3); look = new THREE.Vector3(run.x, 1.25, pz); P.rotation.y = 0; }
  else {
    const back = 4.4 + Math.min(1.4, v * 0.03);
    want = new THREE.Vector3(run.x * 0.8, 2.3 + Math.min(1.2, v * 0.02) + run.y * 0.5, pz + back);
    if (run.intro > 0) want.x += Math.sin(Math.min(1, run.intro / 1.4) * Math.PI) * 4.5;      // swing around him at the start
    look = new THREE.Vector3(run.x * 0.9, 1.1 + run.y * 0.6, pz - 7);
    // inside a tunnel the camera follows him low and straight, so it stays inside the arch
    const camD = run.d - back, tun = obs.some(o => o.type === 'tunnel' && camD > o.d - 1.5 && camD < o.d + o.len + 1);
    if (tun) { want.x = run.x; want.y = Math.min(want.y, 2.1); look.x = run.x; }
  }
  const k = st === 'title' ? 1 : Math.min(1, dt * (run.intro > 0 ? 2.2 : 9));
  camPos.lerp(want, k); camLook.lerp(look, k);
  camera.position.copy(camPos);
  if (st === 'run' && v > 25) camera.position.add(new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), 0).multiplyScalar(Math.min(0.08, (v - 25) * 0.004)));
  camera.lookAt(camLook);
  // the ground, track and sun follow him
  const snap = (z, s) => Math.round(z / s) * s;
  ground.position.set(0, 0, snap(pz, 10)); track.position.z = snap(pz - 100, 10);
  sun.position.set(run.x + 12, 22, pz + 10); sun.target.position.set(run.x, 0, pz - 4);

  hudT += dt; if (hudT > 0.08) { hudT = 0; if (st !== 'title') hud(); }
  renderer.render(scene, camera);
}
function flash(o) { const f = $('flash'); f.style.transition = 'none'; f.style.opacity = o; requestAnimationFrame(() => { f.style.transition = 'opacity .6s'; f.style.opacity = 0; }); }

loadFace();
resetScenery(0);
window.DASH = { ok: true, run, S, obs, move, startRun, mphOf, tierOf, TIERS, crop, drawCrop, camera, get face() { return !!faceImg; } };
requestAnimationFrame((t) => { last = t; frame(t); });
