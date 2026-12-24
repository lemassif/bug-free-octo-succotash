/* Photographs the crowd for Super Strikers: soccer/crowd.webp (24 different fans, three poses each) and
   soccer/crowd-m.webp (red = clothes that can be given a team colour, green = where the fan is).

   usage, after build-soccer-body.js, build-soccer-textures.py and build-soccer-motion.js:
     node tools/build-soccer-body.js <makehuman/data> <ara3d-data/assets> <fans-folder>
     python3 tools/build-soccer-textures.py <ara3d-data/assets> <fans-folder>
     node tools/build-soccer-crowd.js <fans-folder>           (needs Playwright, and Python with Pillow)
   The fans are the same people as the players, made older, younger, heavier or female, so nothing is a photo of anyone. */
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process'), { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), FANS = path.resolve(process.argv[2] || '.');
const TYPE = { '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.html': 'text/html' };
const page = `<!doctype html><script type="module">
import * as T from '/three.module.min.js'; import { loadPlayers } from '/soccer-players.js';
const COLS = 12, ROWS = 6, CW = 170, CH = 256, H = 2.2, W = H * CW / CH, SS = 2;
const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(CW * SS, CH * SS); r.setClearColor(0, 0);
const PL = await loadPlayers(r, '/fans/', { hair: ['hairLong', 'hairTail', 'hairBraid'] });
const sc = new T.Scene(); sc.add(new T.HemisphereLight(0xffffff, 0x8a8a90, 2.1)); const d = new T.DirectionalLight(0xfff3df, 1.5); d.position.set(4, 6, 3); sc.add(d);
const cam = new T.OrthographicCamera(-W / 2, W / 2, H - .03, -.03, .1, 20); cam.position.set(8, 0, 0); cam.rotation.y = Math.PI / 2;
let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
const cv = () => { const c = document.createElement('canvas'); c.width = COLS * CW; c.height = ROWS * CH; return c; }, colour = cv(), alpha = cv(), mask = cv(), gc = colour.getContext('2d'), ga = alpha.getContext('2d'), gm = mask.getContext('2d');
const black = new T.MeshBasicMaterial({ color: 0 }), white = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide }), HAIRC = ['#17110d', '#2a1a10', '#4a2a16', '#6b3a1a', '#a9793e', '#d9b26a', '#8a4b20'];
const SIT = { y: .47, lT: 1.42, rT: 1.42, lK: 1.45, rK: 1.45, lTa: .16, rTa: .16, lean: .1, lA: .55, rA: .55, lE: .95, rE: .95, lAa: .1, rAa: .1, lAw: -.35, rAw: -.35 };
const VAR = [{ lean: .5, lA: .75, rA: .75, lE: 1.35, rE: 1.35, nod: -.35 }, { lA: 1.05, rA: 1.05, lAa: -.05, rAa: -.05, lE: 1.2, rE: 1.2, lAw: -.75, rAw: -.75 }, { lA: 2.2, lAa: .75, lE: .2, rA: .5, lean: -.02 }, { lAa: 1.4, rAa: 1.4, lA: .8, rA: .8, lE: 2.1, rE: 2.1, lAw: .8, rAw: .8 }];
for (let k = 0; k < COLS * ROWS / 3; k++) {
  const who = ['man', 'woman', 'man', 'girl', 'man', 'woman', 'old', 'boy'][k % 8], female = who === 'woman' || who === 'girl', kid = who === 'boy' || who === 'girl', tone = [0, 4, 1, 5, 2, 3][k * 5 % 6], darkS = tone === 3 || tone === 4;
  const w = { african: darkS ? .9 : .1, asian: tone === 1 || tone === 2 ? .6 : .1, caucasian: tone === 0 || tone === 5 ? .9 : .2, faceA: rnd() * .7, faceB: rnd() * .7, faceC: rnd() * .6, faceD: rnd() * .7, heavy: kid ? 0 : [0, .7, .2, 1.1, .4][k % 5] }; if (who !== 'man') w[who] = 1;
  const p = { team: 0, i: k % 5, role: k % 3 === 2 ? 'GK' : 'MID', num: '', name: '', x: 0, y: 0, vx: 0, vy: 0, face: (rnd() - .5) * .5, speed: 0, ph: 0, anim: 'pose', animT: 0, hair: who === 'old' ? '#c9c6c0' : darkS ? '#17110d' : HAIRC[k * 3 % 7],
    look: { w, tone, eyes: 0, height: kid ? 1.28 + rnd() * .2 : female ? 1.6 + rnd() * .12 : 1.7 + rnd() * .16, blink: 1, beard: who === 'man' ? [0, .9, .3][k % 3] : who === 'old' ? .5 : 0, hair: female ? ['hairLong', 'hairTail', 'hairBraid'][(k >> 1) % 3] : darkS ? pick(['hairCrop', 'buzz']) : pick(['hairCrop', 'hairMessy', 'hairSwept', 'hairSlick']) } };
  const low = pick(['#27344f', '#1d2026', '#4b4f58', '#6d6552', '#33466b']), kit = { id: 'fan', shirt: '#f4f4f4', shorts: low, socks: low, trim: low, num: '#f4f4f4' };
  const st = PL.create(p, [{ kit }]); if (p.role === 'GK') { st.mats.sleeves.color.set('#efefef'); st.mats.gloves.color.copy(st.mats.skin.color).multiply(new T.Color(darkS ? '#5b3a28' : '#d9a684')); } st.mats.boots.color.set('#4a4744'); sc.add(st.root);
  if (p.role === 'GK') { const plain = PL.create({ ...p, role: 'MID' }, [{ kit }]); st.mMain.material[1].map = plain.mats.shirt.map; st.mMain.material[2].map = plain.mats.shorts.map; st.mMain.material[3].map = plain.mats.socks.map; }
  const scarf = k % 4 === 1 ? new T.Group() : null; if (scarf) { for (let q = -9; q <= 9; q++) { const m = new T.Mesh(new T.PlaneGeometry(.0525, .17).rotateY(Math.PI / 2), new T.MeshLambertMaterial({ color: 0xf4f4f4, side: T.DoubleSide })); m.position.z = q * .052; m.position.y = -.05 * (81 - q * q) / 81; m.userData.tint = Math.floor((q + 12) / 3) % 2 === 0; scarf.add(m); } }
  for (let pose = 0; pose < 3; pose++) {
    p.pose = pose === 0 ? { ...SIT, lean: SIT.lean + rnd() * .15 } : pose === 1 ? { ...SIT, ...VAR[k % 4] } : scarf ? { lAa: 2.35, rAa: 2.35, lA: .15, rA: .15, lE: .3, rE: .3, lAw: 1.2, rAw: 1.2 } : { lAa: 2.2 + rnd() * .5, rAa: 2.2 + rnd() * .5, lA: .3, rA: .3, lE: rnd() * .7, rE: rnd() * .7, lAw: 1.2, rAw: 1.2, lK: .15, rK: .15, lT: .1 };
    p.mood = pose === 2 ? { shout: 1, smile: .8, fist: k % 2 ? .9 : .1 } : { smile: pose ? .7 : .2, fist: .3 };
    for (let f = 0; f < 30; f++) PL.update(st, { mode: 'play', ball: { x: 9, y: 0, z: 0 } }, 1 / 30, 3 + f / 30, true);
    if (scarf) { st.root.remove(scarf); if (pose === 2) { sc.updateMatrixWorld(true); const v = PL.between(st, new T.Vector3()); scarf.position.copy(st.root.worldToLocal(v)); scarf.position.x += .06; st.root.add(scarf); } }
    const n = k * 3 + pose, x = n % COLS * CW, y = Math.floor(n / COLS) * CH, keep = st.mMain.material;
    r.render(sc, cam); gc.drawImage(r.domElement, x, y, CW, CH); ga.drawImage(r.domElement, x, y, CW, CH);
    const names = ['skin', 'shirt', 'shorts', 'socks', 'boots', 'studs'].concat(p.role === 'GK' ? ['sleeves'] : []); st.mMain.material = keep.map((m, i) => ['shirt', 'sleeves'].includes(names[i]) ? white : i === keep.length - 1 && p.look.hair !== 'buzz' ? Object.assign(m.clone(), { color: new T.Color(0), envMapIntensity: 0 }) : black); st.mFine.visible = false;
    if (scarf) scarf.children.forEach(m => { m.userData.m = m.material; m.material = m.userData.tint ? white : black; });
    r.render(sc, cam); gm.drawImage(r.domElement, x, y, CW, CH); st.mMain.material = keep; st.mFine.visible = true; if (scarf) scarf.children.forEach(m => { m.material = m.userData.m; });
  }
  PL.remove(st);
}
const out = (c) => c.toDataURL('image/png'); window.done = { colour: out(colour), mask: out(mask) };
</script>`;
const server = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') { s.writeHead(200, { 'Content-Type': 'text/html' }); return s.end(page); }
  const n = path.basename(u), f = u.startsWith('/fans/') ? [path.join(FANS, n), path.join(ROOT, 'soccer', n)].find(fs.existsSync) : path.join(ROOT, n);
  if (!f || !fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': TYPE[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
}).listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('pageerror', e => { console.error(e); process.exit(1); });
  await p.goto('http://localhost:' + server.address().port + '/', { waitUntil: 'commit' }); await p.waitForFunction(() => window.done, null, { timeout: 170000 });
  const o = await p.evaluate(() => window.done), tmp = fs.mkdtempSync(path.join(FANS, 'crowd-')); for (const k in o) fs.writeFileSync(path.join(tmp, k + '.png'), Buffer.from(o[k].split(',')[1], 'base64')); await b.close(); server.close();
  // colour is carried past each outline so distant fans get no dark rim
  cp.execFileSync('python3', ['-c', `
import sys, numpy as np
from PIL import Image, ImageFilter
d, out = sys.argv[1:]
c = Image.open(d + '/colour.png').convert('RGBA'); a = np.asarray(c, np.float32); al = a[..., 3:] / 255; rgb = a[..., :3]
fill = np.full_like(rgb, 90)
for r in (24, 10, 4, 1.5):
    f = lambda v: np.asarray(Image.merge('RGB', [Image.fromarray(v[..., i].clip(0, 255).astype(np.uint8)) for i in range(3)]).filter(ImageFilter.GaussianBlur(r)), np.float32)
    w = f(np.repeat(al * 255, 3, 2)) / 255; m = np.clip(w * 6, 0, 1); fill = fill * (1 - m) + f(rgb * al) / np.maximum(w, .02) * m
im = rgb * al + fill * (1 - al); Image.fromarray(im.clip(0, 255).astype(np.uint8)).save(out + '/crowd.webp', quality=80, method=6)
k = np.asarray(Image.open(d + '/mask.png').convert('RGBA'), np.float32); m = np.stack([k[..., 0] * k[..., 3] / 255, a[..., 3], np.zeros_like(a[..., 3])], -1)
Image.fromarray(m.clip(0, 255).astype(np.uint8)).resize((c.width // 2, c.height // 2), Image.LANCZOS).save(out + '/crowd-m.webp', quality=82, method=6)`, tmp, path.join(ROOT, 'soccer')], { stdio: 'inherit' });
  for (const n of ['crowd.webp', 'crowd-m.webp']) console.log(n, fs.statSync(path.join(ROOT, 'soccer', n)).size);
});
