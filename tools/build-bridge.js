/* Makes a playable build of Little Engineer: Bridges: one self-contained HTML
   file (the page, the game, the physics engine and three.js all inside it)
   that runs from a download, a USB stick or an email attachment, with no internet.

   usage: node tools/build-bridge.js
   writes dist/little-engineer.html (the latest build) and
          dist/little-engineer-build-NN.html (this build, kept forever),
   where NN is BUILD.n in bridge.js. */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let html = fs.readFileSync(path.join(ROOT, 'bridge.html'), 'utf8');
const game = fs.readFileSync(path.join(ROOT, 'bridge.js'), 'utf8');
const engine = fs.readFileSync(path.join(ROOT, 'bridge-engine.js'));
const three = fs.readFileSync(path.join(ROOT, 'three.module.min.js'));
const n = +(game.match(/BUILD = \{ n: (\d+)/) || [0, 0])[1];
if (/^import /m.test(engine.toString())) throw new Error('bridge-engine.js must not import anything (it rides inside a data URL)');
// three.js and the engine ride along inside an import map, so the game's own import lines work unchanged
const map = '<script type="importmap">' + JSON.stringify({ imports: {
  './three.module.min.js': 'data:text/javascript;base64,' + three.toString('base64'),
  './bridge-engine.js': 'data:text/javascript;base64,' + engine.toString('base64') } }) + '</script>';
const tag = '<script type="module" src="bridge.js"></script>';
if (!html.includes(tag)) throw new Error('bridge.html no longer loads bridge.js the expected way');
html = html.replace(tag, () => map + '\n<script type="module">\n' + game.replace(/<\/script/gi, '<\\/script') + '\n</script>');
// a single file has no neighbors: no manifest, no icons, no service worker, and the Arcade button has nowhere to go
html = html.replace(/<link rel="manifest"[^>]*>\n?/, '').replace(/<link rel="apple-touch-icon"[^>]*>\n?/, '')
  .replace(/<script>if \('serviceWorker'[^\n]*<\/script>\n?/, '')
  .replace(/<div class="row"><a class="btn alt" href="index.html"[^>]*>🏠 Arcade<\/a><\/div>/, '');
fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
const pad = String(n).padStart(2, '0');
fs.writeFileSync(path.join(ROOT, 'dist', 'little-engineer.html'), html);
fs.writeFileSync(path.join(ROOT, 'dist', `little-engineer-build-${pad}.html`), html);
console.log(`build ${n}: dist/little-engineer.html and dist/little-engineer-build-${pad}.html (${(html.length / 1024).toFixed(0)} KB)`);
