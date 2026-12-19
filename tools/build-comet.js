/* Makes a playable build of Little Comet: one self-contained HTML file
   (the page, the game and three.js all inside it) that runs from a
   download, a USB stick or an email attachment, with no internet.

   usage: node tools/build-comet.js
   writes dist/little-comet.html (the latest build) and
          dist/little-comet-build-NN.html (this build, kept forever),
   where NN is BUILD.n in comet.js. */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let html = fs.readFileSync(path.join(ROOT, 'comet.html'), 'utf8');
const game = fs.readFileSync(path.join(ROOT, 'comet.js'), 'utf8');
const three = fs.readFileSync(path.join(ROOT, 'three.module.min.js'));
const n = +(game.match(/BUILD = \{ n: (\d+)/) || [0, 0])[1];
// three.js rides along inside an import map, so the game's own import line works unchanged
const map = '<script type="importmap">' + JSON.stringify({ imports: { './three.module.min.js': 'data:text/javascript;base64,' + three.toString('base64') } }) + '</script>';
const tag = '<script type="module" src="comet.js"></script>';
if (!html.includes(tag)) throw new Error('comet.html no longer loads comet.js the expected way');
html = html.replace(tag, () => map + '\n<script type="module">\n' + game.replace(/<\/script/gi, '<\\/script') + '\n</script>');
// a single file has no neighbors: no manifest, no icons, no service worker, and the Arcade button has nowhere to go
html = html.replace(/<link rel="manifest"[^>]*>\n?/, '').replace(/<link rel="apple-touch-icon"[^>]*>\n?/, '')
  .replace(/<script>if \('serviceWorker'[^\n]*<\/script>\n?/, '')
  .replace(/<a class="btn alt" href="index.html"[^>]*>🏠 Arcade<\/a>/, '');
fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
const pad = String(n).padStart(2, '0');
fs.writeFileSync(path.join(ROOT, 'dist', 'little-comet.html'), html);
fs.writeFileSync(path.join(ROOT, 'dist', `little-comet-build-${pad}.html`), html);
console.log(`build ${n}: dist/little-comet.html and dist/little-comet-build-${pad}.html (${(html.length / 1024).toFixed(0)} KB)`);
